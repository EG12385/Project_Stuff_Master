// Checks for libs/commercial.js (run from the backend folder: node scripts/commercial-check.mjs).
import { buildCommercial, monthFraction, repView, isCommercialKey } from "../libs/commercial.js";

let pass = 0, fail = 0;
const check = (id, what, ok) => { if (ok) { pass++; console.log(`ok   ${id} ${what}`); } else { fail++; console.log(`FAIL ${id} ${what}`); } };

const data = {
  444: [
    { rank: 1, rep: "A One", branch: "Northern", target: 50000, new_mrc: 20000, total_mrc: 22000, total_nrc: 100, sofs: 3, pct_target: 40, pct_pace: 154, status: "OVER" },
    { rank: 2, rep: "B Two", branch: "Northern", target: 50000, new_mrc: 5000, total_mrc: 5000, total_nrc: 50, sofs: 1, pct_target: 10, pct_pace: 40, status: "UNDER" },
    { rank: 1, rep: "C Three", branch: "Winelands", target: 50000, new_mrc: 9000, total_mrc: 9000, total_nrc: 0, sofs: 2, pct_target: 18, pct_pace: 70, status: "NEAR" },
  ],
  445: [{ branch: "Northern", period: "December 2026", target: 100000, new_mrc: 25000, total_mrc: 27000, pct_target: 25, pct_pace: 97 }, { branch: "Winelands", target: 50000, new_mrc: 9000, total_mrc: 9000, pct_target: 18, pct_pace: 70 }],
  446: [{ branch: "Northern", day: "2026-12-01", new_mrc: 100 }, { branch: "Winelands", day: "2026-12-01", new_mrc: 50 }],
  448: [{ rep: "A One", branch: "Northern", open_quotes: 2 }],
  449: [{ reference: "1", rep: "A One", branch: "Northern", age_days: 5, age_band: "0-7 days", mrc: 10 }, { reference: "2", rep: "A One", branch: "Northern", age_days: 63, age_band: "Over 30 days", mrc: 20 }, { reference: "3", rep: "C Three", branch: "Winelands", age_days: 2, age_band: "0-7 days", mrc: 5 }],
  450: [{ month_label: "Nov 2026", new_mrc: 1 }], // no branch column: used as is
  454: [{ pipeline: "Leo", rep: "A One", open: 4, red: 1 }, { pipeline: "Winelands", rep: "C Three", open: 2, red: 0 }],
};

check("C1", "only the three commercial divisions are known", isCommercialKey("commercial-north") && isCommercialKey("enterprise") && !isCommercialKey("operations"));
const n = buildCommercial(data, "commercial-north");
check("C2", "a branch only sees its own reps, ranked by total MRC", n.race.length === 2 && n.race[0].rep === "A One" && n.race[1].rank === 2);
check("C3", "overview comes from the branch roll-up and pace status", n.overview.target === 100000 && n.overview.pctPace === 97 && n.overview.status === "NEAR" && n.overview.repsOver === 1 && n.overview.repsUnder === 1);
check("C4", "quotes are this branch only, oldest first, with ageing bands and the over-30 count", n.quotes.total === 2 && n.quotes.rows[0].reference === "2" && n.quotes.bands["Over 30 days"] === 1 && n.overview.quotesOver30 === 1);
check("C5", "branch rows kept for charts when the question has a branch column; used as is when it does not", n.charts.daily.length === 1 && n.charts.monthly.length === 1);
check("C6", "ticket pipeline rows match the branch's pipeline", n.pipelineRows.length === 1 && n.pipelineRows[0].rep === "A One");
check("C7", "a branch with no target has no pace status", buildCommercial({ ...data, 445: [{ branch: "Northern", target: 0, new_mrc: 0, total_mrc: 0, pct_target: 0, pct_pace: 0 }], 444: [] }, "commercial-north").overview.status === "NONE");
const v = repView(buildCommercial(data, "commercial-north", { uncapped: true }), "b two");
check("C8", "a rep's page finds them by name (any case) and carries only their own quotes", v && v.me.rep === "B Two" && v.quotes.length === 0 && v.teamSize === 2);
check("C9", "an unknown rep or division gives nothing", repView(n, "Nobody") === null && buildCommercial(data, "operations") === null);
check("C10", "empty data does not crash", buildCommercial({}, "enterprise").race.length === 0);
const linked = buildCommercial({ ...data, 490: [{ lead_id: 150959, quote_ref: "2", order_ref: "150959", active: true }] }, "commercial-north");
const q2 = linked.quotes.rows.find((q) => q.reference === "2"), q1 = linked.quotes.rows.find((q) => q.reference === "1");
check("C11", "a quote gets its Aluxium order number and link when the lead is found, and stays plain when it is not", q2.order_ref === "OR#150959" && /\/web#id=150959&model=crm\.lead/.test(q2.url) && q1.url === undefined && n.quotes.rows.every((q) => q.url === undefined));
const mid = new Date("2026-12-16T10:00:00Z"); // half way through December (31 days): the pace fraction is 16/31
const tg = buildCommercial(data, "commercial-north", { targets: { "a one": { newMrc: 40000 } }, back: 0, now: mid });
const a1 = tg.race.find((r) => r.rep === "A One"), b2 = tg.race.find((r) => r.rep === "B Two");
check("C12", "a target set in SLiM replaces Metabase's for that rep only, and the pace, status and branch roll-up follow from it", a1.target === 40000 && a1.pct_target === 50 && a1.pct_pace === 96.9 && a1.status === "NEAR" && a1.target_source === "slim" && b2.target === 50000 && b2.target_source === undefined && tg.overview.target === 90000 && monthFraction(2, mid) === 1);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
