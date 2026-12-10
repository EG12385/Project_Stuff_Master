import { useState } from "react";
import { Bars, Legend, Pie } from "./charts";
import { Badge, Dl, Kpi, Kpis, Tbl, UnitChip, UnitPills, shown, RefLink } from "./ui";
import { ALL_UNITS, UNITS, rand, shortDate, sum, type OperationsData, type UnitFilter, type UnitKey } from "@/lib/operations";

// Churn and cancellation control: cancellation tickets, the billing cut-off, AB (annuity billing) removals and how each is
// reconciled against the billing runs. All five entities. Rand figures show to everyone who can open Operations.

export const RULES_CHURN = `Scope: cancellation tickets in the South (Stellenbosch), North (Centurion), Enterprise and Networks cancellation pipelines. MSP = IGLO023 or MSP in the ticket name. Tickets marked invalid, duplicate, retracted or test are left out.

The billing cut-off is the 22nd of the period month. Last billing date (LBD) is read from the acknowledgement email sent to the reseller; if the date is only in the attached letter, the internal note's LBD is used and labelled.

AB removal: from the AB Removal project tasks. A removal counts only with an "AB Removed" or "Annuity Reference" note with an attachment (screenshot). Removed in the period = evidence dated inside the billing period.

MRC: the acknowledgement's grand total, otherwise the ticket's expected MRR. Migrations are shown separately and are not counted as churned MRC.

Reconciliation: Reconciled = removed on or after the LBD and before the next billing run. Potential over-billing risk = a billing run after the LBD has passed with the AB still active. Last billing date missing = removal outstanding or done but no LBD found. Needs verification = task done without evidence, removed before the LBD, or the LBD changed between acknowledgements.`;

const selected = (unit: UnitFilter): UnitKey[] => (unit === "all" ? ALL_UNITS : [unit]);
const abTone = (s: string): "g" | "a" => (String(s).startsWith("Removed") ? "g" : "a");
const reconTone = (s: string): "g" | "r" | "a" => (s === "Reconciled" ? "g" : /overbilling/i.test(s) ? "r" : "a");
// A colour per reconciliation status, in the question's own order (1 = riskiest).
const RECON_COLORS = ["#FF5C5C", "#F5C451", "#A58CFF", "#3FCBE2", "#47CD9B"];

export function Churn({ d }: { d: OperationsData }) {
  const [unit, setUnit] = useState<UnitFilter>("all"); // Churn has its own business-unit choice; the figures, tables, charts and lists follow it
  const c = d.churn, us = selected(unit);
  const rows = c.units.filter((r) => r.unit !== "all" && us.includes(r.unit as UnitKey)).sort((x, y) => ALL_UNITS.indexOf(x.unit as UnitKey) - ALL_UNITS.indexOf(y.unit as UnitKey));
  const S = (f: string) => sum(rows.map((r) => r[f]));
  const mine = (l: { total: number; rows: any[] }) => l.rows.filter((r) => us.includes(r.unit as UnitKey));
  const cutoff = mine(c.lists.cutoff), removed = mine(c.lists.removed), outstanding = mine(c.lists.outstanding), recon = mine(c.lists.reconciliation);
  // The reconciliation split: the question's own summary for all units; for one unit it is counted from that unit's reconciliation list.
  const statusOrder = [...c.recon].sort((a, b) => a.ord - b.ord);
  const parts = statusOrder.map((r, i) => {
    const own = unit === "all" ? null : recon.filter((x) => x.reconciliation === r.reconciliation);
    return { n: r.reconciliation as string, c: RECON_COLORS[i % RECON_COLORS.length], v: (own ? own.length : r.tickets) as number, m: (own ? sum(own.map((x) => x.mrc)) : r.mrc) as number };
  });
  const totalTickets = sum(parts.map((p) => p.v));
  return (
    <section id="s-churn">
      <div className="sec"><div className="hd">Churn and cancellation control</div><div className="muted" style={{ marginBottom: 12 }}>Billing period <b>{d.period || "–"}</b>{c.all?.billing_cutoff ? <> · billing cut-off <b>{c.all.billing_cutoff}</b></> : null}</div><UnitPills unit={unit} setUnit={setUnit} /></div>
      <Kpis>
        <Kpi value={S("cutoff_tickets")} label="Billing cut-off tickets" sub={`${rand(S("cutoff_mrc"))} MRC`} />
        <Kpi value={S("removed_in_period")} label="AB removed this period" sub={`${S("migrations_removed")} migrations removed`} tone="good" />
        <Kpi value={rand(S("churned_mrc_removed"))} label="Churned MRC removed" sub="excludes migrations" tone="bad" />
        <Kpi value={S("outstanding")} label="Outstanding AB removals" sub={`${rand(S("outstanding_mrc"))} MRC`} />
        <Kpi value={S("overdue")} label="Overdue" sub="a billing run has passed" tone="bad" />
        <Kpi value={S("overbilling_risk")} label="Over-billing risk" sub={`${rand(S("overbilling_risk_mrc"))} at risk`} tone="bad" />
        <Kpi value={S("lbd_missing")} label="Last billing date missing" />
      </Kpis>
      <div className="sec alt">
        <div className="hd">Business units</div>
        <Tbl
          head={["Business unit", "Cut-off tickets", "Cut-off MRC (R)", "Removed in period", "Churned MRC (R)", "Migrations removed", "Outstanding", "Outstanding MRC (R)", "Overdue", "Awaiting reconciliation", "Over-billing risk", "Risk MRC (R)", "LBD missing", "Reconciled"]}
          rows={rows.map((r) => [<UnitChip key="u" unit={r.unit} />, r.cutoff_tickets, rand(r.cutoff_mrc ?? 0), r.removed_in_period, rand(r.churned_mrc_removed ?? 0), r.migrations_removed, r.outstanding, rand(r.outstanding_mrc ?? 0), r.overdue, r.awaiting_reconciliation, r.overbilling_risk, rand(r.overbilling_risk_mrc ?? 0), r.lbd_missing, r.reconciled])}
          foot={rows.length > 1 ? ["All units", S("cutoff_tickets"), rand(S("cutoff_mrc")), S("removed_in_period"), rand(S("churned_mrc_removed")), S("migrations_removed"), S("outstanding"), rand(S("outstanding_mrc")), S("overdue"), S("awaiting_reconciliation"), S("overbilling_risk"), rand(S("overbilling_risk_mrc")), S("lbd_missing"), S("reconciled")] : undefined}
        />
        <div className="hd" style={{ marginTop: 20 }}>Reconciliation status · tickets and MRC needing attention</div>
        <div className="grid2e">
          <div className="card up">
            <div className="ttl">Tickets by reconciliation status <small>{totalTickets} cut-off tickets · {unit === "all" ? "all business units" : UNITS[unit].name}</small></div>
            <div style={{ display: "grid", gridTemplateColumns: "230px 1fr", gap: 14, alignItems: "center" }}>
              <Pie parts={parts} />
              <div>{parts.map((p) => (
                <div key={p.n} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid rgba(var(--w),.07)" }}>
                  <span><i style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: p.c, marginRight: 8 }} />{p.n}</span><b>{p.v}</b>
                </div>
              ))}</div>
            </div>
          </div>
          <div className="card up">
            <div className="ttl">Removals done vs outstanding <small>by business unit</small></div>
            <Bars labels={rows.map((r) => UNITS[r.unit as UnitKey]?.short ?? "")} series={[{ n: "Removed", c: "#47CD9B", v: rows.map((r) => r.removed_in_period || 0) }, { n: "Outstanding", c: "#FF5C5C", v: rows.map((r) => r.outstanding || 0) }]} />
            <Legend items={[{ n: "Removed", c: "#47CD9B" }, { n: "Outstanding", c: "#FF5C5C" }]} />
          </div>
        </div>
        <div style={{ marginTop: 14 }}>
          <Tbl
            head={["Reconciliation status", "Tickets", "MRC (R)"]}
            rows={parts.map((p) => [<span key="s" className="bdg n" style={{ borderLeft: `4px solid ${p.c}` }}>{p.n}</span>, p.v, rand(p.m)])}
            foot={["Total", totalTickets, rand(sum(parts.map((p) => p.m)))]}
          />
        </div>
        <Dl title="Billing cut-off" count={shown(cutoff.length, c.lists.cutoff.total)}>
          <Tbl
            head={["Type", "Order", "Unit", "Stage", "Last billing date", "MRC", "AB status", "Responsible", "Order subject", "Reconciliation", "Acknowledged"]}
            rows={cutoff.map((r) => [r.churn_or_migration, <RefLink key="o" url={r.url}>{r.order_ref}</RefLink>, <UnitChip key="u" unit={r.unit} />, r.stage, shortDate(r.last_billing_date), rand(r.mrc ?? 0, true), <Badge key="a" tone={abTone(r.ab_status)}>{r.ab_status}</Badge>, r.responsible, r.subject, <Badge key="r" tone={reconTone(r.reconciliation)}>{r.reconciliation}</Badge>, r.ack_sent === true ? "Yes" : r.ack_sent === false ? "No" : (r.ack_sent ?? "–")])}
          />
        </Dl>
        <Dl title="AB removals completed" count={shown(removed.length, c.lists.removed.total)}>
          <Tbl
            head={["Removed on", "Removed by", "Order", "Unit", "Stage", "Last billing date", "MRC", "AB status", "Order subject"]}
            rows={removed.map((r) => [shortDate(r.removed_in_period_on), r.removed_by, <RefLink key="o" url={r.url}>{r.order_ref}</RefLink>, <UnitChip key="u" unit={r.unit} />, r.stage, shortDate(r.last_billing_date), rand(r.mrc ?? 0, true), <Badge key="a" tone={abTone(r.ab_status)}>{r.ab_status}</Badge>, r.subject])}
          />
        </Dl>
        <Dl title="Outstanding AB removals" count={shown(outstanding.length, c.lists.outstanding.total)} open>
          <Tbl
            head={["Status", "Order", "Unit", "Stage", "Last billing date", "MRC", "AB status", "Responsible", "Order subject", "Deadline", "Age (days)", "Reconciliation"]}
            rows={outstanding.map((r) => [<Badge key="c" tone={/overdue/i.test(r.category) ? "r" : /not yet|not started/i.test(r.category) ? "a" : "n"}>{r.category}</Badge>, <RefLink key="o" url={r.url}>{r.order_ref}</RefLink>, <UnitChip key="u" unit={r.unit} />, r.stage, shortDate(r.last_billing_date), rand(r.mrc ?? 0, true), <Badge key="a" tone={abTone(r.ab_status)}>{r.ab_status}</Badge>, r.responsible, r.subject, shortDate(r.task_deadline), r.age_days ?? "–", <Badge key="r" tone={reconTone(r.reconciliation)}>{r.reconciliation}</Badge>])}
          />
        </Dl>
        <Dl title="Reconciliation" count={shown(recon.length, c.lists.reconciliation.total)}>
          <Tbl
            head={["Status", "Why", "Order", "Unit", "Last billing date", "MRC", "AB removed on", "Order subject"]}
            rows={recon.map((r) => [<Badge key="s" tone={reconTone(r.reconciliation)}>{r.reconciliation}</Badge>, r.why, <RefLink key="o" url={r.url}>{r.order_ref}</RefLink>, <UnitChip key="u" unit={r.unit} />, shortDate(r.last_billing_date), rand(r.mrc ?? 0, true), shortDate(r.ab_removed_on), r.subject])}
          />
        </Dl>
        <Dl title="Rules" count="how the figures are worked out"><div className="rules">{RULES_CHURN}</div></Dl>
      </div>
    </section>
  );
}
