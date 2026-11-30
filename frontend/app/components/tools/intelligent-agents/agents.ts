// SAMPLE content for the Globe Intelligent Agents page. These agents are proposals: names,
// scope and tools are still to be agreed, and none of them is live yet. Replace this list
// (or move it to the database) when the real agents are defined.

export type IconKey = "wifi" | "phone" | "cloud" | "shield" | "db" | "chart" | "calc" | "doc" | "chat" | "bp" | "ticket" | "users";

export interface Agent {
  id: string;
  name: string;
  role: string;
  color: string; // accent
  dark: string; // darker shade of the accent
  tiles: [IconKey, IconKey, IconKey, IconKey]; // the products and data shown around the agent
  trained: string;
  knowledge: string[];
  limitation: string;
  useWhen: string;
  /** has a sample conversation to try (the button becomes "Let's go, <name>!") */
  demo?: boolean;
}

export const AGENTS: Agent[] = [
  {
    id: "wheeler", name: "Wheeler", role: "Product guide", color: "#3FCBE2", dark: "#08869E", tiles: ["wifi", "phone", "cloud", "shield"],
    trained: "Answering what a product is, who it is for and how it helps, across the whole ICTGlobe catalogue.",
    knowledge: ["Product Wheel catalogue", "ictglobe.com summaries", "Compare products"],
    limitation: "Does not quote prices or check coverage at an address, and never invents product details.",
    useWhen: "A customer asks what something is, or you need a quick comparison.",
  },
  {
    id: "archie", name: "Archie", role: "Solutions architect", color: "#FFA05C", dark: "#C2540E", tiles: ["bp", "doc", "cloud", "phone"],
    trained: "Turning a customer situation into suggested products, questions to ask and what to check.",
    knowledge: ["Solutions Architect scenarios", "Discovery questions", "Draft email and PDF"],
    limitation: "Does not confirm feasibility or pricing. A person reviews every recommendation before you quote.",
    useWhen: "You have a new customer scenario and need a good starting point.",
    demo: true,
  },
  {
    id: "quinn", name: "Quinn", role: "Quote builder", color: "#47CD9B", dark: "#1A8463", tiles: ["calc", "doc", "chart", "phone"],
    trained: "Drafting a first customer quote from the products you have chosen.",
    knowledge: ["Sales Calculator", "Approved price list (to be confirmed)", "Quote templates"],
    limitation: "Drafts only. A person approves every quote, and only approved prices and discounts are used.",
    useWhen: "You have agreed the solution and need a first draft quote.",
  },
  {
    id: "sage", name: "Sage", role: "Support triage", color: "#FF5C5C", dark: "#B3261E", tiles: ["ticket", "chat", "shield", "wifi"],
    trained: "First-line help: sorting a customer issue, suggesting checks and choosing the right ticket.",
    knowledge: ["Support knowledge base", "Log-a-ticket link", "Common fixes"],
    limitation: "Cannot change customer services or see live networks. Passes to ICTGlobe support when unsure.",
    useWhen: "A customer reports a problem and you need the right next step.",
  },
  {
    id: "ledger", name: "Ledger", role: "Account review", color: "#A58CFF", dark: "#6B46F5", tiles: ["chart", "doc", "db", "users"],
    trained: "Preparing quarterly reseller account reviews and spotting growth opportunities.",
    knowledge: ["Billing summaries", "Review rules", "Totals per reseller"],
    limitation: "Internal use only. Never shows commission data or individual customer bills.",
    useWhen: "You are preparing a reseller review meeting.",
  },
  {
    id: "pulse", name: "Pulse", role: "Performance insights", color: "#F477B6", dark: "#B82C72", tiles: ["chart", "db", "cloud", "users"],
    trained: "Explaining in plain language how a division is performing and what changed.",
    knowledge: ["Aluxium data (read-only)", "Billing data (read-only)", "Division dashboards"],
    limitation: "Reads data and never changes it. Figures are only as fresh as the last data sync.",
    useWhen: "You need a quick summary before a performance meeting.",
  },
];
