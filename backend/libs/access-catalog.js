import { isAdminTier } from "./authz.js";
import { isDivisionManager } from "./performance-access.js";

// What a person can open or do, written once. The profile page ("My access") shows it, and the access requests use it.
// Keep in step with the sidebar rules (frontend lib/access.ts + sidebar-component.tsx) and the server checks.

// Open to every member of staff. `admin` is shown instead for admins and Super Admins. The other sections are ticked per person in
// Members (user.modules), so they are listed under REQUESTABLE.
export const BASELINE = [
  { key: "dashboard", label: "Dashboard", what: "Your home page." },
  { key: "performance", label: "Performance", what: "The divisions open to you: your own, or all of them for the CEO, Managing Director, managers and admins." },
];

const manager = (u) => isAdminTier(u) || isDivisionManager(u);
const officer = (u) => u.specialPermissions?.["vetting:manage"] === true || u.specialPermissions?.["vetting:director"] === true;

// Things a person can ask for. `has` says whether they already have it. Approving a request switches on `grant`.
// kind "module" is a section (user.modules[key]); kind "special" is an editing right (user.specialPermissions[key]).
const section = (key, label, what, extra = () => false) => ({
  key, kind: "module", group: "Sections", label, what, has: (u) => isAdminTier(u) || u.modules?.[key] === true || extra(u),
});
export const REQUESTABLE = [
  { key: "onboarding", kind: "module", group: "Sections", label: "Onboarding", what: "The client onboarding pipeline, with commission, rebate and billing.",
    has: (u) => manager(u) || officer(u) || u.modules?.onboarding === true },
  section("projects", "Projects", "The projects you are a member of. What you can do in each depends on your role in it."),
  section("strategy", "Strategy", "The Strategy section."),
  section("vetting", "Vetting", "Request vetting for your own customers and follow those requests.", officer),
  section("exco", "EXCO", "The executive committee section: dates, actions, agenda and message board."),
  section("global", "Global", "The Global section and the KPI scorecards.", (u) => u.modules?.reporting === true),
  section("resources", "Resources", "View and download resources."),
  section("services", "Services", "The Services section."),
  section("tools", "Tools", "Product Wheel, Solutions Architect and AI Agents: view and use."),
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
  { key: "productwheel:all", kind: "special", group: "Editing rights", label: "Product Wheel: everything", what: "Look after every category, the customer needs and the contact details.",
    has: (u) => isAdminTier(u) || u.specialPermissions?.["productwheel:all"] === true },
  ...[
    ["connectivity", "Connectivity"], ["voice", "Voice & Collaboration"], ["callint", "Call Intelligence"],
    ["cloud", "Cloud & Data Centre"], ["managed", "Security & Managed Services"], ["platforms", "Platforms & Partner Growth"],
  ].map(([id, name]) => ({
    key: `productwheel:cat:${id}`, kind: "special", group: "Editing rights", label: `Product Wheel: ${name}`, what: `Look after the ${name} products.`,
    has: (u) => isAdminTier(u) || u.specialPermissions?.[`productwheel:cat:${id}`] === true || u.specialPermissions?.["productwheel:all"] === true,
  })),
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
