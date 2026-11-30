import Project from "../models/project.js";
import ProjectMessage from "../models/project-message.js";
import { canManageProject, isProjectMember } from "../libs/authz.js";

const getMessages = async (req, res) => {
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

    const messages = await ProjectMessage.find({ project: projectId })
      .populate("sender", "name")
      .sort({ createdAt: 1 });
    res.status(200).json({
      messages,
      permissions: { canManage: canManageProject(project, req.user) },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const createMessage = async (req, res) => {
  try {
    const { projectId } = req.params;
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }
    // Any project member may post to the chat.
    if (!isProjectMember(project, req.user)) {
      return res
        .status(403)
        .json({ message: "You are not a member of this project" });
    }

    const message = await ProjectMessage.create({
      project: projectId,
      sender: req.user._id,
      text: req.body.text,
      category: req.body.category || "General",
    });
    await message.populate("sender", "name");

    res.status(201).json(message);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const deleteMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const message = await ProjectMessage.findById(messageId);
    if (!message) {
      return res.status(404).json({ message: "Message not found" });
    }
    const project = await Project.findById(message.project);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    // The author may delete their own message; managers/leads/admin any.
    const isAuthor =
      message.sender && message.sender.toString() === req.user._id.toString();
    if (!isAuthor && !canManageProject(project, req.user)) {
      return res.status(403).json({
        message: "Only the author or a project manager can delete this message",
      });
    }

    await ProjectMessage.deleteOne({ _id: message._id });
    res.status(200).json({ message: "Message deleted" });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { getMessages, createMessage, deleteMessage };
