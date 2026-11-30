import express from "express";
import { z } from "zod";
import { validateRequest } from "zod-express-middleware";
import authMiddleware from "../middleware/auth-middleware.js";
import {
  getStakeholders,
  createStakeholder,
  updateStakeholder,
  deleteStakeholder,
} from "../controllers/stakeholder.js";

const router = express.Router();

const stakeholderBody = z.object({
  name: z.string().min(1),
  role: z.string().optional(),
  organization: z.string().optional(),
  influence: z.enum(["Low", "High"]).optional(),
  interest: z.enum(["Low", "Medium", "High"]).optional(),
  notes: z.string().optional(),
});

router.get(
  "/:projectId",
  authMiddleware,
  validateRequest({ params: z.object({ projectId: z.string() }) }),
  getStakeholders
);

router.post(
  "/:projectId",
  authMiddleware,
  validateRequest({
    params: z.object({ projectId: z.string() }),
    body: stakeholderBody,
  }),
  createStakeholder
);

router.put(
  "/:stakeholderId/update",
  authMiddleware,
  validateRequest({
    params: z.object({ stakeholderId: z.string() }),
    body: stakeholderBody.partial(),
  }),
  updateStakeholder
);

router.delete(
  "/:stakeholderId",
  authMiddleware,
  validateRequest({ params: z.object({ stakeholderId: z.string() }) }),
  deleteStakeholder
);

export default router;
