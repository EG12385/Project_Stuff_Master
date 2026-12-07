// The agents on the Globe Intelligent Agents page come from the database (tools_agents) and are added and changed by
// AI Agent creators. This file holds the shared types and the choices an agent has (icons). Colours: lib/palette.ts.
import { colorOf } from "@/lib/palette";

export type IconKey = "wifi" | "phone" | "cloud" | "shield" | "db" | "chart" | "calc" | "doc" | "chat" | "bp" | "ticket" | "users";

export const ICON_OPTIONS: { key: IconKey; label: string }[] = [
  { key: "wifi", label: "Connectivity" }, { key: "phone", label: "Phone" }, { key: "cloud", label: "Cloud" }, { key: "shield", label: "Security" },
  { key: "db", label: "Data" }, { key: "chart", label: "Chart" }, { key: "calc", label: "Calculator" }, { key: "doc", label: "Document" },
  { key: "chat", label: "Chat" }, { key: "bp", label: "Network" }, { key: "ticket", label: "Ticket" }, { key: "users", label: "People" },
];

/** What the server sends for one agent. */
export interface AgentRecord {
  id: string;
  name: string;
  role: string;
  colorId: string;
  tiles: IconKey[];
  trained: string;
  knowledge: string[];
  limitation: string;
  useWhen: string;
  hidden: boolean;
  /** this person may change this agent (its creator, or an admin) */
  canEdit: boolean;
  /** a real agent that answers questions (it has a brief on the server); the button reads "Let's roll, <name>!" */
  live?: boolean;
  createdByName: string;
  updatedAt: string;
}

export interface Agent extends AgentRecord {
  color: string; // accent, from the palette
  dark: string; // darker shade of the accent
  tiles: [IconKey, IconKey, IconKey, IconKey]; // the products and data shown around the agent
  /** has a sample conversation to try (the button becomes "Let's go, <name>!") */
  demo: boolean;
}

// Only these agents have a conversation built so far. A new agent shows "Planning in Progress!" until a developer
// builds its conversation and adds its id here.
export const HAS_CONVERSATION = new Set(["archie"]);

export const toAgent = (r: AgentRecord): Agent => {
  const c = colorOf(r.colorId);
  const t = [...r.tiles, "doc", "doc", "doc", "doc"].slice(0, 4) as Agent["tiles"];
  return { ...r, tiles: t, color: c.color, dark: c.dark, demo: HAS_CONVERSATION.has(r.id) };
};
