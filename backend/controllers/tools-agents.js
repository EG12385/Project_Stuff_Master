import AgentFeedback from "../models/tools-agent-feedback.js";
import AgentFeedbackArchive from "../models/tools-agent-feedback-archive.js";
import AgentChange from "../models/tools-agent-change.js";
import AgentExport from "../models/tools-agent-export.js";
import { summariseFeedback } from "../jobs/solution-request-retention.js";
import { hasSpecial } from "../libs/special-permissions.js";
import { isAdminTier } from "../libs/authz.js";
import Agent from "../models/tools-agent.js";
import { STATUS, statusMessage, checkLineOf } from "../agents/07-agent-config.js";
import { availableModels, isModelAvailable } from "../agents/08-available-models.js";
import { suggestAgents } from "../agents/12-suggest.js";

// Who may read the ratings: admin tier, or the Special Permission "agents:manage" (granted by a Super
// Admin in Members). Any staff member can leave a rating.
const MANAGE_KEY = "agents:manage";

// An agent conversation path rated below LOW_AVERAGE on average, from at least MIN_RATINGS ratings in the
// last WINDOW_DAYS, is flagged "check or change".
const LOW_AVERAGE = 3.5;
const MIN_RATINGS = 3;
const WINDOW_DAYS = 90;

// Monthly numbers: the permanent archive plus months that still have raw ratings and no archive row yet
// (the current month). Numbers only: no names, no comments.
const round1 = (n) => Math.round(n * 10) / 10;
const buildHistory = (archive, raw) => {
  const archivedMonths = new Set(archive.map((r) => r.month));
  return [...archive, ...summariseFeedback(raw).filter((r) => !archivedMonths.has(r.month))]
    .map((r) => ({ month: r.month, agentId: r.agentId, path: r.path, count: r.count, avg: round1(r.sum / r.count), dist: r.dist }))
    .sort((a, b) => a.month.localeCompare(b.month));
};

const postFeedback = async (req, res) => {
  try {
    const { agentId, path = "", rating, comment = "", source = "sample" } = req.body;
    await AgentFeedback.create({
      agentId, path, rating, comment: comment.trim(), source,
      user: req.user._id, userName: req.user.name || "",
    });
    res.status(201).json({ ok: true });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const getFeedback = async (req, res) => {
  try {
    if (!hasSpecial(req.user, MANAGE_KEY)) {
      return res.status(403).json({ message: "You do not have permission to see the agent ratings" });
    }
    const since = new Date(Date.now() - WINDOW_DAYS * 24 * 60 * 60 * 1000);
    const [entries, byPath, byAgent, archive, raw, exports] = await Promise.all([
      AgentFeedback.find().sort({ createdAt: -1 }).limit(200).lean(),
      AgentFeedback.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: { agentId: "$agentId", path: "$path" }, avg: { $avg: "$rating" }, count: { $sum: 1 }, last: { $max: "$createdAt" } } },
        { $sort: { avg: 1 } },
      ]),
      AgentFeedback.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: "$agentId", avg: { $avg: "$rating" }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      AgentFeedbackArchive.find().lean(),
      AgentFeedback.find({}, "agentId path rating createdAt").lean(),
      AgentExport.find().sort({ createdAt: -1 }).limit(8).lean(),
    ]);
    const round = round1;
    const history = buildHistory(archive, raw);
    res.status(200).json({
      windowDays: WINDOW_DAYS, lowAverage: LOW_AVERAGE, minRatings: MIN_RATINGS, history,
      exports: exports.map((x) => ({ id: x._id, type: x.type, by: x.userName, at: x.createdAt })),
      byAgent: byAgent.map((a) => ({ agentId: a._id, avg: round(a.avg), count: a.count })),
      byPath: byPath.map((p) => ({
        agentId: p._id.agentId, path: p._id.path, avg: round(p.avg), count: p.count, lastAt: p.last,
        flagged: p.count >= MIN_RATINGS && p.avg < LOW_AVERAGE,
      })),
      entries: entries.map((e) => ({
        id: e._id, agentId: e.agentId, path: e.path, rating: e.rating, comment: e.comment,
        by: e.userName, at: e.createdAt, source: e.source,
      })),
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// ---- change log ----------------------------------------------------------------------------------
// Same permission as reading the ratings: admin tier, or "agents:manage".
const COMPARE_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;
const avgOf = (rows) => (rows.length ? { avg: Math.round((rows.reduce((n, r) => n + r.rating, 0) / rows.length) * 10) / 10, count: rows.length } : { avg: null, count: 0 });

const toApiChange = (c, ratings) => {
  // Did it help? The average rating in the 30 days before the change against the 30 days after it
  // (for that conversation, or for the whole agent when no conversation is set). Uses the ratings still stored.
  const mine = ratings.filter((r) => r.agentId === c.agentId && (!c.path || r.path === c.path));
  const t = new Date(c.changedAt).getTime();
  const before = mine.filter((r) => { const x = new Date(r.createdAt).getTime(); return x >= t - COMPARE_DAYS * DAY && x < t; });
  const after = mine.filter((r) => { const x = new Date(r.createdAt).getTime(); return x >= t && x < t + COMPARE_DAYS * DAY; });
  return {
    id: c._id, agentId: c.agentId, path: c.path, kind: c.kind, title: c.title, details: c.details,
    changedAt: c.changedAt, by: c.createdByName,
    compare: { days: COMPARE_DAYS, before: avgOf(before), after: avgOf(after), afterIsComplete: t + COMPARE_DAYS * DAY <= Date.now() },
  };
};

const getChanges = async (req, res) => {
  try {
    if (!hasSpecial(req.user, MANAGE_KEY)) return res.status(403).json({ message: "You do not have permission to see the agent change log" });
    const [changes, ratings] = await Promise.all([
      AgentChange.find().sort({ changedAt: -1 }).limit(300).lean(),
      AgentFeedback.find({}, "agentId path rating createdAt").lean(),
    ]);
    res.status(200).json({ changes: changes.map((c) => toApiChange(c, ratings)) });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const addChange = async (req, res) => {
  try {
    if (!hasSpecial(req.user, MANAGE_KEY)) return res.status(403).json({ message: "You do not have permission to edit the agent change log" });
    const { agentId, path = "", kind = "other", title, details = "", changedAt } = req.body;
    const when = changedAt ? new Date(changedAt) : new Date();
    if (Number.isNaN(when.getTime())) return res.status(400).json({ message: "That date is not valid" });
    if (when.getTime() > Date.now() + DAY) return res.status(400).json({ message: "A change cannot be dated in the future" });
    const doc = await AgentChange.create({
      agentId, path, kind, title: title.trim(), details: details.trim(), changedAt: when,
      createdBy: req.user._id, createdByName: req.user.name || "",
    });
    res.status(201).json(toApiChange(doc.toObject(), []));
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const deleteChange = async (req, res) => {
  try {
    if (!hasSpecial(req.user, MANAGE_KEY)) return res.status(403).json({ message: "You do not have permission to edit the agent change log" });
    const gone = await AgentChange.findByIdAndDelete(req.params.id);
    if (!gone) return res.status(404).json({ message: "Change not found" });
    res.status(200).json({ id: gone._id });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// ---- CSV downloads -------------------------------------------------------------------------------
// Same permission as the feedback. The ratings file holds names and comments, so every download is recorded
// (who and when) and shown in the panel.
const csvCell = (v) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stop a spreadsheet treating text as a formula
  return `"${s.replace(/"/g, '""')}"`;
};
const toCsv = (header, rows) => "﻿" + [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n"; // BOM: Excel reads accents correctly
const iso = (d) => new Date(d).toISOString().replace("T", " ").slice(0, 16);
const avgText = (a) => (a.count ? a.avg : "");

const exportCsv = async (req, res) => {
  try {
    if (!hasSpecial(req.user, MANAGE_KEY)) return res.status(403).json({ message: "You do not have permission to download the agent feedback" });
    const type = req.query.type;
    let csv;
    if (type === "ratings") {
      const rows = await AgentFeedback.find().sort({ createdAt: -1 }).lean();
      csv = toCsv(["Date (UTC)", "Agent", "Conversation", "Rating", "Comment", "Rated by", "Source"],
        rows.map((r) => [iso(r.createdAt), r.agentId, r.path, r.rating, r.comment, r.userName, r.source]));
    } else if (type === "summary") {
      const [archive, raw] = await Promise.all([AgentFeedbackArchive.find().lean(), AgentFeedback.find({}, "agentId path rating createdAt").lean()]);
      csv = toCsv(["Month", "Agent", "Conversation", "Ratings", "Average", "1 star", "2 stars", "3 stars", "4 stars", "5 stars"],
        buildHistory(archive, raw).map((h) => [h.month, h.agentId, h.path, h.count, h.avg, ...h.dist]));
    } else {
      const [changes, ratings] = await Promise.all([AgentChange.find().sort({ changedAt: -1 }).lean(), AgentFeedback.find({}, "agentId path rating createdAt").lean()]);
      csv = toCsv(["Date of change", "Agent", "Conversation", "Type", "What was changed", "Details", "Recorded by", "Average before (30 days)", "Ratings before", "Average after (30 days)", "Ratings after"],
        changes.map((c) => { const a = toApiChange(c, ratings); return [iso(c.changedAt).slice(0, 10), c.agentId, c.path, c.kind, c.title, c.details, c.createdByName, avgText(a.compare.before), a.compare.before.count, avgText(a.compare.after), a.compare.after.count]; }));
    }
    await AgentExport.create({ type, user: req.user._id, userName: req.user.name || "" });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="agents-${type}-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.status(200).send(csv);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

/* ---------------- the agents themselves: list, add, change, retire ---------------- */
// Agent Creator access ("agents:manage") is the ONLY thing that lets someone add or edit an agent, and it applies to
// every agent. Admins and Super Admins have it automatically. Agents are never deleted: a removed agent is retired.
//
// Approval is the Agent Creators' own job (decided by Estelle, 2026-12-07): any Agent Creator can publish an agent,
// change a live agent, retire it or bring it back. No one else, not even by role: admins hold the permission automatically.
const canEditAgent = (user) => hasSpecial(user, MANAGE_KEY);

const configOf = (a) => ({
  prompt: {
    role: a.prompt?.role || "", knows: a.prompt?.knows || "", neverDo: a.prompt?.neverDo || [], howTo: a.prompt?.howTo || [],
    examples: (a.prompt?.examples || []).map((e) => ({ question: e.question, answer: e.answer, sources: e.sources, handoff: !!e.handoff })),
  },
  model: a.model || "", tier: a.tier || "smart", sensitive: !!a.sensitive, webReview: !!a.webReview,
});

const toApiAgent = (a, user) => {
  const status = a.status || "active";
  const editor = canEditAgent(user);
  return {
    id: a.slug, name: a.name, role: a.role, colorId: a.colorId, tiles: a.tiles, trained: a.trained, knowledge: a.knowledge,
    limitation: a.limitation, useWhen: a.useWhen, buttonLabel: a.buttonLabel || "", greeting: a.greeting || "", checkLine: a.checkLine || "", checkNote: checkLineOf(a), hidden: a.hidden, canEdit: editor,
    live: !!a.published && !a.hidden && status !== "retired", // published agents can be opened (unless on leave: see status)
    published: !!a.published, readsClientData: !!a.sensitive, readsWebsites: !!a.webReview, // the chat window asks for a client ID first
    status, statusLabel: STATUS[status]?.label || "", statusMessage: status === "active" ? "" : statusMessage(status, a.statusNote), statusNote: a.statusNote || "",
    retiredAt: a.retiredAt || null, retiredReason: a.retiredReason || "",
    createdByName: a.createdByName || "", updatedAt: a.updatedAt, createdAt: a.createdAt,
    // The prompt and model are only sent to the people who can edit them.
    ...(editor ? { config: configOf(a) } : {}),
  };
};

// "Which agent should I ask?": a person describes the need, the best one to three agents come back with a reason (agents/12-suggest.js).
const suggestAgent = async (req, res) => {
  try {
    const all = await Agent.find().lean();
    const r = suggestAgents(req.body.need, all);
    if (!r.ok) return res.status(r.blocked ? 200 : 400).json(r);
    res.status(200).json(r);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const getAgents = async (req, res) => {
  try {
    const all = await Agent.find().sort({ order: 1, createdAt: 1 }).lean();
    // Everyone sees the visible agents and the retired ones (the Academy); people who can edit also see hidden agents.
    const agents = all.filter((a) => !a.hidden || canEditAgent(req.user)).map((a) => toApiAgent(a, req.user));
    res.status(200).json({ canCreate: hasSpecial(req.user, MANAGE_KEY), isAdmin: isAdminTier(req.user), agents });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Which models may be chosen? Only what the server really has: see agents/08-available-models.js.
const getModels = async (req, res) => {
  try {
    if (!canEditAgent(req.user)) return res.status(403).json({ message: "You do not have permission to see the model list" });
    res.status(200).json(await availableModels(process.env, { fresh: req.query.fresh === "1" }));
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const slugFrom = (name) => name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30);

const clean = (list) => (list || []).map((s) => s.trim()).filter(Boolean);
const cleanPrompt = (p) => ({
  role: p.role.trim(), knows: p.knows.trim(), neverDo: clean(p.neverDo), howTo: clean(p.howTo),
  examples: (p.examples || []).map((e) => ({ question: e.question.trim(), answer: e.answer.trim(), sources: e.sources.trim(), handoff: !!e.handoff })).filter((e) => e.question && e.answer),
});

// Checks that need the server: the chosen model must exist here, and a cloud model must be switched on and may not
// receive client data. Returns a message, or "" when fine.
const checkModel = async (model, sensitive) => {
  if (!model) return "";
  if (!(await isModelAvailable(model))) return "That model is not available on this server. Choose one from the list.";
  if (!model.startsWith("ollama:")) {
    if (String(process.env.LLM_ALLOW_CLOUD).toLowerCase() !== "true") return "Cloud models are switched off on this server (LLM_ALLOW_CLOUD). Choose a local model.";
    if (sensitive) return "An agent that reads client data may only use a local model.";
  }
  return "";
};

const createAgent = async (req, res) => {
  try {
    if (!canEditAgent(req.user)) return res.status(403).json({ message: "Only people with Agent Creator access can add agents" });
    const b = req.body;
    const base = slugFrom(b.name);
    if (!base) return res.status(400).json({ message: "Please give the agent a name made of letters or numbers" });
    const problem = await checkModel(b.model || "", !!b.sensitive);
    if (problem) return res.status(400).json({ message: problem });
    let slug = base;
    for (let n = 2; await Agent.exists({ slug }); n++) slug = `${base}-${n}`;
    const last = await Agent.findOne().sort({ order: -1 }).lean();
    const agent = await Agent.create({
      slug, name: b.name.trim(), role: b.role.trim(), colorId: b.colorId, tiles: b.tiles, trained: b.trained.trim(),
      knowledge: clean(b.knowledge), limitation: b.limitation.trim(), useWhen: b.useWhen.trim(), buttonLabel: (b.buttonLabel || "").trim(), greeting: (b.greeting || "").trim(), checkLine: (b.checkLine || "").trim(),
      hidden: !!b.hidden, order: (last?.order ?? -1) + 1,
      ...(b.prompt ? { prompt: cleanPrompt(b.prompt) } : {}),
      model: b.model || "", tier: b.tier || "smart", sensitive: !!b.sensitive, webReview: !!b.webReview,
      published: false, status: "active", // a new agent is always a Joiner until an Agent Creator publishes it
      createdBy: req.user._id, createdByName: req.user.name || "", updatedBy: req.user._id, updatedByName: req.user.name || "",
    });
    res.status(201).json(toApiAgent(agent.toObject(), req.user));
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const updateAgent = async (req, res) => {
  try {
    if (!canEditAgent(req.user)) return res.status(403).json({ message: "Only people with Agent Creator access can edit agents" });
    const agent = await Agent.findOne({ slug: req.params.slug });
    if (!agent) return res.status(404).json({ message: "Agent not found" });
    const b = req.body;
    if (b.status === "retired" && agent.status !== "retired" && !(b.retiredReason || "").trim()) {
      return res.status(400).json({ message: "Please say why the agent is being retired" });
    }

    const patch = {
      name: b.name.trim(), role: b.role.trim(), colorId: b.colorId, tiles: b.tiles, trained: b.trained.trim(),
      knowledge: clean(b.knowledge), limitation: b.limitation.trim(), useWhen: b.useWhen.trim(),
      ...(b.buttonLabel !== undefined ? { buttonLabel: b.buttonLabel.trim() } : {}),
      ...(b.greeting !== undefined ? { greeting: b.greeting.trim() } : {}),
      ...(b.checkLine !== undefined ? { checkLine: b.checkLine.trim() } : {}),
      hidden: !!b.hidden, updatedBy: req.user._id, updatedByName: req.user.name || "",
    };

    // Behaviour changes: prompt, model, tier, data setting, publishing.
    const nextPrompt = b.prompt ? cleanPrompt(b.prompt) : undefined;
    const behaviour = {};
    if (nextPrompt && !same(nextPrompt, configOf(agent).prompt)) behaviour.prompt = nextPrompt;
    if (b.model !== undefined && b.model !== (agent.model || "")) behaviour.model = b.model;
    if (b.tier !== undefined && b.tier !== agent.tier) behaviour.tier = b.tier;
    if (b.sensitive !== undefined && !!b.sensitive !== !!agent.sensitive) behaviour.sensitive = !!b.sensitive;
    if (b.published !== undefined && !!b.published !== !!agent.published) behaviour.published = !!b.published;
    if (b.webReview !== undefined && !!b.webReview !== !!agent.webReview) behaviour.webReview = !!b.webReview;
    if (behaviour.model !== undefined || behaviour.sensitive !== undefined) {
      const problem = await checkModel(behaviour.model ?? agent.model ?? "", behaviour.sensitive ?? !!agent.sensitive);
      if (problem) return res.status(400).json({ message: problem });
    }
    if (behaviour.published === true) {
      const prompt = behaviour.prompt || configOf(agent).prompt;
      if (!prompt.role.trim() || !prompt.knows.trim()) {
        return res.status(400).json({ message: "Before publishing, fill in the Role and What the agent knows boxes of the prompt" });
      }
    }
    Object.assign(patch, behaviour);

    // Availability.
    if (b.status !== undefined) {
      patch.status = b.status;
      patch.statusNote = b.status === "active" || b.status === "retired" ? "" : (b.statusNote || "").trim();
      if (b.status === "retired" && agent.status !== "retired") {
        patch.retiredAt = new Date();
        patch.retiredReason = (b.retiredReason || "").trim();
      }
      if (b.status !== "retired") { patch.retiredAt = null; patch.retiredReason = ""; }
    }
    agent.set(patch);
    await agent.save();
    res.status(200).json(toApiAgent(agent.toObject(), req.user));
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { postFeedback, getFeedback, getChanges, addChange, deleteChange, exportCsv, getAgents, suggestAgent, getModels, createAgent, updateAgent, toApiAgent };
