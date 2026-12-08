import express from "express";
import authMiddleware from "../middleware/auth-middleware.js";
import { getOverview } from "../controllers/dashboard.js";

const router = express.Router();

// Any signed-in member of staff (the controller turns clients away).
router.get("/overview", authMiddleware, getOverview);

export default router;
