import express from "express";
import { z } from "zod";
import { validateRequest } from "zod-express-middleware";
import authMiddleware from "../middleware/auth-middleware.js";
import {
  getMessages,
  createMessage,
  deleteMessage,
} from "../controllers/project-message.js";

const router = express.Router();

router.get(
  "/:projectId",
  authMiddleware,
  validateRequest({ params: z.object({ projectId: z.string() }) }),
  getMessages
);

router.post(
  "/:projectId",
  authMiddleware,
  validateRequest({
    params: z.object({ projectId: z.string() }),
    body: z.object({
      text: z.string().min(1),
      category: z
        .enum(["General", "Task Suggestion", "Risk Awareness"])
        .optional(),
    }),
  }),
  createMessage
);

router.delete(
  "/:messageId",
  authMiddleware,
  validateRequest({ params: z.object({ messageId: z.string() }) }),
  deleteMessage
);

export default router;
