// Adds OFFLINE DEMO DATA for the Finance page to data/demo/operations-demo.json (made-up staff, tickets and orders).
// Column names follow the Support register (question 457) and the billing questions (427, 434, 438). The Finance register
// (462) and "closed per staff member" (488) have not been checked against Metabase yet. Nothing here is real.
// Usage (backend folder):  node scripts/make-demo-finance.mjs   (then restart the backend)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.join(here, "..", "data", "demo", "operations-demo.json");
const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf-8")) : {};
let seed = 20261210;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
const pick = (a) => a[Math.floor(rnd() * a.length)];
const r2 = (n) => Math.round(n * 100) / 100;

const STAFF = [
  { name: "Demo Cara", team: "Credit Control", group: "Accounts" }, { name: "Demo Dev", team: "Credit Control", group: "Accounts" },
  { name: "Demo Eve", team: "Debt Control", group: "Debtors" }, { name: "Demo Finn", team: "Debt Control", group: "Debtors" },
  { name: "Demo Gus", team: "Collections", group: "Debtors" }, { name: "Demo Hana", team: "Collections", group: "Debtors" }, { name: "Demo Ian", team: "Collections", group: "Debtors" },
  { name: "Demo Jo", team: "Billing", group: "Billing" }, { name: "Demo Kai", team: "Creditors", group: "Creditors" },
];
const CUSTOMERS = ["Acme Telecom", "Blue Harbour IT", "Cape Fibre Co", "Delta Networks", "Evergreen Hosting", "Fynbos Systems", "Granite ISP", "Horizon Voice", "Ivory Cloud", "Jasper Data"];
const SUBJECTS = ["Payment arrangement", "Disputed invoice", "Statement query", "Credit limit increase", "Debit order failed", "Supplier statement recon", "Credit note request", "Overdue account follow-up"];
const BANDS = ["Active (0-2 days)", "Needs attention (3-5 days)", "At risk (6-10 days)", "Stagnant / management review"];
const bandOf = (wd) => (wd <= 2 ? BANDS[0] : wd <= 5 ? BANDS[1] : wd <= 10 ? BANDS[2] : BANDS[3]);

let ticket = 930000;
const register = Array.from({ length: 64 }, () => {
  const s = rnd() < 0.06 ? { name: "Unassigned", team: "Finance", group: pick(["Debtors", "Accounts"]) } : pick(STAFF);
  const wd = rnd() < 0.3 ? int(11, 40) : int(0, 10);
  const stagnant = wd > 10, red = stagnant || rnd() < 0.06, amber = !red && rnd() < 0.3, green = !red && !amber && rnd() < 0.5;
  const withUs = rnd() < 0.55;
  ticket += int(1, 30);
  const cust = pick(CUSTOMERS), subj = pick(SUBJECTS);
  return {
    ticket, url: `https://crm.ictglobe.co.za/web#id=${ticket}&model=helpdesk.ticket&view_type=form`, subject: `${cust} | ${subj}`, pipeline: "Finance", queue_group: s.group, team: s.team,
    status: pick(["Active", "Pending", "New"]), rep: s.name, priority: pick(["Not recorded", "Normal", "High"]),
    health_code: red ? "R" : amber ? "A" : green ? "G" : "grey", health: red ? "Red" : amber ? "Amber" : green ? "Green" : "Grey",
    with_whom: withUs ? "With ICTGlobe" : "With customer", why: stagnant ? `No progress for ${wd} working days` : withUs ? "Customer's last message has no reply recorded" : "Waiting for the customer",
    wd_since_progress: wd, age_band: bandOf(wd), next_action: rnd() < 0.2 ? "" : pick(["Call the customer", "Send statement", "Confirm payment date", "Escalate to the manager"]),
    mgmt: red && rnd() < 0.3, aluxium_escalated: rnd() < 0.05, escalation: "", stagnant, unanswered: withUs && rnd() < 0.2, overdue_promise: rnd() < 0.12, no_next_action: rnd() < 0.15, unassigned: s.name === "Unassigned",
    amount_outstanding: s.group === "Debtors" || s.group === "Accounts" ? r2(rnd() * 90000) : null,
    score: int(0, 100),
  };
});
const newClosed = [{ scope: "All finance tickets", scope_level: "all", period_label: "Last 7 days", new_in: int(18, 40), closed: int(15, 38) }, ...["Debtors", "Accounts", "Creditors", "Billing"].map((g) => ({ scope: g, scope_level: "group", period_label: "Last 7 days", new_in: int(2, 12), closed: int(2, 12) }))];
const closed = STAFF.map((s) => ({ agent: s.name, team: s.team, closed_period: int(2, 30), closed_today: int(0, 4), closed_last_period: int(5, 40), avg_days_to_close: r2(1 + rnd() * 6) }));

const PERIOD = "04 Dec 2026 – 03 Jan 2027";
const units = [["All units", 0], ["North (Centurion)", 0], ["South (Stellenbosch)", 0], ["MSP", 0]].map(([unit], i) => ({ unit, period: PERIOD, billed: int(i ? 6 : 24, i ? 14 : 40), to_be_billed: int(i ? 3 : 10, i ? 9 : 24), to_bill_over_10_days: int(0, i ? 3 : 8) }));
const AGE = [["0–2 days", [0, 2]], ["3–5 days", [3, 5]], ["6–10 days", [6, 10]], ["More than 10 days", [11, 40]]];
let or = 150400;
const toBill = Array.from({ length: 24 }, () => { const [bucket, [lo, hi]] = pick(AGE); or += int(1, 25); return { order_ref: `OR#${or}`, sof: String(31000 + int(0, 900)).padStart(6, "0"), unit: pick(["north", "south", "msp"]), fa: pick(["Demo Jo", "Demo Kai"]), task_status: "Ready", completed_on: "2026-12-0" + int(1, 8), age_days: int(lo, hi), age_bucket: bucket, mrc: r2(rnd() * 20000), nrc: r2(rnd() * 15000), annuity_type: pick(["new_service", "replace_service", "migration"]), subject: `OR#${or} - ${pick(CUSTOMERS)} - ${pick(["Fibre", "LTE", "Hosting", "Voice"])}` }; });
const ab = Array.from({ length: 12 }, () => { or += int(1, 25); return { category: pick(["Billing cut-off", "AB removal outstanding"]), order_ref: `OR#${or}`, unit: pick(["north", "south", "msp"]), stage: "Operations", last_billing_date: "2026-11-30", lbd_source: "Ninja", mrc: r2(rnd() * 15000), mrc_src: "Ninja", ab_status: "Active", ab_removed_on: null, alignment: "Not aligned", reconciliation: "Outstanding", responsible: pick(["Demo Jo", "Demo Kai"]), churn_or_migration: pick(["Churn", "Migration"]), subject: `OR#${or} - ${pick(CUSTOMERS)}`, task_created: "2026-12-02", task_deadline: "2026-12-12", age_days: int(1, 25) }; });

Object.assign(data, { 462: register, 464: newClosed, 488: closed, 427: units, 434: toBill, 440: ab });
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, JSON.stringify(data));
console.log(`Added Finance demo data: ${register.length} tickets, ${closed.length} staff, ${toBill.length} orders to bill, ${ab.length} AB removals.`);
