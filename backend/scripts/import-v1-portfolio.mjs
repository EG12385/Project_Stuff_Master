// Dev-time visualization import: pulls the LIVE v1 Google Sheets portfolio
// (via the same read-only Apps Script endpoint v1's frontend calls) into a
// dedicated MongoDB workspace, mapped onto the v2 Project/Task schema.
//
// This is NOT the Phase 6 cutover migration — it's safe to re-run any time
// to refresh the dashboard with the current state of the sheet. Each run
// wipes and rebuilds only the "ICTGlobe Projects" workspace's own projects
// and tasks; nothing else in the database is touched.
//
// Usage: node scripts/import-v1-portfolio.mjs

import dotenv from "dotenv";
import mongoose from "mongoose";

import User from "../models/user.js";
import Workspace from "../models/workspace.js";
import Project from "../models/project.js";
import Task from "../models/task.js";

dotenv.config();

const V1_GAS_URL =
  "https://script.google.com/macros/s/AKfycby-DpopUU-VyOXnRaAWV4NC43Dx_igOXUXSbgmCZTcrhEM3ELDKKhBHytJqwf_FqG9gOQ/exec";

const WORKSPACE_NAME = "ICTGlobe Projects";
const OWNER_EMAIL = "ictglobeprojects@gmail.com";
const CO_ADMIN_EMAIL = "estelleg123@gmail.com";

const VALID_STATUSES = [
  "New",
  "Planning",
  "Execution",
  "High Risk",
  "Stabilization",
  "Signed-Off",
];
const VALID_CLASSIFICATIONS = [
  "Internal",
  "Enterprise",
  "Special",
  "Client Project",
];
const VALID_TASK_STATUSES = [
  "New",
  "In Progress",
  "Under Review",
  "Complete",
  "Cancelled",
];
const VALID_PHASES = [
  "Phase 1: Initiation",
  "Phase 2: Planning",
  "Phase 3: Execution",
  "Phase 4: Monitoring & Onboarding",
  "Phase 5: Project Closure",
];

const stripHtml = (html) =>
  (html || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

// v1's checklist field is sometimes a real array, sometimes a JSON string.
const parseChecklist = (checklist) => {
  if (Array.isArray(checklist)) return checklist;
  if (typeof checklist === "string" && checklist.trim()) {
    try {
      const parsed = JSON.parse(checklist);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log("Connected to MongoDB");

  console.log("Fetching live portfolio from v1 (readPortfolio)...");
  const res = await fetch(`${V1_GAS_URL}?action=readPortfolio`);
  if (!res.ok) {
    throw new Error(`v1 fetch failed: ${res.status} ${res.statusText}`);
  }
  const v1Projects = await res.json();
  console.log(`Fetched ${v1Projects.length} projects from v1`);

  const owner = await User.findOne({ email: OWNER_EMAIL });
  const coAdmin = await User.findOne({ email: CO_ADMIN_EMAIL });
  if (!owner) throw new Error(`Owner user not found: ${OWNER_EMAIL}`);

  let workspace = await Workspace.findOne({ name: WORKSPACE_NAME });
  if (!workspace) {
    workspace = await Workspace.create({
      name: WORKSPACE_NAME,
      description: "Imported live from the v1 SLiM Google Sheets portfolio.",
      color: "#2f6d66",
      owner: owner._id,
      members: [
        { user: owner._id, role: "owner" },
        ...(coAdmin ? [{ user: coAdmin._id, role: "admin" }] : []),
      ],
      projects: [],
    });
    console.log(`Created workspace "${WORKSPACE_NAME}"`);
  } else {
    console.log(`Found existing workspace "${WORKSPACE_NAME}" — refreshing its projects`);
  }

  // Clean slate: remove this workspace's existing projects + their tasks,
  // then rebuild from the current sheet state.
  const existingProjectIds = await Project.find({
    workspace: workspace._id,
  }).distinct("_id");
  if (existingProjectIds.length) {
    await Task.deleteMany({ project: { $in: existingProjectIds } });
    await Project.deleteMany({ _id: { $in: existingProjectIds } });
    console.log(`Cleared ${existingProjectIds.length} previously-imported projects`);
  }

  const projectMembers = [
    { user: owner._id, role: "manager" },
    ...(coAdmin ? [{ user: coAdmin._id, role: "manager" }] : []),
  ];

  const newProjectIds = [];
  let totalTasksImported = 0;

  for (const p of v1Projects) {
    const status = VALID_STATUSES.includes(p.status) ? p.status : "New";
    const classification = VALID_CLASSIFICATIONS.includes(p.classification)
      ? p.classification
      : "Internal";

    const project = await Project.create({
      title: p.name || p.projectName || p.projectId,
      description: stripHtml(p.objective) || undefined,
      workspace: workspace._id,
      status,
      classification,
      sponsor: p.sponsor || undefined,
      teamLead: p.teamLead || undefined,
      projectManager: p.projectManager || undefined,
      projectToken: p.projectId || p.id,
      progress: typeof p.progress === "number" ? p.progress : 0,
      tasks: [],
      members: projectMembers,
      createdBy: owner._id,
    });

    const taskIds = [];
    for (const t of p.tasks || []) {
      const taskStatus = VALID_TASK_STATUSES.includes(t.status)
        ? t.status
        : "New";
      const phase = VALID_PHASES.includes(t.phase) ? t.phase : undefined;

      const task = await Task.create({
        title: t.title || t.taskId,
        description: stripHtml(t.description || t.note) || undefined,
        project: project._id,
        status: taskStatus,
        priority: "Medium",
        phase,
        dueDate: t.dueDate ? new Date(t.dueDate) : undefined,
        subtasks: parseChecklist(t.checklist)
          .filter((c) => c && c.text)
          .map((c) => ({
            title: c.text,
            completed: Boolean(c.completed),
          })),
        assignees: [],
        createdBy: owner._id,
      });

      taskIds.push(task._id);
      totalTasksImported++;
    }

    project.tasks = taskIds;
    await project.save();
    newProjectIds.push(project._id);
  }

  workspace.projects = newProjectIds;
  await workspace.save();

  console.log(
    `Imported ${newProjectIds.length} projects and ${totalTasksImported} tasks into "${WORKSPACE_NAME}"`
  );

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("Import failed:", err);
  await mongoose.disconnect();
  process.exit(1);
});
