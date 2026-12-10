// Checks for the Operations page (libs/operations.js and the allow-list in libs/metabase.js). No network, no database.
// Usage (backend folder):  node scripts/operations-check.mjs
import { buildOperations, celHistory, celView, isPerson, unitKey } from "../libs/operations.js";
import { CARDS, DASHBOARD_IDS, OPERATIONS_IDS, cardIdFor } from "../libs/metabase.js";

let pass = 0, fail = 0;
const check = (id, name, ok, extra = "") => { (ok ? pass++ : fail++); console.log(`${ok ? "PASS" : "FAIL"}  ${id} ${name}${ok ? "" : "  " + extra}`); };

check("O1", "unit names map to one key each (Leo = Northern = North, Orion = Winelands = South)",
  unitKey("Leo") === "north" && unitKey("Northern") === "north" && unitKey("Orion") === "south" && unitKey("Winelands") === "south"
  && unitKey("MSP") === "msp" && unitKey("Enterprise") === "enterprise" && unitKey("Networks") === "networks" && unitKey("All units") === "all");
check("O2", "an unknown unit gets no key rather than a guess", unitKey("Something") === "" && unitKey(null) === "");
check("O3", "every question the page asks for is on the allow-list", OPERATIONS_IDS.every((id) => CARDS[id]), OPERATIONS_IDS.filter((id) => !CARDS[id]).join());
check("O4", "the opening Dashboard only asks for its own questions, not the Operations ones", DASHBOARD_IDS.every((id) => CARDS[id]) && !DASHBOARD_IDS.includes(418) && !DASHBOARD_IDS.includes(440));

const out = buildOperations({
  414: [{ unit: "All units", in_pipeline: 171, period: "04 Dec 2026 – 03 Jan 2027" }, { unit: "Leo", in_pipeline: 65 }, { unit: "Orion", in_pipeline: 100 }, { unit: "MSP", in_pipeline: 6 }],
  421: [{ completed: 14, period: "04 Dec 2026 – 03 Jan 2027" }],
  427: [{ unit: "All units", billed: 17 }, { unit: "Northern", billed: 1 }, { unit: "Winelands", billed: 7 }, { unit: "Enterprise", billed: 0 }, { unit: "Networks", billed: 7 }],
  436: [{ unit: "All units" }, { unit: "Winelands" }],
  442: [{ yesterday_text: "Y", attention_text: "A", focus_text: "F", facts_text: "X" }],
  418: Array.from({ length: 1600 }, (_, i) => ({ order_ref: "OR#" + i, unit: i % 2 ? "Leo" : "Orion" })),
  428: [{ fa: "Favour", billed: 3 }],
});
check("O5", "the overview keeps the all-units row apart from the unit rows, with normalised keys", out.overview.all?.in_pipeline === 171 && out.overview.units.map((u) => u.unit).join() === "north,south,msp");
check("O6", "billing covers all five entities", out.billing.units.map((u) => u.unit).sort().join() === "all,enterprise,networks,north,south" && out.billing.all?.billed === 17);
check("O7", "the period comes from the live questions", out.period === "04 Dec 2026 – 03 Jan 2027");
check("O8", "the briefing texts are passed through as the question wrote them", out.overview.brief?.yesterday === "Y" && out.overview.brief?.focus === "F");
check("O9", "long lists are capped but still report their full size", out.orders.register.total === 1600 && out.orders.register.rows.length === 1500 && out.orders.register.rows[0].unit === "south");
check("O10", "finance administrators are passed through for the shared block", out.billing.fas[0]?.fa === "Favour");
check("O11", "with nothing from Metabase every part is empty, not a crash", (() => {
  const e = buildOperations({});
  return e.period === "" && e.overview.all === null && e.overview.brief === null && e.billing.units.length === 0 && e.orders.register.total === 0 && e.cels.standings.length === 0;
})());
check("O12", "nothing personal is carried (no commission field is in any allowed shape)", !JSON.stringify(out).toLowerCase().includes("commission"));

const built = buildOperations({
  420: [{ cel: "Ann Lee", completed: 5 }, { cel: "No CEL assigned", completed: 0 }, { cel: "Bo Jay", completed: 9 }],
  417: [{ cel: "Ann Lee", vetting: 2 }, { cel: "Bo Jay", vetting: 1 }], 423: [{ cel: "Bo Jay", total: 9 }], 425: [{ cel: "Bo Jay", last_period: 4 }],
  418: [{ order_ref: "OR#1", cel: "Bo Jay", unit: "Leo" }, { order_ref: "OR#2", cel: "Ann Lee", unit: "Orion" }],
  424: [{ order_ref: "OR#3", cel: "bo jay", unit: "MSP" }, { order_ref: "OR#4", cel: "Ann Lee", unit: "MSP" }],
});
const bo = celView(built, "bo jay");
check("O13", "a CEL's page carries only that CEL's rows (any letter case)", bo?.me.cel === "Bo Jay" && bo.orders.length === 1 && bo.orders[0].order_ref === "OR#1" && bo.completed.length === 1 && bo.completed[0].order_ref === "OR#3" && bo.workload.vetting === 1 && bo.recap.last_period === 4);
check("O14", "rank and team size leave out the 'No CEL assigned' bucket", bo.rank === 1 && bo.teamSize === 2 && celView(built, "Ann Lee").rank === 2);
check("O15", "an unknown name or the unassigned bucket has no page", celView(built, "Nobody") === null && celView(built, "No CEL assigned") === null && isPerson("Unassigned") === false && isPerson("Bo Jay") === true);

const hist = [
  { back: 1, cel: "Bo Jay", order_ref: "OR#10", unit: "Leo", period_label: "04 Nov 2026 – 03 Dec 2026" }, { back: 1, cel: "Ann Lee", order_ref: "OR#11", unit: "Leo" },
  { back: 4, cel: "bo jay", order_ref: "OR#12", unit: "Orion" }, { back: 0, cel: "Bo Jay", order_ref: "OR#13", unit: "MSP" }, { back: 7, cel: "Bo Jay", order_ref: "OR#14", unit: "MSP" },
];
const h = celHistory(hist, "Bo Jay");
check("O16", "earlier-period orders are this CEL's own, grouped by months back (1 to 4 only)", h[1].length === 1 && h[1][0].order_ref === "OR#10" && h[4].length === 1 && h[2].length === 0 && h[3].length === 0 && h[1][0].unit === "north");
check("O17", "no history question means null, and the CEL page carries it", celHistory(undefined, "Bo Jay") === null && celView(built, "Bo Jay").history === null && celView(built, "Bo Jay", hist).history[1].length === 1);
const withLinks = buildOperations({ 418: [{ order_ref: "OR#145251", unit: "Leo", cel: "Bo Jay" }, { order_ref: "no number", unit: "Leo" }] });
const lr = withLinks.orders.register.rows;
const hl = celHistory([{ order_ref: "OR#145252", back: 1, cel: "Bo Jay", unit: "Leo" }], "Bo Jay");
check("O18", "an order reference gets its Aluxium link (also earlier-period orders); no order number means no link", lr[0].url === "https://crm.ictglobe.co.za/web#id=145251&model=crm.lead&view_type=form" && lr[1].url === undefined && hl[1][0].url.endsWith("id=145252&model=crm.lead&view_type=form"));


// ---- Service levels (SLA) and the billing period choice
const slaIn = buildOperations({
  418: [
    { order_ref: "OR#1", unit: "Leo", cel: "Bo Jay", stage: "Operations", days_in_stage: 40, stage_limit: 30, status: "Over stage limit", high_priority: true },
    { order_ref: "OR#2", unit: "Orion", cel: "Ann Lee", stage: "Operations", days_in_stage: 10, stage_limit: 30, status: "Progressing" },
    { order_ref: "OR#3", unit: "Orion", cel: "Unassigned", stage: "Vetting", days_in_stage: 5, stage_limit: 2, status: "Stagnant" },
    { order_ref: "OR#4", unit: "Orion", cel: "Ann Lee", stage: "Operations", days_in_stage: 400, stage_limit: 30, status: "Target TBC" },
    { order_ref: "OR#5", unit: "Leo", cel: "Bo Jay", stage: "Invoicing", days_in_stage: 1, stage_limit: 2, status: "Progressing" },
  ],
}).sla;
check("O19", "a missed order is one past its stage limit; Target TBC orders are left out (same rule as the Delayed figure)", slaIn.open === 5 && slaIn.counted === 4 && slaIn.over === 2 && slaIn.within === 2 && slaIn.pct === 50);
check("O20", "service levels count by stage, CEL and unit, with days over and the worst order", slaIn.worst.order_ref === "OR#1" && slaIn.worst.days_over === 10 && slaIn.noCel === 1 && slaIn.highPriority === 1 && slaIn.byStage.find((s) => s.stage === "Vetting").over === 1 && slaIn.byCel[0].over >= 1 && slaIn.byUnit.find((u) => u.unit === "north").over === 1 && slaIn.buckets[0].orders === 1 && slaIn.buckets[1].orders === 1 && slaIn.limits.Vetting === 2);
check("O21", "with no register the service levels are empty and 100% within", (() => { const e = buildOperations({}).sla; return e.over === 0 && e.pct === 100 && e.worst === null; })());

import { _clearForTests, getCard, backOf, MAX_BACK } from "../libs/metabase.js";
_clearForTests();
const bodies = [];
const mbFetch = async (u, o) => {
  if (!String(u).endsWith("/query")) return { ok: true, status: 200, json: async () => ({ parameters: [{ id: "p-1", slug: "period", type: "number/=", target: ["variable", ["template-tag", "period"]] }] }) };
  bodies.push(`${u.split("/").slice(-2).join("/")} ${o.body}`);
  return { ok: true, status: 200, json: async () => ({ data: { cols: [{ name: "a" }], rows: [[1]] } }) };
};
const mbEnv = { METABASE_URL: "https://mb.example.com", METABASE_API_KEY: "k" };
await getCard(427, { fetch: mbFetch, env: mbEnv, back: 0 });
await getCard(427, { fetch: mbFetch, env: mbEnv, back: 2 });
await getCard(414, { fetch: mbFetch, env: mbEnv, back: 2 }); // a live question: never given a period
check("O22", "'periods back' goes to the questions that take it as a number, and never to the live ones", bodies[0].endsWith(`${cardIdFor(427)}/query {}`) && bodies[1].includes('"value":2') && bodies[2].endsWith(`${cardIdFor(414)}/query {}`) && backOf("2") === 2 && backOf("9") === 0 && backOf("x") === 0 && MAX_BACK === 3, bodies.join(" | "));
console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
