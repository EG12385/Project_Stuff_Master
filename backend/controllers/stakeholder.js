import Project from "../models/project.js";
import Stakeholder from "../models/stakeholder.js";
import { canManageProject, isProjectMember } from "../libs/authz.js";
import { recordActivity } from "../libs/index.js";

// Engagement strategy derived from the Power/Interest grid. Medium interest is
// treated as the "engaged" (high-interest) side, matching v1's matrix.
export const deriveStrategy = (influence, interest) => {
  const engaged = interest !== "Low";
  if (influence === "High") return engaged ? "Key Players" : "Keep Satisfied";
  return engaged ? "Keep Informed" : "Monitor";
};

// Load the stakeholder + its project, or send the right 404. Returns null if handled.
const loadStakeholderAndProject = async (stakeholderId, res) => {
  const stakeholder = await Stakeholder.findById(stakeholderId);
  if (!stakeholder) {
    res.status(404).json({ message: "Stakeholder not found" });
    return null;
  }
  const project = await Project.findById(stakeholder.project);
  if (!project) {
    res.status(404).json({ message: "Project not found" });
    return null;
  }
  return { stakeholder, project };
};

const getStakeholders = async (req, res) => {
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

    const stakeholders = await Stakeholder.find({ project: projectId }).sort({
      createdAt: -1,
    });
    res.status(200).json({
      stakeholders,
      permissions: { canManage: canManageProject(project, req.user) },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const createStakeholder = async (req, res) => {
  try {
    const { projectId } = req.params;
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }
    if (!canManageProject(project, req.user)) {
      return res
        .status(403)
        .json({ message: "Only project managers can add stakeholders" });
    }

    const stakeholder = await Stakeholder.create({
      ...req.body,
      project: projectId,
      createdBy: req.user._id,
    });

    await recordActivity(req.user._id, "updated_project", "Project", projectId, {
      description: `added stakeholder: ${stakeholder.name?.substring(0, 60)}`,
    });

    res.status(201).json(stakeholder);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const updateStakeholder = async (req, res) => {
  try {
    const { stakeholderId } = req.params;
    const loaded = await loadStakeholderAndProject(stakeholderId, res);
    if (!loaded) return;
    const { stakeholder, project } = loaded;

    // Only managers / team leads / admin tier may edit (members suggest via chat).
    if (!canManageProject(project, req.user)) {
      return res.status(403).json({
        message: "Only project managers can edit stakeholders",
      });
    }

    const fields = [
      "name",
      "role",
      "organization",
      "influence",
      "interest",
      "notes",
    ];
    for (const f of fields) {
      if (req.body[f] !== undefined) stakeholder[f] = req.body[f];
    }

    await stakeholder.save();
    res.status(200).json(stakeholder);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const deleteStakeholder = async (req, res) => {
  try {
    const { stakeholderId } = req.params;
    const loaded = await loadStakeholderAndProject(stakeholderId, res);
    if (!loaded) return;
    const { stakeholder, project } = loaded;

    if (!canManageProject(project, req.user)) {
      return res
        .status(403)
        .json({ message: "Only project managers can delete stakeholders" });
    }

    await Stakeholder.deleteOne({ _id: stakeholder._id });
    res.status(200).json({ message: "Stakeholder deleted" });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { getStakeholders, createStakeholder, updateStakeholder, deleteStakeholder };
