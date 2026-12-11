// Turns the rows Metabase returns (and SLiM's own project figures) into the eight division cards of the Dashboard.
// Pure functions: no network, no database, so they are easy to test (scripts/dashboard-check.mjs).
//
// What the Dashboard shows (everyone on staff sees it): COUNTS, PERCENTAGES and FLAGS. Never rand amounts, never a person's
// name, never a ticket subject or client name. Money and rep detail stay on Global and the division pages.
//
// A card:  { key, title, viewPath, status, metrics[], attention[], upcoming[] }
//   status    "green" | "amber" | "red"   (the worst flag on the card; "grey" when there is no data)
//   metrics   the three headline numbers  { label, value, note? }
//   attention flagged items               { label, count, level: "red" | "amber", hint? }  (only items above a limit appear)
//   upcoming  what is coming up           { label, count }
//
// The red/amber limits are in RULES below, one block per division. A later settings page lets each team manager change their own.

// -------------------------------------------------------------------------------------
// PART 1 - THE RULES (defaults)
// -------------------------------------------------------------------------------------
// { amber, red }: the flag appears at amber when the number reaches `amber`, and turns red at `red`.
// `low: true`: lower is worse (a percentage of target); flagged when the number is BELOW `amber` / `red`.
export const DEFAULT_RULES = {
  operations: {
    delayedPct: { label: "Delayed orders", amber: 20, red: 40 }, // % of the pipeline
    stagnant: { label: "Stagnant orders", amber: 5, red: 10 },
    pendingCancel: { label: "Pending cancellation", amber: 5, red: 15 },
    highPriority: { label: "High priority orders", amber: 1, red: 3 },
    noCel: { label: "Orders with no CEL assigned", amber: 1, red: 5 },
  },
  support: { // used for BOTH support cards
    red: { label: "Red tickets", amber: 1, red: 5 },
    vip: { label: "VIP client tickets", amber: 1, red: 1 }, // any open VIP ticket is flagged; a red VIP ticket is shown red (see below)
    slaOut: { label: "SLA breached", amber: 1, red: 1 }, // critical: any breach is red
    mgmt: { label: "Escalated to management", amber: 1, red: 1 }, // critical: any escalation is red
    stagnant: { label: "Stagnant tickets", amber: 1, red: 10 },
    unanswered: { label: "Reseller messages with no reply", amber: 1, red: 10 },
    projectsRed: { label: "Internal project tickets in red", amber: 1, red: 2 },
  },
  finance: {
    over10: { label: "Orders waiting to be billed for more than 10 days", amber: 1, red: 10 },
    red: { label: "Red tickets", amber: 1, red: 10 },
    mgmt: { label: "Escalated to management", amber: 1, red: 20 },
    stagnant: { label: "Stagnant tickets", amber: 1, red: 10 },
    unanswered: { label: "Reseller messages with no reply", amber: 1, red: 30 },
  },
  commercial: { // used for North, South and Enterprise
    pace: { label: "Behind the monthly pace", amber: 100, red: 50, low: true }, // % of expected pace achieved
    repsUnder: { label: "Reps under pace", amber: 1, red: 3 },
    quotes30: { label: "Quotes older than 30 days", amber: 5, red: 15 },
  },
  projects: {
    highRisk: { label: "Projects marked High Risk", amber: 1, red: 2 },
    overdueTasks: { label: "Overdue tasks", amber: 1, red: 10 },
    criticalRisks: { label: "Open high or critical risks", amber: 1, red: 3 },
    pastDue: { label: "Projects past their due date", amber: 1, red: 3 },
  },
};

// -------------------------------------------------------------------------------------
// PART 2 - SMALL HELPERS
// -------------------------------------------------------------------------------------
// A small chart per card: { caption, bars: [{ label, a, b?, tone? }], stacked?, seriesA?, seriesB?, unit?, ref? }. Counts or percentages only.
const AGE_BANDS = [["0–2 days", null], ["3–5 days", null], ["6–10 days", "amber"], ["More than 10 days", "red"]];
const n = (v) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
const LEVEL_RANK = { red: 2, amber: 1 };

// "red" | "amber" | null for a number against a rule.
export const levelOf = (value, rule) => {
  if (!rule) return null;
  if (rule.low) return value < rule.red ? "red" : value < rule.amber ? "amber" : null;
  return value >= rule.red ? "red" : value >= rule.amber ? "amber" : null;
};

// Builds the flagged list: only numbers that reach a limit appear. Sorted worst first.
// `ordered`: keep the items in the order given (the Commercial cards list them in a fixed order) instead of worst first.
const flag = (items, ordered = false) => items
  .map(({ label, count, rule, hint, level, unit }) => ({ label, count, unit, hint, level: level ?? levelOf(count, rule), keep: !!rule?.low || level != null }))
  .filter((x) => x.level && (x.count > 0 || x.keep))
  .map(({ keep, ...x }) => x)
  .sort((a, b) => (ordered ? 0 : LEVEL_RANK[b.level] - LEVEL_RANK[a.level] || b.count - a.count));

const statusOf = (attention, hasData = true) => (!hasData ? "grey" : attention.some((a) => a.level === "red") ? "red" : attention.length ? "amber" : "green");

// "04 Dec 2026 – 03 Jan 2027" -> days left until the last date (never negative).
export const daysLeft = (period, now = new Date()) => {
  const m = String(period || "").split(/[–-]\s*/).pop();
  const d = new Date(`${String(m).trim()} 23:59:59`);
  if (Number.isNaN(d.getTime())) return null;
  return Math.max(0, Math.ceil((d - now) / 86400000));
};

// -------------------------------------------------------------------------------------
// PART 3 - ONE BUILDER PER DIVISION
// -------------------------------------------------------------------------------------
export const buildOperations = ({ kpis, team, stages }, rules = DEFAULT_RULES.operations, now = new Date()) => {
  const all = (kpis || []).find((r) => r.unit === "All units");
  if (!all) return { status: "grey", metrics: [], attention: [], upcoming: [] };
  const t = (team || [])[0] || {};
  const pipeline = n(all.in_pipeline);
  const delayedPct = pipeline ? Math.round((100 * n(all.delayed)) / pipeline) : 0;
  const attention = flag([
    { label: rules.delayedPct.label, count: n(all.delayed), level: levelOf(delayedPct, rules.delayedPct), hint: `${delayedPct}% of the pipeline` },
    { label: rules.stagnant.label, count: n(all.stagnant), rule: rules.stagnant },
    { label: rules.pendingCancel.label, count: n(all.pending_cancel), rule: rules.pendingCancel },
    { label: rules.highPriority.label, count: n(all.high_priority), rule: rules.highPriority },
    { label: rules.noCel.label, count: n(all.no_cel), rule: rules.noCel },
  ]);
  const left = daysLeft(all.period, now);
  // The four workflow stages, then the total of those orders (the unit split Orion / Leo / MSP belongs on the Performance page).
  const stageBars = (stages || []).map((r) => ({ label: r.stage_label, a: n(r.total) }));
  if (stageBars.length) stageBars.push({ label: "Total", a: stageBars.reduce((x, y) => x + y.a, 0) });
  return {
    status: statusOf(attention),
    metrics: [
      { label: "In the pipeline", value: pipeline },
      { label: "Completed this period", value: n(all.completed_period), note: t.last_month_same_day != null ? `${n(t.last_month_same_day)} at this point last month` : undefined },
      { label: "Received today", value: n(all.received_today) },
    ],
    chart: stageBars.length ? { caption: "Open orders by workflow", valueLabel: "Open orders", bars: stageBars } : null,
    attention,
    upcoming: [
      { label: "Ready for billing", count: n(all.ready_billing) },
      { label: "In QA", count: n(all.in_qa) },
      ...(left != null ? [{ label: "Billing period closes in", count: left, unit: left === 1 ? " day" : " days" }] : []),
    ].filter((u) => u.count > 0),
  };
};

// The ticket register has one row per OPEN ticket. `group` is "Support Desks" or "Channel Desks".
// The internal project tickets ("Projects" group) are listed on the Direct Support card, as agreed.
export const buildSupport = ({ register, newClosed, daily }, group, rules = DEFAULT_RULES.support, { withProjects = false } = {}) => {
  const all = register || [];
  if (!all.length && !(newClosed || []).length) return { status: "grey", metrics: [], attention: [], upcoming: [] };
  const mine = all.filter((r) => r.queue_group === group);
  const count = (f) => mine.filter(f).length;
  const isVip = (r) => r.pipeline === "Support VIP" || /^\s*vip\b/i.test(String(r.subject || ""));
  const vip = mine.filter(isVip);
  const vipRed = vip.filter((r) => r.health === "Red").length;
  const projects = all.filter((r) => r.queue_group === "Projects");
  const nc = (newClosed || []).find((r) => r.scope === group && r.scope_level === "group") || {};
  const attention = flag([
    { label: rules.red.label, count: count((r) => r.health === "Red"), rule: rules.red },
    ...(group === "Support Desks" ? [{ label: rules.vip.label, count: vip.length, level: vip.length ? (vipRed ? "red" : "amber") : null, hint: vipRed ? `${vipRed} in red` : undefined }] : []),
    { label: rules.slaOut.label, count: count((r) => r.sla_out === true), rule: rules.slaOut },
    { label: rules.mgmt.label, count: count((r) => r.mgmt === true), rule: rules.mgmt },
    { label: rules.stagnant.label, count: count((r) => r.stagnant === true), rule: rules.stagnant },
    { label: rules.unanswered.label, count: count((r) => r.unanswered === true), rule: rules.unanswered },
    ...(withProjects ? [{ label: rules.projectsRed.label, count: projects.filter((r) => r.health === "Red").length, rule: rules.projectsRed, hint: `${projects.length} open internal project tickets` }] : []),
  ]);
  return {
    status: statusOf(attention),
    metrics: [
      { label: "Open tickets", value: mine.length },
      { label: "New in the last 7 days", value: n(nc.new_in), note: `${n(nc.closed)} closed` },
      { label: "Waiting on a reply", value: count((r) => r.unanswered === true) },
    ],
    chart: (daily || []).length ? { caption: "New tickets per day, last 14 days", valueLabel: "New tickets", bars: daily.slice(-14).map((r) => ({ label: String(r.day_label || "").replace(/^0/, ""), a: n(group === "Channel Desks" ? r.created_channel : r.created_support) })) } : null,
    attention,
    upcoming: [
      { label: "SLA due soon", count: count((r) => r.sla_due === true) },
      { label: "Closure due", count: count((r) => r.closure_due === true) },
      ...(withProjects ? [{ label: "Internal project tickets open", count: projects.length }] : []),
    ].filter((u) => u.count > 0),
  };
};

export const buildFinance = ({ billing, brief, toBill }, rules = DEFAULT_RULES.finance, now = new Date()) => {
  const b = (billing || []).find((r) => r.unit === "All units");
  const f = (brief || [])[0];
  if (!b && !f) return { status: "grey", metrics: [], attention: [], upcoming: [] };
  const attention = flag([
    { label: rules.over10.label, count: n(b?.to_bill_over_10_days), rule: rules.over10 },
    { label: rules.red.label, count: n(f?.red), rule: rules.red },
    { label: rules.mgmt.label, count: n(f?.mgmt), rule: rules.mgmt },
    { label: rules.stagnant.label, count: n(f?.stagnant), rule: rules.stagnant },
    { label: rules.unanswered.label, count: n(f?.unanswered), rule: rules.unanswered },
  ]);
  const left = daysLeft(b?.period, now);
  return {
    status: statusOf(attention),
    metrics: [
      { label: "Billed this period", value: n(b?.billed) },
      { label: "Waiting to be billed", value: n(b?.to_be_billed) },
      { label: "Open finance tickets", value: n(f?.open) },
    ],
    chart: (toBill || []).length ? { caption: "Waiting to be billed, by age", bars: AGE_BANDS.map(([label, tone]) => ({ label: label.replace("More than 10 days", "10+ days"), hover: `Waiting ${label.replace("More than", "more than")}`, a: toBill.filter((r) => r.age_bucket === label).length, tone })) } : null,
    attention,
    upcoming: [
      ...(left != null ? [{ label: "Billing period closes in", count: left, unit: left === 1 ? " day" : " days" }] : []),
    ].filter((u) => u.count > 0),
  };
};

// branch: the Metabase branch name ("Northern", "Winelands", "Enterprise"); pipeline: the name the ticket pipeline uses ("Leo", "Winelands", "Enterprise").
export const buildCommercial = ({ branches, reps, quotes, pipelines, sales }, branch, pipeline, rules = DEFAULT_RULES.commercial) => {
  const b = (branches || []).find((r) => r.branch === branch);
  if (!b) return { status: "grey", metrics: [], attention: [], upcoming: [] };
  const mine = (reps || []).filter((r) => r.branch === branch);
  const under = mine.filter((r) => r.status === "UNDER").length;
  const open = (quotes || []).filter((q) => q.branch === branch);
  const old = open.filter((q) => n(q.age_days) > 30).length;
  const hasTarget = b.target != null && n(b.target) > 0;
  const noSales = n(b.new_mrc) === 0 && n(b.total_mrc) === 0; // no sales yet this month: grey, not red
  const attention = flag([
    // The agreed list, in this order: how far behind the monthly pace, quotes older than 30 days, reps under pace.
    // Tickets are not listed on the Commercial cards (they are not worked in these divisions).
    ...(hasTarget && !noSales && n(b.pct_pace) < 100 ? [{ label: rules.pace.label, count: Math.round(100 - n(b.pct_pace)), unit: "%", level: levelOf(n(b.pct_pace), rules.pace), hint: `at ${n(b.pct_pace)}% of where the month should be` }] : []),
    { label: rules.quotes30.label, count: old, rule: rules.quotes30 },
    ...(mine.length > 1 ? [{ label: rules.repsUnder.label, count: under, rule: rules.repsUnder }] : []), // a branch with one rep (Enterprise) has no reps-under-pace line
  ], true);
  const left = sales ? Math.max(0, n(sales.days_in_month) - n(sales.days_elapsed)) : null;
  return {
    status: noSales && !attention.length ? "grey" : statusOf(attention),
    statusLabel: noSales && !attention.length ? "No sales yet" : undefined,
    metrics: [
      { label: "Of the monthly target", value: hasTarget ? `${n(b.pct_target)}%` : "No target", note: hasTarget && noSales ? "No sales yet this month" : undefined },
      { label: "Of the pace expected today", value: hasTarget ? `${n(b.pct_pace)}%` : "-" },
      { label: "Open quotes", value: open.length },
    ],
    chart: hasTarget ? { caption: "Against target and pace (100% = on track)", unit: "%", ref: 100, bars: [{ label: "Of target", a: n(b.pct_target), tone: noSales ? null : levelOf(n(b.pct_pace), rules.pace) }, { label: "Of pace", a: n(b.pct_pace), tone: noSales ? null : levelOf(n(b.pct_pace), rules.pace) }] } : null,
    attention,
    upcoming: [
      ...(left != null ? [{ label: "Days left this month", count: left }] : []),
    ].filter((u) => u.count > 0),
  };
};

// SLiM's own project data (counts only). `slim` is computed in the controller from the projects, tasks, risks and milestones.
export const buildProjects = (slim, rules = DEFAULT_RULES.projects) => {
  if (!slim) return { status: "grey", metrics: [], attention: [], upcoming: [] };
  const attention = flag([
    { label: rules.highRisk.label, count: slim.highRisk, rule: rules.highRisk },
    { label: rules.overdueTasks.label, count: slim.overdueTasks, rule: rules.overdueTasks },
    { label: rules.criticalRisks.label, count: slim.criticalRisks, rule: rules.criticalRisks },
    { label: rules.pastDue.label, count: slim.pastDue, rule: rules.pastDue },
  ]);
  return {
    status: statusOf(attention),
    metrics: [
      { label: "Active projects", value: slim.active },
      { label: "Open tasks", value: slim.openTasks },
      { label: "Tasks complete", value: `${slim.donePct}%` },
    ],
    chart: slim.byStatus ? { caption: "Tasks by status", bars: ["New", "In Progress", "Under Review", "Complete"].map((k) => ({ label: k === "In Progress" ? "Doing" : k === "Under Review" ? "Review" : k, hover: { New: "New tasks", "In Progress": "Tasks in progress", "Under Review": "Tasks under review", Complete: "Completed tasks" }[k], a: n(slim.byStatus[k]) })) } : null,
    attention,
    upcoming: [
      { label: "Milestones due in the next 14 days", count: slim.milestonesSoon },
      { label: "Tasks due in the next 7 days", count: slim.tasksSoon },
    ].filter((u) => u.count > 0),
  };
};

// -------------------------------------------------------------------------------------
// PART 4 - THE WHOLE PAGE
// -------------------------------------------------------------------------------------
// The eight divisions, in the agreed order. `view` is where the View button goes.
export const DIVISION_CARDS = [
  { key: "operations", title: "Operations", view: "/performance/operations" },
  { key: "channel-support", title: "Channel Support", view: "/performance/support" },
  { key: "direct-support", title: "Direct Support", view: "/performance/service-edge" },
  { key: "finance", title: "Finance", view: "/performance/finance" },
  { key: "commercial-north", title: "Commercial North", view: "/performance/commercial-north" },
  { key: "commercial-south", title: "Commercial South", view: "/performance/commercial-south" },
  { key: "enterprise", title: "Enterprise", view: "/performance/enterprise" },
  { key: "projects", title: "Projects", view: "/performance/project-management" },
];

// data: { [cardId]: rows[] }, slim: project figures. Returns the eight cards plus the "needs attention today" list.
export const buildDashboard = (data, slim, { rules = DEFAULT_RULES, now = new Date() } = {}) => {
  const d = (id) => data[id] || [];
  const support = { register: d(457), newClosed: d(458), daily: d(459) };
  const commercial = { branches: d(445), reps: d(444), quotes: d(449), pipelines: d(453), sales: d(443)?.[0] };
  const bodies = {
    operations: buildOperations({ kpis: d(414), team: d(421), stages: d(415) }, rules.operations, now),
    "channel-support": buildSupport(support, "Channel Desks", rules.support),
    "direct-support": buildSupport(support, "Support Desks", rules.support, { withProjects: true }),
    finance: buildFinance({ billing: d(427), brief: d(465), toBill: d(434) }, rules.finance, now),
    "commercial-north": buildCommercial(commercial, "Northern", "Leo", rules.commercial),
    "commercial-south": buildCommercial(commercial, "Winelands", "Winelands", rules.commercial),
    enterprise: buildCommercial(commercial, "Enterprise", "Enterprise", rules.commercial),
    projects: buildProjects(slim, rules.projects),
  };
  const divisions = DIVISION_CARDS.map((c) => ({ ...c, ...bodies[c.key] }));
  // Needs attention today: each division's worst flag, in the same order as the cards. Every division with a flag is listed.
  const today = divisions
    .filter((c) => c.attention.length)
    .map((c) => ({ key: c.key, division: c.title, view: c.view, ...(c.attention.find((a) => a.level === "red") || c.attention[0]) }));
  return { divisions, today };
};
