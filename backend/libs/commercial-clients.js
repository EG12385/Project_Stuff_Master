// Clients of the sales divisions from live billing (BP), not from the Excel monthly pack. The same numbers for everyone who looks: the landing cards,
// the division's reps and a rep's own client list all read these two Metabase questions (SQL in data/metabase/):
//   553 "Commercial - Clients by CRM"   clients and active clients per rep and per branch
//   554 "Commercial - Clients of a CRM" every client linked to one rep (account, company, type, partner, active, last billed, service groups)
//   555 "Commercial - Active SOFs of a CRM" the active SOFs of those clients (the rep's SOF list)
// Active = not stopped in billing and has a billed service line or an active signed SOF.
import { getCard } from "./metabase.js";

const norm = (s) => String(s || "").trim().toLowerCase();
// Division key -> the branch name Metabase uses (the same as libs/commercial.js).
export const LIVE_BRANCH = { "commercial-north": "Northern", "commercial-south": "Winelands", enterprise: "Enterprise" };
// A rep's name in BP when SLiM's list spells it differently.
const BP_NAME = { "eugene v d walt": "Eugene van der Walt" };
export const bpName = (name) => BP_NAME[norm(name)] || String(name || "").trim();
const SERVICE_LABELS = ["Connectivity", "Voice", "Cloud", "Software", "Hardware", "Support"];
const SERVICE_COLS = ["conn", "voice", "cloud", "software", "hardware", "support"];
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const typeLabel = (t) => { const x = norm(t); return x === "reseller" ? "Reseller" : x === "wholesaler" ? "Wholesale" : x === "vsp" ? "VSP" : "Direct"; };
const day = (v) => (v ? String(v).slice(0, 10) : "");

// { branch: { clients, active }, byRep: Map(lowercase BP name -> { clients, active }) } or null when Metabase has no answer.
export const liveTotals = async (divisionKey) => {
  const branch = LIVE_BRANCH[divisionKey];
  if (!branch) return null;
  const r = await getCard(553);
  if (!r.ok || !r.rows.length) return null;
  const mine = r.rows.filter((x) => norm(x.branch) === norm(branch));
  const b = mine.find((x) => x.level === "branch");
  if (!b) return null;
  return {
    branch: { clients: num(b.clients), active: num(b.active) },
    byRep: new Map(mine.filter((x) => x.level === "crm").map((x) => [norm(x.crm), { name: String(x.crm), clients: num(x.clients), active: num(x.active) }])),
  };
};

// One rep's clients as the rows the client list shows (the same shape the monthly pack used). null when Metabase has no answer.
export const liveClientRows = async (repName) => {
  const r = await getCard(554, { text: bpName(repName) });
  if (!r.ok) return null;
  return r.rows.map((x, i) => ({
    kind: "billing", id: `b${i}`, name: `${x.account} - ${x.company}`, type: typeLabel(x.type), status: num(x.active) ? "Active" : "Stopped",
    partner: x.partner_name ? String(x.partner_name) : "", lastOrder: day(x.last_billed), stoppedDate: "",
    services: SERVICE_COLS.map((c, n) => (num(x[c]) ? SERVICE_LABELS[n] : null)).filter(Boolean),
  }));
};

// One rep's active SOFs as the rows the SOF list shows (the same shape the monthly pack used). term = months left on the shortest recurring line, empty = month to month.
export const liveSofRows = async (repName) => {
  const r = await getCard(555, { text: bpName(repName) });
  if (!r.ok) return null;
  return r.rows.map((x) => ({ ref: String(x.sof ?? ""), company: String(x.account ? `${x.account} - ${x.company}` : x.company ?? ""), type: typeLabel(x.type), date: day(x.signed_on), term: x.months_left == null ? "" : String(Math.max(0, Math.round(num(x.months_left)))) }));
};
