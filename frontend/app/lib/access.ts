// Who may open what, on the front end (the server enforces the same rules). Keep in step with backend/libs/performance-access.js.
export const MANAGER_TITLES = ["Executive", "Regional Head", "Manager"];

type Who = { role?: string; title?: string; modules?: Record<string, boolean> } | null | undefined;
export const isAdminTier = (u: Who) => u?.role === "superadmin" || u?.role === "admin";
export const isClientUser = (u: Who) => u?.role === "client";
export const isDivisionManager = (u: Who) => MANAGER_TITLES.includes(u?.title ?? "");
// The vetting officer adds approved customers to Onboarding and completes their commission, rebate and billing.
export const isVettingOfficer = (u: any) => u?.specialPermissions?.["vetting:manage"] === true;
// The vetting director can open Onboarding (view only) to reach the client's Documents folder.
export const isVettingDirector = (u: any) => u?.specialPermissions?.["vetting:director"] === true;

// A path prefix and who may open it. Everything not listed is open to signed-in staff.
const RULES: { prefix: string; label: string; allow: (u: Who) => boolean }[] = [
  { prefix: "/members", label: "Members", allow: (u) => isAdminTier(u) },
  { prefix: "/onboarding", label: "Onboarding", allow: (u) => isAdminTier(u) || isDivisionManager(u) || isVettingOfficer(u) || isVettingDirector(u) || !!u?.modules?.onboarding },
  { prefix: "/exco", label: "EXCO", allow: (u) => isAdminTier(u) || !!u?.modules?.exco },
  { prefix: "/kpi", label: "KPIs", allow: (u) => isAdminTier(u) || !!u?.modules?.reporting || !!u?.modules?.global },
  { prefix: "/global", label: "Global", allow: (u) => isAdminTier(u) || !!u?.modules?.global },
];
export const blockedSection = (u: Who, path: string) => RULES.find((r) => (path === r.prefix || path.startsWith(r.prefix + "/")) && !r.allow(u))?.label ?? null;
