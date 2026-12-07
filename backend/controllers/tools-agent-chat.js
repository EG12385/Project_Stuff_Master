import Agent from "../models/tools-agent.js";
import AgentRun from "../models/tools-agent-run.js";
import { CODE_BRIEFS, knowledgeFor } from "../agents/index.js";
import { buildBrief, statusMessage, dropClosing, withCheckLine } from "../agents/07-agent-config.js";
import { clientContext } from "../agents/10-client-lookup.js";
import { findWebLink, stripLinks, webContext, webAllowance } from "../agents/11-web-review.js";
import { loadCatalogue } from "../agents/05-wheeler-knowledge.js";
import { runAgent } from "../agents/04-agent-runner.js";
import { hasSpecial } from "../libs/special-permissions.js";

// Asking a live agent a question. The safety steps (agents/02 to 04) run inside runAgent; this file only
// checks WHO may ask, limits how often, and shapes the reply for the page.

// Each person may ask 20 questions in 10 minutes: enough to chat, too few to run up a bill or hammer the model.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_QUESTIONS = 20;
const asked = new Map(); // user id -> times of recent questions

const tooMany = (userId) => {
  const now = Date.now();
  const recent = (asked.get(userId) || []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_QUESTIONS) { asked.set(userId, recent); return true; }
  recent.push(now);
  asked.set(userId, recent);
  return false;
};

const askAgent = async (req, res) => {
  try {
    const agent = await Agent.findOne({ slug: req.params.slug }).lean();
    if (!agent || agent.hidden || !agent.published) return res.status(404).json({ message: "This agent is not live yet" });
    // On leave, off sick, on study leave or retired: the server says so itself, so no other route reaches the agent.
    if ((agent.status || "active") !== "active") {
      return res.status(200).json({ outcome: "unavailable", message: statusMessage(agent.status, agent.statusNote), sources: [], runId: null });
    }
    const code = CODE_BRIEFS[agent.slug] || null;
    // An agent not yet saved with its own prompt boxes (older records) keeps the prompt written in its code brief.
    const hasBoxes = !!(agent.prompt?.role || "").trim();
    const brief = { ...buildBrief(agent, code), ...(!hasBoxes && code?.systemPrompt ? { systemPrompt: code.systemPrompt } : {}) };
    if (tooMany(String(req.user._id))) {
      return res.status(429).json({ message: "That is a lot of questions in a short time. Please wait a few minutes and try again." });
    }
    const question = String(req.body.question || "");
    // Knowledge is only fetched for a sensible question; the runner repeats the basic checks.
    const sensible = question.trim() && question.length <= brief.maxQuestionChars;
    let context = [];
    let runBrief = brief;
    // An agent that reads client data works on ONE client the rep names by client ID (agents/10-client-lookup.js).
    // If it has approved client data it never searches the sheet by words; if the client cannot be found or is not the
    // rep's, it hands over with a specific message and the model is not asked.
    const link = agent.webReview && sensible ? findWebLink(question) : { mode: "none" };
    // A link is not a client ID: take it out before looking for the client code.
    const client = agent.sensitive && sensible ? await clientContext({ agentSlug: agent.slug, question: link.mode === "none" ? question : stripLinks(question), user: req.user }) : { mode: "none" };
    let webSite = "", webBlock = "";
    // A website link with no client ID = a NEW PROSPECT check. No client data is used (so no rep rule is needed); everything the
    // website offers that ICTGlobe sells is an opportunity. A client ID that is wrong or not the rep's is still refused below.
    const prospect = link.mode === "one" && ["none", "no-code", "no-data"].includes(client.mode);
    if (prospect) {
      const left = webAllowance(String(req.user._id));
      const web = left ? await webContext({ url: link.url, catalogue: loadCatalogue, billedText: "", prospect: true }) : { mode: "limit" };
      if (web.mode === "ok") { context = web.items; webSite = web.host; webBlock = web.block; }
      else {
        const key = { limit: "webLimit", blocked: "webBlocked", error: "webFailed" }[web.mode];
        runBrief = { ...brief, messages: { ...brief.messages, handoff: brief.messages[key] } };
      }
    } else if (client.mode === "ok") {
      context = client.context;
      // Web review: the rep gave ONE public link and a client. SLiM fetches the page; the model only reads the text.
      if (link.mode === "many") runBrief = { ...brief, messages: { ...brief.messages, handoff: brief.messages.oneLink } }, context = [];
      else if (link.mode === "one") {
        const left = webAllowance(String(req.user._id));
        const web = left ? await webContext({ url: link.url, catalogue: loadCatalogue, billedText: client.billed }) : { mode: "limit" };
        if (web.mode === "ok") { context = [...context.filter((c) => c.id !== "note-1"), ...web.items]; webSite = web.host; webBlock = web.block; }
        else {
          const key = { limit: "webLimit", blocked: "webBlocked", error: "webFailed" }[web.mode];
          runBrief = { ...brief, messages: { ...brief.messages, handoff: brief.messages[key] } }; context = [];
        }
      }
    } else if (client.mode !== "none") {
      const key = { "no-code": "needClient", "not-found": "notFound", many: "oneClient", "no-data": "noData" }[client.mode];
      runBrief = { ...brief, messages: { ...brief.messages, handoff: brief.messages[key] } };
    } else if (sensible) context = await knowledgeFor(agent.slug)(question);
    const result = await runAgent({ brief: runBrief, question, context, user: { id: req.user._id, name: req.user.name || "" } });
    const names = Object.fromEntries(context.map((c) => [c.id, c.name]));
    // Written by code: the client summary, then the website comparison, then the model's words, then this agent's approved
    // "check with ..." sentence (agents/07-agent-config.js). Hand-overs already carry it inside their own message.
    const modelPart = webBlock && !["answered", "limited"].includes(result.outcome) ? "I couldn't write the reasons for these just now. The comparison above is based on the website and the ICTGlobe catalogue." : result.message;
    let message = ((client.mode === "ok" && client.summary) || webBlock) && ["answered", "limited", "handoff", "unsure"].includes(result.outcome)
      ? [client.mode === "ok" ? client.summary : "", webBlock, ["answered", "limited"].includes(result.outcome) ? dropClosing(modelPart) : modelPart].filter(Boolean).join("\n\n")
      : result.message;
    if (result.outcome === "answered") message = withCheckLine(message, runBrief.checkLine);
    res.status(200).json({
      outcome: result.outcome,
      message,
      sources: result.sources.map((id) => ({ id, name: names[id] || id })),
      runId: result.runId,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// The audit log, for the people who look after the agents (admin tier or the "agents:manage" permission).
const getRuns = async (req, res) => {
  try {
    if (!hasSpecial(req.user, "agents:manage")) return res.status(403).json({ message: "You do not have permission to see the agent questions" });
    const [runs, byOutcome] = await Promise.all([
      AgentRun.find().sort({ createdAt: -1 }).limit(100).lean(),
      AgentRun.aggregate([{ $group: { _id: { agent: "$agent", outcome: "$outcome" }, count: { $sum: 1 } } }]),
    ]);
    res.status(200).json({
      byOutcome: byOutcome.map((o) => ({ agentId: o._id.agent, outcome: o._id.outcome, count: o.count })),
      runs: runs.map((r) => ({
        id: r._id, agentId: r.agent, outcome: r.outcome, ruleIds: r.ruleIds, flags: r.flags, question: r.question, answer: r.answer,
        sources: r.sources, model: r.provider ? `${r.provider}:${r.model}` : "", ms: r.ms, by: r.userName, at: r.createdAt,
      })),
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { askAgent, getRuns };
