import Project from "../models/project.js";
import Task from "../models/task.js";
import ActivityLog from "../models/activity.js";
import { isProjectMember } from "../libs/authz.js";

// Aggregated activity for a project: project-level events plus events on any of
// its tasks, newest first. Member-gated like the rest of the workspace.
const getProjectActivity = async (req, res) => {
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

    const taskIds = (await Task.find({ project: projectId }).select("_id")).map(
      (t) => t._id
    );

    const activities = await ActivityLog.find({
      $or: [
        { resourceType: "Project", resourceId: projectId },
        { resourceType: "Task", resourceId: { $in: taskIds } },
      ],
    })
      .populate("user", "name")
      .sort({ createdAt: -1 })
      .limit(100);

    res.status(200).json({ activities });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { getProjectActivity };
