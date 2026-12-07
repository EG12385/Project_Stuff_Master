import AgentFeedback from "../models/tools-agent-feedback.js";
import AgentFeedbackArchive from "../models/tools-agent-feedback-archive.js";
import AgentChange from "../models/tools-agent-change.js";
import AgentExport from "../models/tools-agent-export.js";
import { summariseFeedback } from "../jobs/solution-request-retention.js";
import { hasSpecial } from "../libs/special-permissions.js";
import { isAdminTier } from "../libs/authz.js";
import Agent from "../models/tools-agent.js";
import { LIVE_AGENTS } from "../agents/index.js";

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

/* ---------------- the agents themselves: list, add, change ---------------- */
// Creators (agents:manage) add agents and change the ones they created. Admins and Super Admins change any.
// Starter (sample) agents belong to nobody, so only admins change them. Agents are hidden, never deleted.
const canEditAgent = (user, agent) =>
  isAdminTier(user) || (hasSpecial(user, MANAGE_KEY) && agent.createdBy && String(agent.createdBy) === String(user._id));

const toApiAgent = (a, user) => ({
  id: a.slug, name: a.name, role: a.role, colorId: a.colorId, tiles: a.tiles, trained: a.trained, knowledge: a.knowledge,
  limitation: a.limitation, useWhen: a.useWhen, hidden: a.hidden, canEdit: !!canEditAgent(user, a),
  live: !!LIVE_AGENTS[a.slug], // true once the agent has a brief and is listed in agents/index.js
  createdByName: a.createdByName || "", updatedAt: a.updatedAt,
});

const getAgents = async (req, res) => {
  try {
    const all = await Agent.find().sort({ order: 1, createdAt: 1 }).lean();
    // Everyone sees the visible agents; people who can change an agent also see it when it is hidden.
    const agents = all.filter((a) => !a.hidden || canEditAgent(req.user, a)).map((a) => toApiAgent(a, req.user));
    res.status(200).json({ canCreate: hasSpecial(req.user, MANAGE_KEY), agents });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const slugFrom = (name) => name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30);

const createAgent = async (req, res) => {
  try {
    if (!hasSpecial(req.user, MANAGE_KEY)) return res.status(403).json({ message: "You do not have permission to add agents" });
    const b = req.body;
    const base = slugFrom(b.name);
    if (!base) return res.status(400).json({ message: "Please give the agent a name made of letters or numbers" });
    let slug = base;
    for (let n = 2; await Agent.exists({ slug }); n++) slug = `${base}-${n}`;
    const last = await Agent.findOne().sort({ order: -1 }).lean();
    const agent = await Agent.create({
      slug, name: b.name.trim(), role: b.role.trim(), colorId: b.colorId, tiles: b.tiles, trained: b.trained.trim(),
      knowledge: b.knowledge.map((k) => k.trim()).filter(Boolean), limitation: b.limitation.trim(), useWhen: b.useWhen.trim(),
      hidden: !!b.hidden, order: (last?.order ?? -1) + 1,
      createdBy: req.user._id, createdByName: req.user.name || "", updatedBy: req.user._id, updatedByName: req.user.name || "",
    });
    res.status(201).json(toApiAgent(agent.toObject(), req.user));
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const updateAgent = async (req, res) => {
  try {
    const agent = await Agent.findOne({ slug: req.params.slug });
    if (!agent) return res.status(404).json({ message: "Agent not found" });
    if (!canEditAgent(req.user, agent)) {
      return res.status(403).json({ message: "You can only change agents you created yourself" });
    }
    const b = req.body;
    agent.set({
      name: b.name.trim(), role: b.role.trim(), colorId: b.colorId, tiles: b.tiles, trained: b.trained.trim(),
      knowledge: b.knowledge.map((k) => k.trim()).filter(Boolean), limitation: b.limitation.trim(), useWhen: b.useWhen.trim(),
      hidden: !!b.hidden, updatedBy: req.user._id, updatedByName: req.user.name || "",
    });
    await agent.save();
    res.status(200).json(toApiAgent(agent.toObject(), req.user));
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { postFeedback, getFeedback, getChanges, addChange, deleteChange, exportCsv, getAgents, createAgent, updateAgent };
