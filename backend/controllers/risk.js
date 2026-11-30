import Project from "../models/project.js";
import Risk from "../models/risk.js";
import { canManageProject, isProjectMember } from "../libs/authz.js";
import { recordActivity } from "../libs/index.js";

const LEVEL = { Low: 1, Medium: 2, High: 3 };

// Severity is derived server-side from likelihood × impact (never trusted from
// the client) — mirrors v1's 3×3 matrix.
export const deriveSeverity = (likelihood, impact) => {
  const score = (LEVEL[likelihood] || 2) * (LEVEL[impact] || 2);
  if (score >= 9) return "Critical";
  if (score >= 5) return "High";
  if (score >= 3) return "Medium";
  return "Low";
};

// Load the risk + its project, or send the right 404. Returns null if handled.
const loadRiskAndProject = async (riskId, res) => {
  const risk = await Risk.findById(riskId);
  if (!risk) {
    res.status(404).json({ message: "Risk not found" });
    return null;
  }
  const project = await Project.findById(risk.project);
  if (!project) {
    res.status(404).json({ message: "Project not found" });
    return null;
  }
  return { risk, project };
};

const getRisks = async (req, res) => {
  try {
    const { projectId } = req.params;
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }
    if (!isProjectMember(project, req.user)) {
      return res
        .status(403)
        .json({ message: "You are not a member of this project" });
    }

    const risks = await Risk.find({ project: projectId })
      .populate("owner", "name")
      .sort({ createdAt: -1 });
    res.status(200).json({
      risks,
      permissions: { canManage: canManageProject(project, req.user) },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const createRisk = async (req, res) => {
  try {
    const { projectId } = req.params;
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }
    if (!canManageProject(project, req.user)) {
      return res
        .status(403)
        .json({ message: "Only project managers can add risks" });
    }

    const { likelihood, impact } = req.body;
    const payload = { ...req.body };
    // "Unassigned" arrives as "" from the client — drop it so Mongoose doesn't
    // try to cast an empty string to an ObjectId (which 500s).
    if (!payload.owner) delete payload.owner;
    const risk = await Risk.create({
      ...payload,
      project: projectId,
      severity: deriveSeverity(likelihood, impact),
      createdBy: req.user._id,
    });

    await recordActivity(req.user._id, "created_task", "Project", projectId, {
      description: `raised risk: ${risk.description?.substring(0, 60)}`,
    });

    res.status(201).json(risk);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const updateRisk = async (req, res) => {
  try {
    const { riskId } = req.params;
    const loaded = await loadRiskAndProject(riskId, res);
    if (!loaded) return;
    const { risk, project } = loaded;

    const isManager = canManageProject(project, req.user);
    const isOwner =
      risk.owner && risk.owner.toString() === req.user._id.toString();

    if (!isManager && !isOwner) {
      return res.status(403).json({
        message: "Only project managers or the risk owner can edit this risk",
      });
    }

    if (isManager) {
      // Full edit.
      const fields = [
        "description",
        "likelihood",
        "impact",
        "strategy",
        "phase",
        "owner",
        "mitigatingAction",
        "notes",
        "status",
      ];
      for (const f of fields) {
        if (req.body[f] !== undefined) risk[f] = req.body[f];
      }
      // "" means "unassigned" — store null, never an un-castable empty string.
      if (req.body.owner !== undefined) risk.owner = req.body.owner || null;
      // Keep severity in sync with the (possibly updated) L × I.
      risk.severity = deriveSeverity(risk.likelihood, risk.impact);
    } else {
      // Owner (non-manager): may only update notes + status on their own risk.
      if (req.body.notes !== undefined) risk.notes = req.body.notes;
      if (req.body.status !== undefined) risk.status = req.body.status;
    }

    await risk.save();
    await risk.populate("owner", "name");

    res.status(200).json(risk);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const deleteRisk = async (req, res) => {
  try {
    const { riskId } = req.params;
    const loaded = await loadRiskAndProject(riskId, res);
    if (!loaded) return;
    const { risk, project } = loaded;

    if (!canManageProject(project, req.user)) {
      return res
        .status(403)
        .json({ message: "Only project managers can delete risks" });
    }

    await Risk.deleteOne({ _id: risk._id });
    res.status(200).json({ message: "Risk deleted" });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { getRisks, createRisk, updateRisk, deleteRisk };
