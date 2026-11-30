import express from "express";
import { z } from "zod";
import { validateRequest } from "zod-express-middleware";
import authMiddleware from "../middleware/auth-middleware.js";
import { getSwot, updateSwot } from "../controllers/swot.js";

const router = express.Router();

router.get(
  "/:projectId",
  authMiddleware,
  validateRequest({ params: z.object({ projectId: z.string() }) }),
  getSwot
);

router.put(
  "/:projectId",
  authMiddleware,
  validateRequest({
    params: z.object({ projectId: z.string() }),
    body: z.object({
      strengths: z.array(z.string()).optional(),
      weaknesses: z.array(z.string()).optional(),
      opportunities: z.array(z.string()).optional(),
      threats: z.array(z.string()).optional(),
    }),
  }),
  updateSwot
);

export default router;
