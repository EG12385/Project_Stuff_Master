// The divisions shown in the Performance section (the eight divisions, in the same order as the Dashboard cards).
// kind "sales": has sales reps with client lists, built from Onboarding records and Vetting cases (branch = the
//   Onboarding "branch" value). "brief": a short page for now; the monthly performance pack follows later.
// `dept` / `region`: a person belongs to a division when their Members profile has that department (and region, where set).
// `reps` are the sales reps named in v1. Reps found in the data are added automatically.
// `pack`: this division has a monthly performance pack imported from an Excel workbook ("commercial" = the Commercial
// workbook used by Commercial North and South). Who may import: Special Permission "performance:<division key>".
// Who may view the pack: admins, the importers, and anyone with the module grant "performance".
export const DIVISIONS = [
  { key: "operations", name: "Operations", kind: "brief", dept: "Operations", description: "Orders, deployment and service levels." },
  { key: "support", name: "Channel Support", kind: "brief", dept: "Support", description: "Tickets, queues and service levels." },
  { key: "service-edge", name: "Direct Support", kind: "brief", dept: "Service Edge", description: "Direct Support performance." },
  { key: "finance", name: "Finance", kind: "brief", dept: "Finance", description: "Debtors, billing and collections." },
  {
    key: "commercial-north", name: "Commercial North", kind: "sales", branch: "ICT North", pack: "commercial", dept: "Commercial", region: "North",
    description: "Sales performance and client portfolio per sales rep.",
    reps: ["Carmen Furstenburg", "Chantelle Linford", "John Botha", "Nadine Winterbach"],
  },
  {
    key: "commercial-south", name: "Commercial South", kind: "sales", branch: "ICT South", pack: "commercial", dept: "Commercial", region: "South",
    description: "Sales performance and client portfolio per sales rep.",
    reps: ["Eugene v d Walt", "Jason Myburgh", "Lauren Cornelius", "Phil Cronje"],
  },
  { key: "enterprise", name: "Enterprise", kind: "sales", branch: "Enterprise", dept: "Enterprise", description: "Enterprise sales and client portfolio.", reps: ["Joe Joubert"],
    // Enterprise is run separately from the Operations division: one manager, one CRM (the rep above) and one CEL, who works the "Enterprise Orders" team in Aluxium.
    team: { manager: "Craig Green", crm: "Joe Joubert", cel: "Ronel Louw" } },
  { key: "project-management", name: "Project Management", kind: "brief", dept: "Projects", description: "Delivery of internal and client projects." },
];
