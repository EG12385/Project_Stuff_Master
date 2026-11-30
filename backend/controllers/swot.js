import Project from "../models/project.js";
import Swot from "../models/swot.js";
import { canManageProject, isProjectMember } from "../libs/authz.js";
import { recordActivity } from "../libs/index.js";

const EMPTY = { strengths: [], weaknesses: [], opportunities: [], threats: [] };

const getSwot = async (req, res) => {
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

    const swot = (await Swot.findOne({ project: projectId })) || EMPTY;
    res.status(200).json({
      swot,
      permissions: { canManage: canManageProject(project, req.user) },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const updateSwot = async (req, res) => {
  try {
    const { projectId } = req.params;
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }
    if (!canManageProject(project, req.user)) {
      return res
        .status(403)
        .json({ message: "Only project managers can edit the SWOT" });
    }

    const clean = (arr) =>
      Array.isArray(arr) ? arr.map((s) => String(s).trim()).filter(Boolean) : [];

    const swot = await Swot.findOneAndUpdate(
      { project: projectId },
      {
        project: projectId,
        strengths: clean(req.body.strengths),
        weaknesses: clean(req.body.weaknesses),
        opportunities: clean(req.body.opportunities),
        threats: clean(req.body.threats),
        updatedBy: req.user._id,
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    await recordActivity(req.user._id, "updated_project", "Project", projectId, {
      description: "updated SWOT analysis",
    });

    res.status(200).json(swot);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { getSwot, updateSwot };
