import ExcoEntry from "../models/exco-entry.js";
import ExcoDate from "../models/exco-date.js";
import ExcoTask from "../models/exco-task.js";
import ExcoMessage from "../models/exco-message.js";
import ExcoAssignment, { DIVISION_KEYS } from "../models/exco-assignment.js";
import ExcoActivity from "../models/exco-activity.js";
import { isAdminTier } from "../libs/authz.js";

// Record an EXCO activity-register entry (best-effort; never blocks the request).
const logActivity = async (user, action, detail) => {
  try { await ExcoActivity.create({ user: user._id, action, detail }); }
  catch (e) { console.log("exco activity log failed", e?.message); }
};

// Human label for a section key, for activity detail text.
const SECTION_LABEL = {
  upcoming_agenda: "Upcoming Agenda", exco_recap: "Recap Summary",
  executive: "Executive", finance: "Finance", operations: "Operations",
  commercial_north: "Commercial [North]", commercial_south: "Commercial [South]",
  enterprise: "Enterprise", support_resellers: "Support [Resellers]",
  support_service_edge: "Support [Service Edge]", projects: "Projects",
};

// A division ledger may be updated by an admin or by a member assigned to it.
const canUpdateSection = async (user, section) => {
  if (isAdminTier(user)) return true;
  if (!DIVISION_KEYS.includes(section)) return false; // agenda/recap = admin only
  const a = await ExcoAssignment.findOne({ division: section });
  return !!a?.members?.some((m) => m.toString() === user._id.toString());
};

// EXCO management is an org-level executive module: any signed-in user views;
// only the admin tier (superadmin / admin) updates ledgers and dates.
const getExco = async (req, res) => {
  try {
    const [entries, dates, assignments] = await Promise.all([
      ExcoEntry.find().populate("createdBy", "name").sort({ createdAt: -1 }),
      ExcoDate.find().sort({ date: 1 }),
      ExcoAssignment.find().populate("members", "name"),
    ]);
    res.status(200).json({
      entries,
      dates,
      assignments,
      permissions: { canManage: isAdminTier(req.user) },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const createEntry = async (req, res) => {
  try {
    if (!(await canUpdateSection(req.user, req.body.section))) {
      return res.status(403).json({ message: "You cannot update this EXCO section" });
    }
    const entry = await ExcoEntry.create({
      section: req.body.section,
      content: req.body.content,
      sessionDate: req.body.sessionDate,
      createdBy: req.user._id,
    });
    await entry.populate("createdBy", "name");
    await logActivity(req.user, "Posted update", SECTION_LABEL[req.body.section] ?? req.body.section);
    res.status(201).json(entry);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Set the assigned members for one division (admin-only).
const setAssignment = async (req, res) => {
  try {
    if (req.user?.role !== "superadmin") {
      return res.status(403).json({ message: "Only a superadmin can assign division members" });
    }
    const { division } = req.params;
    if (!DIVISION_KEYS.includes(division)) {
      return res.status(400).json({ message: "Unknown division" });
    }
    const members = Array.isArray(req.body.members) ? req.body.members : [];
    const assignment = await ExcoAssignment.findOneAndUpdate(
      { division },
      { members },
      { new: true, upsert: true }
    ).populate("members", "name");
    await logActivity(req.user, "Updated division members", SECTION_LABEL[division] ?? division);
    res.status(200).json(assignment);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Archive a recap off the card (kept in Meeting Archive & History). Admin-only.
const archiveEntry = async (req, res) => {
  try {
    if (!isAdminTier(req.user)) {
      return res.status(403).json({ message: "Only admins can archive recaps" });
    }
    const entry = await ExcoEntry.findByIdAndUpdate(
      req.params.id,
      { archived: true },
      { new: true }
    ).populate("createdBy", "name");
    if (!entry) return res.status(404).json({ message: "Entry not found" });
    await logActivity(req.user, "Archived recap", entry.sessionDate || "recap");
    res.status(200).json(entry);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const createDate = async (req, res) => {
  try {
    if (!isAdminTier(req.user)) {
      return res.status(403).json({ message: "Only admins can add EXCO dates" });
    }
    const date = await ExcoDate.create({ ...req.body, createdBy: req.user._id });
    res.status(201).json(date);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const updateDate = async (req, res) => {
  try {
    if (!isAdminTier(req.user)) {
      return res.status(403).json({ message: "Only admins can edit EXCO dates" });
    }
    const date = await ExcoDate.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    );
    if (!date) return res.status(404).json({ message: "Date not found" });
    res.status(200).json(date);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const deleteDate = async (req, res) => {
  try {
    if (!isAdminTier(req.user)) {
      return res.status(403).json({ message: "Only admins can delete EXCO dates" });
    }
    const date = await ExcoDate.findByIdAndDelete(req.params.id);
    if (!date) return res.status(404).json({ message: "Date not found" });
    res.status(200).json({ message: "Date deleted" });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

/* ── EXCO Task Board ─────────────────────────────────────────────── */
const getExcoTasks = async (req, res) => {
  try {
    const tasks = await ExcoTask.find()
      .populate("assignee", "name")
      .sort({ createdAt: -1 });
    res.status(200).json({
      tasks,
      permissions: { canManage: isAdminTier(req.user) },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const createExcoTask = async (req, res) => {
  try {
    if (!isAdminTier(req.user)) {
      return res.status(403).json({ message: "Only admins can add EXCO tasks" });
    }
    const payload = { ...req.body, createdBy: req.user._id };
    if (!payload.assignee) delete payload.assignee; // "" → unassigned
    const task = await ExcoTask.create(payload);
    await task.populate("assignee", "name");
    await logActivity(req.user, "Added action item", task.title);
    res.status(201).json(task);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const updateExcoTask = async (req, res) => {
  try {
    const task = await ExcoTask.findById(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });

    // Admins edit anything; the assignee may advance their own task's status.
    const isAssignee = task.assignee && task.assignee.toString() === req.user._id.toString();
    if (!isAdminTier(req.user) && !isAssignee) {
      return res.status(403).json({ message: "You cannot edit this task" });
    }

    const prevStatus = task.status;

    const fields = isAdminTier(req.user)
      ? ["title", "division", "assignee", "dueDate", "status"]
      : ["status"];
    for (const f of fields) {
      if (req.body[f] !== undefined) task[f] = req.body[f] || undefined;
    }

    // Stamp / clear the completion time as the task crosses the Done boundary,
    // so "Completed Actions to Date" can order by when each action was finished.
    if (task.status === "Done") {
      if (!task.completedAt) task.completedAt = new Date();
    } else {
      task.completedAt = undefined;
    }

    await task.save();
    await task.populate("assignee", "name");

    if (task.status !== prevStatus) {
      const action =
        task.status === "Done" ? "Completed action"
        : prevStatus === "Done" ? "Reopened action"
        : `Moved action to ${task.status}`;
      await logActivity(req.user, action, task.title);
    }

    res.status(200).json(task);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const deleteExcoTask = async (req, res) => {
  try {
    if (!isAdminTier(req.user)) {
      return res.status(403).json({ message: "Only admins can delete EXCO tasks" });
    }
    const task = await ExcoTask.findByIdAndDelete(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    res.status(200).json({ message: "Task deleted" });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

/* ── EXCO Activity Register ──────────────────────────────────────── */
const getExcoActivity = async (req, res) => {
  try {
    const activity = await ExcoActivity.find()
      .populate("user", "name")
      .sort({ createdAt: -1 })
      .limit(100);
    res.status(200).json({ activity });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

/* ── EXCO Team Chat ──────────────────────────────────────────────── */
const getExcoMessages = async (req, res) => {
  try {
    const messages = await ExcoMessage.find()
      .populate("sender", "name")
      .sort({ createdAt: 1 });
    res.status(200).json({
      messages,
      permissions: { canManage: isAdminTier(req.user) },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const createExcoMessage = async (req, res) => {
  try {
    const message = await ExcoMessage.create({
      sender: req.user._id,
      text: req.body.text,
      tag: req.body.tag || "General",
    });
    await message.populate("sender", "name");
    res.status(201).json(message);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const deleteExcoMessage = async (req, res) => {
  try {
    const message = await ExcoMessage.findById(req.params.id);
    if (!message) return res.status(404).json({ message: "Message not found" });
    const isAuthor = message.sender && message.sender.toString() === req.user._id.toString();
    if (!isAuthor && !isAdminTier(req.user)) {
      return res.status(403).json({ message: "You cannot delete this message" });
    }
    await ExcoMessage.deleteOne({ _id: message._id });
    res.status(200).json({ message: "Message deleted" });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export {
  getExco, createEntry, archiveEntry, setAssignment, createDate, updateDate, deleteDate,
  getExcoTasks, createExcoTask, updateExcoTask, deleteExcoTask,
  getExcoActivity,
  getExcoMessages, createExcoMessage, deleteExcoMessage,
};
