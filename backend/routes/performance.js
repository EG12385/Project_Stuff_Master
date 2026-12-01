import express from "express";
import { z } from "zod";
import { validateRequest } from "zod-express-middleware";
import authMiddleware from "../middleware/auth-middleware.js";
import { requireRole } from "../middleware/role-middleware.js";
import { listDivisions, getDivision } from "../controllers/performance.js";

const router = express.Router();
const staff = [authMiddleware, requireRole("superadmin", "admin", "user")];

router.get("/divisions", ...staff, listDivisions);
router.get("/divisions/:key", ...staff, validateRequest({ params: z.object({ key: z.string().regex(/^[a-z-]{2,30}$/) }) }), getDivision);

export default router;
