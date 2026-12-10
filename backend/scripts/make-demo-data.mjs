// Builds OFFLINE DEMO DATA for the Operations page and the CEL pages, so they can be worked on without Metabase.
// Everything here is made up (invented CELs, invented customers); nothing comes from a real system.
//
// Usage (backend folder):  node scripts/make-demo-data.mjs
// Then start the backend with the demo file:  METABASE_DEMO_FILE=data/demo/operations-demo.json  (see libs/metabase.js)
// The file has the same shape as the real answers: { "<question id>": [ {column: value, ...}, ... ] }.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
let seed = 20261208;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));

const PERIOD = "04 Dec 2026 – 03 Jan 2027";
const TODAY = "2026-12-08";
const CELS = ["Demo Alex", "Demo Bea", "Demo Chris", "Demo Dana", "Demo Eli", "Demo Fay"];
const NO_CEL = "No CEL assigned";
const UNITS = ["Leo", "Orion", "MSP"];
const STAGES = [["Request Check", 2], ["Vetting", 2], ["Invoicing", 2], ["Operations", 30]];
const PRODUCTS = ["Connectivity [Fibre]", "Connectivity [LTE]", "Hosting", "Voice SIP trunk", "Backup", "Microsoft 365", "Firewall"];
const CUSTOMERS = ["Acme Telecom", "Blue Harbour IT", "Cape Fibre Co", "Delta Networks", "Evergreen Hosting", "Fynbos Systems", "Granite ISP", "Horizon Voice"];
const TYPES = ["new_service", "replace_service", "renewal", "migration", "not_captured"];
const day = (n) => new Date(Date.UTC(2026, 11, n)).toISOString().slice(0, 10);

let orderNo = 150000;
const mkOrder = () => { orderNo += int(1, 40); return { order_ref: `OR#${orderNo}`, sof: String(30000 + int(0, 2999)).padStart(6, "0"), subject: `OR#${orderNo} - ${pick(PRODUCTS)} - SOF #0${30000 + int(0, 2999)} - ${pick(CUSTOMERS)}` }; };

// ---- the live register: open orders ----
const register = Array.from({ length: 70 }, () => {
  const [stage, limit] = pick(STAGES);
  const days = Math.round((rnd() < 0.55 ? rnd() * limit * 4 : rnd() * limit) * 10) / 10;
  const roll = rnd();
  const status = days > limit ? (roll < 0.1 ? "Stagnant" : roll < 0.2 ? "Pending cancellation" : "Over stage limit") : roll < 0.08 ? "Target TBC" : "Progressing";
  return { ...mkOrder(), unit: pick(UNITS), stage, days_in_stage: days, stage_limit: limit, target_month: status === "Target TBC" ? null : "Dec", target_cutoff: null, status, high_priority: rnd() < 0.05, cel: rnd() < 0.08 ? "Unassigned" : pick(CELS), received: day(int(1, 8)) };
});

// ---- completed orders: this period (days 4 to 8) and the four earlier periods ----
const done = (back, from, to) => Array.from({ length: back === 0 ? 22 : int(35, 60) * 1 }, () => {
  const cel = rnd() < 0.05 ? NO_CEL : pick(CELS);
  const base = { ...mkOrder(), cel, unit: pick(UNITS), annuity_type: pick(TYPES), stage: pick(["Billing", "Quality Assurance", "Done"]) };
  return { completed_on: day(int(from, to)), ...base };
});
const thisPeriod = done(0, 4, 8).map((r) => ({ completed_on: r.completed_on, cel: r.cel, unit: r.unit, order_ref: r.order_ref, sof: r.sof, annuity_type: r.annuity_type, stage: r.stage, subject: r.subject }));
const LABELS = { 1: "04 Nov 2026 – 03 Dec 2026", 2: "06 Oct 2026 – 03 Nov 2026", 3: "06 Sep 2026 – 05 Oct 2026", 4: "06 Aug 2026 – 05 Sep 2026" };
const history = [];
for (let back = 1; back <= 4; back++) {
  for (const r of done(back, 1, 28)) history.push({ completed_on: `2026-${String(12 - back).padStart(2, "0")}-${String(int(5, 28)).padStart(2, "0")}`, back, period_label: LABELS[back], cel: r.cel, unit: r.unit, order_ref: r.order_ref, sof: r.sof, annuity_type: r.annuity_type, stage: r.stage, subject: r.subject });
}

// ---- numbers built from the lists above, so every card agrees ----
const count = (arr, f) => arr.filter(f).length;
const hist = (cel, b) => count(history, (r) => r.cel === cel && r.back === b);
const people = CELS.map((cel) => {
  const completed = count(thisPeriod, (r) => r.cel === cel);
  const mine = register.filter((r) => r.cel === cel);
  const overdue = count(mine, (r) => r.status === "Over stage limit" || r.status === "Stagnant" || r.status === "Pending cancellation");
  const lastMonth = hist(cel, 1);
  return { cel, completed, today: count(thisPeriod, (r) => r.cel === cel && r.completed_on === TODAY), active: mine.length, overdue, on_hold: int(0, 4), last_month: lastMonth, last_month_same_day: Math.round(lastMonth * 0.18), on_pace_for: Math.round(completed * (30 / 5)), streak: int(0, 5), mine };
}).sort((a, b) => b.completed - a.completed);

const standings = people.map((p, i) => ({
  rank: i + 1, moved: i === 2 ? "▼ 1" : i === 3 ? "▲ 1" : "–", cel: p.cel, badges: i === 0 ? "⭐ Weekly MVP" : p.streak >= 3 ? `🔥 ${p.streak}-day streak` : "", completed: p.completed, today: p.today, streak: p.streak, on_pace_for: p.on_pace_for,
  last_month: p.last_month, best_previous_period: Math.max(hist(p.cel, 1), hist(p.cel, 2), hist(p.cel, 3), hist(p.cel, 4)), last_month_same_day: p.last_month_same_day, vs_same_day: p.completed - p.last_month_same_day,
  proj_vs_last: p.on_pace_for - p.last_month, active: p.active, overdue: p.overdue, on_hold: p.on_hold,
}));
const total = (f) => people.reduce((t, p) => t + p[f], 0);
const leader = people[0], runner = people[1];
const team = [{
  unit: "All units", completed: total("completed"), today: total("today"), active: total("active"), overdue: total("overdue"), on_hold: total("on_hold"), last_month: total("last_month"), last_month_same_day: total("last_month_same_day"),
  vs_same_day: total("completed") - total("last_month_same_day"), on_pace_for: total("on_pace_for"), proj_vs_last: total("on_pace_for") - total("last_month"), per_working_day: 4.4, last_month_per_day: 9.1,
  needed_to_beat: total("last_month") + 1 - total("completed"), needed_per_day: Math.ceil((total("last_month") + 1 - total("completed")) / 18), wd_done: 4, wd_tot: 22, wd_left: 18, day_of_period: 5, period: PERIOD,
  same_day_last_month: "08 Nov", last_month_name: "November", leader: leader.cel, leader_completed: leader.completed, runner_up: runner.cel, lead_by: leader.completed - runner.completed,
}];
const stageKey = { "Request Check": "request_check", Vetting: "vetting", Invoicing: "invoicing", Operations: "operations" };
const workload = people.map((p) => ({ cel: p.cel, ...Object.fromEntries(Object.values(stageKey).map((k) => [k, 0])), ...Object.fromEntries(STAGES.map(([s]) => [stageKey[s], count(p.mine, (r) => r.stage === s)])), active: p.active, delayed: p.overdue, received_period: int(5, 25), completed_period: p.completed }));
const mix = people.map((p) => { const rows = thisPeriod.filter((r) => r.cel === p.cel); const m = Object.fromEntries(TYPES.map((t) => [t, count(rows, (r) => r.annuity_type === t)])); return { cel: p.cel, ...m, total: rows.length, renewal_share_pct: rows.length ? Math.round((100 * m.renewal) / rows.length) : 0 }; });
const recap = people.map((p, i) => { const [m1, m2, m3, m4] = [1, 2, 3, 4].map((b) => hist(p.cel, b)); return { rank: i + 1, cel: p.cel, last_period: m1, prior_period: m2, change: m1 - m2, three_periods_ago: m3, four_periods_ago: m4, best_period: Math.max(m1, m2, m3, m4), share_of_team_pct: 17 }; });
const daily = [4, 5, 6, 7, 8].map((d) => { const rows = thisPeriod.filter((r) => r.completed_on === day(d)); const u = (x) => count(rows, (r) => r.unit === x); return { day_label: `${d < 10 ? "0" : ""}${d} Dec`, day_iso: day(d), orion: u("Orion"), leo: u("Leo"), msp: u("MSP"), team: rows.length }; });
const received = daily.map((d) => ({ day_label: d.day_label, day_iso: d.day_iso, orion: int(1, 6), leo: int(1, 6), msp: int(0, 2), total: 0 })).map((r) => ({ ...r, total: r.orion + r.leo + r.msp }));
const stages = STAGES.map(([s], i) => { const rows = register.filter((r) => r.stage === s); const u = (x) => count(rows, (r) => r.unit === x); return { stage_label: s, ord: i + 1, orion: u("Orion"), leo: u("Leo"), msp: u("MSP"), total: rows.length, delayed: count(rows, (r) => r.days_in_stage > r.stage_limit) }; });
const delayedOf = (rows) => count(rows, (r) => r.status === "Over stage limit" || ((r.status === "Stagnant" || r.status === "Pending cancellation") && r.days_in_stage > r.stage_limit));
const kpi = (unit, rows, done_) => ({ unit, received_today: int(2, 9), received_period: int(10, 40), in_pipeline: rows.length, completed_today: count(done_, (r) => r.completed_on === TODAY), completed_period: done_.length, delayed: delayedOf(rows), stagnant: count(rows, (r) => r.status === "Stagnant"), pending_cancel: count(rows, (r) => r.status === "Pending cancellation"), high_priority: count(rows, (r) => r.high_priority), no_cel: count(rows, (r) => r.cel === "Unassigned"), ready_billing: int(5, 30), in_qa: int(0, 12), period: PERIOD });
const kpis = [kpi("All units", register, thisPeriod), ...UNITS.map((u) => kpi(u, register.filter((r) => r.unit === u), thisPeriod.filter((r) => r.unit === u)))];
const flagged = register.filter((r) => r.high_priority || r.status === "Stagnant" || r.status === "Pending cancellation").map((r) => ({ flag: r.high_priority ? "High priority" : r.status, order_ref: r.order_ref, sof: r.sof, unit: r.unit, stage: r.stage, days_in_stage: r.days_in_stage, target_month: r.target_month, timing: "", cel: r.cel, subject: r.subject }));
const brief = [{ y: TODAY, y_label: "Mon 07 Dec", yesterday_text: "• Demo data: 13 orders completed on Mon 07 Dec.\n• Demo Alex closed the most orders.", attention_text: "• Demo data: several orders are past their stage limit.", focus_text: "• Demo data: clear the oldest orders in Operations first.", facts_text: "" }];

const data = {
  414: kpis, 415: stages, 416: received, 417: workload, 418: register, 419: flagged, 420: standings, 421: team, 422: daily, 423: mix,
  424: thisPeriod, 425: recap, 426: [{ week: "Week 49", mvp: leader.cel, orders: leader.completed, dates: "03 Dec – 07 Dec", note: "" }], 442: brief, 487: history,
};
const out = path.join(here, "..", "data", "demo", "operations-demo.json");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(data));
console.log(`Wrote ${out}: ${Object.keys(data).length} questions, ${register.length} open orders, ${thisPeriod.length} completed this period, ${history.length} completed in earlier periods.`);
