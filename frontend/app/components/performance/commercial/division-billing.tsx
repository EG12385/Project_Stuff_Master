import { useState } from "react";
import { Link } from "react-router";
import { Badge, Kpi, Kpis, Note, Tbl } from "../operations/ui";
import { ARROW, LABEL, Spark, TONE, pct } from "../billing/billing-monitor-page";
import { rand } from "@/lib/operations";
import type { MonitorData, MonitorRep, MonitorStatus } from "@/lib/billing-monitor";

// The Billing summary of one Commercial division: the same figures as the Billing monitor, for this division's CRMs only. Managers and admins see it.
type View = "month" | "quarter" | "year";

export function DivisionBilling({ data, divisionKey }: { data: MonitorData; divisionKey: string }) {
  const [view, setView] = useState<View>("month");
  const [filter, setFilter] = useState<"all" | MonitorStatus>("all");
  const reps = data.reps.filter((r) => r.division === divisionKey);
  const count = (s: MonitorStatus) => reps.filter((r) => r.status === s).length;
  const list = reps.filter((r) => filter === "all" || r.status === filter);
  const cols: Record<View, string[]> = {
    month: [`New MRC ${data.lastMonthLabel}`, "3-month average before", "vs average", "Monthly target", "vs target"],
    quarter: ["New MRC, last 3 months", "The 3 months before", "vs the 3 months before", "Target (3 months)", "vs target"],
    year: ["New MRC, last 12 months", "Monthly average", "Target (12 months)", "vs target"],
  };
  const cells = (r: MonitorRep) => {
    if (view === "month") return [rand(r.month.value), rand(r.month.average3), pct(r.month.vsAverage), r.month.target ? rand(r.month.target) : "–", pct(r.month.vsTarget)];
    if (view === "quarter") return [rand(r.quarter.value), rand(r.quarter.previous), pct(r.quarter.change), r.quarter.target ? rand(r.quarter.target) : "–", pct(r.quarter.vsTarget)];
    return [rand(r.year.value), rand(r.year.average), r.year.target ? rand(r.year.target) : "–", pct(r.year.vsTarget)];
  };
  const sum = (f: (r: MonitorRep) => number) => reps.reduce((n, r) => n + f(r), 0);
  return (
    <section id="s-billing">
      <div className="sec alt">
        <div className="hd">Billing · new MRC · {data.lastMonthLabel}</div>
        {!reps.length ? <Note>No CRMs from this division are in the billing monitor yet.</Note> : (
          <>
            <Kpis tiles>
              <Kpi value={rand(sum((r) => r.month.value), true)} label={`New MRC ${data.lastMonthLabel}`} sub={`${reps.length} CRMs in this division`} />
              <Kpi value={rand(sum((r) => r.quarter.value), true)} label="Last 3 months" sub={`${rand(sum((r) => r.quarter.previous), true)} in the 3 months before`} />
              <Kpi value={rand(sum((r) => r.year.value), true)} label="Last 12 months" sub={`${rand(sum((r) => r.thisMonth), true)} so far this month`} />
              <Kpi value={count("attention")} label="Need attention" tone={count("attention") ? "bad" : "good"} sub={`${count("watch")} to watch · ${count("ok")} on track`} />
            </Kpis>
            <div className="tools" style={{ flexWrap: "wrap" }}>
              <span className="muted">Measure by</span>
              {([["month", "Month"], ["quarter", "Quarter"], ["year", "Year"]] as const).map(([k, l]) => <button key={k} type="button" className={`pill${view === k ? " on" : ""}`} onClick={() => setView(k)}>{l}</button>)}
              <span className="muted">Show</span>
              {([["all", "Everyone"], ["attention", "Need attention"], ["watch", "Watch"], ["ok", "On track"]] as const).map(([k, l]) => <button key={k} type="button" className={`pill${filter === k ? " on" : ""}`} onClick={() => setFilter(k)}>{l}</button>)}
            </div>
            <Tbl
              name={`Billing ${divisionKey} ${view}`}
              head={["CRM", "Manager", ...cols[view], "Last 14 months", "Status"]}
              rows={list.map((r) => [
                <b key="n">{r.rep}</b>, r.manager || <span key="m" className="muted">not set in Members</span>, ...cells(r),
                <Spark key="s" r={r} />, <span key="b"><Badge tone={TONE[r.status]}>{LABEL[r.status]}</Badge> {ARROW[r.trend]}</span>,
              ])}
              empty="Nobody matches this view."
            />
            <div className="hint">The same figures as the <Link to="/performance/billing-monitor" className="underline">Billing monitor</Link>, for this division only. The last complete month is measured against each CRM&apos;s own 3-month average and their monthly target. Managers and administrators see this section.</div>
          </>
        )}
      </div>
    </section>
  );
}
