import type { ProjectStatus, Task, TaskStatus } from "@/types";

export const publicRoutes = [
  "/",
  "/sign-in",
  "/sign-up",
  "/verify-email",
  "/reset-password",
  "/forgot-password",
  "*",
];

export const getTaskStatusColor = (status: ProjectStatus) => {
  switch (status) {
    case "Execution":
      return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300";
    case "Signed-Off":
      return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300";
    case "High Risk":
      return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300";
    case "Stabilization":
      return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300";
    case "Planning":
      return "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300";
    default:
      return "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300";
  }
};

// Task-status colour system (New / In Progress / Under Review / Complete /
// Cancelled) — used for card badges and the outlined status filter pills.
export const getTaskStatusStyle = (status: string) => {
  switch (status) {
    case "In Progress":
      return { badge: "bg-blue-100 text-blue-800", outline: "border-blue-500 text-blue-700 dark:text-blue-300", dot: "#3b82f6" };
    case "Under Review":
      return { badge: "bg-amber-100 text-amber-800", outline: "border-amber-500 text-amber-700 dark:text-amber-300", dot: "#f59e0b" };
    case "Complete":
      return { badge: "bg-emerald-100 text-emerald-800", outline: "border-emerald-500 text-emerald-700 dark:text-emerald-300", dot: "#10b981" };
    case "Cancelled":
      return { badge: "bg-red-100 text-red-800", outline: "border-red-500 text-red-700 dark:text-red-300", dot: "#ef4444" };
    case "New":
    default:
      return { badge: "bg-gray-200 text-gray-800", outline: "border-gray-400 text-gray-700 dark:text-gray-300", dot: "#6b7280" };
  }
};

export const getProjectProgress = (tasks: { status: TaskStatus }[]) => {
  const totalTasks = tasks.length;

  const completedTasks = tasks.filter((task) => task?.status === "Complete").length;

  const progress =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  return progress;
};