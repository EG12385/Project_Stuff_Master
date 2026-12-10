// The Finance division page, built from saved Metabase questions (libs/metabase.js): the finance ticket register (462), new and
// closed by period (464), billing (427, 434) and outstanding AB removals (440), plus tickets closed per staff member (488, a new
// question that still has to be created in Metabase).
//
// Finance has more than one kind of staff member. The teams are listed here in one place; a staff member's team comes from the
// `team` column when the question has one, otherwise from TEAM_OF_GROUP (queue group -> team), otherwise "Finance".
import { buildTickets, byUrgency } from "./tickets.js";
import { ALUXIUM_LINK_ORIGIN, linkMaker } from "./order-links.js";
import { unitKey } from "./operations.js";

export const FINANCE_TEAMS = ["Accounts", "Collections", "Creditors", "Internal Operations"];
// A staff member's team, as Estelle gave it (9 and 10 Dec 2026). Louiger may move. Anyone not listed here takes the team of the queue
// group they work in (TEAM_OF_GROUP).
const STAFF_TEAM = {
  "Mpho Mashamaite": "Collections", "Louiger Winkler": "Collections",
  "Xanthe Zealand": "Accounts", "Mmathapelo Mahlangu": "Accounts",
  "Favour Chiweyu": "Accounts", // in Finance; does the Operations billing and the internal billing
  // Internal orders, connectivity and cancellations. Their work is in CRM orders and cancellation records and the Procurement tickets,
  // not in the Debtors and Creditors queues, so their ticket figures here are mostly zero.
  "Kayla Gray": "Internal Operations", "Amanda du Plessis": "Internal Operations",
};
// Not on the staff list: Karin du Plessis does not work in the ticket system (Estelle, 10 Dec 2026). Her tickets stay in the register.
const NOT_STAFF = ["Karin du Plessis"];
// Left out of the race and leader board: they do not work the tickets themselves (Estelle, 10 Dec 2026). They stay on the staff list.
const NOT_IN_RACE = ["Louiger Winkler", "Mpho Mashamaite", "Kayla Gray", "Amanda du Plessis"];
const teamOfName = (n, known = STAFF_TEAM) => Object.entries(known).find(([k]) => norm(k) === norm(n))?.[1];
const TEAM_OF_GROUP = { Debtors: "Collections", Accounts: "Accounts", Creditors: "Creditors", };

const rows = (data, id) => (Array.isArray(data?.[id]) ? data[id] : []);
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const norm = (s) => String(s ?? "").trim().toLowerCase();
const LIST_CAP = 300;

// The three pipelines of the billing control question (its `stage` column), in the order Finance reads them.
const PIPELINES = [["Order Billing", "Order Billing"], ["Order Invoicing", "Order Invoicing"], ["Amend Monthly", "AB removals (Amend Monthly)"]];
const controlSummary = (control) => {
  const known = PIPELINES.map(([k]) => k);
  const stages = [...PIPELINES.map(([k]) => k), ...[...new Set(control.map((r) => r.stage))].filter((s) => s && !known.includes(s))];
  return stages.map((stage) => {
    const list = control.filter((r) => r.stage === stage);
    if (!list.length) return null;
    return {
      pipeline: PIPELINES.find(([k]) => k === stage)?.[1] || stage, stage, orders: list.length,
      red: list.filter((r) => r.health_code === "R").length, amber: list.filter((r) => r.health_code === "A").length,
      noTask: list.filter((r) => !r.has_task || !r.assignee).length, carried: list.filter((r) => r.carry).length,
      mrc: Math.round(list.reduce((s, r) => s + num(r.mrc), 0)), oldest: Math.max(0, ...list.map((r) => num(r.wd_in_stage))),
    };
  }).filter(Boolean);
};

export const teamOfRow = (r) => (FINANCE_TEAMS.includes(r.team) ? r.team : TEAM_OF_GROUP[r.queue_group] || "Finance");

// `knownStaff` (name -> team) are listed even with no tickets; checks pass {} to work with invented names.
export const buildFinance = (data = {}, { uncapped = false, knownStaff = STAFF_TEAM } = {}) => {
  const register = rows(data, 462);
  const t = buildTickets(register, rows(data, 464), { uncapped });
  const closed = rows(data, 488);
  // One entry per staff member: their team, open tickets, and what they closed this period.
  const teamByAgent = new Map();
  for (const r of register) if (!teamByAgent.has(r.rep)) teamByAgent.set(r.rep, teamOfRow(r));
  // Card 488 (closed per staff member) has no team column yet: its queue_group gives the team for staff with no open tickets.
  for (const c of closed) if (FINANCE_TEAMS.includes(c.team) || !teamByAgent.has(c.agent)) teamByAgent.set(c.agent, teamOfRow(c));
  const names = [...new Set([...t.byAgent.map((a) => a.agent), ...closed.map((c) => c.agent), ...Object.keys(knownStaff)])].filter((n) => norm(n) !== "unassigned" && !NOT_STAFF.some((x) => norm(x) === norm(n)));
  const staff = names.map((name) => {
    const open = t.byAgent.find((a) => a.agent === name) || { open: 0, red: 0, amber: 0, green: 0, grey: 0, withUs: 0, withThem: 0, stagnant: 0, overdue: 0, mgmt: 0, unanswered: 0, noNext: 0, unassigned: 0 };
    const c = closed.find((x) => x.agent === name) || {};
    return { name, inRace: !NOT_IN_RACE.some((x) => norm(x) === norm(name)), team: teamOfName(name, knownStaff) || teamByAgent.get(name) || "Finance", ...open, closedPeriod: num(c.closed_period), closedToday: num(c.closed_today), closedLast: num(c.closed_last_period), avgDaysToClose: c.avg_days_to_close ?? null };
  }).sort((a, b) => b.closedPeriod - a.closedPeriod || b.open - a.open || a.name.localeCompare(b.name));
  const units = rows(data, 427);
  const all = units.find((u) => norm(u.unit) === "all units" || norm(u.unit) === "all") || null;
  // Every order reference opens its Aluxium record: 463 gives the exact link, the other lists build it from the order number.
  const control = rows(data, 463);
  const link = linkMaker(control, ALUXIUM_LINK_ORIGIN);
  const toBill = rows(data, 434).map((r) => ({ ...r, url: r.url || link(r.order_ref) }));
  const bands = {};
  for (const r of toBill) bands[r.age_bucket || "Unknown"] = (bands[r.age_bucket || "Unknown"] || 0) + 1;
  const ab = rows(data, 440).map((r) => ({ ...r, url: r.url || link(r.order_ref) }));
  // Cancellations: the cancellation tickets (billing cut-off, 438) and the AB removals (outstanding 440, done 439), each marked with its kind.
  const churnAll = rows(data, 436).find((u) => norm(u.unit) === "all units" || norm(u.unit) === "all") || null;
  const mark = (list, kind) => list.map((r) => ({ ...r, kind, unit: unitKey(r.unit), url: r.url || link(r.order_ref) }));
  const cancellations = [...mark(rows(data, 438), "cancellation"), ...mark(ab, "ab_outstanding"), ...mark(rows(data, 439), "ab_removed")];
  const orders = [...control].sort((a, b) => num(b.score) - num(a.score) || num(b.wd_in_stage) - num(a.wd_in_stage));
  return {
    period: String(all?.period || t.tiles.periodLabel || ""),
    teams: FINANCE_TEAMS.filter((tm) => staff.some((s) => s.team === tm)),
    tickets: t,
    staff,
    billing: {
      all, units: units.filter((u) => u !== all),
      toBill: { total: toBill.length, bands, rows: uncapped ? toBill : toBill.slice(0, LIST_CAP) },
      abRemovals: { total: ab.length, rows: uncapped ? ab : ab.slice(0, LIST_CAP) },
      cancellations: {
        all: churnAll,
        counts: { cancellation: cancellations.filter((r) => r.kind === "cancellation").length, ab_outstanding: ab.length, ab_removed: cancellations.filter((r) => r.kind === "ab_removed").length },
        rows: uncapped ? cancellations : cancellations.slice(0, 600),
      },
      // "Billing control: orders waiting on Finance in Aluxium": one row per pipeline, then the orders themselves.
      control: controlSummary(control),
      orders: { total: orders.length, rows: uncapped ? orders : orders.slice(0, LIST_CAP) },
    },
  };
};

// One staff member's page: their own row, their open tickets (most urgent first), and the team they work in.
// `closedRows`: the tickets closed in the period (question 489), of everyone; this person's are picked out here.
export const staffView = (built, name, closedRows = []) => {
  if (!built) return null;
  const me = built.staff.find((s) => norm(s.name) === norm(name));
  if (!me) return null;
  const mine = built.tickets.register.rows.filter((r) => norm(r.rep) === norm(name)).sort(byUrgency);
  const team = built.staff.filter((s) => s.team === me.team);
  return {
    me, team: me.team, rank: [...team].sort((a, b) => b.closedPeriod - a.closedPeriod).findIndex((s) => s.name === me.name) + 1, teamSize: team.length,
    period: built.period, tickets: mine, tiles: built.tickets.tiles,
    closedTickets: closedRows.filter((r) => norm(r.agent) === norm(name)),
  };
};
