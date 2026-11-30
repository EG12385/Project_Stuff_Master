import { recordActivity } from "../libs/index.js";
import ActivityLog from "../models/activity.js";
import Comment from "../models/comment.js";
import Project from "../models/project.js";
import Task from "../models/task.js";
import {
  canComment,
  canManageProject,
  canModifyTask,
  isProjectMember,
} from "../libs/authz.js";

// Load a task + its project, or send the right 404. Returns null if handled.
const loadTaskAndProject = async (taskId, res) => {
  const task = await Task.findById(taskId);
  if (!task) {
    res.status(404).json({ message: "Task not found" });
    return null;
  }
  const project = await Project.findById(task.project);
  if (!project) {
    res.status(404).json({ message: "Project not found" });
    return null;
  }
  return { task, project };
};

const createTask = async (req, res) => {
  try {
    const { projectId } = req.params;
    const {
      title,
      description,
      status,
      priority,
      dueDate,
      startDate,
      assignees,
      phase,
    } = req.body;

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    // Only project managers (PM/Lead) or admins may create tasks.
    if (!canManageProject(project, req.user)) {
      return res.status(403).json({
        message: "Only project managers can create tasks",
      });
    }

    const newTask = await Task.create({
      title,
      description,
      status,
      priority,
      phase,
      startDate,
      dueDate,
      assignees,
      project: projectId,
      createdBy: req.user._id,
    });

    project.tasks.push(newTask._id);
    await project.save();

    await recordActivity(req.user._id, "created_task", "Task", newTask._id, {
      description: `created task ${title}`,
    });

    res.status(201).json(newTask);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const getTaskById = async (req, res) => {
  try {
    const { taskId } = req.params;

    const task = await Task.findById(taskId)
      .populate("assignees", "name profilePicture")
      .populate("watchers", "name profilePicture");

    if (!task) {
      return res.status(404).json({ message: "Task not found" });
    }

    const project = await Project.findById(task.project).populate(
      "members.user",
      "name profilePicture"
    );

    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    if (!isProjectMember(project, req.user)) {
      return res.status(403).json({
        message: "You are not a member of this project",
      });
    }

    res.status(200).json({ task, project });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const updateTaskTitle = async (req, res) => {
  try {
    const { taskId } = req.params;
    const { title } = req.body;

    const loaded = await loadTaskAndProject(taskId, res);
    if (!loaded) return;
    const { task, project } = loaded;

    if (!canModifyTask(task, project, req.user)) {
      return res.status(403).json({ message: "You cannot modify this task" });
    }

    const oldTitle = task.title;
    task.title = title;
    await task.save();

    await recordActivity(req.user._id, "updated_task", "Task", taskId, {
      description: `updated task title from ${oldTitle} to ${title}`,
    });

    res.status(200).json(task);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const updateTaskDescription = async (req, res) => {
  try {
    const { taskId } = req.params;
    const { description } = req.body;

    const loaded = await loadTaskAndProject(taskId, res);
    if (!loaded) return;
    const { task, project } = loaded;

    if (!canModifyTask(task, project, req.user)) {
      return res.status(403).json({ message: "You cannot modify this task" });
    }

    const oldDescription =
      (task.description || "").substring(0, 50) +
      ((task.description || "").length > 50 ? "..." : "");
    const newDescription =
      description.substring(0, 50) + (description.length > 50 ? "..." : "");

    task.description = description;
    await task.save();

    await recordActivity(req.user._id, "updated_task", "Task", taskId, {
      description: `updated task description from ${oldDescription} to ${newDescription}`,
    });

    res.status(200).json(task);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const updateTaskStatus = async (req, res) => {
  try {
    const { taskId } = req.params;
    const { status } = req.body;

    const loaded = await loadTaskAndProject(taskId, res);
    if (!loaded) return;
    const { task, project } = loaded;

    if (!canModifyTask(task, project, req.user)) {
      return res.status(403).json({ message: "You cannot modify this task" });
    }

    const oldStatus = task.status;
    task.status = status;
    await task.save();

    await recordActivity(req.user._id, "updated_task", "Task", taskId, {
      description: `updated task status from ${oldStatus} to ${status}`,
    });

    res.status(200).json(task);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

// Moving a task between lifecycle phases (drives the Phase Progression Matrix).
const updateTaskPhase = async (req, res) => {
  try {
    const { taskId } = req.params;
    const { phase } = req.body;

    const loaded = await loadTaskAndProject(taskId, res);
    if (!loaded) return;
    const { task, project } = loaded;

    if (!canModifyTask(task, project, req.user)) {
      return res.status(403).json({ message: "You cannot modify this task" });
    }

    const oldPhase = task.phase || "unset";
    task.phase = phase;
    await task.save();

    await recordActivity(req.user._id, "updated_task", "Task", taskId, {
      description: `moved task from ${oldPhase} to ${phase}`,
    });

    res.status(200).json(task);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const updateTaskDates = async (req, res) => {
  try {
    const { taskId } = req.params;
    const { startDate, dueDate } = req.body;

    const loaded = await loadTaskAndProject(taskId, res);
    if (!loaded) return;
    const { task, project } = loaded;

    if (!canModifyTask(task, project, req.user)) {
      return res.status(403).json({ message: "You cannot modify this task" });
    }

    if (startDate !== undefined) task.startDate = startDate || undefined;
    if (dueDate !== undefined) task.dueDate = dueDate || undefined;
    await task.save();

    await recordActivity(req.user._id, "updated_task", "Task", taskId, {
      description: `updated task dates`,
    });

    res.status(200).json(task);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const updateTaskDependencies = async (req, res) => {
  try {
    const { taskId } = req.params;
    const { dependencies } = req.body;

    const loaded = await loadTaskAndProject(taskId, res);
    if (!loaded) return;
    const { task, project } = loaded;

    // Dependencies are a planning decision — managers/leads/admin only.
    if (!canManageProject(project, req.user)) {
      return res.status(403).json({
        message: "Only project managers can change task dependencies",
      });
    }

    // Never let a task depend on itself.
    task.dependencies = (dependencies || []).filter(
      (id) => id.toString() !== taskId.toString()
    );
    await task.save();

    await recordActivity(req.user._id, "updated_task", "Task", taskId, {
      description: `updated task dependencies`,
    });

    res.status(200).json(task);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const updateTaskAssignees = async (req, res) => {
  try {
    const { taskId } = req.params;
    const { assignees } = req.body;

    const loaded = await loadTaskAndProject(taskId, res);
    if (!loaded) return;
    const { task, project } = loaded;

    // Reassignment is a manager/admin decision, not an assignee's.
    if (!canManageProject(project, req.user)) {
      return res.status(403).json({
        message: "Only project managers can change assignees",
      });
    }

    const oldAssignees = task.assignees;
    task.assignees = assignees;
    await task.save();

    await recordActivity(req.user._id, "updated_task", "Task", taskId, {
      description: `updated task assignees from ${oldAssignees.length} to ${assignees.length}`,
    });

    res.status(200).json(task);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const updateTaskPriority = async (req, res) => {
  try {
    const { taskId } = req.params;
    const { priority } = req.body;

    const loaded = await loadTaskAndProject(taskId, res);
    if (!loaded) return;
    const { task, project } = loaded;

    // Priority is a manager/admin decision.
    if (!canManageProject(project, req.user)) {
      return res.status(403).json({
        message: "Only project managers can change priority",
      });
    }

    const oldPriority = task.priority;
    task.priority = priority;
    await task.save();

    await recordActivity(req.user._id, "updated_task", "Task", taskId, {
      description: `updated task priority from ${oldPriority} to ${priority}`,
    });

    res.status(200).json(task);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const addSubTask = async (req, res) => {
  try {
    const { taskId } = req.params;
    const { title } = req.body;

    const loaded = await loadTaskAndProject(taskId, res);
    if (!loaded) return;
    const { task, project } = loaded;

    if (!canModifyTask(task, project, req.user)) {
      return res.status(403).json({ message: "You cannot modify this task" });
    }

    task.subtasks.push({ title, completed: false });
    await task.save();

    await recordActivity(req.user._id, "created_subtask", "Task", taskId, {
      description: `created subtask ${title}`,
    });

    res.status(201).json(task);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const updateSubTask = async (req, res) => {
  try {
    const { taskId, subTaskId } = req.params;
    const { completed } = req.body;

    const loaded = await loadTaskAndProject(taskId, res);
    if (!loaded) return;
    const { task, project } = loaded;

    if (!canModifyTask(task, project, req.user)) {
      return res.status(403).json({ message: "You cannot modify this task" });
    }

    const subTask = task.subtasks.find(
      (s) => s._id.toString() === subTaskId
    );

    if (!subTask) {
      return res.status(404).json({ message: "Subtask not found" });
    }

    subTask.completed = completed;
    await task.save();

    await recordActivity(req.user._id, "updated_subtask", "Task", taskId, {
      description: `updated subtask ${subTask.title}`,
    });

    res.status(200).json(task);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const deleteSubTask = async (req, res) => {
  try {
    const { taskId, subTaskId } = req.params;

    const loaded = await loadTaskAndProject(taskId, res);
    if (!loaded) return;
    const { task, project } = loaded;

    if (!canModifyTask(task, project, req.user)) {
      return res.status(403).json({ message: "You cannot modify this task" });
    }

    const subTask = task.subtasks.find(
      (s) => s._id.toString() === subTaskId
    );

    if (!subTask) {
      return res.status(404).json({ message: "Subtask not found" });
    }

    const title = subTask.title;
    task.subtasks.pull({ _id: subTaskId });
    await task.save();

    await recordActivity(req.user._id, "updated_subtask", "Task", taskId, {
      description: `removed subtask ${title}`,
    });

    res.status(200).json(task);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const getActivityByResourceId = async (req, res) => {
  try {
    const { resourceId } = req.params;

    const activity = await ActivityLog.find({ resourceId })
      .populate("user", "name profilePicture")
      .sort({ createdAt: -1 });

    res.status(200).json(activity);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const getCommentsByTaskId = async (req, res) => {
  try {
    const { taskId } = req.params;

    const comments = await Comment.find({ task: taskId })
      .populate("author", "name profilePicture")
      .sort({ createdAt: -1 });

    res.status(200).json(comments);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const addComment = async (req, res) => {
  try {
    const { taskId } = req.params;
    const { text } = req.body;

    const loaded = await loadTaskAndProject(taskId, res);
    if (!loaded) return;
    const { task, project } = loaded;

    if (!canComment(task, project, req.user)) {
      return res.status(403).json({
        message: "You cannot comment on this task",
      });
    }

    const newComment = await Comment.create({
      text,
      task: taskId,
      author: req.user._id,
    });

    task.comments.push(newComment._id);
    await task.save();

    await recordActivity(req.user._id, "added_comment", "Task", taskId, {
      description: `added comment ${
        text.substring(0, 50) + (text.length > 50 ? "..." : "")
      }`,
    });

    res.status(201).json(newComment);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

// Watching is a personal follow action — any project member (or admin) may.
const watchTask = async (req, res) => {
  try {
    const { taskId } = req.params;

    const loaded = await loadTaskAndProject(taskId, res);
    if (!loaded) return;
    const { task, project } = loaded;

    if (!isProjectMember(project, req.user)) {
      return res.status(403).json({
        message: "You are not a member of this project",
      });
    }

    const isWatching = task.watchers.includes(req.user._id);

    if (!isWatching) {
      task.watchers.push(req.user._id);
    } else {
      task.watchers = task.watchers.filter(
        (watcher) => watcher.toString() !== req.user._id.toString()
      );
    }

    await task.save();

    await recordActivity(req.user._id, "updated_task", "Task", taskId, {
      description: `${
        isWatching ? "stopped watching" : "started watching"
      } task ${task.title}`,
    });

    res.status(200).json(task);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

// Archiving changes task state — modify rights required.
const achievedTask = async (req, res) => {
  try {
    const { taskId } = req.params;

    const loaded = await loadTaskAndProject(taskId, res);
    if (!loaded) return;
    const { task, project } = loaded;

    if (!canModifyTask(task, project, req.user)) {
      return res.status(403).json({ message: "You cannot modify this task" });
    }

    const isAchieved = task.isArchived;
    task.isArchived = !isAchieved;
    await task.save();

    await recordActivity(req.user._id, "updated_task", "Task", taskId, {
      description: `${isAchieved ? "unachieved" : "achieved"} task ${task.title}`,
    });

    res.status(200).json(task);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

// Delete a task (manager/admin only). Also detaches it from its project.
const deleteTask = async (req, res) => {
  try {
    const { taskId } = req.params;

    const loaded = await loadTaskAndProject(taskId, res);
    if (!loaded) return;
    const { task, project } = loaded;

    if (!canManageProject(project, req.user)) {
      return res.status(403).json({
        message: "Only project managers can delete tasks",
      });
    }

    await Comment.deleteMany({ task: taskId });
    await Project.updateOne(
      { _id: project._id },
      { $pull: { tasks: task._id } }
    );
    await Task.deleteOne({ _id: taskId });

    await recordActivity(req.user._id, "updated_task", "Task", taskId, {
      description: `deleted task ${task.title}`,
    });

    res.status(200).json({ message: "Task deleted" });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const getMyTasks = async (req, res) => {
  try {
    const tasks = await Task.find({ assignees: { $in: [req.user._id] } })
      .populate("project", "title workspace")
      .sort({ createdAt: -1 });

    res.status(200).json(tasks);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export {
  createTask,
  getTaskById,
  updateTaskTitle,
  updateTaskDescription,
  updateTaskStatus,
  updateTaskPhase,
  updateTaskDates,
  updateTaskDependencies,
  updateTaskAssignees,
  updateTaskPriority,
  addSubTask,
  updateSubTask,
  deleteSubTask,
  getActivityByResourceId,
  getCommentsByTaskId,
  addComment,
  watchTask,
  achievedTask,
  deleteTask,
  getMyTasks,
};
