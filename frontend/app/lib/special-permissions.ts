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
    title: "Performance: monthly packs",
    hint: "Who imports each division's monthly Excel workbook. To let someone VIEW the packs (figures, targets and billing clients), give them the Performance section access above. Admins can always import and view.",
    options: [
      { key: "performance:commercial-north", label: "Commercial North pack" },
      { key: "performance:commercial-south", label: "Commercial South pack" },
    ],
  },
  {
    id: "vetting",
    title: "Vetting",
    hint: "For the people who vet new customers: they are told about new requests, review the documents, run the credit check and approve or decline. Admins and Super Admins can always do this.",
    options: [{ key: "vetting:manage", label: "Vetting officer" }],
  },
  {
    id: "agents",
    title: "Tools: Globe Intelligent Agents",
    hint: "For the people who create and look after the agents: they add agents and change the ones they created, see the ratings and comments, keep the change log and can download the data. Admins and Super Admins can change every agent.",
    options: [{ key: "agents:manage", label: "AI Agent creator" }],
  },
];
