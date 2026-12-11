import { useMemo, useState } from "react";
import { Bars, Legend } from "../operations/charts";
import { Badge, Note, Tbl } from "../operations/ui";
import { QUARTER_RANGE } from "@/lib/fiscal";
import { rand } from "@/lib/operations";
import { QuarterTargetDialog } from "./quarter-target-dialog";

// New MRC by business quarter (ICTGlobe's year starts 1 March: Q1 Mar to May, Q2 Jun to Aug, Q3 Sep to Nov, Q4 Dec to Feb) against the target,
// with a month-by-month view. The monthly figures come from the Commercial question "New MRC by month by rep"; the target is the monthly
// target (set in SLiM by the manager, otherwise the one Metabase holds) times the months of the quarter so far.
export interface MonthMrc { month: string; new_mrc: number }
const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const parse = (iso: string) => { const y = Number(iso.slice(0, 4)), m = Number(iso.slice(5, 7)) - 1; return { y, m, fy: m >= 2 ? y : y - 1, q: Math.floor(((m - 2 + 12) % 12) / 3) + 1 }; };
const pct = (v: number, t: number) => (t > 0 ? `${Math.round((100 * v) / t)}%` : "–");
const tone = (v: number, t: number) => (t <= 0 ? "n" : v >= t ? "g" : v >= 0.8 * t ? "a" : "r") as "g" | "a" | "r" | "n";

export function Quarterly({ monthly, target, who, division, rep = "", quarterTargets = {}, canEdit = false }: { monthly: MonthMrc[]; target: number; who: string; division: string; rep?: string; quarterTargets?: Record<string, number>; canEdit?: boolean }) {
  const [editing, setEditing] = useState(false);
  const [view, setView] = useState<"quarter" | "month">("quarter");
  const [qPick, setQPick] = useState("");
  const tagged = useMemo(() => monthly.map((x) => ({ ...x, ...parse(x.month) })), [monthly]);
  const fy = tagged.length ? tagged[tagged.length - 1].fy : undefined;
  const quarters = useMemo(() => [1, 2, 3, 4].map((q) => {
    const ms = tagged.filter((x) => x.fy === fy && x.q === q);
    const set = fy === undefined ? undefined : quarterTargets[`${fy}-${q}`];
    return { q, ms, n: ms.length, sum: ms.reduce((t, m) => t + m.new_mrc, 0), set, goal: set ?? target * ms.length };
  }), [tagged, fy, quarterTargets, target]);
  if (fy === undefined) return <Note>No monthly figures yet.</Note>;
  const withData = quarters.filter((x) => x.n > 0);
  const latest = withData[withData.length - 1];
  const chosen = qPick || (latest ? String(latest.q) : "all");
  const pool = chosen === "all" ? tagged.filter((x) => x.fy === fy) : quarters.find((x) => String(x.q) === chosen)?.ms ?? [];
  const labels = view === "quarter" ? quarters.map((x) => `Q${x.q} ${QUARTER_RANGE[x.q]}`) : pool.map((x) => `${MONTH[x.m]} ${x.y}`);
  const actual = view === "quarter" ? quarters.map((x) => Math.round(x.sum)) : pool.map((x) => Math.round(x.new_mrc));
  const tgt = view === "quarter" ? quarters.map((x) => x.goal) : pool.map((x) => { const q = quarters.find((y) => y.ms.includes(x)); return q?.set !== undefined ? q.set / 3 : target; });
  const series = [{ n: "New MRC", c: "#47CD9B", v: actual }, ...(tgt.some((v) => v > 0) ? [{ n: "Target", c: "#F5C451", v: tgt }] : [])];
  return (
    <div>
      <div className="tools">
        <span className="muted">Financial year <b>FY{fy}</b> · Mar {fy} to Feb {fy + 1} · {who}</span>
        <button type="button" className={`pill ${view === "quarter" ? "on" : ""}`} onClick={() => setView("quarter")}>Quarter</button>
        <button type="button" className={`pill ${view === "month" ? "on" : ""}`} onClick={() => setView("month")}>Month</button>
        {view === "month" ? (
          <select className="srch" value={chosen} onChange={(e) => setQPick(e.target.value)} aria-label="Choose the quarter" style={{ minWidth: 0 }}>
            <option value="all">All quarters</option>
            {withData.map((x) => <option key={x.q} value={x.q}>Q{x.q} ({QUARTER_RANGE[x.q]})</option>)}
          </select>
        ) : null}
        {canEdit ? <button type="button" className="pill" onClick={() => setEditing(true)} style={{ marginLeft: "auto" }}>✎ Edit quarterly targets</button> : null}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: 16, alignItems: "start" }}>
        <div className="card up">
          <div className="ttl">New MRC {view === "quarter" ? "by quarter" : "by month"} <small>against the target, in rand</small></div>
          <Bars labels={labels} unit="" series={series} h={170} />
          <Legend items={series.map((s) => ({ n: s.n, c: s.c }))} />
        </div>
        <div className="card up">
          <div className="ttl">Quarters <small>{canEdit ? "set in SLiM by the manager" : "against the target"}</small></div>
          <Tbl
            name={`Quarters ${who}`}
            head={["Quarter", "Months", "New MRC", "Target", "Of target"]}
            rows={quarters.map((x) => [`Q${x.q} (${QUARTER_RANGE[x.q]})`, x.n ? `${x.n} of 3` : "none yet", rand(x.sum), x.goal > 0 ? <span key="t">{rand(x.goal)}{x.set !== undefined ? " ✎" : ""}</span> : "–", <Badge key="p" tone={x.n ? tone(x.sum, x.goal) : "n"}>{x.n ? pct(x.sum, x.goal) : "–"}</Badge>])}
          />
          <div className="muted" style={{ fontSize: "var(--fs-sm)", marginTop: 6 }}>✎ marks a quarter target set in SLiM. Other quarters use the monthly target times the months so far.</div>
        </div>
      </div>
      {editing ? <QuarterTargetDialog division={division} rep={rep} fy={fy} who={who} monthlyTarget={target} current={quarterTargets} onClose={() => setEditing(false)} /> : null}
    </div>
  );
}
