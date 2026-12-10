// Checks for libs/tickets.js and libs/finance.js (run from the backend folder: node scripts/finance-check.mjs).
import { buildTickets, healthOf, byUrgency } from "../libs/tickets.js";
import { buildFinance, staffView, FINANCE_TEAMS } from "../libs/finance.js";
import { linkMaker, orderNo } from "../libs/order-links.js";

let pass = 0, fail = 0;
const check = (id, what, ok) => { if (ok) { pass++; console.log(`ok   ${id} ${what}`); } else { fail++; console.log(`FAIL ${id} ${what}`); } };

const reg = [
  { ticket: 1, queue_group: "Debtors", rep: "A One", team: "Collections", health_code: "R", with_whom: "With ICTGlobe", wd_since_progress: 12, stagnant: true, age_band: "Stagnant" },
  { ticket: 2, queue_group: "Debtors", rep: "A One", team: "Collections", health: "Amber", with_whom: "With customer", wd_since_progress: 4, overdue_promise: true, age_band: "Needs attention" },
  { ticket: 3, queue_group: "Accounts", rep: "B Two", team: "Accounts", health_code: "G", with_whom: "With ICTGlobe", wd_since_progress: 1, age_band: "Active" },
  { ticket: 4, queue_group: "Accounts", rep: "Unassigned", health_code: "grey", unassigned: true, mgmt: true, wd_since_progress: 2 },
];
const data = {
  462: reg,
  464: [{ scope: "All", scope_level: "all", period_label: "Last 7 days", new_in: 9, closed: 7 }],
  488: [{ agent: "A One", team: "Collections", closed_period: 5 }, { agent: "B Two", team: "Accounts", closed_period: 11 }, { agent: "C Three", team: "Collections", closed_period: 8 }],
  427: [{ unit: "All units", period: "04 Dec – 03 Jan", billed: 10, to_be_billed: 4, to_bill_over_10_days: 1 }, { unit: "MSP", billed: 2, to_be_billed: 1 }],
  434: [{ order_ref: "OR#1", age_bucket: "More than 10 days" }, { order_ref: "OR#2", age_bucket: "0–2 days" }],
  440: [{ order_ref: "OR#3" }],
};
check("F1", "health words and codes map to red, amber, green or grey", healthOf({ health_code: "R" }) === "red" && healthOf({ health: "Amber" }) === "amber" && healthOf({ health_code: "G" }) === "green" && healthOf({}) === "grey");
const t = buildTickets(reg, data[464]);
check("F2", "tiles count open, health, who holds the ball and the flags", t.tiles.open === 4 && t.tiles.red === 1 && t.tiles.amber === 1 && t.tiles.green === 1 && t.tiles.withUs === 2 && t.tiles.stagnant === 1 && t.tiles.overdue === 1 && t.tiles.mgmt === 1 && t.tiles.unassigned === 1);
check("F3", "new and closed come from the all-scope period row", t.tiles.newIn === 9 && t.tiles.closed === 7 && t.tiles.periodLabel === "Last 7 days");
check("F4", "queue groups are tallied", t.groups.length === 2 && t.groups.find((g) => g.group === "Debtors").red === 1);
check("F5", "the register is most urgent first (red, then amber, then the rest)", t.register.rows[0].ticket === 1 && [...reg].sort(byUrgency)[1].ticket === 2);
check("F6", "escalations include stagnant, escalated and red tickets", t.escalations.some((r) => r.ticket === 1) && t.escalations.some((r) => r.ticket === 4) && !t.escalations.some((r) => r.ticket === 3));
const f = buildFinance(data, { knownStaff: {} });
check("F7", "staff combine open tickets with tickets closed, and keep each team", f.staff.length === 3 && f.staff[0].name === "B Two" && f.staff.find((s) => s.name === "C Three").open === 0 && f.staff.find((s) => s.name === "A One").team === "Collections");
check("F8", "the Unassigned bucket is not a staff member", !f.staff.some((s) => /unassigned/i.test(s.name)));
check("F9", "teams in use are listed in the agreed order", JSON.stringify(f.teams) === JSON.stringify(FINANCE_TEAMS.filter((x) => ["Collections", "Accounts"].includes(x))));
check("F10", "billing: all-units row, ageing and AB removals", f.billing.all.billed === 10 && f.billing.units.length === 1 && f.billing.toBill.bands["More than 10 days"] === 1 && f.billing.abRemovals.total === 1 && f.period === "04 Dec – 03 Jan");
const v = staffView(buildFinance(data, { uncapped: true, knownStaff: {} }), "a one");
check("F11", "a staff member's page carries their own tickets and team rank", v && v.tickets.length === 2 && v.team === "Collections" && v.rank === 2 && v.teamSize === 2);
check("F12", "unknown staff give nothing; empty data does not crash", staffView(f, "Nobody") === null && buildFinance({}, { knownStaff: {} }).staff.length === 0);
// Billing control (card 463), Aluxium links and per-queue-group new / closed.
const ctl = [
  { order_id: 100001, url: "https://crm.example.test/web#id=100001&model=crm.lead&view_type=form", stage: "Order Billing", health_code: "R", has_task: true, assignee: "X", carry: true, mrc: 100, wd_in_stage: 9, score: 5 },
  { order_id: 100002, url: "https://crm.example.test/web#id=100002&model=crm.lead&view_type=form", stage: "Amend Monthly", health_code: "A", has_task: false, assignee: "", carry: false, mrc: 50.4, wd_in_stage: 20, score: 9 },
];
const g = buildFinance({ ...data, 463: ctl, 434: [{ order_ref: "OR#100001" }, { order_ref: "OR#555555" }], 440: [{ order_ref: "OR#100002" }],
  464: [...data[464], { scope: "Debtors", scope_level: "group", period_label: "Last 7 days", new_in: 6, closed: 4 }] });
check("F13", "billing control has one row per pipeline with red, amber, no-task, carried, MRC and oldest", g.billing.control.length === 2 && g.billing.control[0].pipeline === "Order Billing" && g.billing.control[0].red === 1 && g.billing.control[0].carried === 1 && g.billing.control[1].pipeline === "AB removals (Amend Monthly)" && g.billing.control[1].noTask === 1 && g.billing.control[1].mrc === 50 && g.billing.control[1].oldest === 20);
check("F14", "every order reference gets an Aluxium link (exact when known, built from the number otherwise)", g.billing.toBill.rows[0].url.includes("id=100001") && g.billing.toBill.rows[1].url === "https://crm.example.test/web#id=555555&model=crm.lead&view_type=form" && g.billing.abRemovals.rows[0].url.includes("id=100002") && orderNo("OR#145251") === "145251" && linkMaker([])("OR#145251") === undefined);
check("F15", "each queue group carries its own new and closed figures and ageing bands", g.tickets.groups.find((x) => x.group === "Debtors").newIn === 6 && g.tickets.groups.find((x) => x.group === "Debtors").closed === 4 && g.tickets.groups.find((x) => x.group === "Accounts").newIn === null && g.tickets.groups.find((x) => x.group === "Debtors").bands.Stagnant === 1);
const kn = buildFinance({}, { knownStaff: { "Zed Internal": "Internal Operations" } });
check("F16", "known staff are listed with their team even with no tickets (Internal Operations is a team)", kn.staff.length === 1 && kn.staff[0].team === "Internal Operations" && kn.teams.includes("Internal Operations") && FINANCE_TEAMS.includes("Internal Operations"));
// 10 Dec 2026: Karin is not staff, Louiger and Mpho are not in the race, Favour is Accounts, Kayla and Amanda are Internal Operations.
const live = buildFinance({ 462: [{ ticket: 1, rep: "Karin du Plessis", queue_group: "Creditors" }, { ticket: 2, rep: "Louiger Winkler", queue_group: "Debtors" }, { ticket: 3, rep: "Xanthe Zealand", queue_group: "Accounts" }] });
const byName = Object.fromEntries(live.staff.map((s) => [s.name, s]));
check("F17", "Karin is not on the staff list; Louiger and Mpho are listed but kept out of the race", !byName["Karin du Plessis"] && byName["Louiger Winkler"].inRace === false && byName["Mpho Mashamaite"].inRace === false && byName["Xanthe Zealand"].inRace === true);
check("F18", "Favour is Accounts; Kayla and Amanda are Internal Operations", byName["Favour Chiweyu"].team === "Accounts" && byName["Kayla Gray"].team === "Internal Operations" && byName["Amanda du Plessis"].team === "Internal Operations" && live.teams.includes("Internal Operations"));
const canc = buildFinance({ 438: [{ order_ref: "OR#145101", unit: "Leo" }], 440: [{ order_ref: "OR#145102", unit: "Orion" }, { order_ref: "OR#145103", unit: "Winelands" }], 439: [{ order_ref: "OR#145104", unit: "Leo" }], 436: [{ unit: "All units", outstanding: 2 }] }).billing.cancellations;
check("F19", "cancellations: every cancellation ticket and AB removal is marked with its kind, linked, with a unit key", canc.rows.length === 4 && canc.counts.cancellation === 1 && canc.counts.ab_outstanding === 2 && canc.counts.ab_removed === 1 && canc.rows[0].kind === "cancellation" && canc.rows[0].unit === "north" && canc.rows[1].unit === "south" && canc.rows[1].url.endsWith("id=145102&model=crm.lead&view_type=form") && canc.all.outstanding === 2);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

