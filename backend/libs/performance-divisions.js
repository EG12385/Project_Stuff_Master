// The divisions shown in the Performance section (v1's eight division pages, in v1's order).
// kind "sales": has sales reps with client lists, built from Onboarding records and Vetting cases (branch = the
//   Onboarding "branch" value). "brief": a short page for now; the monthly performance pack follows later.
// `reps` are the sales reps named in v1. Reps found in the data are added automatically.
// `pack`: this division has a monthly performance pack imported from an Excel workbook ("commercial" = the Commercial
// workbook used by Commercial North and South). Who may import: Special Permission "performance:<division key>".
// Who may view the pack: admins, the importers, and anyone with the module grant "performance".
export const DIVISIONS = [
  { key: "finance", name: "Finance", kind: "brief", description: "Debtors, billing and collections." },
  {
    key: "commercial-north", name: "Commercial North", kind: "sales", branch: "ICT North", pack: "commercial",
    description: "Sales performance and client portfolio per sales rep.",
    reps: ["Carmen Furstenburg", "Chantelle Linford", "John Botha", "Nadine Winterbach"],
  },
  {
    key: "commercial-south", name: "Commercial South", kind: "sales", branch: "ICT South", pack: "commercial",
    description: "Sales performance and client portfolio per sales rep.",
    reps: ["Eugene v d Walt", "Jason Myburgh", "Lauren Cornelius", "Phil Cronje"],
  },
  { key: "enterprise", name: "Enterprise", kind: "sales", branch: "Enterprise", description: "Enterprise sales and client portfolio.", reps: [] },
  { key: "operations", name: "Operations", kind: "brief", description: "Orders, deployment and service levels." },
  { key: "support", name: "Support", kind: "brief", description: "Tickets, queues and service levels." },
  { key: "service-edge", name: "Service Edge", kind: "brief", description: "Service Edge performance." },
  { key: "project-management", name: "Project Management", kind: "brief", description: "Delivery of internal and client projects." },
];
