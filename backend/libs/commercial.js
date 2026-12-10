// The Commercial division pages (Commercial North, Commercial South, Enterprise), built from saved Metabase questions
// (libs/metabase.js). Like libs/operations.js this only reshapes: figures stay as Metabase answered them, long lists are capped.
// Rand figures show to everyone who can open the division; personal figures such as commission are never carried.

import { placeName } from "./places.js";
import { ALUXIUM_LINK_ORIGIN } from "./order-links.js";

// Division key -> the branch name Metabase uses, and the ticket pipeline that branch works in.
export const COMMERCIAL = {
  "commercial-north": { branch: "Northern", pipeline: "Leo" },
  "commercial-south": { branch: "Winelands", pipeline: "Winelands" },
  enterprise: { branch: "Enterprise", pipeline: "Enterprise" },
};
export const isCommercialKey = (k) => Object.prototype.hasOwnProperty.call(COMMERCIAL, k);

const LIST_CAP = 300;
const TICKET_FIELDS = ["ticket", "url", "subject", "pipeline", "status", "rep", "reseller", "priority", "health_code", "health", "ball", "why", "age", "wd_since_progress", "next_action", "responsible", "age_band", "overdue_promise", "no_next_action"];
const rows = (data, id) => (Array.isArray(data?.[id]) ? data[id] : []);
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const norm = (s) => String(s ?? "").trim().toLowerCase();
// A question may or may not carry a branch column: when it does we keep this branch's rows, otherwise all rows are used.
const forBranch = (list, branch) => (list.some((r) => "branch" in r) ? list.filter((r) => norm(r.branch) === norm(branch)) : list);
const paceStatus = (pct) => (pct >= 100 ? "OVER" : pct >= 50 ? "NEAR" : "UNDER");

// How far through the chosen month we are: 1 for a month that has ended, otherwise today's day of the month (South African time).
export const monthFraction = (back = 0, now = new Date()) => {
  if (back > 0) return 1;
  const sa = new Date(now.getTime() + 2 * 3600000);
  const dim = new Date(Date.UTC(sa.getUTCFullYear(), sa.getUTCMonth() + 1, 0)).getUTCDate();
  return sa.getUTCDate() / dim;
};
const r1 = (v) => Math.round(v * 10) / 10;
const plain = (name) => norm(String(name ?? "").replace(/\s*\*$/, "")); // the leaderboard marks reps who are not on the roster with a star

// `targets` ({ "<rep name, lower case>": { newMrc } }) are the monthly targets set in SLiM by the rep's manager or an admin. They replace the
// target Metabase has for that rep (question 444 holds a fixed list), and the percentages and pace are worked out again from the rep's own new MRC.
export const withTargets = (reps, targets = {}, back = 0, now = new Date()) => {
  const frac = monthFraction(back, now) || 1;
  return reps.map((r) => {
    const t = targets[plain(r.rep)];
    if (!t || !Number.isFinite(Number(t.newMrc))) return r;
    const target = Number(t.newMrc), nm = num(r.new_mrc);
    const pct_target = target > 0 ? r1((100 * nm) / target) : 0;
    const pct_pace = target > 0 ? r1(pct_target / frac) : 0;
    return { ...r, target, pct_target, pct_pace, gap_to_target: target > 0 ? Math.max(0, Math.round((target - nm) * 100) / 100) : 0, status: target > 0 ? paceStatus(pct_pace) : "NO TARGET", target_source: "slim" };
  });
};

export const buildCommercial = (data = {}, key, { uncapped = false, targets = {}, back = 0, now = new Date() } = {}) => {
  const cfg = COMMERCIAL[key];
  if (!cfg) return null;
  const { branch, pipeline } = cfg;
  const reps = withTargets(rows(data, 444).filter((r) => norm(r.branch) === norm(branch)).sort((a, b) => num(b.total_mrc) - num(a.total_mrc)).map((r, i) => ({ ...r, rank: i + 1 })), targets, back, now);
  const anySet = reps.some((r) => r.target_source === "slim");
  // When a manager has set a target in SLiM the branch target is the sum of its reps' targets (those with one) and the branch pace follows from it.
  const withT = reps.filter((r) => num(r.target) > 0);
  const setTarget = withT.reduce((s, r) => s + num(r.target), 0), setNew = withT.reduce((s, r) => s + num(r.new_mrc), 0);
  const setPct = setTarget > 0 ? r1((100 * setNew) / setTarget) : 0, setPace = setTarget > 0 ? r1(setPct / (monthFraction(back, now) || 1)) : 0;
  const b = rows(data, 445).find((r) => norm(r.branch) === norm(branch)) || null;
  // Each quote carries its Aluxium order number and link (question 490 finds the lead named "OR#150959 Quote #033534 | ...").
  const leadOf = new Map(rows(data, 490).map((l) => [String(l.quote_ref), l]));
  const quotes = rows(data, 449).filter((q) => norm(q.branch) === norm(branch)).sort((x, y) => num(y.age_days) - num(x.age_days)).map((q) => {
    const l = leadOf.get(String(q.reference));
    return l ? { ...q, order_ref: l.order_ref ? `OR#${l.order_ref}` : "", url: `${ALUXIUM_LINK_ORIGIN}/web#id=${l.lead_id}&model=crm.lead&view_type=form` } : q;
  });
  // New MRC per month (question 491, the last 14 months) for this branch's reps: the branch total and each rep, for the quarterly view.
  const names = new Set(reps.map((r) => plain(r.rep)));
  const repMonthly = {};
  for (const m of rows(data, 491)) {
    const p = plain(m.rep);
    if (!names.has(p)) continue;
    (repMonthly[p] ||= []).push({ month: String(m.month_start).slice(0, 10), new_mrc: num(m.new_mrc) });
  }
  const sumBy = {};
  for (const list of Object.values(repMonthly)) for (const x of list) sumBy[x.month] = (sumBy[x.month] || 0) + x.new_mrc;
  const monthly = Object.keys(sumBy).sort().map((month) => ({ month, new_mrc: Math.round(sumBy[month] * 100) / 100 }));
  const byRep = rows(data, 448).filter((r) => norm(r.branch) === norm(branch));
  const acct = rows(data, 454).filter((r) => norm(r.pipeline) === norm(pipeline));
  const target = b ? num(b.target) : reps.reduce((s, r) => s + num(r.target), 0);
  const newMrc = b ? num(b.new_mrc) : reps.reduce((s, r) => s + num(r.new_mrc), 0);
  const pctPace = b ? num(b.pct_pace) : 0;
  const bands = {};
  for (const q of quotes) bands[q.age_band || "Unknown"] = (bands[q.age_band || "Unknown"] || 0) + 1;
  return {
    division: key, branch: placeName(branch), pipeline: placeName(pipeline), // shown as South (Stellenbosch) / North (Centurion)
    period: String(rows(data, 447)[0]?.month_label || b?.period || ""), // 447 (Quotes KPIs) carries the month's name; 445 has no period column
    overview: {
      target: anySet ? setTarget : target, newMrc, totalMrc: b ? num(b.total_mrc) : reps.reduce((s, r) => s + num(r.total_mrc), 0),
      pctTarget: anySet ? setPct : b ? num(b.pct_target) : 0, pctPace: anySet ? setPace : pctPace,
      status: anySet ? (setTarget > 0 ? paceStatus(setPace) : "NONE") : target > 0 ? paceStatus(pctPace) : "NONE",
      reps: reps.length, repsOver: reps.filter((r) => r.status === "OVER").length, repsUnder: reps.filter((r) => r.status === "UNDER").length,
      openQuotes: quotes.length, openQuotesMrc: quotes.reduce((s, q) => s + num(q.mrc), 0), quotesOver30: quotes.filter((q) => num(q.age_days) > 30).length,
      nrc: reps.reduce((s, r) => s + num(r.total_nrc), 0), sofs: reps.reduce((s, r) => s + num(r.sofs), 0),
    },
    race: reps, monthly, repMonthly,
    charts: { daily: forBranch(rows(data, 446), branch), monthly: forBranch(rows(data, 450), branch), churn: forBranch(rows(data, 451), branch) },
    quotes: { total: quotes.length, bands, rows: uncapped ? quotes : quotes.slice(0, LIST_CAP), byRep },
    pipelineRows: acct,
    // The open tickets of this pipeline (question 452), each with its Aluxium link: the reseller tickets a CRM is accountable for.
    ticketRows: rows(data, 452).filter((t) => norm(t.pipeline) === norm(pipeline)).map((t) => Object.fromEntries(TICKET_FIELDS.map((k) => [k, t[k] ?? null]))),
  };
};

// One rep's page (their own row, their quotes and ticket pipeline), cut from the division's built data.
export const repView = (built, repName) => {
  if (!built) return null;
  const me = built.race.find((r) => norm(r.rep) === norm(repName));
  if (!me) return null;
  return {
    division: built.division, branch: built.branch, period: built.period,
    me, rank: me.rank, teamSize: built.race.length, team: built.overview,
    quotes: built.quotes.rows.filter((q) => norm(q.rep) === norm(repName)),
    quoteStats: built.quotes.byRep.find((r) => norm(r.rep) === norm(repName)) || null,
    accountability: built.pipelineRows.find((r) => norm(r.rep) === norm(repName)) || null,
    tickets: built.ticketRows.filter((t) => norm(t.rep) === norm(repName)),
    charts: built.charts,
    monthly: built.repMonthly[plain(repName)] || [],
  };
};
