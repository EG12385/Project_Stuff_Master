// The Operations performance page (Performance → Operations), built from saved Metabase questions (libs/metabase.js).
// This module only reshapes: it gives every row a normalised `unit` key, keeps the figures as Metabase answered them, and
// caps the long lists. Nothing is calculated that Metabase already answers, and nothing personal (such as commission) is carried.
//
// Unit names: Northern = Leo = North (Centurion); Winelands = Orion = South (Stellenbosch); MSP; Enterprise; Networks.
// The pipeline and CEL questions only cover Leo, Orion and MSP; Billing and Churn cover all five.

import { ALUXIUM_LINK_ORIGIN, linkMaker } from "./order-links.js";

export const UNIT_KEYS = ["north", "south", "msp", "enterprise", "networks"];
export const PIPELINE_UNITS = ["north", "south", "msp"];

const UNIT_MAP = {
  all: "all", "all units": "all",
  leo: "north", northern: "north", north: "north", centurion: "north",
  orion: "south", winelands: "south", south: "south", stellenbosch: "south",
  msp: "msp", enterprise: "enterprise", networks: "networks",
};
export const unitKey = (v) => UNIT_MAP[String(v ?? "").trim().toLowerCase()] || "";

const LIST_CAP = 200; // the page says "N of total shown"; the live register is the one long list and gets more room
const REGISTER_CAP = 1500; // every open order (about 170 today)
const rows = (data, id) => (Array.isArray(data?.[id]) ? data[id] : []);
const withUnit = (r) => ({ ...r, unit: unitKey(r.unit) });
const withUnits = (data, id) => rows(data, id).map(withUnit);
let noCap = false; // set while building one CEL's page, where nothing may be cut off
const capped = (list, cap = LIST_CAP) => ({ total: list.length, rows: noCap ? list : list.slice(0, cap) });

// Every row that names an order (order_ref, "OR#145251") also carries `url`: the order's record in Aluxium, opened in a new tab.
const link = linkMaker([], ALUXIUM_LINK_ORIGIN);
const addLinks = (v) => {
  if (Array.isArray(v)) { for (const x of v) addLinks(x); }
  else if (v && typeof v === "object") {
    if (v.order_ref && !v.url) v.url = link(v.order_ref);
    for (const k of Object.keys(v)) if (v[k] && typeof v[k] === "object") addLinks(v[k]);
  }
  return v;
};

export const buildOperations = (data = {}, { uncapped = false } = {}) => {
  noCap = uncapped;
  try { return addLinks(buildAll(data)); } finally { noCap = false; }
};

// Service levels ("missed" orders): an open order has missed its service level when it has sat in its stage longer than the stage limit
// (Request Check 1 day, Vetting 2, Invoicing 2, Operations 30: the limit comes with every row of the live register). Orders with no
// target month yet ("Target TBC") are not counted, the same rule the Overview's "Delayed" figure uses, so the two always agree.
// Metabase does not say whether a COMPLETED order finished inside its limit, so there is no on-time rate for finished orders yet.
const BUCKETS = [["1 to 7 days", 1, 7], ["8 to 30 days", 8, 30], ["31 to 90 days", 31, 90], ["91 to 180 days", 91, 180], ["Over 180 days", 181, Infinity]];
const slaOf = (register) => {
  const days = (r) => Number(r.days_in_stage) || 0, limit = (r) => Number(r.stage_limit) || 0;
  const counted = register.filter((r) => limit(r) > 0 && r.status !== "Target TBC");
  const over = counted.filter((r) => days(r) > limit(r)).map((r) => ({ ...r, days_over: Math.round((days(r) - limit(r)) * 10) / 10 })).sort((a, b) => b.days_over - a.days_over);
  const group = (key) => {
    const m = new Map();
    for (const r of counted) { const k = key(r); if (!m.has(k)) m.set(k, { key: k, open: 0, over: 0, worst: 0 }); const g = m.get(k); g.open++; if (days(r) > limit(r)) { g.over++; g.worst = Math.max(g.worst, days(r) - limit(r)); } }
    return [...m.values()].map((g) => ({ ...g, worst: Math.round(g.worst) }));
  };
  const limits = {};
  for (const r of register) if (limit(r) > 0) limits[r.stage] = limit(r);
  return {
    open: register.length, counted: counted.length, over: over.length, within: counted.length - over.length,
    pct: counted.length ? Math.round((1000 * (counted.length - over.length)) / counted.length) / 10 : 100,
    avgOver: over.length ? Math.round(over.reduce((s, r) => s + r.days_over, 0) / over.length) : 0,
    worst: over[0] ? { order_ref: over[0].order_ref, days_over: Math.round(over[0].days_over), cel: over[0].cel, url: over[0].url } : null,
    noCel: over.filter((r) => !isPerson(r.cel)).length,
    highPriority: over.filter((r) => r.high_priority).length,
    limits,
    buckets: BUCKETS.map(([label, lo, hi]) => ({ label, orders: over.filter((r) => r.days_over >= lo && r.days_over <= hi).length })),
    byStage: group((r) => r.stage).map(({ key, ...g }) => ({ stage: key, limit: limits[key] ?? 0, ...g })),
    byUnit: group((r) => unitKey(r.unit)).map(({ key, ...g }) => ({ unit: key, ...g })),
    byCel: group((r) => r.cel || "Unassigned").map(({ key, ...g }) => ({ cel: key, ...g })).sort((a, b) => b.over - a.over || a.cel.localeCompare(b.cel)),
  };
};

const buildAll = (data) => {
  const kpis = withUnits(data, 414);
  const all = kpis.find((r) => r.unit === "all") || null;
  const team = rows(data, 421)[0] || null;
  const brief = rows(data, 442)[0] || null;
  const billingUnits = withUnits(data, 427);
  const churnUnits = withUnits(data, 436);

  return {
    period: all?.period || team?.period || billingUnits[0]?.period || churnUnits[0]?.period || "",
    overview: {
      units: kpis.filter((r) => r.unit && r.unit !== "all"),
      all,
      // The Daily Briefing question writes the three short paragraphs itself; we show them as they are.
      brief: brief
        ? { yesterday: String(brief.yesterday_text || ""), attention: String(brief.attention_text || ""), focus: String(brief.focus_text || ""), facts: String(brief.facts_text || "") }
        : null,
    },
    pipeline: {
      stages: rows(data, 415),
      received: rows(data, 416),
    },
    cels: {
      team,
      standings: rows(data, 420),
      workload: rows(data, 417),
      daily: rows(data, 422),
      mix: rows(data, 423),
      recap: rows(data, 425),
      mvp: rows(data, 426),
      completed: capped(withUnits(data, 424), 1000), // a full billing period of completions
    },
    orders: {
      register: capped(withUnits(data, 418), REGISTER_CAP),
      flagged: capped(withUnits(data, 419)),
    },
    sla: slaOf(withUnits(data, 418)),
    billing: {
      units: billingUnits,
      all: billingUnits.find((r) => r.unit === "all") || null,
      // Finance administrators: the same block is shown on the Finance division (frontend/app/components/performance/fa-block.tsx).
      fas: rows(data, 428),
      daily: rows(data, 429),
      lists: {
        newServices: capped(withUnits(data, 430)),
        billed: capped(withUnits(data, 486)), // every billed order of the period
        replacements: capped(withUnits(data, 432)),
        migrations: capped(withUnits(data, 433)),
        toBill: capped(withUnits(data, 434)),
        dataQuality: capped(withUnits(data, 435)),
      },
    },
    churn: {
      units: churnUnits,
      all: churnUnits.find((r) => r.unit === "all") || null,
      recon: rows(data, 437),
      lists: {
        outstanding: capped(withUnits(data, 440)), // "Churn - Outstanding AB removals" (checked against Metabase 2026-12-09)
        removed: capped(withUnits(data, 439)),
        cutoff: capped(withUnits(data, 438)), // "Churn - Billing cut-off tickets"
        reconciliation: capped(withUnits(data, 441)),
      },
    },
  };
};

// "No CEL assigned" / "Unassigned" is a bucket for orders nobody owns, not a person.
export const isPerson = (name) => !/^(no cel|unassigned)/i.test(String(name ?? "").trim());
const sameName = (a, b) => String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();

// One CEL's completed orders in the four earlier billing periods, from the "completed by period" question (one row per order,
// with `back` = how many months back, 1 to 4). Returns { 1: [...], 2: [...], 3: [...], 4: [...] }; null when that question is not available.
export const celHistory = (rows, name) => {
  if (!Array.isArray(rows)) return null;
  const out = { 1: [], 2: [], 3: [], 4: [] };
  for (const r of rows) {
    const b = Number(r?.back);
    if (b >= 1 && b <= 4 && sameName(r.cel, name)) out[b].push(withUnit({ ...r, url: r.url || link(r.order_ref) }));
  }
  return out;
};

// One CEL's slice of the Operations data, for their portfolio page. Only this person's rows are carried.
export const celView = (built, name, historyRows = null) => {
  const people = built.cels.standings.filter((c) => isPerson(c.cel)).sort((a, b) => b.completed - a.completed || String(a.cel).localeCompare(String(b.cel)));
  const idx = people.findIndex((c) => sameName(c.cel, name));
  if (idx < 0) return null;
  const mine = (r) => sameName(r.cel, name);
  return {
    period: built.period,
    me: people[idx],
    rank: idx + 1,
    teamSize: people.length,
    team: built.cels.team,
    workload: built.cels.workload.find(mine) || null,
    mix: built.cels.mix.find(mine) || null,
    recap: built.cels.recap.find(mine) || null,
    orders: built.orders.register.rows.filter(mine),
    completed: built.cels.completed.rows.filter(mine),
    history: celHistory(historyRows, name),
  };
};
