// Who may open what, on the front end (the server enforces the same rules). Keep in step with backend/libs/performance-access.js.
// The job titles a member can have. The first three are the "managers": they open every division.
export const TITLES = [
  "Chief Executive Officer", "Managing Director", "Manager", "Client Experience Liaison (CEL)", "Customer Relationship Manager (CRM)",
  "Finance Administrator (FA)", "Support Engineer (SE)", "Field Services (FS)", "Administrator", "Coordinator", "Quality Assurance (QA)",
];
export const MANAGER_TITLES = ["Chief Executive Officer", "Managing Director", "Manager"];

// The sections a member is given one by one (user.modules), in menu order. Dashboard and Performance always show; Members is for admins.
export const SECTIONS: { k: string; l: string }[] = [
  { k: "onboarding", l: "Onboarding" }, { k: "projects", l: "Projects" }, { k: "strategy", l: "Strategy" }, { k: "vetting", l: "Vetting" },
  { k: "exco", l: "EXCO" }, { k: "global", l: "Global" }, { k: "resources", l: "Resources" }, { k: "services", l: "Services" }, { k: "tools", l: "Tools" },
];

type Who = { role?: string; title?: string; modules?: Record<string, boolean> } | null | undefined;
export const isAdminTier = (u: Who) => u?.role === "superadmin" || u?.role === "admin";
export const isClientUser = (u: Who) => u?.role === "client";
export const isDivisionManager = (u: Who) => MANAGER_TITLES.includes(u?.title ?? "");
// The vetting officer adds approved customers to Onboarding and completes their commission, rebate and billing.
export const isVettingOfficer = (u: any) => u?.specialPermissions?.["vetting:manage"] === true;
// The vetting director can open Onboarding (view only) to reach the client's Documents folder.
export const isVettingDirector = (u: any) => u?.specialPermissions?.["vetting:director"] === true;

// Does this person get the section in their menu? Admins: all. Everyone else: only the sections ticked for them in Members, plus the
// ones their job opens (vetting officers and directors have Vetting and Onboarding; managers have Onboarding).
export const hasSection = (u: any, k: string): boolean => {
  if (!u) return false;
  if (isAdminTier(u) || u.modules?.[k]) return true;
  if (k === "global") return !!u.modules?.reporting; // older accounts
  if (k === "onboarding") return isDivisionManager(u) || isVettingOfficer(u) || isVettingDirector(u);
  if (k === "vetting") return isVettingOfficer(u) || isVettingDirector(u);
  return false;
};

// A path prefix and who may open it. Everything not listed is open to signed-in staff.
const RULES: { prefix: string; label: string; allow: (u: Who) => boolean }[] = [
  { prefix: "/members", label: "Members", allow: (u) => isAdminTier(u) },
  { prefix: "/onboarding", label: "Onboarding", allow: (u) => hasSection(u, "onboarding") },
  { prefix: "/exco", label: "EXCO", allow: (u) => hasSection(u, "exco") },
  { prefix: "/global", label: "Global", allow: (u) => hasSection(u, "global") },
  { prefix: "/workspaces", label: "Projects", allow: (u) => isClientUser(u) || hasSection(u, "projects") },
  { prefix: "/strategy", label: "Strategy", allow: (u) => hasSection(u, "strategy") },
  { prefix: "/vetting", label: "Vetting", allow: (u) => hasSection(u, "vetting") },
  { prefix: "/resources", label: "Resources", allow: (u) => hasSection(u, "resources") },
  { prefix: "/services", label: "Services", allow: (u) => hasSection(u, "services") },
  { prefix: "/tools", label: "Tools", allow: (u) => hasSection(u, "tools") },
];
export const blockedSection = (u: Who, path: string) => RULES.find((r) => (path === r.prefix || path.startsWith(r.prefix + "/")) && !r.allow(u))?.label ?? null;
