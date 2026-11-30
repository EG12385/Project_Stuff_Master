import express from "express";
import { z } from "zod";
import { validateRequest } from "zod-express-middleware";
import authMiddleware from "../middleware/auth-middleware.js";
import {
  getExco, createEntry, archiveEntry, setAssignment, createDate, updateDate, deleteDate,
  getExcoTasks, createExcoTask, updateExcoTask, deleteExcoTask,
  getExcoActivity,
  getExcoMessages, createExcoMessage, deleteExcoMessage,
} from "../controllers/exco.js";

const router = express.Router();

const DIVISIONS = [
  "executive", "finance", "operations",
  "commercial_north", "commercial_south", "enterprise",
  "support_resellers", "support_service_edge", "projects",
];
const taskBody = z.object({
  title: z.string().min(1),
  division: z.enum(DIVISIONS).optional(),
  assignee: z.string().optional(),
  dueDate: z.string().optional(),
  status: z.enum(["Open", "In Progress", "Done"]).optional(),
});

const SECTIONS = [
  "upcoming_agenda", "exco_recap",
  "executive", "finance", "operations",
  "commercial_north", "commercial_south", "enterprise",
  "support_resellers", "support_service_edge", "projects",
];

router.get("/", authMiddleware, getExco);

router.post(
  "/entry",
  authMiddleware,
  validateRequest({
    body: z.object({
      section: z.enum(SECTIONS),
      content: z.string().min(1),
      sessionDate: z.string().optional(),
    }),
  }),
  createEntry
);

router.post(
  "/entry/:id/archive",
  authMiddleware,
  validateRequest({ params: z.object({ id: z.string() }) }),
  archiveEntry
);

router.put(
  "/assignments/:division",
  authMiddleware,
  validateRequest({
    params: z.object({ division: z.string() }),
    body: z.object({ members: z.array(z.string()) }),
  }),
  setAssignment
);

const dateBody = z.object({
  label: z.string().min(1),
  date: z.string().optional(),
  note: z.string().optional(),
});

router.post(
  "/dates",
  authMiddleware,
  validateRequest({ body: dateBody }),
  createDate
);

router.put(
  "/dates/:id",
  authMiddleware,
  validateRequest({ params: z.object({ id: z.string() }), body: dateBody.partial() }),
  updateDate
);

router.delete(
  "/dates/:id",
  authMiddleware,
  validateRequest({ params: z.object({ id: z.string() }) }),
  deleteDate
);

/* ── Task Board ── */
router.get("/tasks", authMiddleware, getExcoTasks);

router.post(
  "/tasks",
  authMiddleware,
  validateRequest({ body: taskBody }),
  createExcoTask
);

router.put(
  "/tasks/:id",
  authMiddleware,
  validateRequest({ params: z.object({ id: z.string() }), body: taskBody.partial() }),
  updateExcoTask
);

router.delete(
  "/tasks/:id",
  authMiddleware,
  validateRequest({ params: z.object({ id: z.string() }) }),
  deleteExcoTask
);

/* ── Activity Register ── */
router.get("/activity", authMiddleware, getExcoActivity);

/* ── Team Chat ── */
router.get("/chat", authMiddleware, getExcoMessages);

router.post(
  "/chat",
  authMiddleware,
  validateRequest({ body: z.object({ text: z.string().min(1), tag: z.string().optional() }) }),
  createExcoMessage
);

router.delete(
  "/chat/:id",
  authMiddleware,
  validateRequest({ params: z.object({ id: z.string() }) }),
  deleteExcoMessage
);

export default router;
