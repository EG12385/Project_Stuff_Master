// The "ticket engine" pages: Finance now, Support later (Channel and Direct). Both are built on one Metabase pattern: a ticket
// register ("engine") with a health colour per ticket, who holds the ball, stagnation, escalation and SLA flags. This module only
// reshapes the register into what the page shows; nothing is calculated that Metabase already answers.
//
// Register columns used (as in the Support register, question 457): ticket, url, subject, queue_group, status, rep (the agent),
// priority, health_code (R, A, G or grey), health, with_whom, why, wd_since_progress, age_band, next_action, mgmt, stagnant,
// unanswered, overdue_promise, no_next_action, unassigned, aluxium_escalated, escalation, score.

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const norm = (s) => String(s ?? "").trim().toLowerCase();
const yes = (v) => v === true || v === 1 || norm(v) === "true" || norm(v) === "yes";
export const REGISTER_CAP = 600;
const SEVERITY = { red: 0, amber: 1, grey: 2, green: 3 };
export const healthOf = (r) => {
  const h = norm(r.health || r.health_code);
  return h === "r" || h === "red" ? "red" : h === "a" || h === "amber" ? "amber" : h === "g" || h === "green" ? "green" : "grey";
};
export const holdsBall = (r) => (/ictglobe|us\b/i.test(String(r.with_whom ?? r.ball ?? "")) ? "us" : "them");
export const isEscalated = (r) => yes(r.mgmt) || yes(r.aluxium_escalated) || !!String(r.escalation ?? "").trim();

// Most urgent first: red before amber, then the longest without progress.
export const byUrgency = (a, b) => SEVERITY[healthOf(a)] - SEVERITY[healthOf(b)] || num(b.wd_since_progress) - num(a.wd_since_progress);

const tally = (list) => ({
  open: list.length,
  red: list.filter((r) => healthOf(r) === "red").length,
  amber: list.filter((r) => healthOf(r) === "amber").length,
  green: list.filter((r) => healthOf(r) === "green").length,
  grey: list.filter((r) => healthOf(r) === "grey").length,
  withUs: list.filter((r) => holdsBall(r) === "us").length,
  withThem: list.filter((r) => holdsBall(r) === "them").length,
  stagnant: list.filter((r) => yes(r.stagnant)).length,
  overdue: list.filter((r) => yes(r.overdue_promise)).length,
  mgmt: list.filter((r) => yes(r.mgmt)).length,
  unanswered: list.filter((r) => yes(r.unanswered)).length,
  noNext: list.filter((r) => yes(r.no_next_action)).length,
  unassigned: list.filter((r) => yes(r.unassigned)).length,
});

// register: the open tickets; periodRows: "new and closed by period" rows ({ scope, scope_level, period_label, new_in, closed }).
const bandsOf = (list) => {
  const bands = {};
  for (const r of list) { const b = String(r.age_band ?? "Unknown"); bands[b] = (bands[b] || 0) + 1; }
  return bands;
};

export const buildTickets = (register = [], periodRows = [], { uncapped = false } = {}) => {
  const all = [...register].sort(byUrgency);
  const groups = [...new Set(all.map((r) => String(r.queue_group ?? "Other")))].sort();
  const bands = bandsOf(all);
  const agents = [...new Set(all.map((r) => String(r.rep ?? "Unassigned")))].sort();
  const total = periodRows.find((p) => norm(p.scope_level) === "all" || norm(p.scope) === "all") || null;
  // New and closed for one queue group (the question gives one row per scope: all, each group, each queue).
  const forGroup = (g) => periodRows.find((p) => norm(p.scope_level) === "group" && norm(p.scope) === norm(g)) || null;
  return {
    tiles: { ...tally(all), newIn: total ? num(total.new_in) : null, closed: total ? num(total.closed) : null, periodLabel: total?.period_label ?? null },
    // Per queue group: the same ten figures as the headline tiles, plus its own ageing bands (the page switches between them).
    groups: groups.map((g) => { const p = forGroup(g), list = all.filter((r) => String(r.queue_group ?? "Other") === g); return { group: g, ...tally(list), bands: bandsOf(list), newIn: p ? num(p.new_in) : null, closed: p ? num(p.closed) : null }; }),
    bands,
    byAgent: agents.map((a) => ({ agent: a, ...tally(all.filter((r) => String(r.rep ?? "Unassigned") === a)) })),
    escalations: all.filter((r) => yes(r.stagnant) || isEscalated(r) || healthOf(r) === "red").slice(0, uncapped ? undefined : 200),
    register: { total: all.length, rows: uncapped ? all : all.slice(0, REGISTER_CAP) },
    period: periodRows,
  };
};
