// The Operations performance page: the shape of what the server sends (backend/libs/operations.js) and small helpers.
// Every row has a normalised `unit` key. Figures are shown as Metabase answered them; nothing personal is ever sent.

export type UnitKey = "north" | "south" | "msp" | "enterprise" | "networks";
export type UnitFilter = "all" | UnitKey;

// Northern = Leo = North (Centurion); Winelands = Orion = South (Stellenbosch).
export const UNITS: Record<UnitKey, { name: string; short: string; color: string }> = {
  north: { name: "North (Centurion)", short: "North", color: "#47CD9B" },
  south: { name: "South (Stellenbosch)", short: "South", color: "#5B85FF" },
  msp: { name: "MSP", short: "MSP", color: "#FFA05C" },
  enterprise: { name: "Enterprise", short: "Enterprise", color: "#F477B6" },
  networks: { name: "Networks", short: "Networks", color: "#3FCBE2" },
};
export const ALL_UNITS: UnitKey[] = ["north", "south", "msp", "enterprise", "networks"];
// The pipeline and CEL questions only cover these three; Billing and Churn cover all five.
export const PIPELINE_UNITS: UnitKey[] = ["north", "south", "msp"];

export interface OpsRow { unit: UnitKey | "all" | ""; [k: string]: any }
export interface Capped<T = OpsRow> { total: number; rows: T[] }

export interface OperationsData {
  period: string;
  overview: {
    units: OpsRow[]; all: OpsRow | null;
    brief: { yesterday: string; attention: string; focus: string; facts: string } | null;
  };
  pipeline: { stages: any[]; received: any[] };
  cels: { team: any | null; standings: any[]; workload: any[]; daily: any[]; mix: any[]; recap: any[]; mvp: any[]; completed: Capped };
  orders: { register: Capped; flagged: Capped };
  billing: {
    units: OpsRow[]; all: OpsRow | null; fas: any[]; daily: any[];
    lists: { newServices: Capped; billed: Capped; replacements: Capped; migrations: Capped; toBill: Capped; dataQuality: Capped };
  };
  churn: {
    units: OpsRow[]; all: OpsRow | null; recon: any[];
    lists: { outstanding: Capped; removed: Capped; cutoff: Capped; reconciliation: Capped };
  };
  /** Service levels: open orders against their stage limit (backend/libs/operations.js, slaOf) */
  sla: {
    open: number; counted: number; over: number; within: number; pct: number; avgOver: number;
    worst: { order_ref: string; days_over: number; cel: string; url?: string } | null;
    noCel: number; highPriority: number; limits: Record<string, number>;
    buckets: { label: string; orders: number }[];
    byStage: { stage: string; limit: number; open: number; over: number; worst: number }[];
    byUnit: { unit: UnitKey; open: number; over: number; worst: number }[];
    byCel: { cel: string; open: number; over: number; worst: number }[];
  };
  /** 0 = the current billing period; 1 to 3 = that many periods back (Billing and Churn only) */
  back?: number;
  canSummarise: boolean; // the Operations manager and admins may ask for the written summary
  canExport: boolean; // managers and admins may export sections to a workbook
  viewableCels: string[]; // CEL portfolio pages this person may open (the CEL, their manager, admins)
  live: boolean; demo?: boolean; updatedAt: string | null; stale: boolean; missing: number;
}

// One CEL's page (only that CEL's own rows).
export interface CelData {
  period: string; me: any; rank: number; teamSize: number; team: any | null;
  workload: any | null; mix: any | null; recap: any | null;
  orders: OpsRow[]; completed: OpsRow[];
  /** this CEL's completed orders in the four earlier periods, by months back (1 to 4); null = not available */
  history: Record<number, OpsRow[]> | null;
  live: boolean; demo?: boolean; updatedAt: string | null;
}

export const initials = (name: string) => String(name || "?").split(/\s+/).map((x) => x[0]).join("").slice(0, 2).toUpperCase();

// A steady colour per person (people are matched by name, so the same CEL has the same colour in every chart).
const PALETTE = ["#47CD9B", "#5B85FF", "#F477B6", "#3FCBE2", "#A58CFF", "#F5C451", "#FFA05C", "#6EDDB5"];
export const colorFor = (name: string) => {
  let h = 0;
  for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
};

const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
export const sum = (a: unknown[]) => a.reduce<number>((t, v) => t + n(v), 0);

// "R 1 234.50": rand amounts show for everyone who can open the division.
export const rand = (v: unknown, cents = false) => {
  if (typeof v !== "number" || !Number.isFinite(v)) return "–";
  return "R\u00A0" + v.toFixed(cents ? 2 : 0).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0"); // no-break spaces keep an amount on one line
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// "2026-12-07" -> "07 Dec"; anything else is shown as it came.
export const shortDate = (v: unknown) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v ?? ""));
  return m ? `${m[3]} ${MONTHS[Number(m[2]) - 1] ?? ""}` : v ? String(v) : "–";
};
// "2026-12-07" -> "07 Dec 2026"
export const dateYear = (v: unknown) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v ?? ""));
  return m ? `${m[3]} ${MONTHS[Number(m[2]) - 1] ?? ""} ${m[1]}` : v ? String(v) : "–";
};
export const monthYear = (v: unknown) => {
  const m = /^(\d{4})-(\d{2})/.exec(String(v ?? ""));
  return m ? `${MONTHS[Number(m[2]) - 1] ?? ""} ${m[1]}` : v ? String(v) : "–";
};
export const num1 = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v.toFixed(1) : "–");

// The stage limits the pipeline uses today (days).
export const STAGE_LIMITS: Record<string, number> = { "Request Check": 1, Vetting: 2, Invoicing: 2, Operations: 30 };

// How a business unit or branch name from the data is read on screen (Estelle, 10 Dec 2026): Winelands and Orion are
// "South (Stellenbosch)"; Northern and Leo are "North (Centurion)". Mirrors backend/libs/places.js. Anything else is left as it is.
const PLACE: Record<string, string> = {
  winelands: "South (Stellenbosch)", orion: "South (Stellenbosch)", south: "South (Stellenbosch)",
  northern: "North (Centurion)", leo: "North (Centurion)", north: "North (Centurion)",
};
export const placeName = (v: unknown): string => PLACE[String(v ?? "").trim().toLowerCase()] ?? String(v ?? "");

// The same rule for a sentence written by the data ("Orion is normally billed by ..."): only the whole words Winelands, Orion, Northern and Leo change.
// Ticket and order subjects are not passed through this; they are the title as it was typed in Aluxium.
export const placeText = (v: unknown): string =>
  String(v ?? "").replace(/\b(Winelands|Orion|Northern|Leo)\b/g, (w) => placeName(w));
