import { isAdminTier } from "./authz.js";
import { isDivisionManager } from "./performance-access.js";

// What a person can open or do, written once. The profile page ("My access") shows it, and the access requests use it.
// Keep in step with the sidebar rules (frontend lib/access.ts + sidebar-component.tsx) and the server checks.

// Open to every member of staff. `admin` is shown instead for admins and Super Admins.
export const BASELINE = [
  { key: "dashboard", label: "Dashboard", what: "Your home page." },
  { key: "projects", label: "Projects", what: "The projects you are a member of. What you can do in each depends on your role in it." },
  { key: "vetting", label: "Vetting", what: "Request vetting for your own customers and follow those requests." },
  { key: "performance", label: "Performance", what: "Your own division." },
  { key: "resources", label: "Resources", what: "View and download resources." },
  { key: "tools", label: "Tools", what: "Product Wheel, Solutions Architect and AI Agents: view and use." },
  { key: "strategy", label: "Strategy", what: "Open to all staff." },
  { key: "services", label: "Services", what: "Open to all staff." },
];

const manager = (u) => isAdminTier(u) || isDivisionManager(u);

// Things a person can ask for. `has` says whether they already have it. Approving a request switches on `grant`.
// kind "module" is a section (user.modules[key]); kind "special" is an editing right (user.specialPermissions[key]).
export const REQUESTABLE = [
  { key: "onboarding", kind: "module", group: "Sections", label: "Onboarding", what: "The client onboarding pipeline, with commission, rebate and billing.",
    has: (u) => manager(u) || u.specialPermissions?.["vetting:manage"] === true || u.specialPermissions?.["vetting:director"] === true || u.modules?.onboarding === true },
  { key: "exco", kind: "module", group: "Sections", label: "EXCO", what: "The executive committee section: dates, actions, agenda and message board.",
    has: (u) => isAdminTier(u) || u.modules?.exco === true },
  { key: "reporting", kind: "module", group: "Sections", label: "KPIs", what: "The KPI scorecards. It does not open the Performance divisions: those follow the department and region on the person's profile.",
    has: (u) => isAdminTier(u) || u.modules?.reporting === true || u.modules?.global === true },
  { key: "global", kind: "module", group: "Sections", label: "Global", what: "The Global section.",
    has: (u) => isAdminTier(u) || u.modules?.global === true },
  { key: "vetting:manage", kind: "special", group: "Editing rights", label: "Vetting officer", what: "Process vetting requests, run credit checks, and move approved customers to Onboarding.",
    has: (u) => u.specialPermissions?.["vetting:manage"] === true },
  { key: "vetting:director", kind: "special", group: "Editing rights", label: "Vetting director", what: "See credit check results and decide Director approvals.",
    has: (u) => u.specialPermissions?.["vetting:director"] === true },
  { key: "solutionsarchitect:manage", kind: "special", group: "Editing rights", label: "Solutions Architect: manage scenarios", what: "Change, remove or add scenarios.",
    has: (u) => isAdminTier(u) || u.specialPermissions?.["solutionsarchitect:manage"] === true },
  { key: "agents:manage", kind: "special", group: "Editing rights", label: "AI Agent creator", what: "Add agents and change the ones you created.",
    has: (u) => isAdminTier(u) || u.specialPermissions?.["agents:manage"] === true },
  { key: "agents:allclients", kind: "special", group: "Editing rights", label: "AI Agents: sees all clients", what: "In the client agents, review any client, not only your own. Does not let you change agents.",
    has: (u) => isAdminTier(u) || u.specialPermissions?.["agents:allclients"] === true || u.specialPermissions?.["agents:manage"] === true },
  ...[
    ["connectivity", "Connectivity"], ["voice", "Voice & Collaboration"], ["callint", "Call Intelligence"],
    ["cloud", "Cloud & Data Centre"], ["managed", "Security & Managed Services"], ["platforms", "Platforms & Partner Growth"],
  ].map(([id, name]) => ({
    key: `productwheel:cat:${id}`, kind: "special", group: "Editing rights", label: `Product Wheel: ${name}`, what: `Look after the ${name} products.`,
    has: (u) => isAdminTier(u) || u.specialPermissions?.[`productwheel:cat:${id}`] === true || u.specialPermissions?.["productwheel:all"] === true,
  })),
  { key: "performance:commercial-north", kind: "special", group: "Editing rights", label: "Monthly import: Commercial North", what: "Import the monthly workbook for Commercial North.",
    has: (u) => isAdminTier(u) || u.specialPermissions?.["performance:commercial-north"] === true },
  { key: "performance:commercial-south", kind: "special", group: "Editing rights", label: "Monthly import: Commercial South", what: "Import the monthly workbook for Commercial South.",
    has: (u) => isAdminTier(u) || u.specialPermissions?.["performance:commercial-south"] === true },
];

export const findRequestable = (key) => REQUESTABLE.find((r) => r.key === key);

// The reasons a Super Admin can pick when declining. "other" needs a note.
export const DECLINE_REASONS = {
  management: "Access denied by Management",
  content: "Not authorised to view this section's content",
  role: "Not required for your user role",
  other: "Other (see the note)",
};

export const publicItem = (r) => ({ key: r.key, kind: r.kind, group: r.group, label: r.label, what: r.what });
