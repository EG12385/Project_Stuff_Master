import { Bars, Legend } from "./charts";
import { Kpi, Kpis, Tbl, UnitChip } from "./ui";
import { PIPELINE_UNITS, STAGE_LIMITS, UNITS, num1, sum, type OperationsData, type OpsRow, type UnitFilter, type UnitKey } from "@/lib/operations";

// The overview tiles, the daily briefing, the scorecard by unit, and the pipeline (stages and what needs attention).
// The live pipeline questions cover North, South and MSP only (Billing and Churn cover all five entities).

export const pipelineUnits = (unit: UnitFilter): UnitKey[] => (unit === "all" ? PIPELINE_UNITS : PIPELINE_UNITS.includes(unit) ? [unit] : []);

// The row of the 414 question for the chosen unit ("all" = the all-units row).
const kpiRow = (d: OperationsData, unit: UnitFilter): OpsRow | null => (unit === "all" ? d.overview.all : d.overview.units.find((r) => r.unit === unit) ?? null);

export function Overview({ d, goOrders }: { d: OperationsData; goOrders: (filter: string, unit?: UnitFilter) => void }) {
  const unit: UnitFilter = "all";
  const k = kpiRow(d, unit);
  const team = d.cels.team;
  const pipe = k?.in_pipeline ?? 0;
  const rows = d.overview.units;
  const sameDay = unit === "all" && team ? `${team.last_month_same_day} at this point last month` : undefined;
  return (
    <section id="s-overview">
      <Kpis>
        <Kpi value={k?.received_today ?? 0} label="Received today" />
        <Kpi value={k?.received_period ?? 0} label="Received this period" />
        <Kpi value={pipe} label="In pipeline now" sub="open orders" />
        <Kpi value={k?.completed_period ?? 0} label="Completed this period" sub={sameDay} tone="good" />
        <Kpi value={k?.delayed ?? 0} label="Delayed" sub={`${Math.round((100 * (k?.delayed ?? 0)) / Math.max(pipe, 1))}% of the pipeline`} tone="bad" />
        <Kpi value={k?.stagnant ?? 0} label="Stagnant" sub="no movement for days" tone="bad" />
        <Kpi value={k?.pending_cancel ?? 0} label="Pending cancellation" sub="customer asked to cancel" tone="bad" />
        <Kpi value={k?.ready_billing ?? 0} label="Ready for billing" />
      </Kpis>
      <div className="sec alt">
        <div className="hd">Scorecard by unit</div>
        <Tbl
          head={["Unit", "Received today", "Received this period", "In pipeline", "Completed this period", "Delayed", "Stagnant", "Pending cancellation", "Ready for billing"]}
          rows={rows.filter((r) => unit === "all" || r.unit === unit).map((r) => [
            <button key="u" type="button" style={{ all: "unset", cursor: "pointer" }} onClick={() => goOrders("all", r.unit as UnitKey)} title="See this unit's orders in the register"><UnitChip unit={r.unit} /></button>,
            r.received_today, r.received_period, r.in_pipeline, r.completed_period, r.delayed, r.stagnant, r.pending_cancel, r.ready_billing,
          ])}
          foot={unit === "all" && d.overview.all ? ["All units", ...["received_today", "received_period", "in_pipeline", "completed_period", "delayed", "stagnant", "pending_cancel", "ready_billing"].map((f) => d.overview.all![f])] : undefined}
        />
      </div>
    </section>
  );
}

const UNIT_COLUMN: Record<string, string> = { north: "leo", south: "orion", msp: "msp" }; // the stage question's own column names

export function Pipeline({ d, goOrders }: { d: OperationsData; goOrders: (filter: string) => void }) {
  const unit: UnitFilter = "all";
  const us = pipelineUnits(unit);
  const k = kpiRow(d, unit);
  const stages = [...d.pipeline.stages].sort((a, b) => a.ord - b.ord);
  const tot = stages.map((s) => sum(us.map((u) => s[UNIT_COLUMN[u]])));
  const mx = Math.max(...tot, 1);
  const recvLabels = d.pipeline.received.map((r) => r.day_label as string);
  const col = (u: UnitKey) => UNIT_COLUMN[u];
  const attention: { tone: "red" | "amber"; n: number; label: string; hint: string; filter: string }[] = [
    { tone: "red", n: k?.delayed ?? 0, label: "Delayed orders", hint: "Past the stage limit or the target month", filter: "delayed" },
    { tone: "red", n: k?.stagnant ?? 0, label: "Stagnant orders", hint: "No movement for days", filter: "stag" },
    { tone: "amber", n: k?.pending_cancel ?? 0, label: "Pending cancellation", hint: "Customer asked to cancel", filter: "pend" },
    { tone: "red", n: k?.high_priority ?? 0, label: "High-priority orders", hint: "Marked urgent", filter: "high" },
    { tone: "red", n: k?.no_cel ?? 0, label: "Orders with no CEL", hint: "Nobody assigned yet", filter: "nocel" },
  ].filter((a) => a.n > 0) as any;
  const pick = (r: any) => sum(us.map((u) => r[col(u)]));
  return (
    <section id="s-pipeline">
      <div className="sec alt">
        <div className="hd">Pipeline</div>
        <div className="grid2">
          <div className="card up">
            <div className="ttl">Open orders by workflow <small>coloured by business unit · red = delayed</small></div>
            {stages.map((s, i) => (
              <div className="stg" key={s.stage_label}>
                <div className="lb">{s.stage_label}<small>limit {STAGE_LIMITS[s.stage_label] ?? "–"} day{(STAGE_LIMITS[s.stage_label] ?? 2) > 1 ? "s" : ""}</small></div>
                <div className="trk" style={{ width: `${Math.max(8, (100 * tot[i]) / mx)}%` }}>
                  {us.map((u) => (
                    <i key={u} style={{ width: `${(100 * (s[col(u)] ?? 0)) / Math.max(tot[i], 1)}%`, background: `linear-gradient(90deg,${UNITS[u].color},${UNITS[u].color}cc)` }} data-tip={`${s.stage_label}|${UNITS[u].name}: ${s[col(u)] ?? 0}`} />
                  ))}
                </div>
                <div className="nm">{tot[i]}{unit === "all" && s.delayed ? <span>{s.delayed} late</span> : null}</div>
              </div>
            ))}
            <Legend items={us.map((u) => ({ n: UNITS[u].name, c: UNITS[u].color }))} />
          </div>
          <div className="card up">
            <div className="ttl">Needs attention <small>click to see those orders</small></div>
            <div className="att">
              {attention.map((a) => (
                <div key={a.filter} className={`ai ${a.tone}`} role="button" tabIndex={0} onClick={() => goOrders(a.filter)} onKeyDown={(e) => e.key === "Enter" && goOrders(a.filter)}>
                  <span className={`dot ${a.tone}`} /><span className="n">{a.n}</span><span className="d">{a.label}<small>{a.hint}</small></span><span>›</span>
                </div>
              ))}
              {!attention.length ? <div className="muted">Nothing needs attention right now. 🎉</div> : null}
            </div>
          </div>
        </div>
        <div className="grid2e" style={{ marginTop: 16 }}>
          <div className="card up">
            <div className="ttl">Received vs completed per day <small>this billing period</small></div>
            <Bars
              labels={recvLabels.length ? recvLabels : ["–"]}
              series={[
                { n: "Received", c: "#3FCBE2", v: d.pipeline.received.map((r) => pick(r)) },
                { n: "Completed", c: "#47CD9B", v: d.pipeline.received.map((r) => sum(us.map((u) => d.cels.daily.find((c) => c.day_iso === r.day_iso)?.[col(u)]))) },
              ]}
            />
            <Legend items={[{ n: "Received", c: "#3FCBE2" }, { n: "Completed", c: "#47CD9B" }]} />
          </div>
          <div className="card up">
            <div className="ttl">How long orders sit in each stage <small>oldest order vs the limit</small></div>
            <div className="lim">
              {stages.map((s) => {
                const limit = STAGE_LIMITS[s.stage_label] ?? 1;
                const mine = d.orders.register.rows.filter((r) => r.stage === s.stage_label && us.includes(r.unit as UnitKey));
                const avg = mine.length ? mine.reduce((t, r) => t + (r.days_in_stage || 0), 0) / mine.length : 0;
                const p = Math.min(100, (100 * avg) / limit), c = avg > limit ? "#FF5C5C" : p > 80 ? "#F5C451" : "#47CD9B";
                return (
                  <div className="lm" key={s.stage_label}>
                    <span className="lbl">{s.stage_label}</span>
                    <div><b>{num1(avg)}</b> <span className="muted">of {limit} day{limit > 1 ? "s" : ""}</span></div>
                    <div className="bar7"><i style={{ width: `${p}%`, background: c }} /></div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
