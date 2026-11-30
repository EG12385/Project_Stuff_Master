import express from "express";
import { z } from "zod";
import { validateRequest } from "zod-express-middleware";
import authMiddleware from "../middleware/auth-middleware.js";
import {
  getRisks,
  createRisk,
  updateRisk,
  deleteRisk,
} from "../controllers/risk.js";

const router = express.Router();

const riskBody = z.object({
  description: z.string().min(1),
  likelihood: z.enum(["Low", "Medium", "High"]).optional(),
  impact: z.enum(["Low", "Medium", "High"]).optional(),
  strategy: z
    .enum(["Avoidance", "Mitigation", "Transference", "Acceptance", "Contingency"])
    .optional(),
  phase: z.string().optional(),
  owner: z.string().optional(),
  mitigatingAction: z.string().optional(),
  notes: z.string().optional(),
  status: z.enum(["Open", "In Progress", "Mitigated", "Closed"]).optional(),
});

router.get(
  "/:projectId",
  authMiddleware,
  validateRequest({ params: z.object({ projectId: z.string() }) }),
  getRisks
);

router.post(
  "/:projectId",
  authMiddleware,
  validateRequest({
    params: z.object({ projectId: z.string() }),
    body: riskBody,
  }),
  createRisk
);

router.put(
  "/:riskId/update",
  authMiddleware,
  validateRequest({
    params: z.object({ riskId: z.string() }),
    body: riskBody.partial(),
  }),
  updateRisk
);

router.delete(
  "/:riskId",
  authMiddleware,
  validateRequest({ params: z.object({ riskId: z.string() }) }),
  deleteRisk
);

export default router;
