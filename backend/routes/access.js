import express from "express";
import { z } from "zod";
import { validateRequest } from "zod-express-middleware";
import authMiddleware from "../middleware/auth-middleware.js";
import { createRequest, decide, listRequests, mine, pendingCount } from "../controllers/access.js";

const router = express.Router();
const id = z.object({ id: z.string().regex(/^[a-f0-9]{24}$/) });

router.get("/mine", authMiddleware, mine);
router.post("/requests", authMiddleware, validateRequest({ body: z.object({ key: z.string().min(1).max(80), reason: z.string().max(500).optional() }) }), createRequest);
router.get("/requests", authMiddleware, listRequests);
router.get("/requests/count", authMiddleware, pendingCount);
router.post("/requests/:id/decide", authMiddleware, validateRequest({
  params: id,
  body: z.object({ decision: z.enum(["approved", "declined"]), declineCode: z.string().optional(), note: z.string().max(500).optional() }),
}), decide);

export default router;
