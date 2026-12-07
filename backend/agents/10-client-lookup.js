// =====================================================================================
// SLiM AGENTS - STEP 10: CLIENT LOOKUP (the account review)
// =====================================================================================
// An agent that reads client data (marked "reads client data", local model only) does not search the client sheet by
// words. The rep gives ONE client ID (the short billing account code) and CODE does the rest:
//   1. find that one client in the approved client data
//   2. check the rep may see it (their own client; Agent Creators and admins see all)
//   3. build a short fact sheet of the client's current services
//   4. work out the opportunities from the approved add-on rules ("has X, lacks Y, suggest Z")
//   5. work out contracts that have ended or are about to end
// The model is then handed ONLY that one client's fact sheet and the opportunities, and writes the explanation. It cannot
// see another client, and it cannot invent an opportunity, because every suggestion is an item that code produced.
//
// How to read this file:
//   PART 1  Dates and column layout
//   PART 2  The analysis (pure functions, easy to test)
//   PART 3  The loader the chat route calls

import { tidy } from "./02-safety-kit.js";
import { hasSpecial } from "../libs/special-permissions.js";

// -------------------------------------------------------------------------------------
// PART 1 - DATES AND COLUMN LAYOUT
// -------------------------------------------------------------------------------------
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const fmtDate = (d) => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; // words, so a date never looks like a phone number

export const parseDate = (text) => {
  const t = String(text || "").trim();
  let m = t.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  m = t.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (m) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  m = t.match(/^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4})/);
  if (m) { const i = MONTHS.findIndex((x) => x.toLowerCase() === m[2].toLowerCase()); if (i >= 0) return new Date(Date.UTC(+m[3], i, +m[1])); }
  return null;
};
const addMonths = (d, n) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, d.getUTCDate()));
const DAY = 86400000;

// Which column is which, found from the headings (the sheet is uploaded by a person, so we do not assume the order).
const at = (cols, re) => cols.findIndex((c) => re.test(c.name));
export const layoutOf = (s) => {
  const cols = s.columns || [];
  return {
    key: cols.findIndex((c) => c.role === "key"), title: cols.findIndex((c) => c.role === "title"),
    rep: at(cols, /\b(sales ?rep|rep|account manager|salesperson|sales person)\b/i),
    status: at(cols, /status/i), start: at(cols, /start/i), term: at(cols, /term|contract/i),
    product: at(cols, /^(product|service|item|description)(?!\s*code)/i),
    plist: cols.findIndex((c) => /^products?\s*\(/i.test(c.name)), // one cell with all of a client's products: "Name (12m) x2; Name (36m)"
    priority: at(cols, /^priority/i),
  };
};
// What this sheet cannot tell us (used in the fact sheet and when nothing could be worked out).
const gapsOf = (L) => [L.product < 0 && "product names", L.start < 0 && "service start dates", (L.start < 0 || L.term < 0) && "contract end dates"].filter(Boolean);
const INACTIVE =/cancel|terminat|inactive|closed|suspend|expired|ended/i;

// -------------------------------------------------------------------------------------
// PART 2 - THE ANALYSIS
// -------------------------------------------------------------------------------------
const CODE_SHAPE = /^(?=.*[A-Z])(?=.*\d)[A-Z0-9]{3,12}$/; // letters and digits, like ICHA027

// Which client does the question name? mode: "ok" | "no-code" | "not-found" | "many"
export const findClient = (question, clientSources) => {
  const tokens = [...new Set(String(question || "").toUpperCase().match(/[A-Z0-9]{3,12}/g) || [])];
  const known = new Map(); // code -> { source, rows }
  for (const s of clientSources) {
    const L = layoutOf(s);
    if (L.key < 0) continue;
    for (const r of s.rows) {
      const code = String(r[L.key] || "").toUpperCase().trim();
      if (!code) continue;
      if (!known.has(code)) known.set(code, { source: s, rows: [] });
      if (known.get(code).source === s) known.get(code).rows.push(r);
    }
  }
  const hits = tokens.filter((t) => known.has(t));
  if (hits.length > 1) return { mode: "many" };
  if (hits.length === 1) return { mode: "ok", code: hits[0], ...known.get(hits[0]) };
  return { mode: tokens.some((t) => CODE_SHAPE.test(t)) ? "not-found" : "no-code" };
};

// May this person see this client? Agent Creators, admins and people with "agents:allclients" (e.g. sales managers) see all; anybody else only their own clients.
// No rep column in the sheet = nobody but them (safe default).
export const mayView = (user, source, rows) => {
  if (hasSpecial(user, "agents:manage") || hasSpecial(user, "agents:allclients")) return true;
  const L = layoutOf(source);
  if (L.rep < 0 || !user?.name) return false;
  const me = tidy(user.name);
  return rows.length > 0 && rows.every((r) => tidy(r[L.rep]) === me);
};

const isActive = (r, L) => L.status < 0 || !INACTIVE.test(r[L.status] || "");

const factText = (code, source, rows, map = new Map()) => {
  const L = layoutOf(source);
  const cols = source.columns;
  const skip = new Set([L.key, L.title, L.rep]);
  const first = rows[0];
  const head = [`Client ${code}${L.title >= 0 && first[L.title] ? `, ${first[L.title]}` : ""}.`, L.rep >= 0 && first[L.rep] ? `Sales rep: ${first[L.rep]}.` : ""].filter(Boolean).join(" ");
  const lines = rows.slice(0, 40).map((r, i) => {
    const parts = cols.map((c, j) => {
      if (skip.has(j) || !r[j]) return "";
      const d = j === L.start ? parseDate(r[j]) : null;
      return `${c.name}: ${d ? fmtDate(d) : j === L.plist ? productItems(r[j], map).join("; ") : r[j]}`;
    }).filter(Boolean);
    return `${i + 1}) ${parts.join("; ")}`;
  });
  // Say plainly what this sheet does NOT hold, so the model never mistakes missing information for "nothing to report".
  const gaps = gapsOf(L);
  const note = gaps.length ? ` NOT in this data (you cannot tell): ${gaps.join(", ")}.` : "";
  return (`${head} Current services: ${lines.join(" ")}`.slice(0, 2400) + note);
};

const terms = (text) => String(text || "").split(/[|;]/).map((t) => tidy(t)).filter(Boolean);

// Opportunities from the approved add-on rules. Every rule is "if the client HAS (any of) X and does NOT have (any of) Y,
// suggest Z because ...". Matching is on the words in the client's active services.
export const opportunities = (rows, source, pairSources) => {
  const L = layoutOf(source);
  const active = rows.filter((r) => isActive(r, L));
  const blob = tidy(active.map((r) => r.join(" ")).join(" | "));
  const out = [];
  for (const p of pairSources) {
    const ix = (role) => p.columns.findIndex((c) => c.role === role);
    const [h, m, s, w] = [ix("has"), ix("missing"), ix("suggest"), ix("why")];
    for (const r of p.rows) {
      const has = terms(r[h]), missing = m >= 0 ? terms(r[m]) : [], suggest = String(r[s] || "").trim();
      if (!has.length || !suggest) continue;
      const matched = has.find((t) => blob.includes(t));
      if (!matched) continue;
      if (missing.some((t) => blob.includes(t))) continue; // they already have it
      if (blob.includes(tidy(suggest))) continue;           // they already have the suggested product
      out.push({ suggest, why: w >= 0 ? String(r[w] || "").trim() : "", has: matched, missing: missing.join(" or ") });
    }
  }
  const seen = new Set();
  return out.filter((o) => (seen.has(o.suggest) ? false : seen.add(o.suggest))).slice(0, 8);
};

// ---- Product names. Items in the billing system are often codes (SIP-NR). An approved "Product names" sheet turns a code into
// a plain name. A title that already reads as words is left alone; a code with no name becomes "Unnamed product" (never a code).
const looksNamed = (t) => /[a-z]{4,}/.test(t);
export const nameMap = (sources) => {
  const m = new Map();
  for (const s of sources || []) {
    const c = (s.columns || []).findIndex((x) => x.role === "code"), n = (s.columns || []).findIndex((x) => x.role === "name");
    if (c < 0 || n < 0) continue;
    for (const r of s.rows) { const k = tidy(r[c]); const v = String(r[n] || "").trim(); if (k && v) m.set(k, v); }
  }
  return m;
};
const ITEM = /^(.*?)(?: \((?:(\d+)m|(month-to-month))\))?(?: x(\d+))?$/;
const plainName = (title, map) => (looksNamed(title) || (!map.size) ? title : map.get(tidy(title)) || "Unnamed product");
const termWords = (months, mtm) => (mtm ? "month-to-month" : months && Number(months) > 1 ? `${Number(months)}-month term` : "");
// "Name (12m) x2; and 3 more"  ->  [{ text: "Fibre 100/100, 12-month term (x2)" }, ...]
export const productItems = (cell, map) => String(cell || "").split("; ").map((x) => x.trim()).filter(Boolean).map((item) => {
  const m = item.match(ITEM);
  if (!m || /^and \d+ more$/.test(item)) return item;
  const t = termWords(m[2], m[3]);
  return `${plainName(m[1].trim(), map)}${t ? ", " + t : ""}${m[4] ? ` (x${m[4]})` : ""}`;
});

// Contracts that have ended or end within 120 days (needs a start date and a term in months).
export const renewals = (rows, source, now = new Date()) => {
  const L = layoutOf(source);
  if (L.start < 0 || L.term < 0) return [];
  const out = [];
  for (const r of rows.filter((x) => isActive(x, L))) {
    const start = parseDate(r[L.start]); const months = parseInt(String(r[L.term]).replace(/\D/g, ""), 10);
    if (!start || !months) continue;
    const end = addMonths(start, months); const days = Math.round((end.getTime() - now.getTime()) / DAY);
    const name = (L.product >= 0 && r[L.product]) || "A service";
    if (days < 0) out.push({ name, text: `The ${months}-month term ended on ${fmtDate(end)}, so it is now past its term and a good time to review it.` });
    else if (days <= 120) out.push({ name, text: `The ${months}-month term ends on ${fmtDate(end)}, in about ${days} days.` });
  }
  return out.slice(0, 8);
};

// Everything ICTGlobe bills this client, as lowercase text: the raw cells (item codes included) and the plain names.
export const billedText = (rows, source, map = new Map()) => {
  const L = layoutOf(source);
  const live = rows.filter((r) => isActive(r, L));
  const plain = L.plist >= 0 ? live.flatMap((r) => productItems(r[L.plist], map)) : [];
  // Only the columns that describe what is billed: never the client's name, code or rep (a name like "Dr Smith" must not look like a service).
  const skip = new Set([L.key, L.title, L.rep]);
  const cols = (source.columns || []).map((c, j) => j).filter((j) => (j === L.plist || j === L.product || /categor/i.test(source.columns[j].name)) && !skip.has(j));
  const use = cols.length ? cols : (source.columns || []).map((c, j) => j).filter((j) => !skip.has(j));
  return (live.map((r) => use.map((j) => r[j] || "").join(" ")).join(" | ") + " | " + plain.join(" | ")).toLowerCase();
};

// The part of the reply that CODE writes, so it is always right: the client's name, priority and the products in use with their terms.
export const summaryOf = (code, source, rows, map = new Map()) => {
  const L = layoutOf(source);
  const first = rows[0];
  const name = (L.title >= 0 && first[L.title]) || code;
  const head = `${name} (${code})${L.rep >= 0 && first[L.rep] ? `, sales rep ${first[L.rep]}` : ""}`;
  const pri = L.priority >= 0 && first[L.priority] ? `\nPriority: ${first[L.priority]}` : "";
  let items = [];
  if (L.plist >= 0) items = rows.flatMap((r) => productItems(r[L.plist], map));
  else if (L.product >= 0) {
    items = rows.filter((r) => isActive(r, L) && r[L.product]).map((r) => {
      const m = parseInt(String(L.term >= 0 ? r[L.term] : "").replace(/\D/g, ""), 10);
      const t = termWords(m, false);
      return `${plainName(String(r[L.product]), map)}${t ? ", " + t : ""}`;
    });
  }
  const list = items.length ? `\nProducts and services in use:\n${items.slice(0, 40).map((x) => "- " + x).join("\n")}` : "\nNo active products or services are on record for this client.";
  return `${head}${pri}${list}`;
};

const safeId = (s) => String(s).replace(/[^\w.-]/g, "");

// Everything the model may see for one question. mode "ok" carries the items; any other mode carries none.
export const analyse = ({ question, user, clientSources, pairSources, nameSources = [], now = new Date() }) => {
  const f = findClient(question, clientSources);
  if (f.mode !== "ok") return { mode: f.mode, context: [] };
  if (!mayView(user, f.source, f.rows)) return { mode: "not-found", context: [] }; // same answer as a wrong code: nothing is revealed
  const L = layoutOf(f.source);
  const names = nameMap(nameSources);
  const context = [{ id: `client-${safeId(f.code)}`, name: `${f.code}${L.title >= 0 && f.rows[0][L.title] ? ", " + f.rows[0][L.title] : ""}`, text: factText(f.code, f.source, f.rows, names) }];
  opportunities(f.rows, f.source, pairSources).forEach((o, i) => context.push({
    id: `opp-${i + 1}`, name: `Suggestion: ${o.suggest}`,
    text: `Suggestion: ${o.suggest}. ${o.why ? `Why: ${o.why} ` : ""}This client has ${o.has}${o.missing ? ` and does not have ${o.missing}` : ""}.`,
  }));
  renewals(f.rows, f.source, now).forEach((r, i) => context.push({ id: `renewal-${i + 1}`, name: `Contract: ${r.name}`, text: `${r.name}. ${r.text}` }));
  // Nothing was worked out. Say so as an item of its own, so the model reports "I cannot tell" instead of "nothing is due".
  if (context.length === 1) {
    const gaps = gapsOf(L);
    context.push({
      id: "note-1", name: "Nothing worked out for this client",
      text: `No add-on suggestion and no contract renewal could be worked out for this client${gaps.length ? `, because this data has no ${gaps.join(", no ")}` : ""}. If you are asked whether anything is due, an upgrade is possible or a review is needed, answer that you cannot tell from the data, and describe only what the client has today. Do not say that nothing is due.`,
    });
  }
  return { mode: "ok", code: f.code, context, summary: summaryOf(f.code, f.source, f.rows, names), billed: billedText(f.rows, f.source, names) };
};

// -------------------------------------------------------------------------------------
// PART 3 - THE LOADER THE CHAT ROUTE CALLS
// -------------------------------------------------------------------------------------
// mode "none" = this agent has no approved client data, so it works like any other agent.
export const clientContext = async ({ agentSlug, question, user }) => {
  const { default: AgentKnowledge } = await import("../models/tools-agent-knowledge.js");
  const sources = await AgentKnowledge.find({ agent: agentSlug, status: "approved", kind: "table", $or: [{ clientData: true }, { purpose: "pairs" }, { purpose: "names" }] }).lean();
  const clientSources = sources.filter((s) => s.clientData);
  if (!clientSources.length) {
    // Client data was added but nobody has approved it yet: tell the rep that, instead of a vague "not sure".
    const waiting = await AgentKnowledge.exists({ agent: agentSlug, kind: "table", clientData: true });
    return { mode: waiting ? "no-data" : "none", context: [] };
  }
  return analyse({ question, user, clientSources, pairSources: sources.filter((s) => s.purpose === "pairs"), nameSources: sources.filter((s) => s.purpose === "names") });
};
