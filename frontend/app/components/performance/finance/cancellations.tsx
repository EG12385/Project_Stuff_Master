import { useMemo, useState } from "react";
import { Badge, Kpi, Kpis, RefLink, Tbl, UnitChip, UnitPills } from "../operations/ui";
import { rand, shortDate, type UnitFilter } from "@/lib/operations";
import type { CancellationRow, FinanceData } from "@/lib/finance";

// Cancellations: every cancellation ticket (the billing cut-off list) and every AB removal (outstanding and done), each marked with
// what it is. Same questions and rules as the Churn section on the Operations page, here for Finance to work from. Order references
// open the Aluxium record in a new tab.
const KINDS: [string, string][] = [["all", "All"], ["cancellation", "Cancellation tickets"], ["ab_outstanding", "AB removals outstanding"], ["ab_removed", "AB removed"]];
const KIND_LABEL: Record<string, string> = { cancellation: "Cancellation", ab_outstanding: "AB removal · outstanding", ab_removed: "AB removed" };
const kindTone = (r: CancellationRow): "g" | "a" | "r" | "n" => (r.kind === "ab_removed" ? "g" : r.kind === "ab_outstanding" && /overdue/i.test(String(r.category)) ? "r" : "a");
const reconTone = (s: string): "g" | "r" | "a" => (s === "Reconciled" ? "g" : /overbilling/i.test(s) ? "r" : "a");
const SHOW = 200;

export function Cancellations({ d }: { d: FinanceData }) {
  const c = d.billing.cancellations;
  const a = c.all ?? {};
  const [kind, setKind] = useState("all");
  const [unit, setUnit] = useState<UnitFilter>("all");
  const [showAll, setShowAll] = useState(false);
  const inUnit = (r: CancellationRow, u: UnitFilter) => u === "all" || r.unit === u;
  const rows = useMemo(() => c.rows.filter((r) => (kind === "all" || r.kind === kind) && inUnit(r, unit)), [c.rows, kind, unit]);
  const unitCounts = useMemo(() => Object.fromEntries((["all", "north", "south", "msp", "enterprise", "networks"] as UnitFilter[]).map((u) => [u, c.rows.filter((r) => (kind === "all" || r.kind === kind) && inUnit(r, u)).length])) as Partial<Record<UnitFilter, number>>, [c.rows, kind]);
  const view = showAll ? rows : rows.slice(0, SHOW);
  const n = (k: string) => Number(a[k] ?? 0);
  return (
    <section id="s-cancellations">
      <div className="sec">
        <div className="hd">Cancellations: cancellation tickets and AB removals</div>
        <div className="muted" style={{ marginBottom: 12 }}>Billing period <b>{String(a.period ?? d.period ?? "–")}</b>{a.billing_cutoff ? <> · billing cut-off <b>{String(a.billing_cutoff)}</b></> : null} · the same figures as Churn on the Operations page</div>
      </div>
      <Kpis tiles>
        <Kpi value={c.counts.cancellation} label="Cancellation tickets" sub={`${rand(n("cutoff_mrc"))} MRC`} />
        <Kpi value={c.counts.ab_outstanding} label="AB removals outstanding" sub={`${rand(n("outstanding_mrc"))} MRC`} tone={c.counts.ab_outstanding > 0 ? "bad" : "good"} />
        <Kpi value={n("overdue")} label="Overdue" sub="a billing run has passed" tone={n("overdue") > 0 ? "bad" : "good"} />
        <Kpi value={c.counts.ab_removed} label="AB removed this period" tone="good" />
        <Kpi value={n("overbilling_risk")} label="Over-billing risk" sub={`${rand(n("overbilling_risk_mrc"))} at risk`} tone={n("overbilling_risk") > 0 ? "bad" : "good"} />
      </Kpis>
      <div className="sec alt">
        <div className="hd">Every cancellation ticket and AB removal · {rows.length}</div>
        <div className="tools">
          <span className="muted">Show</span>
          {KINDS.map(([k, l]) => <button key={k} type="button" className={`pill ${kind === k ? "on" : ""}`} onClick={() => { setKind(k); setShowAll(false); }}>{l}<span className="cnt">{k === "all" ? c.rows.length : c.counts[k as keyof typeof c.counts]}</span></button>)}
        </div>
        <UnitPills unit={unit} setUnit={(u) => { setUnit(u); setShowAll(false); }} counts={unitCounts} />
        <div className="muted" style={{ margin: "0 0 10px" }}>Showing <b>{view.length}</b> of {rows.length}</div>
        <Tbl
          name="Cancellations and AB removals"
          head={["Type", "Order", "Unit", "Stage", "Status", "Last billing date", "MRC", "Responsible", "Age (days)", "Reconciliation", "Order subject"]}
          empty="Nothing here. 🎉"
          rows={view.map((r) => [
            <Badge key="k" tone={kindTone(r)}>{KIND_LABEL[r.kind]}{r.kind === "cancellation" && r.churn_or_migration ? ` · ${r.churn_or_migration}` : ""}</Badge>,
            <RefLink key="o" url={r.url}>{r.order_ref}</RefLink>, <UnitChip key="u" unit={r.unit} />, r.stage ?? "",
            r.category ?? r.ab_status ?? "", shortDate(r.last_billing_date), rand(r.mrc, true), r.responsible ?? r.removed_by ?? "", r.age_days ?? "–",
            r.reconciliation ? <Badge key="r" tone={reconTone(r.reconciliation)}>{r.reconciliation}</Badge> : "–",
            <span key="s" title={r.subject} style={{ display: "inline-block", maxWidth: 360, overflow: "hidden", textOverflow: "ellipsis", verticalAlign: "bottom" }}>{r.subject}</span>,
          ])}
        />
        {rows.length > SHOW && !showAll ? <div className="tools" style={{ marginTop: 12 }}><button type="button" className="pill" onClick={() => setShowAll(true)}>Show all {rows.length}</button></div> : null}
      </div>
    </section>
  );
}
