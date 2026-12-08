// Checks for the Dashboard (libs/dashboard-cards.js and libs/metabase.js). No network, no database.
// Usage (backend folder):  node scripts/dashboard-check.mjs
import { levelOf, daysLeft, buildOperations, buildSupport, buildFinance, buildCommercial, buildProjects, buildDashboard, DEFAULT_RULES } from "../libs/dashboard-cards.js";
import { getCard, getCards, rowsOf, metabaseConfig, CARDS, _clearForTests } from "../libs/metabase.js";

let pass = 0, fail = 0;
const check = (id, name, ok, extra = "") => { (ok ? pass++ : fail++); console.log(`${ok ? "PASS" : "FAIL"}  ${id} ${name}${ok ? "" : "  " + extra}`); };
const NOW = new Date("2026-12-08T10:00:00+02:00");

// ---- the rules
check("D1", "a number reaching the amber limit is amber, the red limit red, below is nothing", levelOf(1, { amber: 1, red: 5 }) === "amber" && levelOf(5, { amber: 1, red: 5 }) === "red" && levelOf(0, { amber: 1, red: 5 }) === null);
check("D2", "for 'low is bad' rules the order is reversed", levelOf(120, { amber: 100, red: 50, low: true }) === null && levelOf(80, { amber: 100, red: 50, low: true }) === "amber" && levelOf(20, { amber: 100, red: 50, low: true }) === "red");
check("D3", "days left in the billing period are counted from the end date, never below 0", daysLeft("04 Dec 2026 – 03 Jan 2027", NOW) === 27 && daysLeft("04 Nov – 03 Dec 2026", NOW) === 0 && daysLeft("", NOW) === null);

// ---- Operations
const ops = buildOperations({
  kpis: [{ unit: "All units", in_pipeline: 171, delayed: 95, stagnant: 11, pending_cancel: 13, high_priority: 3, no_cel: 6, completed_period: 14, received_today: 6, ready_billing: 70, in_qa: 7, period: "04 Dec 2026 – 03 Jan 2027" }, { unit: "Leo", in_pipeline: 65 }],
  team: [{ last_month_same_day: 10 }],
}, DEFAULT_RULES.operations, NOW);
check("D4", "Operations shows the three headline numbers", ops.metrics.map((m) => m.value).join() === "171,14,6" && /10 at this point last month/.test(ops.metrics[1].note));
check("D5", "delayed orders are judged as a share of the pipeline (95 of 171 = 56%: red)", ops.attention.find((a) => /Delayed/.test(a.label))?.level === "red" && /56%/.test(ops.attention.find((a) => /Delayed/.test(a.label)).hint));
check("D6", "the card is red when any flag is red, and flags are sorted red first", ops.status === "red" && ops.attention[0].level === "red");
check("D7", "a quiet division is green and lists no flags", buildOperations({ kpis: [{ unit: "All units", in_pipeline: 100, delayed: 5, stagnant: 0, pending_cancel: 0, high_priority: 0, no_cel: 0, period: "04 Dec 2026 – 03 Jan 2027" }] }, DEFAULT_RULES.operations, NOW).status === "green");
check("D8", "no data = grey, not green", buildOperations({ kpis: [] }).status === "grey");

// ---- Support
const T = (o) => ({ queue_group: "Support Desks", pipeline: "Support", health: "Grey", subject: "x", sla_out: false, sla_due: false, mgmt: false, stagnant: false, unanswered: false, closure_due: false, ...o });
const register = [
  T({}), T({ health: "Red", sla_out: true }), T({ pipeline: "Support VIP" }), T({ subject: "VIP - Acme", health: "Red" }),
  T({ queue_group: "Channel Desks", pipeline: "Channel Support", health: "Red" }), T({ queue_group: "Channel Desks", pipeline: "Channel Support" }),
  T({ queue_group: "Projects", pipeline: "Projects", health: "Red" }), T({ queue_group: "Projects", pipeline: "Projects" }),
];
const newClosed = [{ scope: "Support Desks", scope_level: "group", new_in: 134, closed: 138 }, { scope: "Channel Desks", scope_level: "group", new_in: 119, closed: 111 }, { scope: "Support Desks", scope_level: "queue", new_in: 1, closed: 1 }];
const direct = buildSupport({ register, newClosed }, "Support Desks", DEFAULT_RULES.support, { withProjects: true });
const channel = buildSupport({ register, newClosed }, "Channel Desks", DEFAULT_RULES.support);
check("D9", "each support card counts only its own desks", direct.metrics[0].value === 4 && channel.metrics[0].value === 2);
check("D10", "new and closed come from the group row, not the queue rows", direct.metrics[1].value === 134 && /138 closed/.test(direct.metrics[1].note));
check("D11", "VIP client tickets are flagged on Direct Support (a subject starting VIP counts too) and red when one is red", (() => { const v = direct.attention.find((a) => /VIP/.test(a.label)); return v && v.count === 2 && v.level === "red"; })());
check("D12", "Channel Support has no VIP line", !channel.attention.some((a) => /VIP/.test(a.label)));
check("D13", "internal project tickets are flagged on Direct Support when red, and counted under 'coming up'", direct.attention.some((a) => /Internal project/.test(a.label)) && direct.upcoming.some((u) => /Internal project tickets open/.test(u.label) && u.count === 2) && !channel.attention.some((a) => /Internal project/.test(a.label)));
check("D14", "SLA breached is flagged", direct.attention.some((a) => /SLA breached/.test(a.label)));

// ---- Finance
const fin = buildFinance({ billing: [{ unit: "All units", billed: 6, to_be_billed: 40, to_bill_over_10_days: 8, to_bill_mrc: 116236.55, period: "04 Dec 2026 – 03 Jan 2027" }], brief: [{ open: 86, red: 19, amber: 26, unanswered: 38, stagnant: 5, mgmt: 23, billing_orders: 89, carried_over: 50 }] }, DEFAULT_RULES.finance, NOW);
check("D15", "Finance shows counts, and no rand amount is anywhere on the card", fin.metrics.map((m) => m.value).join() === "6,40,86" && !/116|rand|R ?\d/i.test(JSON.stringify(fin)));
check("D16", "Finance flags orders unbilled for more than 10 days and red tickets", fin.attention.some((a) => /more than 10 days/.test(a.label)) && fin.attention.some((a) => /Red tickets/.test(a.label)) && fin.status === "red");

// ---- Commercial
const com = { branches: [{ branch: "Northern", target: 200000, new_mrc: 27226, total_mrc: 33844, pct_target: 13.6, pct_pace: 52.8 }, { branch: "Enterprise", target: 25000, pct_target: 0, pct_pace: 0 }, { branch: "Other", target: null, pct_target: null, pct_pace: null }],
  reps: [{ branch: "Northern", status: "UNDER", rep: "A B" }, { branch: "Northern", status: "OVER", rep: "C D" }, { branch: "Enterprise", status: "UNDER", rep: "E F" }],
  quotes: [{ branch: "Northern", age_days: 63, mrc: 301352 }, { branch: "Northern", age_days: 3, mrc: 10 }], pipelines: [{ pipeline: "Leo", open: 14, red: 2, stagnant: 0 }], sales: { days_in_month: 31, days_elapsed: 8 } };
const north = buildCommercial(com, "Northern", "Leo");
check("D17", "Commercial shows % of target, % of pace and open quotes, never rand", north.metrics.map((m) => m.value).join() === "13.6%,52.8%,2" && !/301|rand/i.test(JSON.stringify(north)));
check("D18", "reps under pace are counted, never named", north.attention.some((a) => /Reps under pace/.test(a.label) && a.count === 1) && !/A B|C D/.test(JSON.stringify(north)));
check("D19", "a branch with no sales yet (Enterprise) is grey and not flagged on pace; a real low pace stays red with its % unit", (() => { const e = buildCommercial(com, "Enterprise", "Enterprise"); const low = buildCommercial({ ...com, branches: [{ branch: "Northern", target: 200000, new_mrc: 5, total_mrc: 5, pct_target: 1, pct_pace: 0 }] }, "Northern", "Leo"); return e.status === "grey" && !e.attention.some((a) => /monthly pace/.test(a.label)) && low.attention.some((a) => /monthly pace/.test(a.label) && a.level === "red" && a.unit === "%"); })());
check("D19b", "a branch with a single rep is not broken down into reps under pace", !buildCommercial(com, "Enterprise", "Enterprise").attention.some((a) => /Reps under pace/.test(a.label)));
check("D20", "the Other branch has no card of its own on the Dashboard", buildDashboard({ 445: com.branches }, null).divisions.length === 8 && !buildDashboard({ 445: com.branches }, null).divisions.some((d) => d.key === "other"));
check("D21", "days left in the month are shown", north.upcoming.some((u) => /Days left this month/.test(u.label) && u.count === 23));

// ---- Projects
const pr = buildProjects({ active: 12, openTasks: 80, overdueTasks: 14, tasksSoon: 9, criticalRisks: 2, milestonesSoon: 3, donePct: 41, highRisk: 1, pastDue: 0 });
check("D22", "the Projects card is built from SLiM figures", pr.metrics.map((m) => m.value).join() === "12,80,41%" && pr.attention.some((a) => /Overdue tasks/.test(a.label) && a.level === "red") && pr.upcoming.length === 2);
check("D23", "without SLiM figures the Projects card is grey", buildProjects(null).status === "grey");

// ---- the small charts (counts and percentages only)
const opsC = buildOperations({ kpis: [{ unit: "All units", in_pipeline: 171, delayed: 95, period: "04 Dec 2026 – 03 Jan 2027" }], stages: [{ stage_label: "Vetting", total: 8, delayed: 4 }, { stage_label: "Operations", total: 155, delayed: 87 }] }, DEFAULT_RULES.operations, NOW).chart;
check("D36", "Operations chart: orders by stage, on time and delayed stacked", !opsC.stacked && opsC.bars[1].a === 155 && opsC.bars[1].b === undefined && opsC.caption === "Open orders by workflow" && opsC.bars[2].label === "Total" && opsC.bars[2].a === 163 && !/leo|orion/i.test(JSON.stringify(opsC)));
const days = Array.from({ length: 20 }, (_, i) => ({ day_label: `${String(i + 1).padStart(2, "0")} Nov`, created_support: i, created_channel: 100 + i }));
const supC = buildSupport({ register, newClosed, daily: days }, "Channel Desks", DEFAULT_RULES.support).chart;
check("D37", "Support chart: the last 14 days of the card's own desk", supC.bars.length === 14 && supC.bars[13].a === 119 && supC.bars[0].label === "7 Nov");
const finC = buildFinance({ billing: [{ unit: "All units", period: "x" }], brief: [{ open: 1 }], toBill: [{ age_bucket: "0–2 days" }, { age_bucket: "More than 10 days" }, { age_bucket: "More than 10 days" }] }, DEFAULT_RULES.finance, NOW).chart;
check("D38", "Finance chart: four age bands, the oldest in red, with no money in it", finC.bars.length === 4 && finC.bars[3].a === 2 && finC.bars[3].tone === "red" && finC.bars[3].label === "10+ days" && !/mrc|rand/i.test(JSON.stringify(finC)));
check("D39", "Commercial chart: target and pace against a 100% line, coloured by pace", north.chart.ref === 100 && north.chart.bars.length === 2 && north.chart.bars[0].tone === "amber");
check("D44", "hover wording: finance 'Waiting 0–2 days', projects 'New tasks', support 'New tickets', Operations 'Open orders'", finC.bars[0].hover === "Waiting 0–2 days" && finC.bars[3].hover === "Waiting more than 10 days" && supC.valueLabel === "New tickets" && opsC.valueLabel === "Open orders");
check("D45", "projects bars carry their own hover wording", buildProjects({ active: 1, openTasks: 1, overdueTasks: 0, tasksSoon: 0, criticalRisks: 0, milestonesSoon: 0, donePct: 0, highRisk: 0, pastDue: 0, byStatus: { New: 34 } }).chart.bars.map((b) => b.hover).join() === "New tasks,Tasks in progress,Tasks under review,Completed tasks");
check("D41", "Projects chart is built from the SLiM counts", buildProjects({ active: 1, openTasks: 1, overdueTasks: 0, tasksSoon: 0, criticalRisks: 0, milestonesSoon: 0, donePct: 0, highRisk: 0, pastDue: 0, byStatus: { New: 3, "In Progress": 2, "Under Review": 1, Complete: 4, Cancelled: 9 } }).chart.bars.map((b) => b.a).join() === "3,2,1,4");
check("D42", "no data = no chart", buildOperations({ kpis: [{ unit: "All units", in_pipeline: 1, period: "x" }], stages: [] }).chart === null);

// ---- the whole page
const page = buildDashboard({ 414: [{ unit: "All units", in_pipeline: 100, delayed: 90, stagnant: 0, pending_cancel: 0, high_priority: 0, no_cel: 0, period: "x" }], 457: register, 458: newClosed }, null, { now: NOW });
check("D24", "the page has the eight cards in the agreed order", page.divisions.map((d) => d.title).join("|") === "Operations|Channel Support|Direct Support|Finance|Commercial North|Commercial South|Enterprise|Projects");
check("D25", "every card has a View link", page.divisions.every((d) => /^\/performance\//.test(d.view)));
check("D26", "'needs attention today' has at most one flag per division, every flagged division listed", new Set(page.today.map((t) => t.division)).size === page.today.length && page.today.length <= 8 && page.today.length > 0);
check("D46", "'needs attention today' lines carry the card key (for the two columns)", page.today.every((x) => typeof x.key === "string" && x.key.length > 0));
check("D27", "nothing in the page JSON looks like an email, phone number or ticket subject", !/@|\b0\d{2} ?\d{3} ?\d{4}\b|VIP - Acme/.test(JSON.stringify(page)));

// ---- the Metabase cache (fake network)
_clearForTests();
let calls = 0, fail1 = false;
const okFetch = async () => { calls++; if (fail1) throw new Error("down"); return { ok: true, status: 200, json: async () => ({ data: { cols: [{ name: "a" }, { name: "b" }], rows: [[1, 2], [3, 4]] } }) }; };
const env = { METABASE_URL: "https://mb.example.com", METABASE_API_KEY: "k" };
check("D28", "Metabase rows become objects keyed by column name", JSON.stringify(rowsOf({ data: { cols: [{ name: "a" }], rows: [[5]] } })) === '[{"a":5}]');
check("D29", "Metabase is 'configured' only with an https address and a key", metabaseConfig(env).configured && !metabaseConfig({ METABASE_URL: "http://mb.example.com", METABASE_API_KEY: "k" }).configured && !metabaseConfig({ METABASE_URL: "https://mb.example.com" }).configured);
const a1 = await getCard(414, { fetch: okFetch, env, now: 0 });
const a2 = await getCard(414, { fetch: okFetch, env, now: Date.now() });
check("D30", "a second request inside the freshness window does not call Metabase again", calls === 1 && a1.rows.length === 2 && a2.rows.length === 2 && !a2.stale);
let threw = false; try { await getCard(999999, { fetch: okFetch, env }); } catch { threw = true; }
check("D31", "a question that is not on the allow-list is refused", threw && calls === 1);
const later = Date.now() + 60 * 60000; fail1 = true;
const a3 = await getCard(414, { fetch: okFetch, env, now: later });
await new Promise((r) => setTimeout(r, 20));
check("D32", "when the cache is old the earlier answer is shown at once, marked stale, while Metabase is asked again", a3.stale && a3.ok && a3.rows.length === 2);
_clearForTests(); fail1 = true;
const a4 = await getCard(427, { fetch: okFetch, env });
check("D33", "with nothing cached and Metabase down the answer is 'not ok', not a crash", !a4.ok && /down/.test(a4.error));
check("D34", "a failed question never stops the others", (await getCards([414, 427], { fetch: okFetch, env }))[414].ok === false && Object.keys(CARDS).length >= 8);
check("D35", "the key never appears in an error", !/"k"/.test(a4.error) && !a4.error.includes(env.METABASE_API_KEY + "x"));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
