import express from "express";
import { z } from "zod";
import { validateRequest } from "zod-express-middleware";
import authMiddleware from "../middleware/auth-middleware.js";
import { getKpis, updateKpi } from "../controllers/kpi.js";

const router = express.Router();

// View gate is applied at the mount (requireAnyModule reporting/global).
router.get("/", authMiddleware, getKpis);

router.put(
  "/:id",
  authMiddleware,
  validateRequest({
    params: z.object({ id: z.string() }),
    body: z.object({
      label: z.string().optional(),
      value: z.number().optional(),
      target: z.number().optional(),
      unit: z.string().optional(),
      period: z.string().optional(),
      headline: z.boolean().optional(),
    }),
  }),
  updateKpi
);

export default router;
