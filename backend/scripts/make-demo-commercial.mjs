// Adds OFFLINE DEMO DATA for the Commercial pages to data/demo/operations-demo.json (made-up reps, made-up customers).
// The column names follow the real Metabase questions (444 leaderboard, 445 branches, 446 daily, 448 quotes by rep,
// 449 open quotes, 450 new MRC by month, 451 churn by month, 454 rep accountability). Nothing here comes from a real system.
// Usage (backend folder):  node scripts/make-demo-commercial.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.join(here, "..", "data", "demo", "operations-demo.json");
const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf-8")) : {};
let seed = 20261209;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
const r2 = (n) => Math.round(n * 100) / 100;
const pick = (a) => a[Math.floor(rnd() * a.length)];

const DAY = 8, DAYS = 31, PERIOD = "December 2026";
const BRANCHES = [
  { branch: "Northern", target: 50000, pipeline: "Leo", reps: ["Demo Sam", "Demo Tess", "Demo Uri", "Demo Val", "Demo Wes"] },
  { branch: "Winelands", target: 50000, pipeline: "Winelands", reps: ["Demo Xan", "Demo Yul", "Demo Zed", "Demo Abe"] },
  { branch: "Enterprise", target: 25000, pipeline: "Enterprise", reps: ["Demo Ivy"] },
];
const COMPANIES = ["Acme Telecom", "Blue Harbour IT", "Cape Fibre Co", "Delta Networks", "Evergreen Hosting", "Fynbos Systems", "Granite ISP", "Horizon Voice", "Ivory Cloud", "Jasper Data"];
const band = (d) => (d <= 7 ? "0-7 days" : d <= 30 ? "8-30 days" : "Over 30 days");

const reps = [], branches = [], daily = [], monthly = [], churn = [], byRep = [], quotes = [], acct = [];
let ref = 33000;
for (const b of BRANCHES) {
  const per = b.target; // R50k per rep (R25k Enterprise)
  const bt = b.target * b.reps.length; // the branch target
  const rows = b.reps.map((rep) => {
    const scale = 0.3 + rnd() * 1.6;
    const sof = r2(per * (DAY / DAYS) * scale * 0.7), ninja = r2(per * (DAY / DAYS) * scale * 0.3);
    const newMrc = r2(sof + ninja), upgrade = r2(rnd() < 0.3 ? rnd() * 1500 : 0), renewal = r2(rnd() < 0.5 ? rnd() * 3000 : 0);
    const pct = r2((100 * newMrc) / per), pace = r2(pct / ((100 * DAY) / DAYS) * 100);
    return { rep, branch: b.branch, target: per, new_mrc: newMrc, new_mrc_sof: sof, new_mrc_ninja: ninja, upgrade_mrc: upgrade, renewal_mrc: renewal, total_mrc: r2(newMrc + upgrade + renewal), total_nrc: r2(rnd() * 25000), sofs: int(1, 9), ninja_orders: int(0, 4), pct_target: pct, pct_pace: pace, status: pace >= 100 ? "OVER" : pace >= 50 ? "NEAR" : "UNDER", gap_to_target: r2(Math.max(0, per - newMrc)) };
  });
  rows.sort((x, y) => y.total_mrc - x.total_mrc).forEach((r, i) => reps.push({ rank: i + 1, ...r }));
  const nm = r2(rows.reduce((s, r) => s + r.new_mrc, 0)), tm = r2(rows.reduce((s, r) => s + r.total_mrc, 0));
  const pt = r2((100 * nm) / bt);
  branches.push({ branch: b.branch, period: PERIOD, target: bt, new_mrc: nm, total_mrc: tm, pct_target: pt, pct_pace: r2((pt / ((100 * DAY) / DAYS)) * 100) });
  let cum = 0;
  for (let d = 1; d <= DAY; d++) {
    const sof = r2(rnd() * nm * 0.28), ninja = r2(rnd() * nm * 0.1); cum = r2(cum + sof + ninja);
    daily.push({ branch: b.branch, day: `2026-12-${String(d).padStart(2, "0")}`, new_mrc_sof: sof, new_mrc_ninja: ninja, new_mrc: r2(sof + ninja), cumulative_new_mrc: cum, cumulative_vs_target: r2((100 * cum) / bt), target_pace: r2((bt * d) / DAYS) });
  }
  ["Jul", "Aug", "Sep", "Oct", "Nov"].forEach((m, i) => {
    const sof = r2(bt * (0.3 + rnd() * 0.5)), ninja = r2(bt * (0.05 + rnd() * 0.2));
    monthly.push({ branch: b.branch, month_key: `2026-${String(7 + i).padStart(2, "0")}`, month_label: `${m} 2026`, new_mrc_sof: sof, new_mrc_ninja: ninja, new_mrc: r2(sof + ninja), upgrade_mrc: r2(rnd() * 4000) });
    churn.push({ branch: b.branch, month_key: `2026-${String(7 + i).padStart(2, "0")}`, month_label: `${m} 2026`, cancellations: int(0, 6), migrations: int(0, 4), churn_mrc: r2(rnd() * 12000), no_mrc_recorded: int(0, 2) });
  });
  for (const rep of b.reps) {
    const n = int(2, 7);
    const mine = Array.from({ length: n }, () => { const age = rnd() < 0.4 ? int(31, 260) : int(1, 30); ref += int(1, 30); const mrc = r2(rnd() * 40000); return { reference: String(ref).padStart(6, "0"), rep, branch: b.branch, company: pick(COMPANIES), account: "D" + pick(COMPANIES).slice(0, 3).toUpperCase() + int(1, 99), issued_on: `2026-${String(12 - Math.min(11, Math.floor(age / 30))).padStart(2, "0")}-01T00:00:00+02:00`, age_days: age, age_band: band(age), mrc, new_mrc: mrc, nrc: r2(rnd() * 80000) }; });
    quotes.push(...mine);
    const issued = int(n, n + 10), signed = int(0, issued);
    byRep.push({ rep, branch: b.branch, open_quotes: n, open_mrc: r2(mine.reduce((s, q) => s + q.mrc, 0)), issued, signed, expired: int(0, 3), conversion_pct: r2((100 * signed) / issued), avg_days_to_sign: r2(5 + rnd() * 30) });
    const open = int(2, 14), red = int(0, 3), amber = int(0, 4), green = int(1, 6);
    acct.push({ pipeline: b.pipeline, rep, open, with_ictglobe: int(0, open), waiting_externally: int(0, open), red, amber, green, grey: Math.max(0, open - red - amber - green), outstanding_follow_ups: int(0, 5), overdue_commitments: int(0, 3), no_next_action: int(0, 4), last_meaningful_engagement: "Mon 07 Dec 14:20", oldest_untouched_wd: int(0, 12) });
  }
}
Object.assign(data, { 444: reps, 445: branches, 446: daily, 448: byRep, 449: quotes, 450: monthly, 451: churn, 454: acct });
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, JSON.stringify(data));
console.log(`Added Commercial demo data: ${reps.length} reps, ${quotes.length} open quotes, ${daily.length} daily rows.`);
