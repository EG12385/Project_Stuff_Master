// The agents on the Globe Intelligent Agents page come from the database (tools_agents) and are added and changed by
// AI Agent creators. This file holds the shared types and the choices an agent has (icons). Colours: lib/palette.ts.
import { colorOf } from "@/lib/palette";

export type IconKey = "wifi" | "phone" | "cloud" | "shield" | "db" | "chart" | "calc" | "doc" | "chat" | "bp" | "ticket" | "users";

export const ICON_OPTIONS: { key: IconKey; label: string }[] = [
  { key: "wifi", label: "Connectivity" }, { key: "phone", label: "Phone" }, { key: "cloud", label: "Cloud" }, { key: "shield", label: "Security" },
  { key: "db", label: "Data" }, { key: "chart", label: "Chart" }, { key: "calc", label: "Calculator" }, { key: "doc", label: "Document" },
  { key: "chat", label: "Chat" }, { key: "bp", label: "Network" }, { key: "ticket", label: "Ticket" }, { key: "users", label: "People" },
];

export type AgentStatus = "active" | "leave" | "sick" | "study" | "retired";

/** The prompt boxes an Agent Creator fills in (only sent to people who can edit agents). */
export interface AgentExample { question: string; answer: string; sources: string; handoff: boolean }
export interface AgentConfig {
  prompt: { role: string; knows: string; neverDo: string[]; howTo: string[]; examples: AgentExample[] };
  /** "provider:model" from what is configured on the server; "" = the server's setting */
  model: string;
  tier: "fast" | "smart";
  /** reads client data: local models only */
  sensitive: boolean;
  /** may read a public website link a rep gives in the chat */
  webReview?: boolean;
}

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
  /** what the card button says, e.g. "Guide me, Stella!" (empty = "Let's roll, <name>!") */
  buttonLabel?: string;
  /** first line of the chat; {name} and {agent} are filled in (empty = the standard greeting) */
  greeting?: string;
  /** the "check with ..." sentence the Agent Creator typed (empty = the agent's own default) */
  checkLine?: string;
  /** the sentence actually shown (the typed one, or the agent's default) */
  checkNote?: string;
  hidden: boolean;
  /** this person has Agent Creator access (or is an admin) and may edit any agent */
  canEdit: boolean;
  /** a published agent that answers questions; the button reads "Let's roll, <name>!" (unless it is away, see status) */
  live?: boolean;
  /** false = a Joiner: still being built and trained */
  published?: boolean;
  /** reads client data: the chat asks for a client ID first */
  readsClientData?: boolean;
  /** the chat accepts a public website link */
  readsWebsites?: boolean;
  status?: AgentStatus;
  statusLabel?: string;
  /** shown instead of "Let's roll" when the agent is on leave, off sick or on study leave */
  statusMessage?: string;
  statusNote?: string;
  retiredAt?: string | null;
  retiredReason?: string;
  createdByName: string;
  createdAt?: string;
  updatedAt: string;
  config?: AgentConfig;
}

export const STATUS_OPTIONS: { key: AgentStatus; label: string; help: string }[] = [
  { key: "active", label: "Active", help: "Working as normal." },
  { key: "leave", label: "Temporarily on Leave…", help: "Switched off for now; the card says it is on leave." },
  { key: "sick", label: "Off Sick, will be back soon…", help: "Something is wrong and is being fixed." },
  { key: "study", label: "On Study Leave…", help: "Being trained on new knowledge or a new prompt." },
  { key: "retired", label: "Retired", help: "Permanently removed. Moves to the Agents Academy." },
];

export interface Agent extends AgentRecord {
  color: string; // accent, from the palette
  dark: string; // darker shade of the accent
  tiles: [IconKey, IconKey, IconKey, IconKey]; // the products and data shown around the agent
  /** has a sample conversation to try (the button becomes "Let's go, <name>!") */
  demo: boolean;
}

// Only these agents have a conversation built so far. A new agent shows "Building in Progress!" until a developer
// builds its conversation and adds its id here.
export const HAS_CONVERSATION = new Set(["archie"]);

export const toAgent = (r: AgentRecord): Agent => {
  const c = colorOf(r.colorId);
  const t = [...r.tiles, "doc", "doc", "doc", "doc"].slice(0, 4) as Agent["tiles"];
  return { ...r, tiles: t, color: c.color, dark: c.dark, demo: HAS_CONVERSATION.has(r.id) };
};
