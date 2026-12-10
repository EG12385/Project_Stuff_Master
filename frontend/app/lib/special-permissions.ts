// "Special Permission" = fine-grained EDIT rights, set per person in Members.
// Section access (who can VIEW a section) is separate (user.modules).
// Keys must match backend/libs/special-permissions.js.
//
//   productwheel:all                 everything in the Product Wheel
//   productwheel:settings            customer needs + contact details
//   productwheel:cat:<category id>   one category and its products

export interface SpecialPermissionOption { key: string; label: string }
export interface SpecialPermissionGroup { id: string; title: string; hint: string; options: SpecialPermissionOption[] }

// The Product Wheel's six categories (the wheel has a fixed set of categories).
export const WHEEL_CATEGORIES: { id: string; name: string }[] = [
  { id: "connectivity", name: "Connectivity" },
  { id: "voice", name: "Voice & Collaboration" },
  { id: "callint", name: "Call Intelligence" },
  { id: "cloud", name: "Cloud & Data Centre" },
  { id: "managed", name: "Security & Managed Services" },
  { id: "platforms", name: "Platforms & Partner Growth" },
];

// Add a group here whenever a new tool gets editable content.
export const SPECIAL_PERMISSION_GROUPS: SpecialPermissionGroup[] = [
  {
    id: "productwheel",
    title: "Tools: Product Wheel",
    hint: "Who looks after each category's products. Customer needs and contact details are edited by admins for now.",
    // (The backend also understands productwheel:all and productwheel:settings; not offered yet.)
    options: WHEEL_CATEGORIES.map((c) => ({ key: `productwheel:cat:${c.id}`, label: c.name })),
  },
  {
    id: "solutionsarchitect",
    title: "Tools: Solutions Architect",
    hint: "Who looks after the scenarios: change, remove or add them.",
    options: [{ key: "solutionsarchitect:manage", label: "Manage scenarios" }],
  },
  {
    id: "performance",
    title: "Reporting: monthly import",
    hint: "Who imports each division's monthly Excel workbook (this will come from the company systems later). People can open the divisions that match the department (and region) on their profile in Members; admins can open all. Ticking a division here also lets someone open that one division, as a one-off.",
    options: [
      { key: "performance:commercial-north", label: "Commercial North" },
      { key: "performance:commercial-south", label: "Commercial South" },
    ],
  },
  {
    id: "vetting",
    title: "Vetting",
    hint: "For the people who vet new customers: they are told about new requests, review the documents, run the credit check and approve or decline. Admins and Super Admins cannot process vetting, only officers can. Credit check results are sensitive: only the officer, a director and a Super Admin can see them; everyone else sees only the final decision.",
    options: [{ key: "vetting:manage", label: "Vetting officer" }, { key: "vetting:director", label: "Vetting director (views credit check results)" }],
  },
  {
    id: "agents",
    title: "Tools: Globe Intelligent Agents",
    hint: "For the people who create and look after the agents: they add agents and change the ones they created, see the ratings and comments, keep the change log and can download the data. Admins and Super Admins can change every agent.",
    options: [{ key: "agents:manage", label: "AI Agent creator" }, { key: "agents:allclients", label: "Sees all clients in the agents (e.g. sales managers)" }],
  },
];
