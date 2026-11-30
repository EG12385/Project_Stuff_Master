import express from "express";
import authMiddleware from "../middleware/auth-middleware.js";
import { requireRole } from "../middleware/role-middleware.js";
import { validateRequest } from "zod-express-middleware";
import { projectSchema, projectUpdateSchema } from "../libs/validate-schema.js";
import { z } from "zod";
import {
  createProject,
  updateProject,
  updateObjectives,
  deleteProject,
  getProjectDetails,
  getProjectTasks,
} from "../controllers/project.js";

const router = express.Router();

router.post(
  "/:workspaceId/create-project",
  authMiddleware,
  requireRole("superadmin"),
  validateRequest({
    params: z.object({ workspaceId: z.string() }),
    body: projectSchema,
  }),
  createProject
);

router.put(
  "/:projectId",
  authMiddleware,
  requireRole("superadmin", "admin"),
  validateRequest({
    params: z.object({ projectId: z.string() }),
    body: projectUpdateSchema,
  }),
  updateProject
);

// Objectives — project-manager editable (authz enforced inside the handler).
router.put(
  "/:projectId/objectives",
  authMiddleware,
  validateRequest({
    params: z.object({ projectId: z.string() }),
    body: z.object({
      objective: z.string().optional(),
      goals: z.array(z.string()).optional(),
    }),
  }),
  updateObjectives
);

router.delete(
  "/:projectId",
  authMiddleware,
  requireRole("superadmin"),
  validateRequest({ params: z.object({ projectId: z.string() }) }),
  deleteProject
);

router.get(
  "/:projectId",
  authMiddleware,
  validateRequest({
    params: z.object({ projectId: z.string() }),
  }),
  getProjectDetails
);

router.get(
  "/:projectId/tasks",
  authMiddleware,
  validateRequest({ params: z.object({ projectId: z.string() }) }),
  getProjectTasks
);

export default router;
