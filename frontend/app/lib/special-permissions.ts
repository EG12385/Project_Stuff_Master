// "Tools Permissions" = fine-grained EDIT rights, set per person in Members.
// Section access (who can VIEW a section) is separate (user.modules).
// Keys must match backend/libs/special-permissions.js.
//
//   productwheel:all                 everything in the Product Wheel
//   productwheel:settings            customer needs + contact details
//   productwheel:cat:<category id>   one category and its products

export interface SpecialPermissionOption { key: string; label: string }
export interface SpecialPermissionGroup { id: string; title: string; hint: string; options: SpecialPermissionOption[]; area: "tools" | "vetting" }

// The Product Wheel's six categories (the wheel has a fixed set of categories).
export const WHEEL_CATEGORIES: { id: string; name: string }[] = [
  { id: "connectivity", name: "Connectivity" },
  { id: "voice", name: "Voice & Collaboration" },
  { id: "callint", name: "Call Intelligence" },
  { id: "cloud", name: "Cloud & Data Centre" },
  { id: "managed", name: "Security & Managed Services" },
  { id: "platforms", name: "Platforms & Partner Growth" },
];

// Add a group here whenever a new tool gets editable content. `area` says under which heading it shows in Members.
export const SPECIAL_PERMISSION_GROUPS: SpecialPermissionGroup[] = [
  {
    id: "productwheel", area: "tools",
    title: "Product Wheel",
    hint: "Who looks after the Product Wheel. All = every category and product, plus the customer needs and contact details. Or pick the categories one by one.",
    options: [{ key: "productwheel:all", label: "All" }, ...WHEEL_CATEGORIES.map((c) => ({ key: `productwheel:cat:${c.id}`, label: c.name }))],
  },
  {
    id: "solutionsarchitect", area: "tools",
    title: "Solutions Architect",
    hint: "Who looks after the scenarios: change, remove or add them.",
    options: [{ key: "solutionsarchitect:manage", label: "Manage scenarios" }],
  },
  {
    id: "agents", area: "tools",
    title: "Globe Intelligent Agents",
    hint: "For the people who create and look after the agents: they add agents and change the ones they created, see the ratings and comments, keep the change log and can download the data. Admins and Super Admins can change every agent.",
    options: [{ key: "agents:manage", label: "AI Agent creator" }, { key: "agents:allclients", label: "Sees all clients in the agents (e.g. sales managers)" }],
  },
  {
    id: "vetting", area: "vetting",
    title: "Vetting",
    hint: "For the people who vet new customers: they are told about new requests, review the documents, run the credit check and approve or decline. Admins and Super Admins cannot process vetting, only officers can. Credit check results are sensitive: only the officer, a director and a Super Admin can see them; everyone else sees only the final decision.",
    options: [{ key: "vetting:manage", label: "Vetting officer" }, { key: "vetting:director", label: "Vetting director (views credit check results)" }],
  },
];
