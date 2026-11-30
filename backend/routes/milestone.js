import express from "express";
import { z } from "zod";
import { validateRequest } from "zod-express-middleware";
import authMiddleware from "../middleware/auth-middleware.js";
import {
  getMilestones,
  createMilestone,
  updateMilestone,
  deleteMilestone,
} from "../controllers/milestone.js";

const router = express.Router();

const milestoneBody = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  targetDate: z.string().optional(),
  achieved: z.boolean().optional(),
});

router.get(
  "/:projectId",
  authMiddleware,
  validateRequest({ params: z.object({ projectId: z.string() }) }),
  getMilestones
);

router.post(
  "/:projectId",
  authMiddleware,
  validateRequest({
    params: z.object({ projectId: z.string() }),
    body: milestoneBody,
  }),
  createMilestone
);

router.put(
  "/:milestoneId/update",
  authMiddleware,
  validateRequest({
    params: z.object({ milestoneId: z.string() }),
    body: milestoneBody.partial(),
  }),
  updateMilestone
);

router.delete(
  "/:milestoneId",
  authMiddleware,
  validateRequest({ params: z.object({ milestoneId: z.string() }) }),
  deleteMilestone
);

export default router;
