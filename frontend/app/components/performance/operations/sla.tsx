import { Bars, Legend } from "./charts";
import { Badge, Dl, Kpi, Kpis, Tbl, UnitChip } from "./ui";
import { UNITS, type OperationsData, type UnitKey, type UnitFilter } from "@/lib/operations";

// Service levels (the "missed" orders): every open order has a stage limit (Request Check 1 day, Vetting 2, Invoicing 2, Operations 30).
// An order that has sat in its stage longer than that limit has missed its service level. The register below the Orders section lists them;
// this section shows how many, how late, where they sit and who holds them. Same rule as the Overview's "Delayed" figure.
export const RULES_SLA = `An open order has missed its service level when it has been in its current stage for longer than that stage's limit. The limits come with the live order register: Request Check 1 day, Vetting 2 days, Invoicing 2 days, Operations 30 days.

Orders with no target month yet ("Target TBC") are left out, the same rule the Overview's Delayed figure uses, so the two always agree.

"How late" is the days in the stage minus the limit. "Within limit" is the share of the counted open orders that are still inside their limit.

Metabase does not tell us whether a COMPLETED order finished inside its limit, so there is no on-time rate for finished orders yet. That needs a question that keeps the stage history.`;

const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);
const GOOD = "#47CD9B", BAD = "#FF5C5C";
const tone = (p: number): "g" | "a" | "r" => (p >= 80 ? "g" : p >= 50 ? "a" : "r");

export function Sla({ d, goOrders }: { d: OperationsData; goOrders: (f: string, u?: UnitFilter) => void }) {
  const s = d.sla;
  const stages = s.byStage;
  const inOps = stages.find((x) => x.stage === "Operations")?.over ?? 0;
  const topCel = s.byCel.find((x) => x.over > 0);
  const lateOver90 =(s.buckets[2]?.orders ?? 0) + (s.buckets[3]?.orders ?? 0) + (s.buckets[4]?.orders ?? 0);
  return (
    <section id="s-sla">
      <div className="sec">
        <div className="hd">Service levels · missed stage limits</div>
        <div className="muted" style={{ marginBottom: 12 }}>Open orders against their stage limit, live now · {s.counted} orders counted{s.open > s.counted ? ` (${s.open - s.counted} with no target month left out)` : ""}</div>
      </div>
      <Kpis tiles>
        <Kpi value={`${s.pct}%`} label="Within the stage limit" sub={`${s.within} of ${s.counted} open orders`} tone={s.pct >= 80 ? "good" : s.pct < 50 ? "bad" : undefined} />
        <Kpi value={s.over} label="Missed the stage limit" sub="open orders past their limit" tone={s.over > 0 ? "bad" : "good"} />
        <Kpi value={`${s.avgOver} days`} label="Average days over" sub="across the missed orders" />
        <Kpi value={s.worst ? `${s.worst.days_over} days` : "–"} label="Longest over" sub={s.worst ? `${s.worst.order_ref}${s.worst.cel ? ` · ${s.worst.cel}` : ""}` : "nothing missed"} tone={s.worst ? "bad" : "good"} />
        <Kpi value={lateOver90} label="More than 30 days over" sub="the hardest to recover" tone={lateOver90 > 0 ? "bad" : "good"} />
        <Kpi value={s.noCel} label="Missed with no CEL" sub="nobody owns them" tone={s.noCel > 0 ? "bad" : "good"} />
        <Kpi value={s.highPriority} label="High priority missed" tone={s.highPriority > 0 ? "bad" : "good"} />
        <Kpi value={inOps} label="Missed in Operations" sub={`the ${s.limits.Operations ?? 30}-day stage`} tone={inOps > 0 ? "bad" : "good"} />
        <Kpi value={s.over - inOps} label="Missed before Operations" sub="Request Check, Vetting, Invoicing" tone={s.over - inOps > 0 ? "bad" : "good"} />
        <Kpi value={topCel ? topCel.over : 0} label="Most missed by one CEL" sub={topCel ? topCel.cel : "nothing missed"} />
      </Kpis>
      <div className="sec alt">
        <div className="hd">Where the misses sit</div>
        <div className="grid2e">
          <div className="card up">
            <div className="ttl">By stage <small>within the limit and missed</small></div>
            <Bars labels={stages.map((x) => `${x.stage} (${x.limit}d)`)} series={[{ n: "Within limit", c: GOOD, v: stages.map((x) => x.open - x.over) }, { n: "Missed", c: BAD, v: stages.map((x) => x.over) }]} stacked />
            <Legend items={[{ n: "Within limit", c: GOOD }, { n: "Missed", c: BAD }]} />
          </div>
          <div className="card up">
            <div className="ttl">How late <small>missed orders by days over the limit</small></div>
            <Bars labels={s.buckets.map((b) => b.label)} series={[{ n: "Missed orders", c: BAD, v: s.buckets.map((b) => b.orders) }]} />
          </div>
        </div>
        <div className="hd" style={{ marginTop: 20 }}>By CEL · click a row to open the delayed orders in the register</div>
        <Tbl
          head={["CEL", "Open orders", "Missed", "Within limit", "Longest over (days)"]}
          rows={s.byCel.map((r) => [<b key="c">{r.cel}</b>, r.open, r.over, <Badge key="p" tone={tone(pct(r.open - r.over, r.open))}>{pct(r.open - r.over, r.open)}%</Badge>, r.over ? r.worst : "–"])}
          foot={["All CELs", s.counted, s.over, `${s.pct}%`, s.worst ? s.worst.days_over : "–"]}
          onRow={() => goOrders("delayed")}
        />
        <div className="hd" style={{ marginTop: 20 }}>By business unit</div>
        <Tbl
          head={["Business unit", "Open orders", "Missed", "Within limit", "Longest over (days)"]}
          rows={s.byUnit.filter((r) => r.unit && UNITS[r.unit as UnitKey]).map((r) => [<UnitChip key="u" unit={r.unit} />, r.open, r.over, <Badge key="p" tone={tone(pct(r.open - r.over, r.open))}>{pct(r.open - r.over, r.open)}%</Badge>, r.over ? r.worst : "–"])}
          onRow={(i) => { const u = s.byUnit.filter((r) => r.unit && UNITS[r.unit as UnitKey])[i]?.unit; goOrders("delayed", u as UnitFilter); }}
        />
        <Dl title="Rules" count="how the figures are worked out"><div className="rules">{RULES_SLA}</div></Dl>
      </div>
    </section>
  );
}
