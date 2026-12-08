import express from "express";

import authRoutes from "./auth.js";
import workspaceRoutes from "./workspace.js";
import projectRoutes from "./project.js";
import taskRoutes from "./task.js";
import userRoutes from "./user.js";
import riskRoutes from "./risk.js";
import stakeholderRoutes from "./stakeholder.js";
import resourceRoutes from "./resource.js";
import milestoneRoutes from "./milestone.js";
import swotRoutes from "./swot.js";
import chatRoutes from "./project-message.js";
import activityRoutes from "./activity.js";
import onboardingRoutes from "./onboarding.js";
import excoRoutes from "./exco.js";
import kpiRoutes from "./kpi.js";
import toolsRoutes from "./tools.js";
import vettingRoutes from "./vetting.js";
import performanceRoutes from "./performance.js";
import dashboardRoutes from "./dashboard.js";
import notificationRoutes from "./notifications.js";
import accessRoutes from "./access.js";
import authMiddleware from "../middleware/auth-middleware.js";
import { requireModule, requireAnyModule } from "../middleware/role-middleware.js";

const router = express.Router();

router.use("/auth", authRoutes);
router.use("/workspaces", workspaceRoutes);
router.use("/projects", projectRoutes);
router.use("/tasks", taskRoutes);
router.use("/users", userRoutes);
router.use("/risks", riskRoutes);
router.use("/stakeholders", stakeholderRoutes);
router.use("/resources", resourceRoutes);
router.use("/milestones", milestoneRoutes);
router.use("/swot", swotRoutes);
router.use("/chat", chatRoutes);
router.use("/activity", activityRoutes);
router.use("/onboardings", onboardingRoutes);
router.use("/exco", authMiddleware, requireModule("exco"), excoRoutes);
router.use("/kpis", authMiddleware, requireAnyModule("reporting", "global"), kpiRoutes);
router.use("/tools", toolsRoutes);
router.use("/vetting", vettingRoutes);
router.use("/performance", performanceRoutes);
router.use("/dashboard", dashboardRoutes);
router.use("/notifications", notificationRoutes);
router.use("/access", accessRoutes);

export default router;

