import express from "express";
import { z } from "zod";
import { validateRequest } from "zod-express-middleware";
import authMiddleware from "../middleware/auth-middleware.js";
import { getMine, markRead, markAllRead } from "../controllers/notification.js";

const router = express.Router();

// Everyone signed in (clients included) sees only their own notifications.
router.get("/", authMiddleware, getMine);
router.post("/read-all", authMiddleware, markAllRead);
router.post("/:id/read", authMiddleware, validateRequest({ params: z.object({ id: z.string().regex(/^[a-f0-9]{24}$/) }) }), markRead);

export default router;
