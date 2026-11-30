import Project from "../models/project.js";
import Resource from "../models/resource.js";
import { canManageProject, isProjectMember } from "../libs/authz.js";
import { recordActivity } from "../libs/index.js";

// Load the resource + its project, or send the right 404. Returns null if handled.
const loadResourceAndProject = async (resourceId, res) => {
  const resource = await Resource.findById(resourceId);
  if (!resource) {
    res.status(404).json({ message: "Resource not found" });
    return null;
  }
  const project = await Project.findById(resource.project);
  if (!project) {
    res.status(404).json({ message: "Project not found" });
    return null;
  }
  return { resource, project };
};

const getResources = async (req, res) => {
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

    const resources = await Resource.find({ project: projectId })
      .populate("uploadedBy", "name")
      .sort({ createdAt: -1 });
    res.status(200).json({
      resources,
      // canManage → may delete ANY resource; every member may still delete
      // their OWN (checked per-row on the client via uploadedBy).
      permissions: { canManage: canManageProject(project, req.user) },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Files are stored as base64 in Mongo — keep originals under ~10MB so the
// base64 blob stays safely below the 16MB BSON document limit.
const MAX_FILE_BYTES = 10 * 1024 * 1024;

const createResource = async (req, res) => {
  try {
    const { projectId } = req.params;
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }
    // Any project member may upload a resource (unlike risks/stakeholders).
    if (!isProjectMember(project, req.user)) {
      return res
        .status(403)
        .json({ message: "You are not a member of this project" });
    }

    if (req.body.fileData && (req.body.fileSize || 0) > MAX_FILE_BYTES) {
      return res
        .status(413)
        .json({ message: "File too large (max 10MB)" });
    }

    const resource = await Resource.create({
      ...req.body,
      project: projectId,
      uploadedBy: req.user._id,
    });
    // Never echo the base64 blob back to the client on create.
    const created = resource.toObject();
    delete created.fileData;
    await Resource.populate(created, { path: "uploadedBy", select: "name" });

    await recordActivity(req.user._id, "updated_project", "Project", projectId, {
      description: `uploaded resource: ${resource.title?.substring(0, 60)}`,
    });

    res.status(201).json(created);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Serve an uploaded file's bytes on demand (kept out of list queries via
// select:false). Auth + membership gated like the list.
const getResourceFile = async (req, res) => {
  try {
    const { resourceId } = req.params;
    const resource = await Resource.findById(resourceId).select("+fileData");
    if (!resource) {
      return res.status(404).json({ message: "Resource not found" });
    }
    const project = await Project.findById(resource.project);
    if (!project || !isProjectMember(project, req.user)) {
      return res
        .status(403)
        .json({ message: "You are not a member of this project" });
    }
    if (!resource.fileData) {
      return res.status(404).json({ message: "No file on this resource" });
    }
    res.status(200).json({
      fileName: resource.fileName,
      fileType: resource.fileType,
      fileData: resource.fileData,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const deleteResource = async (req, res) => {
  try {
    const { resourceId } = req.params;
    const loaded = await loadResourceAndProject(resourceId, res);
    if (!loaded) return;
    const { resource, project } = loaded;

    // Managers/leads/admin may delete any resource; a plain member may delete
    // only the resource they uploaded themselves.
    const isManager = canManageProject(project, req.user);
    const isUploader =
      resource.uploadedBy &&
      resource.uploadedBy.toString() === req.user._id.toString();

    if (!isManager && !isUploader) {
      return res.status(403).json({
        message:
          "Only project managers or the member who uploaded it can delete this resource",
      });
    }

    await Resource.deleteOne({ _id: resource._id });
    res.status(200).json({ message: "Resource deleted" });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { getResources, createResource, getResourceFile, deleteResource };
