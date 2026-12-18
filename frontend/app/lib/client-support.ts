// The Support section of the client page: the tickets of one client account (its own and those logged by its customers) and what they say about
// where the client struggles. The server sends the last 400 days of tickets; the period choice and every figure below are worked out here, so
// changing the period is instant. Plain rules, no AI call.
export type ClientTicket = {
  ticket: number; url: string; subject: string; desk: string; status: string; open: boolean; priority: string; agent: string; client: string;
  loggedBy: "Reseller" | "Customer"; created: string; closed: string; daysToResolve: number | null; slaResponse: string; slaResolve: string; tags: string[];
};
export type ClientSupportData = {
  account: string; company: string; customers: number; tickets: ClientTicket[]; capped: boolean; available: boolean;
  live: boolean; demo: boolean; updatedAt: string | null; stale: boolean;
};

export type PeriodKey = "7d" | "30d" | "90d" | "ytd" | "custom";
export const PERIODS: [PeriodKey, string][] = [["7d", "Last 7 days"], ["30d", "Last 30 days"], ["90d", "Last 90 days"], ["ytd", "This year"], ["custom", "Custom range"]];

const DAY = 86_400_000;
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export type Range = { from: string; to: string; label: string };
export const rangeOf = (key: PeriodKey, custom: { from: string; to: string }, now = new Date()): Range => {
  const to = ymd(now);
  if (key === "custom") return custom.from && custom.to && custom.from <= custom.to ? { from: custom.from, to: custom.to, label: `${custom.from} to ${custom.to}` } : { from: ymd(new Date(now.getTime() - 29 * DAY)), to, label: "Last 30 days" };
  if (key === "ytd") return { from: `${now.getFullYear()}-01-01`, to, label: `This year (${now.getFullYear()})` };
  const days = key === "7d" ? 7 : key === "30d" ? 30 : 90;
  return { from: ymd(new Date(now.getTime() - (days - 1) * DAY)), to, label: `Last ${days} days` };
};
// The same length of time just before the range, to say whether things are getting better or worse.
export const previousRange = (r: Range): Range => {
  const a = new Date(`${r.from}T00:00:00`), b = new Date(`${r.to}T00:00:00`);
  const len = Math.round((b.getTime() - a.getTime()) / DAY) + 1;
  return { from: ymd(new Date(a.getTime() - len * DAY)), to: ymd(new Date(a.getTime() - DAY)), label: "the period before" };
};
const inRange = (iso: string, r: Range) => !!iso && iso >= r.from && iso <= r.to;

// What a ticket is about, from its subject and tags. The first match wins; the words are the ones the support desks use.
export const THEMES: { name: string; re: RegExp; fix: string }[] = [
  { name: "Connectivity faults", re: /fibre|fiber|ftth|fttb|\blte\b|line down|link down|router|offline|no (internet|connection)|slow|speed|latency|packet|loss|dropping|unreachable|connectivity|radius|\bip block/i, fix: "Agree a first-line fault check the reseller runs before logging (power, router lights, line test) and send them the fault-logging guide." },
  { name: "Voice and PBX", re: /3cx|pbx|\bsip\b|extension|dial ?tone|one-?way|audio|trunk|did\b|\bdids\b|voice|call(s)? (drop|fail)|ringing|registering|vodia|porting/i, fix: "Offer a short voice-setup session (3CX, SIP trunk and extension basics) and share the common-fault checklist." },
  { name: "Email and mailboxes", re: /e-?mail|mailbox|outlook|exchange|smtp|spam|\bmx\b|domain|dns|office 365|microsoft 365|m365/i, fix: "Point the reseller to the self-service mailbox and DNS guide and agree who owns mail changes." },
  { name: "Billing and invoices", re: /invoice|billing|billed|statement|credit note|incorrect amount|payment|debit order|pro ?rata/i, fix: "Raise recurring billing questions with the CRM and Finance directly, and check the invoices go to the right contact." },
  { name: "Orders and installations", re: /install|new order|order|activation|migrat|upgrade|downgrade|cancel|quote|port in|site visit|delivery|relocat/i, fix: "Review the order hand-over (full site details, contact on site) so installations are not delayed by missing information." },
  { name: "Access and passwords", re: /password|login|log in|locked|2fa|mfa|access|permission|account (locked|disabled)/i, fix: "Give the reseller a password-reset and access guide so their staff can do the simple resets themselves." },
  { name: "Hosting and servers", re: /server|vps|hosting|cloud|backup|storage|website|ssl|certificate|firewall|vpn/i, fix: "Agree monitoring and a maintenance window, and check whether a managed service would fit." },
];
export const themeOf = (t: ClientTicket) => {
  const text = `${t.subject} ${t.tags.join(" ")}`;
  return THEMES.find((x) => x.re.test(text))?.name ?? "Other";
};

type Count = { name: string; count: number };
const tally = (items: string[], top = 8): Count[] => {
  const m = new Map<string, number>();
  for (const i of items) m.set(i, (m.get(i) ?? 0) + 1);
  return [...m.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, top);
};
const avg = (n: number[]) => (n.length ? Math.round((n.reduce((s, x) => s + x, 0) / n.length) * 10) / 10 : null);
const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : null);

export type Analysis = {
  range: Range; tickets: ClientTicket[]; total: number; previous: number; change: number | null; open: number; closed: number; overdueOpen: number;
  own: number; byCustomers: number; avgDays: number | null; slaMet: number | null; slaTickets: number; p1: number;
  themes: Count[]; tags: Count[]; customers: Count[]; priorities: Count[]; desks: Count[]; trend: { label: string; count: number; own: number; customers: number }[]; trendUnit: "day" | "week" | "month";
  advice: { theme: string; share: number; count: number; fix: string }[]; repeat: { subject: string; count: number }[];
};

// compare = false for a year to date, which has no fair "period before" in the 400 days held.
export const analyse = (all: ClientTicket[], range: Range, compare = true): Analysis => {
  const tickets = all.filter((t) => inRange(t.created, range));
  const prev = !compare ? 0 : all.filter((t) => inRange(t.created, previousRange(range))).length;
  const done = tickets.filter((t) => !t.open);
  const sla = tickets.filter((t) => t.slaResponse || t.slaResolve);
  const slaOk = sla.filter((t) => t.slaResponse !== "out_sla" && t.slaResolve !== "out_sla");
  const themes = tally(tickets.map(themeOf), 10);
  // The trend: days for a week, weeks for a month or three, months beyond that.
  const a = new Date(`${range.from}T00:00:00`), b = new Date(`${range.to}T00:00:00`);
  const span = Math.round((b.getTime() - a.getTime()) / DAY) + 1;
  const unit: Analysis["trendUnit"] = span <= 14 ? "day" : span <= 100 ? "week" : "month";
  const key = (iso: string) => {
    if (unit === "day") return iso;
    const d = new Date(`${iso}T00:00:00`);
    if (unit === "month") return iso.slice(0, 7);
    const w = new Date(d.getTime() - ((d.getDay() + 6) % 7) * DAY); // the Monday of that week
    return ymd(w);
  };
  const buckets = new Map<string, { count: number; own: number; customers: number }>();
  const first = key(range.from);
  for (let d = new Date(`${first.length === 7 ? first + "-01" : first}T00:00:00`); ymd(d) <= range.to; d = unit === "day" ? new Date(d.getTime() + DAY) : unit === "week" ? new Date(d.getTime() + 7 * DAY) : new Date(d.getFullYear(), d.getMonth() + 1, 1)) buckets.set(key(ymd(d)), { count: 0, own: 0, customers: 0 });
  for (const t of tickets) { const e = buckets.get(key(t.created)); if (e) { e.count++; if (t.loggedBy === "Reseller") e.own++; else e.customers++; } }
  const label = (k: string) => (unit === "month" ? new Date(`${k}-01T00:00:00`).toLocaleDateString("en-ZA", { month: "short", year: "2-digit" }) : new Date(`${k}T00:00:00`).toLocaleDateString("en-ZA", { day: "numeric", month: "short" }));
  const repeat = tally(tickets.map((t) => t.subject.replace(/^.*? - /, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim()).filter((s) => s.length > 6), 50).filter((x) => x.count >= 3).slice(0, 6).map((x) => ({ subject: x.name, count: x.count }));
  return {
    range, tickets, total: tickets.length, previous: prev, change: prev ? Math.round((100 * (tickets.length - prev)) / prev) : null,
    open: tickets.filter((t) => t.open).length, closed: done.length, overdueOpen: tickets.filter((t) => t.open && (t.slaResolve === "out_sla" || t.slaResponse === "out_sla")).length,
    own: tickets.filter((t) => t.loggedBy === "Reseller").length, byCustomers: tickets.filter((t) => t.loggedBy === "Customer").length,
    avgDays: avg(done.map((t) => t.daysToResolve).filter((n): n is number => n != null)), slaMet: pct(slaOk.length, sla.length), slaTickets: sla.length, p1: tickets.filter((t) => t.priority === "Priority 1").length,
    themes, tags: tally(tickets.flatMap((t) => t.tags), 8), customers: tally(tickets.filter((t) => t.loggedBy === "Customer").map((t) => t.client), 8), priorities: tally(tickets.map((t) => t.priority), 5), desks: tally(tickets.map((t) => t.desk), 5),
    trend: [...buckets.entries()].sort((x, y) => x[0].localeCompare(y[0])).map(([k, v]) => ({ label: label(k), ...v })), trendUnit: unit,
    advice: themes.filter((x) => x.name !== "Other" && x.count >= 3).slice(0, 3).map((x) => ({ theme: x.name, count: x.count, share: Math.round((100 * x.count) / Math.max(1, tickets.length)), fix: THEMES.find((t) => t.name === x.name)?.fix ?? "" })),
    repeat,
  };
};
