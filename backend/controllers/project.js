import Workspace from "../models/workspace.js";
import Project from "../models/project.js";
import Task from "../models/task.js";
import User from "../models/user.js";
import {
  isProjectMember,
  canManageProject,
  redactProjectForUser,
  effectivePermissions,
} from "../libs/authz.js";

// Progress is DERIVED from task completion, never entered manually.
const computeProgress = (tasks = []) => {
  if (!tasks.length) return 0;
  const done = tasks.filter((t) => t.status === "Complete").length;
  return Math.round((done / tasks.length) * 100);
};

// Assemble the project.members list from the form's leadership + team fields.
// Project Manager & Team Lead get the "manager" role (can add members / tasks /
// notes, per v1); selected Team Members get "contributor" (update their own
// tasks, view everything, comment). The creator is always a manager. Manager
// wins if the same user appears twice.
const buildMembers = ({ creatorId, projectManager, teamLead, memberIds }) => {
  const roleByUser = new Map();
  const assign = (id, role) => {
    if (!id) return;
    const key = id.toString();
    if (role === "manager" || !roleByUser.has(key)) roleByUser.set(key, role);
  };
  assign(creatorId, "manager");
  assign(projectManager, "manager");
  assign(teamLead, "manager");
  (memberIds || []).forEach((id) => assign(id, "contributor"));
  return [...roleByUser].map(([user, role]) => ({ user, role }));
};

// Everyone on a project should also be a workspace member so they can load
// the portfolio dashboard and view the workspace (v1: team members "view
// everything else"). Adds any missing users as plain workspace members.
const ensureWorkspaceMembers = async (workspace, userIds) => {
  const existing = new Set(workspace.members.map((m) => m.user.toString()));
  let changed = false;
  for (const id of userIds) {
    if (id && !existing.has(id.toString())) {
      workspace.members.push({ user: id, role: "member", joinedAt: new Date() });
      existing.add(id.toString());
      changed = true;
    }
  }
  if (changed) await workspace.save();
};

const displayName = async (userId) => {
  if (!userId) return undefined;
  const u = await User.findById(userId).select("name");
  return u?.name;
};

const createProject = async (req, res) => {
  try {
    const { workspaceId } = req.params;
    const {
      title,
      classification,
      sponsor,
      projectManager,
      teamLead,
      memberIds,
      startDate,
      dueDate,
    } = req.body;

    const workspace = await Workspace.findById(workspaceId);

    if (!workspace) {
      return res.status(404).json({ message: "Workspace not found" });
    }

    const members = buildMembers({
      creatorId: req.user._id,
      projectManager,
      teamLead,
      memberIds,
    });

    const newProject = await Project.create({
      title,
      classification,
      sponsor,
      // Stored as display names (works for both form-created and
      // Sheets-imported projects, which reference people by name).
      projectManager: await displayName(projectManager),
      teamLead: await displayName(teamLead),
      status: "New",
      startDate,
      dueDate,
      progress: 0,
      workspace: workspaceId,
      members,
      createdBy: req.user._id,
    });

    workspace.projects.push(newProject._id);
    await workspace.save();
    await ensureWorkspaceMembers(workspace, members.map((m) => m.user));

    return res.status(201).json(newProject);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const updateProject = async (req, res) => {
  try {
    const { projectId } = req.params;
    const {
      title,
      classification,
      sponsor,
      projectManager,
      teamLead,
      memberIds,
      status,
      startDate,
      dueDate,
    } = req.body;

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    // Only overwrite fields that were actually provided, so an edit that
    // leaves (e.g.) leadership untouched preserves the existing value —
    // important for Sheets-imported projects whose PM/Lead can't be
    // pre-selected in the dropdown.
    if (title !== undefined) project.title = title;
    if (classification !== undefined) project.classification = classification;
    if (sponsor !== undefined) project.sponsor = sponsor;
    if (status !== undefined) project.status = status;
    if (startDate !== undefined) project.startDate = startDate;
    if (dueDate !== undefined) project.dueDate = dueDate;
    if (projectManager !== undefined)
      project.projectManager = await displayName(projectManager);
    if (teamLead !== undefined)
      project.teamLead = await displayName(teamLead);

    // Leadership/members are re-derived only when the client sends any of the
    // three; otherwise the existing member list is left intact.
    if (
      projectManager !== undefined ||
      teamLead !== undefined ||
      memberIds !== undefined
    ) {
      project.members = buildMembers({
        creatorId: project.createdBy,
        projectManager,
        teamLead,
        memberIds,
      });
      const workspace = await Workspace.findById(project.workspace);
      if (workspace) {
        await ensureWorkspaceMembers(
          workspace,
          project.members.map((m) => m.user)
        );
      }
    }

    await project.save();
    return res.status(200).json(project);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const deleteProject = async (req, res) => {
  try {
    const { projectId } = req.params;

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    // Remove the project's tasks, detach it from its workspace, then delete it.
    await Task.deleteMany({ project: projectId });
    await Workspace.updateOne(
      { _id: project.workspace },
      { $pull: { projects: project._id } }
    );
    await Project.deleteOne({ _id: projectId });

    return res.status(200).json({ message: "Project deleted" });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

// Objectives + goals are editable by project managers (PM/Lead) and admins —
// project-scoped, so gated by canManageProject inside the handler rather than
// the admin-only requireRole on the full updateProject route.
const updateObjectives = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { objective, goals } = req.body;

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    if (!canManageProject(project, req.user)) {
      return res.status(403).json({
        message: "Only project managers can edit objectives",
      });
    }

    if (objective !== undefined) project.objective = objective;
    if (goals !== undefined) project.goals = goals;
    await project.save();

    res.status(200).json(project);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const getProjectDetails = async (req, res) => {
  try {
    const { projectId } = req.params;

    const project = await Project.findById(projectId);

    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    if (!isProjectMember(project, req.user)) {
      return res.status(403).json({
        message: "You are not a member of this project",
      });
    }

    res.status(200).json(redactProjectForUser(project, req.user));
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const getProjectTasks = async (req, res) => {
  try {
    const { projectId } = req.params;
    const project = await Project.findById(projectId).populate("members.user");

    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    if (!isProjectMember(project, req.user)) {
      return res.status(403).json({
        message: "You are not a member of this project",
      });
    }

    const tasks = await Task.find({
      project: projectId,
      isArchived: false,
    })
      .populate("assignees", "name profilePicture")
      .sort({ createdAt: -1 });

    res.status(200).json({
      project: redactProjectForUser(project, req.user),
      tasks,
      permissions: effectivePermissions(project, req.user),
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export {
  createProject,
  updateProject,
  updateObjectives,
  deleteProject,
  getProjectDetails,
  getProjectTasks,
  computeProgress,
};
