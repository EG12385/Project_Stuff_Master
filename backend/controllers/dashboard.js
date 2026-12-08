import Project from "../models/project.js";
import Task from "../models/task.js";
import Risk from "../models/risk.js";
import Milestone from "../models/milestone.js";
import { getCards, CARDS, metabaseConfig } from "../libs/metabase.js";
import { buildDashboard } from "../libs/dashboard-cards.js";

// The opening Dashboard: a high-level overview of the eight divisions, for ALL staff (clients are excluded).
// It carries counts, percentages and flags only (libs/dashboard-cards.js). Live data comes from Metabase (libs/metabase.js,
// cached, refreshed in the background); the Projects card comes from SLiM's own projects.

// SLiM's own project figures (counts only; no project names leave this function).
export const projectFigures = async (now = new Date()) => {
  const projects = await Project.find({ isArchived: { $ne: true }, status: { $ne: "Signed-Off" } }, "status dueDate progress").lean();
  const ids = projects.map((p) => p._id);
  const soon7 = new Date(now.getTime() + 7 * 86400000), soon14 = new Date(now.getTime() + 14 * 86400000);
  const open = { project: { $in: ids }, isArchived: { $ne: true }, status: { $nin: ["Complete", "Cancelled"] } };
  const [openTasks, doneTasks, overdueTasks, tasksSoon, criticalRisks, milestonesSoon, byStatusRows] = await Promise.all([
    Task.countDocuments(open),
    Task.countDocuments({ project: { $in: ids }, isArchived: { $ne: true }, status: "Complete" }),
    Task.countDocuments({ ...open, dueDate: { $lt: now } }),
    Task.countDocuments({ ...open, dueDate: { $gte: now, $lte: soon7 } }),
    Risk.countDocuments({ project: { $in: ids }, status: { $in: ["Open", "In Progress"] }, severity: { $in: ["High", "Critical"] } }),
    Milestone.countDocuments({ project: { $in: ids }, achieved: { $ne: true }, targetDate: { $gte: now, $lte: soon14 } }),
    Task.aggregate([{ $match: { project: { $in: ids }, isArchived: { $ne: true } } }, { $group: { _id: "$status", n: { $sum: 1 } } }]),
  ]);
  const donePct = openTasks + doneTasks ? Math.round((100 * doneTasks) / (openTasks + doneTasks)) : 0;
  return {
    active: projects.length, openTasks, overdueTasks, tasksSoon, criticalRisks, milestonesSoon, donePct, byStatus: Object.fromEntries(byStatusRows.map((r) => [r._id, r.n])),
    highRisk: projects.filter((p) => p.status === "High Risk").length,
    pastDue: projects.filter((p) => p.dueDate && new Date(p.dueDate) < now).length,
  };
};

const getOverview = async (req, res) => {
  try {
    if (req.user?.role === "client") return res.status(403).json({ message: "The Dashboard is for staff" });
    const ids = Object.keys(CARDS).map(Number);
    const [cards, slim] = await Promise.all([getCards(ids), projectFigures().catch(() => null)]);
    const data = Object.fromEntries(ids.map((id) => [id, cards[id].rows]));
    const page = buildDashboard(data, slim);
    const times = ids.map((id) => cards[id].at).filter(Boolean);
    res.status(200).json({
      ...page,
      live: metabaseConfig().configured,
      period: data[414]?.find((r) => r.unit === "All units")?.period || "",
      updatedAt: times.length ? new Date(Math.min(...times)).toISOString() : null, // the OLDEST figure on the page
      stale: ids.some((id) => cards[id].stale && cards[id].ok),
      missing: ids.filter((id) => !cards[id].ok).length, // questions Metabase could not answer and we have no earlier answer for
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { getOverview };
