import Agent from "../models/tools-agent.js";
import AgentFeedback from "../models/tools-agent-feedback.js";
import AgentRun from "../models/tools-agent-run.js";
import AgentSwot from "../models/tools-agent-swot.js";
import { LIVE_AGENTS } from "../agents/index.js";
import { autoFacts, overallFacts, SWOT_RULES } from "../agents/06-swot.js";
import { hasSpecial } from "../libs/special-permissions.js";

// The Agent SWOT: per agent and for all agents together. Same permission as the ratings (admin tier or
// "agents:manage"). The "from the data" lines come from agents/06-swot.js; the notes are written by people.
const WINDOW_DAYS = 90;
const round1 = (n) => Math.round(n * 10) / 10;
const OUTCOMES = ["answered", "limited", "refused", "handoff", "blocked", "unsure", "error"];

const getSwot = async (req, res) => {
  try {
    if (!hasSpecial(req.user, "agents:manage")) return res.status(403).json({ message: "You do not have permission to see the agent SWOT" });
    const since = new Date(Date.now() - WINDOW_DAYS * 24 * 60 * 60 * 1000);
    const [agents, byAgent, byPath, lows, runGroups, timing, notes] = await Promise.all([
      Agent.find({ hidden: false }).sort({ order: 1, createdAt: 1 }).lean(),
      AgentFeedback.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: "$agentId", avg: { $avg: "$rating" }, count: { $sum: 1 } } }]),
      AgentFeedback.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: { agentId: "$agentId", path: "$path" }, avg: { $avg: "$rating" }, count: { $sum: 1 } } }]),
      AgentFeedback.find({ createdAt: { $gte: since }, rating: { $lte: 2 }, comment: { $ne: "" } }, "agentId").lean(),
      AgentRun.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: { agent: "$agent", outcome: "$outcome" }, count: { $sum: 1 } } }]),
      AgentRun.aggregate([{ $match: { createdAt: { $gte: since }, ms: { $gt: 0 } } }, { $group: { _id: "$agent", avgMs: { $avg: "$ms" } } }]),
      AgentSwot.find().sort({ createdAt: 1 }).lean(),
    ]);

    const stats = (slug) => {
      const r = byAgent.find((x) => x._id === slug);
      const runs = Object.fromEntries(OUTCOMES.map((o) => [o, runGroups.find((g) => g._id.agent === slug && g._id.outcome === o)?.count || 0]));
      runs.total = OUTCOMES.reduce((n, o) => n + runs[o], 0);
      runs.avgMs = Math.round(timing.find((t) => t._id === slug)?.avgMs || 0);
      return {
        ratings: { count: r?.count || 0, avg: r ? round1(r.avg) : 0 },
        flaggedPaths: byPath.filter((p) => p._id.agentId === slug && p.count >= SWOT_RULES.minRatings && p.avg < SWOT_RULES.lowAverage)
          .map((p) => ({ path: p._id.path, avg: round1(p.avg), count: p.count })),
        lowComments: lows.filter((l) => l.agentId === slug).length,
        runs,
      };
    };
    const toNotes = (id) => notes.filter((n) => n.agentId === id).map((n) => ({ id: n._id, quadrant: n.quadrant, text: n.text, by: n.createdByName, at: n.createdAt }));

    const list = agents.map((a) => ({ id: a.slug, name: a.name, role: a.role, live: !!LIVE_AGENTS[a.slug], stats: stats(a.slug) }));
    res.status(200).json({
      windowDays: WINDOW_DAYS,
      all: { auto: overallFacts(list), notes: toNotes("all") },
      agents: list.map((a) => ({ ...a, auto: autoFacts(a.stats), notes: toNotes(a.id) })),
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const addSwotNote = async (req, res) => {
  try {
    if (!hasSpecial(req.user, "agents:manage")) return res.status(403).json({ message: "You do not have permission to edit the agent SWOT" });
    const { agentId } = req.params;
    if (agentId !== "all" && !(await Agent.exists({ slug: agentId }))) return res.status(404).json({ message: "Agent not found" });
    const doc = await AgentSwot.create({ agentId, quadrant: req.body.quadrant, text: req.body.text, createdBy: req.user._id, createdByName: req.user.name || "" });
    res.status(201).json({ id: doc._id, quadrant: doc.quadrant, text: doc.text, by: doc.createdByName, at: doc.createdAt });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const deleteSwotNote = async (req, res) => {
  try {
    if (!hasSpecial(req.user, "agents:manage")) return res.status(403).json({ message: "You do not have permission to edit the agent SWOT" });
    const gone = await AgentSwot.findOneAndDelete({ _id: req.params.id, agentId: req.params.agentId });
    if (!gone) return res.status(404).json({ message: "Note not found" });
    res.status(200).json({ id: gone._id });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { getSwot, addSwotNote, deleteSwotNote };
