import Project from "../models/project.js";
import Milestone from "../models/milestone.js";
import { canManageProject, isProjectMember } from "../libs/authz.js";
import { recordActivity } from "../libs/index.js";

// Load the milestone + its project, or send the right 404. Returns null if handled.
const loadMilestoneAndProject = async (milestoneId, res) => {
  const milestone = await Milestone.findById(milestoneId);
  if (!milestone) {
    res.status(404).json({ message: "Milestone not found" });
    return null;
  }
  const project = await Project.findById(milestone.project);
  if (!project) {
    res.status(404).json({ message: "Project not found" });
    return null;
  }
  return { milestone, project };
};

const getMilestones = async (req, res) => {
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

    // Dated milestones first (soonest target), then undated, then newest.
    const milestones = await Milestone.find({ project: projectId }).sort({
      targetDate: 1,
      createdAt: 1,
    });
    res.status(200).json({
      milestones,
      permissions: { canManage: canManageProject(project, req.user) },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const createMilestone = async (req, res) => {
  try {
    const { projectId } = req.params;
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }
    if (!canManageProject(project, req.user)) {
      return res
        .status(403)
        .json({ message: "Only project managers can add milestones" });
    }

    const milestone = await Milestone.create({
      ...req.body,
      project: projectId,
      achievedAt: req.body.achieved ? new Date() : undefined,
      createdBy: req.user._id,
    });

    await recordActivity(req.user._id, "updated_project", "Project", projectId, {
      description: `added milestone: ${milestone.title?.substring(0, 60)}`,
    });

    res.status(201).json(milestone);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const updateMilestone = async (req, res) => {
  try {
    const { milestoneId } = req.params;
    const loaded = await loadMilestoneAndProject(milestoneId, res);
    if (!loaded) return;
    const { milestone, project } = loaded;

    if (!canManageProject(project, req.user)) {
      return res
        .status(403)
        .json({ message: "Only project managers can edit milestones" });
    }

    const fields = ["title", "description", "targetDate", "achieved"];
    for (const f of fields) {
      if (req.body[f] !== undefined) milestone[f] = req.body[f];
    }
    // Stamp/clear the achieved timestamp when the flag flips.
    if (req.body.achieved !== undefined) {
      milestone.achievedAt = req.body.achieved ? new Date() : undefined;
    }

    await milestone.save();
    res.status(200).json(milestone);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const deleteMilestone = async (req, res) => {
  try {
    const { milestoneId } = req.params;
    const loaded = await loadMilestoneAndProject(milestoneId, res);
    if (!loaded) return;
    const { milestone, project } = loaded;

    if (!canManageProject(project, req.user)) {
      return res
        .status(403)
        .json({ message: "Only project managers can delete milestones" });
    }

    await Milestone.deleteOne({ _id: milestone._id });
    res.status(200).json({ message: "Milestone deleted" });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { getMilestones, createMilestone, updateMilestone, deleteMilestone };
