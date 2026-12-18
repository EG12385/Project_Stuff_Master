import {
  type RouteConfig,
  index,
  layout,
  route,
} from "@react-router/dev/routes";

export default [
  // silent route for Chrome DevTools probes
  route("/.well-known/*", "routes/empty.tsx"),

  layout("routes/auth/auth-layout.tsx", [
    index("routes/root/home.tsx"),
    route("sign-in", "routes/auth/sign-in.tsx"),
    route("accept-invite", "routes/auth/accept-invite.tsx"),
    route("forgot-password", "routes/auth/forgot-password.tsx"),
    route("reset-password", "routes/auth/reset-password.tsx"),
    route("verify-email", "routes/auth/verify-email.tsx"),
  ]),

  layout("routes/dashboard/dashboard-layout.tsx", [
    route("dashboard", "routes/dashboard/index.tsx"),
    route("workspaces", "routes/dashboard/workspaces/index.tsx"),
    route(
      "workspaces/:workspaceId",
      "routes/dashboard/workspaces/workspace-details.tsx"
    ),
    route(
      "workspaces/:workspaceId/projects/:projectId",
      "routes/dashboard/project/project-details.tsx"
    ),
    route(
      "workspaces/:workspaceId/projects/:projectId/phase-progress",
      "routes/dashboard/project/phase-progress.tsx"
    ),
    route(
      "workspaces/:workspaceId/projects/:projectId/tasks",
      "routes/dashboard/project/tasks.tsx"
    ),
    route(
      "workspaces/:workspaceId/projects/:projectId/risks",
      "routes/dashboard/project/risk-register.tsx"
    ),
    route(
      "workspaces/:workspaceId/projects/:projectId/stakeholders",
      "routes/dashboard/project/stakeholders.tsx"
    ),
    route(
      "workspaces/:workspaceId/projects/:projectId/resources",
      "routes/dashboard/project/project-resources.tsx"
    ),
    route(
      "workspaces/:workspaceId/projects/:projectId/team",
      "routes/dashboard/project/team.tsx"
    ),
    route(
      "workspaces/:workspaceId/projects/:projectId/gantt",
      "routes/dashboard/project/gantt.tsx"
    ),
    route(
      "workspaces/:workspaceId/projects/:projectId/milestones",
      "routes/dashboard/project/milestones.tsx"
    ),
    route(
      "workspaces/:workspaceId/projects/:projectId/swot",
      "routes/dashboard/project/swot.tsx"
    ),
    route(
      "workspaces/:workspaceId/projects/:projectId/chat",
      "routes/dashboard/project/teams-chat.tsx"
    ),
    route(
      "workspaces/:workspaceId/projects/:projectId/activity-log",
      "routes/dashboard/project/activity-log.tsx"
    ),
    route(
      "workspaces/:workspaceId/projects/:projectId/tasks/:taskId",
      "routes/dashboard/task/task-details.tsx"
    ),
    route("my-tasks", "routes/dashboard/my-tasks.tsx"),
    route("members", "routes/dashboard/members.tsx"),
    route("onboarding", "routes/dashboard/onboarding.tsx"),
    route("onboarding/new", "routes/dashboard/onboarding-new.tsx"),
    route("strategy", "routes/dashboard/strategy.tsx"),
    route("vetting", "routes/dashboard/vetting.tsx"),
    route("vetting/new", "routes/dashboard/vetting-new.tsx"),
    route("vetting/:caseId", "routes/dashboard/vetting-case.tsx"),
    route("exco", "routes/dashboard/exco.tsx"),
    route("kpi", "routes/dashboard/kpi-redirect.tsx"), // old address: goes to Global
    route("performance", "routes/dashboard/performance.tsx"),
    route("performance/billing-monitor", "routes/dashboard/performance-billing.tsx"),
    route("performance/operations/cel/:cel", "routes/dashboard/performance-cel.tsx"),
    route("performance/:division", "routes/dashboard/performance-division.tsx"),
    route("performance/:division/rep/:rep", "routes/dashboard/performance-rep.tsx"),
    route("performance/:division/client/:account", "routes/dashboard/performance-client.tsx"),
    route("divisions", "routes/dashboard/divisions.tsx"), // old address: goes to Performance
    route("resources", "routes/dashboard/resources.tsx"),
    route("services", "routes/dashboard/services.tsx"),
    route("tools", "routes/dashboard/tools.tsx"),
    route("global", "routes/dashboard/kpi.tsx"), // Global = the old KPI page (it will also hold the live dashboard)
  ]),

  route(
    "workspace-invite/:workspaceId",
    "routes/dashboard/workspaces/workspace-invite.tsx"
  ),

  layout("routes/user/user-layout.tsx", [
    route("user/profile", "routes/user/profile.tsx"),
  ]),

  // catch-all - unique file
  route("*", "routes/not-found-page.tsx"),
] satisfies RouteConfig;
