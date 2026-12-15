// The Channel Support and Direct Support pages, built from saved Metabase questions (libs/metabase.js, SUPPORT_IDS):
//   457 the engagement register (health, ageing, stagnation, who holds the ball; Support and Connectivity desks only),
//   556 every open ticket of the division's desks (the card grid and its click-through lists), 557 tickets staff hold in other desks,
//   558 activity by period, 559 open tasks, 560 closed per staff member (takes the period), 562 hotspots, 563 and 564 hand-offs, 565 daily trend.
// Who is on which team comes from libs/support-staff.js. Channel = Channel Support, Channel Connectivity and MSP (a VIP reseller);
// Direct = Support, Support VIP, Enterprise Support, GSD and Super Group.
import { buildTickets } from "./tickets.js";
import { ROLES, SUPPORT_STAFF, staffByName, staffOf } from "./support-staff.js";

export const SUPPORT_PAGES = {
  support: { division: "Channel", name: "Channel Support", registerGroup: "Channel Desks", vipLabel: "MSP (VIP reseller)" },
  "service-edge": { division: "Direct", name: "Direct Support", registerGroup: "Support Desks", vipLabel: "VIP" },
};
export const SLA_TARGET = 95;

const rows = (data, id) => (Array.isArray(data?.[id]) ? data[id] : []);
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const norm = (s) => String(s ?? "").replace(/\s+/g, " ").trim().toLowerCase();
const yes = (v) => v === true || v === 1 || norm(v) === "true";
const LIST_CAP = 400;

const PERIOD_ORDER = ["today", "yesterday", "week", "month"];
const PERIOD_LABEL = { today: "Today", yesterday: "Yesterday", week: "This week", month: "This month" };

export const buildSupport = (key, data = {}, { uncapped = false } = {}) => {
  const page = SUPPORT_PAGES[key];
  if (!page) return null;
  const { division } = page;
  const mine = (r) => r.division === division;

  const open = rows(data, 556).filter(mine);
  const held = rows(data, 557).filter(mine);
  const tasks = rows(data, 559).filter(mine);
  const act = Object.fromEntries(rows(data, 558).filter(mine).map((r) => [r.period, r]));
  const hand = rows(data, 563).find(mine) || null;
  const moved = rows(data, 564).filter(mine);
  const closed = rows(data, 560);

  // ---- The card grid (the Aluxium layout): ticket alerts on the left, activity by period in the middle, task alerts on the right.
  const vip = open.filter((r) => yes(r.is_vip));
  const actionable = open.filter((r) => yes(r.actionable));
  const unassigned = open.filter((r) => yes(r.unassigned));
  const overdueTasks = tasks.filter((r) => yes(r.overdue));
  const vendorTasks = tasks.filter((r) => yes(r.is_vendor));
  const vendorTickets = open.filter((r) => yes(r.with_vendor));
  const noReply = open.filter((r) => yes(r.actionable) && !yes(r.staff_replied));
  const outSla = open.filter((r) => r.sla_response_state === "out_sla" || r.sla_resolve_state === "out_sla");
  const dueSoon = open.filter((r) => (r.sla_response_state === "due_soon" || r.sla_resolve_state === "due_soon") && !(r.sla_response_state === "out_sla" || r.sla_resolve_state === "out_sla"));
  const grid = {
    left: [
      { key: "vip", label: page.vipLabel, value: vip.length, tone: "red" },
      { key: "actionable", label: "Actionable", value: actionable.length, tone: "amber" },
      { key: "unassigned", label: "Unassigned", value: unassigned.length, tone: unassigned.length ? "red" : "blue" },
      { key: "held", label: "Held in other desks", value: held.length, tone: "orange" },
    ],
    middle: PERIOD_ORDER.map((p) => ({
      period: p, label: PERIOD_LABEL[p],
      opened: num(act[p]?.tickets_opened), resolved: num(act[p]?.tickets_resolved), tasksCreated: num(act[p]?.tasks_created), tasksCompleted: num(act[p]?.tasks_completed),
    })),
    right: [
      { key: "tasks", label: "Open tasks", value: tasks.length, tone: "blue" },
      { key: "overdueTasks", label: "Overdue tasks", value: overdueTasks.length, tone: overdueTasks.length ? "red" : "blue" },
      { key: "vendorTasks", label: "Vendor tasks", value: vendorTasks.length, tone: "orange" },
      { key: "vendorTickets", label: "Tickets with a vendor task", value: vendorTickets.length, tone: "orange" },
    ],
  };

  // ---- The engagement register: health, ageing and stagnation (Support and Connectivity desks), grouped by desk.
  const register = rows(data, 457).filter((r) => r.queue_group === page.registerGroup).map((r) => ({ ...r, queue_group: r.pipeline || r.queue_group }));
  const tickets = buildTickets(register, [], { uncapped });
  const red = tickets.tiles.red;

  // ---- SLA: the share of resolved tickets (customers with an SLA contract, last 30 days) not out of SLA, and what is out of SLA now.
  const sla = {
    target: SLA_TARGET,
    responsePct: hand?.response_sla_pct ?? null, resolvePct: hand?.resolve_sla_pct ?? null, slaTickets: num(hand?.sla_tickets),
    outNow: outSla.length, dueSoon: dueSoon.length,
  };

  // ---- Service controllers: who passed the most tickets on in the last 30 days, and what they hold open now.
  const roster = staffOf(division);
  const controllers = roster.filter((s) => s.role === "SC").map((s) => {
    const m = moved.find((x) => norm(x.who) === norm(s.name));
    return { name: s.name, movedOn: num(m?.moved_on), tickets: num(m?.tickets), openNow: open.filter((r) => norm(r.agent) === norm(s.name)).length };
  });
  const managers = roster.filter((s) => s.role === "MG").map((s) => ({ name: s.name, movedOn: num(moved.find((x) => norm(x.who) === norm(s.name))?.moved_on) }));
  const everyoneMoved = moved.filter((x) => staffByName(x.who)).map((x) => ({ name: staffByName(x.who).name, movedOn: num(x.moved_on) })).slice(0, 10);

  // ---- Staff: the people on this division's list, with what they hold and closed. A person may also work the other division's desks.
  const allOpen = rows(data, 556);
  const staff = roster.map((s) => {
    const own = open.filter((r) => norm(r.agent) === norm(s.name));
    const other = allOpen.filter((r) => !mine(r) && norm(r.agent) === norm(s.name));
    const c = closed.find((x) => norm(x.agent) === norm(s.name)) || {};
    return {
      uid: s.uid, name: s.name, section: s.section, role: s.role, roleLabel: ROLES[s.role], lead: !!s.lead, note: s.note || "", reportsTo: s.reportsTo,
      inRace: s.role !== "MG", open: own.length, openOtherDivision: other.length, pending: own.filter((r) => yes(r.is_pending)).length,
      held: held.filter((r) => norm(r.agent) === norm(s.name)).length,
      tasks: tasks.filter((r) => norm(r.agent) === norm(s.name)).length, tasksOverdue: tasks.filter((r) => norm(r.agent) === norm(s.name) && yes(r.overdue)).length,
      closedPeriod: num(c.closed_period), closedToday: num(c.closed_today), closedLast: num(c.closed_last_period), avgDaysToClose: c.avg_days_to_close ?? null,
    };
  });

  // ---- Alerts: what needs attention right now (only those with something in them).
  const alerts = [];
  const add = (tone, text, target) => alerts.push({ tone, text, target });
  if (red) add("bad", `${red} ticket${red === 1 ? "" : "s"} need intervention`, "s-escalations");
  if (unassigned.length) add("bad", `${unassigned.length} unassigned ticket${unassigned.length === 1 ? "" : "s"}`, "s-overview");
  if (noReply.length) add("warn", `${noReply.length} open ticket${noReply.length === 1 ? " has" : "s have"} no staff reply yet`, "s-overview");
  if (outSla.length) add("warn", `${outSla.length} open ticket${outSla.length === 1 ? " is" : "s are"} out of SLA now`, "s-sla");
  if (overdueTasks.length) add("warn", `${overdueTasks.length} task${overdueTasks.length === 1 ? " is" : "s are"} overdue${overdueTasks.filter((r) => yes(r.is_vendor)).length ? `, ${overdueTasks.filter((r) => yes(r.is_vendor)).length} of them with vendors` : ""}`, "s-tasks");
  if (sla.responsePct != null && sla.responsePct < SLA_TARGET) add("warn", `Response SLA is ${(SLA_TARGET - sla.responsePct).toFixed(1)} points under the ${SLA_TARGET}% target`, "s-sla");
  if (sla.resolvePct != null && sla.resolvePct < SLA_TARGET) add("warn", `Resolve SLA is ${(SLA_TARGET - sla.resolvePct).toFixed(1)} points under the ${SLA_TARGET}% target`, "s-sla");

  // ---- Queues: open tickets per desk, from the open-ticket list (every desk of the division).
  const desks = [...new Set(open.map((r) => r.desk))].sort();
  const queues = desks.map((d) => {
    const l = open.filter((r) => r.desk === d);
    return { desk: d, open: l.length, pending: l.filter((r) => yes(r.is_pending)).length, actionable: l.filter((r) => yes(r.actionable)).length, unassigned: l.filter((r) => yes(r.unassigned)).length, outSla: l.filter((r) => r.sla_response_state === "out_sla" || r.sla_resolve_state === "out_sla").length, vendor: l.filter((r) => yes(r.with_vendor)).length };
  });
  // Open tickets by priority per person (for the graph).
  const byPriority = [...new Set(open.map((r) => r.agent))].map((a) => {
    const l = open.filter((r) => r.agent === a);
    return { agent: a, p1: l.filter((r) => r.priority === "Priority 1").length, p2: l.filter((r) => r.priority === "Priority 2").length, p3: l.filter((r) => r.priority === "Priority 3").length, none: l.filter((r) => !/^Priority [123]$/.test(r.priority)).length };
  }).sort((a, b) => b.p1 + b.p2 + b.p3 + b.none - (a.p1 + a.p2 + a.p3 + a.none)).slice(0, 14);

  const cap = (l) => (uncapped ? l : l.slice(0, LIST_CAP));
  return {
    key, division, name: page.name, period: String(closed[0]?.period_label || ""),
    grid, alerts, kpis: { open: open.length, pending: open.filter((r) => yes(r.is_pending)).length, noReply: noReply.length, outSla: outSla.length },
    open: { total: open.length, rows: cap(open) }, held: { total: held.length, rows: held }, tasks: { total: tasks.length, rows: cap(tasks) },
    openAll: uncapped ? allOpen : undefined,
    tickets, sla, queues, byPriority,
    handoffs: hand ? { tickets: num(hand.tickets), avgReassigns: hand.avg_reassigns, neverReassigned: hand.pct_never_reassigned, resolvedByFirst: hand.pct_resolved_by_first, medianFirstReplyHours: hand.median_first_reply_h, replyWithin1h: hand.pct_reply_within_1h } : null,
    controllers, managers, moved: everyoneMoved,
    daily: rows(data, 565).filter(mine).map((r) => ({ day: r.day_label, created: num(r.created), resolved: num(r.resolved) })),
    hotspots: rows(data, 562).filter(mine).slice(0, 25),
    staffDivision: Object.fromEntries(SUPPORT_STAFF.map((s) => [norm(s.name), s.division])),
    staff, sections: [...new Set(roster.map((s) => s.section))], roles: ROLES,
    registerNote: `The engagement register covers the ${page.registerGroup.toLowerCase()} (${[...new Set(register.map((r) => r.queue_group))].sort().join(", ") || "no open tickets"}).`,
  };
};

// One staff member's page: their own row, their open tickets and tasks, and the people on their team.
export const staffSupportView = (built, name, closedRows = []) => {
  if (!built) return null;
  const me = built.staff.find((s) => norm(s.name) === norm(name));
  if (!me) return null;
  const same = built.staff.filter((s) => s.section === me.section);
  return {
    me, division: built.division, name: built.name, section: me.section, team: same.map((s) => s.name),
    rank: [...same].sort((a, b) => b.closedPeriod - a.closedPeriod).findIndex((s) => s.name === me.name) + 1, teamSize: same.length,
    period: built.period,
    tickets: (built.openAll || built.open.rows).filter((r) => norm(r.agent) === norm(name)).map((r) => ({ ...r, belongsElsewhere: r.division !== built.division })),
    tasks: built.tasks.rows.filter((r) => norm(r.agent) === norm(name)),
    held: built.held.rows.filter((r) => norm(r.agent) === norm(name)),
    closedTickets: closedRows.filter((r) => norm(r.agent) === norm(name)),
  };
};

export { SUPPORT_STAFF };
