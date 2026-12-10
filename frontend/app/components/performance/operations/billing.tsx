import { useState } from "react";
import { Bars, Legend } from "./charts";
import { Badge, Dl, Kpi, Kpis, Tbl, UnitChip, UnitPills, shown, RefLink } from "./ui";
import { FaBlock } from "../fa-block";
import { ALL_UNITS, UNITS, num1, rand, shortDate, sum, type OperationsData, type UnitFilter, type UnitKey } from "@/lib/operations";

// Billing for the billing period: what was billed, what is waiting, by business unit (all five entities), by finance
// administrator (the shared FaBlock), and the lists behind the numbers. Rand figures show to everyone who can open Operations.
// Personal figures such as commission never appear anywhere in SLiM.

const selected = (unit: UnitFilter): UnitKey[] => (unit === "all" ? ALL_UNITS : [unit]);
const sevTone = (s: string): "r" | "a" | "n" => (s === "Critical" ? "r" : s === "Warning" ? "a" : "n");
const AGE_BANDS: [string, (n: number) => boolean][] = [["0–2 days", (n) => n <= 2], ["3–5 days", (n) => n >= 3 && n <= 5], ["6–10 days", (n) => n >= 6 && n <= 10], ["10+ days", (n) => n > 10]];

// The important columns first; the long order subject last.
const billedHead = ["Billed on", "Order", "SOF", "Unit", "FA", "MRC", "NRC", "Type", "Stage", "Days to bill", "Order subject"];
const billedRow = (r: any) => [shortDate(r.billed_on), <RefLink key="o" url={r.url}>{r.order_ref}</RefLink>, r.sof, <UnitChip key="u" unit={r.unit} />, r.fa, r.mrc ? rand(r.mrc, true) : "–", r.nrc ? rand(r.nrc, true) : "–", r.annuity_type, r.stage, r.days_to_bill ?? "–", r.subject];

export function Billing({ d }: { d: OperationsData }) {
  const [unit, setUnit] = useState<UnitFilter>("all"); // Billing has its own business-unit choice; the figures, tables and lists below follow it
  const b = d.billing, us = selected(unit);
  const rows = b.units.filter((r) => r.unit !== "all" && us.includes(r.unit as UnitKey)).sort((x, y) => ALL_UNITS.indexOf(x.unit as UnitKey) - ALL_UNITS.indexOf(y.unit as UnitKey));
  const S = (f: string) => sum(rows.map((r) => r[f]));
  const billed = S("billed");
  // The average only counts units that have one (the question leaves it empty when nothing has been billed yet).
  const timed = rows.filter((r) => typeof r.avg_days_to_bill === "number" && r.billed > 0);
  const avg = timed.length ? sum(timed.map((r) => r.avg_days_to_bill * r.billed)) / sum(timed.map((r) => r.billed)) : null;
  const mine = (l: { total: number; rows: any[] }) => l.rows.filter((r) => us.includes(r.unit as UnitKey));
  const toBill = mine(b.lists.toBill), dq = mine(b.lists.dataQuality);
  const lists = { newServices: mine(b.lists.newServices), billed: mine(b.lists.billed), replacements: mine(b.lists.replacements), migrations: mine(b.lists.migrations) };
  const ages = AGE_BANDS.map(([, f]) => toBill.filter((r) => f(r.age_days ?? 0)).length);
  return (
    <section id="s-billing">
      <div className="sec"><div className="hd">Billing period insights</div><div className="muted" style={{ marginBottom: 12 }}>Billing period <b>{d.period || "–"}</b></div><UnitPills unit={unit} setUnit={setUnit} /></div>
      <Kpis>
        <Kpi value={billed} label="Orders billed" sub={avg == null ? undefined : `avg ${num1(avg)} days after completion`} tone="good" />
        <Kpi value={S("new_services")} label="New services billed" sub={`${rand(S("new_mrc"))} new MRC`} />
        <Kpi value={S("nrc_orders")} label="NRC billed" sub={`${rand(S("nrc_value"))} NRC on order`} />
        <Kpi value={S("replacements")} label="Replacements" sub={`${S("migrations")} internal migrations`} />
        <Kpi value={S("to_be_billed")} label="To be billed" sub={`${rand(S("to_bill_mrc"))} MRC waiting`} />
        <Kpi value={S("to_bill_over_10_days")} label="Waiting over 10 days" sub="since completion" tone="bad" />
        <Kpi value={S("no_charge_or_unclassified")} label="No charge / unclassified" sub="billed, check the order values" tone="bad" />
      </Kpis>
      <div className="sec">
        <div className="hd">Business units</div>
        <Tbl
          head={["Business unit", "Billed", "New services", "New MRC (R)", "NRC orders", "NRC (R)", "Replacements", "Migrations", "No charge", "To be billed", "MRC waiting (R)", "Over 10 days", "Avg days to bill"]}
          rows={rows.map((r) => [<UnitChip key="u" unit={r.unit} />, r.billed, r.new_services, rand(r.new_mrc ?? 0), r.nrc_orders, rand(r.nrc_value ?? 0, true), r.replacements, r.migrations, r.no_charge_or_unclassified, r.to_be_billed, rand(r.to_bill_mrc ?? 0), r.to_bill_over_10_days, num1(r.avg_days_to_bill)])}
          foot={rows.length > 1 ? ["All units", billed, S("new_services"), rand(S("new_mrc")), S("nrc_orders"), rand(S("nrc_value"), true), S("replacements"), S("migrations"), S("no_charge_or_unclassified"), S("to_be_billed"), rand(S("to_bill_mrc")), S("to_bill_over_10_days"), avg == null ? "–" : num1(avg)] : undefined}
        />
        <FaBlock fas={b.fas} daily={b.daily} side={
          <div className="card up">
            <div className="ttl">Waiting to be billed <small>by age{unit === "all" ? "" : ` · ${UNITS[unit].name}`}</small></div>
            <Bars labels={AGE_BANDS.map(([l]) => l)} series={[{ n: "Orders", c: "#F5C451", v: ages }]} />
            <Legend items={[{ n: "Orders waiting", c: "#F5C451" }]} />
          </div>
        } />
        <Dl title="New services billed" count={shown(lists.newServices.length, b.lists.newServices.total)}><Tbl head={billedHead} rows={lists.newServices.map(billedRow)} /></Dl>
        <Dl title="Orders billed" count={shown(lists.billed.length, b.lists.billed.total)} open><Tbl head={billedHead} rows={lists.billed.map(billedRow)} /></Dl>
        <Dl title="Replacements" count={shown(lists.replacements.length, b.lists.replacements.total)}><Tbl head={billedHead} rows={lists.replacements.map(billedRow)} /></Dl>
        <Dl title="Internal migrations" count={shown(lists.migrations.length, b.lists.migrations.total)}><Tbl head={billedHead} rows={lists.migrations.map(billedRow)} /></Dl>
        <Dl title="To be billed · oldest first" count={shown(toBill.length, b.lists.toBill.total)} open>
          <Tbl
            head={["Order", "SOF", "Order subject", "Unit", "FA", "Billing task", "Completed on", "Days waiting", "Age", "MRC", "NRC", "Type"]}
            rows={[...toBill].sort((x, y) => (y.age_days ?? 0) - (x.age_days ?? 0)).map((r) => [<RefLink key="o" url={r.url}>{r.order_ref}</RefLink>, r.sof, r.subject, <UnitChip key="u" unit={r.unit} />, r.fa, r.task_status, shortDate(r.completed_on), <Badge key="d" tone={(r.age_days ?? 0) > 10 ? "r" : "a"}>{r.age_days ?? "–"}</Badge>, r.age_bucket, r.mrc ? rand(r.mrc, true) : "–", r.nrc ? rand(r.nrc, true) : "–", r.annuity_type])}
          />
        </Dl>
        <Dl title="Data quality" count={`${dq.length} exceptions`}>
          <Tbl
            head={["Severity", "Issue", "Order", "SOF", "Unit", "FA", "Stage", "Billing task", "Completed on", "Order subject"]}
            rows={dq.map((r) => [<Badge key="s" tone={sevTone(r.severity)}>{r.severity}</Badge>, r.issue, <RefLink key="o" url={r.url}>{r.order_ref}</RefLink>, r.sof, <UnitChip key="u" unit={r.unit} />, r.fa, r.stage, r.task_status, shortDate(r.completed_on), r.subject])}
          />
        </Dl>
      </div>
    </section>
  );
}
