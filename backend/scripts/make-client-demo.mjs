// Makes backend/data/demo/client-demo.json: INVENTED data for one example client (account DEMO001) so the client page, with its Support section, can be
// built and checked away from the office. Nothing here is real. To use it, set  METABASE_DEMO_FILE=data/demo/client-demo.json  in backend/.env and restart
// the backend; REMOVE that line (and restart) and SLiM is back on live Metabase at once. Run:  node scripts/make-client-demo.mjs
import fs from "node:fs";

let seed = 20261217;
const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const day = (d) => d.toISOString().slice(0, 10);
const today = new Date();

const customers = ["Bluewater Dental", "Karoo Logistics", "Pinnacle Accounting", "Harbour View Hotel", "Summit Engineering", "Greenfield Pharmacy", "Delta Legal", "Orion Motors", "Cape Print Works", "Westside Clinic", "Atlas Surveyors", "Silverline Insurance"];
const agents = ["Theuns Botha", "Ompha Matshusa", "Joel Ngwepe", "Jacques Coetzee", "Razzaak Johnson", "Ethan Schwab", "Dylan van Wyngaard"];
const desks = ["Channel Support", "Channel Connectivity", "Channel Support", "Channel Support"];
// What the example reseller struggles with: connectivity faults and 3CX / voice are the biggest, then email and billing questions.
const themes = [
  ["Fibre line down", "Connectivity", 26], ["Slow internet speeds", "Connectivity", 10], ["Router offline", "Connectivity", 8],
  ["3CX extension not registering", "Voice", 14], ["No dial tone on SIP trunk", "Voice", 9], ["One-way audio on calls", "Voice", 6],
  ["Mailbox full", "Email", 7], ["Cannot send email", "Email", 6], ["Invoice query", "Billing", 6], ["Incorrect amount billed", "Billing", 4],
  ["New installation request", "Orders", 5], ["Password reset", "Access", 5], ["Server not reachable", "Hosting", 4],
];
const weighted = [];
for (const t of themes) for (let i = 0; i < t[2]; i++) weighted.push(t);
const rows = [];
let id = 480000;
for (let i = 0; i < 118; i++) {
  const ago = Math.floor(Math.pow(rnd(), 1.15) * 395);
  const created = new Date(today.getTime() - ago * 86400000);
  const [subject, tag] = pick(weighted);
  const customer = rnd() < 0.46 ? "Example Reseller (Pty) Ltd" : pick(customers);
  const reseller = customer === "Example Reseller (Pty) Ltd";
  const open = ago < 6 && rnd() < 0.5;
  const wanted = Math.round((0.2 + rnd() * rnd() * 14) * 10) / 10;
  const days = Math.min(wanted, Math.max(0.1, Math.round(((today.getTime() - created.getTime()) / 86400000) * 10) / 10));
  const closed = open ? null : new Date(created.getTime() + days * 86400000);
  const pr = rnd();
  id += 1 + Math.floor(rnd() * 90);
  rows.push({
    ticket: id, url: `https://crm.ictglobe.co.za/web#id=${id}&model=helpdesk.ticket&view_type=form`,
    subject: `${customer === "Example Reseller (Pty) Ltd" ? "" : customer + " - "}${subject}`, desk: pick(desks),
    status: open ? pick(["New", "Active", "Pending"]) : "Resolved", is_open: open,
    priority: pr < 0.15 ? "Priority 1" : pr < 0.5 ? "Priority 2" : pr < 0.9 ? "Priority 3" : "No priority",
    agent: open && rnd() < 0.1 ? "Unassigned" : pick(agents), client: customer, logged_by: reseller ? "Reseller" : "Customer",
    created: day(created), closed: closed ? day(closed) : null, days_to_resolve: closed ? days : null,
    sla_response_state: rnd() < 0.92 ? "in_sla" : "out_sla", sla_resolve_state: open ? (rnd() < 0.8 ? "in_sla" : "due_soon") : rnd() < 0.9 ? "in_sla" : "out_sla",
    tags: tag + (rnd() < 0.25 ? ", Escalated" : ""),
  });
}
rows.sort((a, b) => b.created.localeCompare(a.created));

const header = [{ customer_id: 9001, account: "DEMO001", company: "Example Reseller (Pty) Ltd", trading_as: "Example Reseller", type: "Reseller", account_type: "Postpaid", parent_id: null, partner_account: null, partner_name: null, partner_type: null, email: "info@example.invalid", telephone: "000 000 0000", mobile: null, vat_number: null, registration_number: null, stop_supply: false, created_at: "2019-03-01", crm: "Estelle Gerber", child_count: customers.length }];
const base = customers.map((c, i) => ({ account: `DEMO${String(i + 2).padStart(3, "0")}`, company: c, type: "Customer", created_at: "2021-01-15", stop_supply: false, active_sofs: 1 + (i % 3), services: 2 + (i % 5), last_billed: day(today) }));
// Billing monitor: invented new MRC per month for the eight Commercial reps (cards 491 and 444), each telling a different story.
const months = Array.from({ length: 14 }, (_, i) => { const d = new Date(today.getFullYear(), today.getMonth() - (13 - i), 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`; });
const reps = [
  ["Carmen Furstenburg", "Northern", 55000, (i) => 58000 + 3000 * Math.sin(i)],
  ["Chantelle Linford", "Northern", 50000, (i) => (i >= 11 ? [52000, 41000, 30000][i - 11] ?? 28000 : 51000 + 2500 * Math.cos(i))],
  ["John Botha", "Northern", 60000, (i) => (i === 12 ? 31000 : 57000 + 4000 * Math.sin(i * 1.3))],
  ["Nadine Winterbach", "Northern", 45000, (i) => 41000 + 2500 * Math.sin(i * 0.9)],
  ["Eugene v d Walt", "Winelands", 70000, (i) => 52000 + i * 2400 + 2000 * Math.sin(i)],
  ["Jason Myburgh", "Winelands", 55000, (i) => (i === 12 ? 29000 : 56000 + 3500 * Math.cos(i * 1.1))],
  ["Lauren Cornelius", "Winelands", 48000, (i) => 50000 + 2800 * Math.sin(i * 0.7)],
  ["Phil Cronje", "Winelands", 0, () => 0],
];
const r491 = [], r444 = [];
for (const [rep, branch, target, f] of reps) {
  months.forEach((m, i) => { const v = Math.max(0, Math.round(f(i))); if (v) r491.push({ month_start: m, rep, new_mrc: v }); });
  const now = Math.max(0, Math.round(f(13) * (today.getDate() / 30)));
  const frac = Math.max(0.05, today.getDate() / new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate());
  const pctT = target > 0 ? Math.round((1000 * now) / target) / 10 : 0, pace = target > 0 ? Math.round((pctT / frac) * 10) / 10 : 0;
  r444.push({ rep, branch, new_mrc: now, upgrade_mrc: Math.round(now * 0.12), renewal_mrc: Math.round(now * 0.08), total_mrc: Math.round(now * 1.35), total_nrc: Math.round(now * 0.2), sofs: 2 + (now % 5), target, pct_target: pctT, pct_pace: pace, gap_to_target: Math.max(0, target - now), status: target <= 0 ? "NO TARGET" : pace >= 100 ? "OVER" : pace >= 50 ? "NEAR" : "UNDER" });
}
// The CRMs' client lists (cards 553 and 554), so a rep's page lists the example client with a View button. Every rep shows the same example clients.
const bpOf = { "Eugene v d Walt": "Eugene van der Walt" };
const clientRows = [{ account: "DEMO001", company: "Example Reseller (Pty) Ltd", type: "Reseller", partner_account: null, partner_name: null, stop_supply: 0, created_at: "2019-03-01", last_billed: day(today), active: 1, conn: 1, voice: 1, cloud: 1, software: 0, hardware: 1, support: 1 },
  ...customers.map((c, i) => ({ account: `DEMO${String(i + 2).padStart(3, "0")}`, company: c, type: "Customer", partner_account: "DEMO001", partner_name: "Example Reseller (Pty) Ltd", stop_supply: 0, created_at: "2021-01-15", last_billed: day(today), active: i === 5 ? 0 : 1, conn: 1, voice: i % 2, cloud: i % 3 === 0 ? 1 : 0, software: 0, hardware: 0, support: 1 }))];
const r553 = [];
for (const [br, names] of [["Northern", reps.filter((r) => r[1] === "Northern")], ["Winelands", reps.filter((r) => r[1] === "Winelands")]]) {
  for (const [rep] of names) r553.push({ level: "crm", branch: br, crm: bpOf[rep] || rep, clients: clientRows.length, active: clientRows.filter((c) => c.active).length });
  r553.push({ level: "branch", branch: br, crm: null, clients: clientRows.length * names.length, active: clientRows.filter((c) => c.active).length * names.length });
}
const out = { 444: r444, 553: r553, 554: clientRows, 491: r491, 492: header, 493: [], 494: [], 495: base, 496: [], 497: [], 498: [], 549: [], 551: [], 552: [], 566: rows };
fs.mkdirSync(new URL("../data/demo/", import.meta.url), { recursive: true });
fs.writeFileSync(new URL("../data/demo/client-demo.json", import.meta.url), JSON.stringify(out));
console.log(`client-demo.json: ${rows.length} example tickets for DEMO001 (${rows.filter((r) => r.is_open).length} open).`);
