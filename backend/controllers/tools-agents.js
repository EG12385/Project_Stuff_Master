import AgentFeedback from "../models/tools-agent-feedback.js";
import AgentFeedbackArchive from "../models/tools-agent-feedback-archive.js";
import { summariseFeedback } from "../jobs/solution-request-retention.js";
import { hasSpecial } from "../libs/special-permissions.js";

// Who may read the ratings: admin tier, or the Special Permission "agents:manage" (granted by a Super
// Admin in Members). Any staff member can leave a rating.
const MANAGE_KEY = "agents:manage";

// An agent conversation path rated below LOW_AVERAGE on average, from at least MIN_RATINGS ratings in the
// last WINDOW_DAYS, is flagged "check or change".
const LOW_AVERAGE = 3.5;
const MIN_RATINGS = 3;
const WINDOW_DAYS = 90;

const postFeedback = async (req, res) => {
  try {
    const { agentId, path = "", rating, comment = "" } = req.body;
    await AgentFeedback.create({
      agentId, path, rating, comment: comment.trim(), source: "sample",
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
    const [entries, byPath, byAgent, archive, raw] = await Promise.all([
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
    ]);
    const round = (n) => Math.round(n * 10) / 10;
    // Progress over time: the permanent monthly archive plus months that still have raw ratings and no archive row
    // yet (the current month). Numbers only: no names, no comments.
    const archivedMonths = new Set(archive.map((r) => r.month));
    const history = [...archive, ...summariseFeedback(raw).filter((r) => !archivedMonths.has(r.month))]
      .map((r) => ({ month: r.month, agentId: r.agentId, path: r.path, count: r.count, avg: round(r.sum / r.count), dist: r.dist }))
      .sort((a, b) => a.month.localeCompare(b.month));
    res.status(200).json({
      windowDays: WINDOW_DAYS, lowAverage: LOW_AVERAGE, minRatings: MIN_RATINGS, history,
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

export { postFeedback, getFeedback };
