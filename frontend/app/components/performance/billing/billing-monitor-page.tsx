import { useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { BACK_CLASS, DESC_CLASS, TITLE_STYLE } from "../page-head";
import { DivisionShell, ago } from "../division-shell";
import { Bars } from "../operations/charts";
import { Badge, Kpi, Kpis, Note, Tbl } from "../operations/ui";
import { Loader } from "@/components/loader";
import { useBillingMonitor, useSendBillingNotices } from "@/hooks/use-billing-monitor";
import { DIVISION_COLOR } from "@/lib/divisions";
import { rand } from "@/lib/operations";
import type { MonitorRep, MonitorStatus } from "@/lib/billing-monitor";

// The Billing monitor: each CRM's new MRC by month, quarter and year against their own 3-month average and their target, so a manager can see who is
// improving and who needs help. Managers and administrators open it; the server tells the CRM's own manager once a month about anyone who needs attention.
const NAV: [string, string][] = [["b-top", "📊 Overview"], ["b-crms", "👥 CRMs"], ["b-detail", "📈 Detail"], ["b-notices", "🔔 Notices"]];
export const TONE: Record<MonitorStatus, "r" | "a" | "g" | "n"> = { attention: "r", watch: "a", ok: "g", nodata: "n" };
export const LABEL: Record<MonitorStatus, string> = { attention: "Needs attention", watch: "Watch", ok: "On track", nodata: "No sales yet" };
export const ARROW = { up: "▲", down: "▼", flat: "▬" } as const;
type View = "month" | "quarter" | "year";
export const pct = (v: number | null) => (v == null ? "–" : `${v}%`);
const toneOf = (v: number | null, good = 100) => (v == null ? undefined : v >= good ? ("good" as const) : v < 70 ? ("bad" as const) : undefined);

// A small line of the last 14 months; the last point is the unfinished month, drawn hollow.
export function Spark({ r }: { r: MonitorRep }) {
  const v = r.months.map((m) => m.newMrc), max = Math.max(1, ...v), w = 110, h = 26;
  const x = (i: number) => 2 + (i * (w - 4)) / (v.length - 1), y = (n: number) => h - 3 - (n / max) * (h - 7);
  const col = r.status === "attention" ? "#FF5C5C" : r.status === "watch" ? "#F5C451" : "#47CD9B";
  const done = v.slice(0, -1);
  return (
    <svg width={w} height={h} role="img" aria-label={`New MRC, last ${v.length} months`}>
      <polyline fill="none" stroke={col} strokeWidth="2" points={done.map((n, i) => `${x(i)},${y(n)}`).join(" ")} />
      <circle cx={x(v.length - 1)} cy={y(v[v.length - 1])} r="3" fill="none" stroke={col} strokeWidth="1.5" />
    </svg>
  );
}

export function BillingMonitorPage() {
  const { data, isLoading, isError, error } = useBillingMonitor();
  const send = useSendBillingNotices();
  const [view, setView] = useState<View>("month");
  const [filter, setFilter] = useState<"all" | MonitorStatus>("all");
  const [pick, setPick] = useState<string>("");
  const [ask, setAsk] = useState(false);
  const back = <Link to="/performance" className={BACK_CLASS}><ArrowLeft className="size-4" />Back to Performance</Link>;
  const head = <div>{back}<h1 className="text-2xl font-bold" style={TITLE_STYLE}>Billing monitor</h1><p className={DESC_CLASS}>Each CRM's new MRC by month, quarter and year, against their own average and their target.</p></div>;

  if (isLoading) return <Loader />;
  if (isError || !data) {
    const forbidden = (error as any)?.response?.status === 403;
    return (
      <div className="space-y-2 py-10 text-center">
        {forbidden ? <ShieldAlert className="mx-auto size-8 text-muted-foreground" aria-hidden="true" /> : null}
        <p className="text-lg font-semibold">{forbidden ? "The billing monitor is for managers" : "The billing monitor could not be loaded"}</p>
        <p className="mx-auto max-w-md text-sm text-muted-foreground">{forbidden ? "It is open to managers and administrators." : "Try again in a moment."}</p>
        <Link to="/performance" className="text-sm underline">Back to Performance</Link>
      </div>
    );
  }
  const list = data.reps.filter((r) => filter === "all" || r.status === filter);
  const sel = data.reps.find((r) => r.rep === pick) ?? data.reps.find((r) => r.status === "attention") ?? data.reps[0];
  const t = data.tiles;
  const cols: Record<View, string[]> = {
    month: [`New MRC ${data.lastMonthLabel}`, "3-month average before", "vs average", "Monthly target", "vs target"],
    quarter: ["New MRC, last 3 months", "The 3 months before", "vs the 3 months before", "Target (3 months)", "vs target"],
    year: ["New MRC, last 12 months", "Monthly average", "", "Target (12 months)", "vs target"],
  };
  const cells = (r: MonitorRep) => {
    if (view === "month") return [rand(r.month.value), rand(r.month.average3), pct(r.month.vsAverage), r.month.target ? rand(r.month.target) : "–", pct(r.month.vsTarget)];
    if (view === "quarter") return [rand(r.quarter.value), rand(r.quarter.previous), pct(r.quarter.change), r.quarter.target ? rand(r.quarter.target) : "–", pct(r.quarter.vsTarget)];
    return [rand(r.year.value), rand(r.year.average), "", r.year.target ? rand(r.year.target) : "–", pct(r.year.vsTarget)];
  };
  const head2 = cols[view].filter((_, i) => !(view === "year" && i === 2));
  return (
    <div className="space-y-4">
      {head}
      <DivisionShell
        badge="Billing monitor" demo={data.demo} live={data.live} updated={ago(null)} nav={NAV} accent={DIVISION_COLOR.commercial_north} canExport
        notes={<>
          {data.testMode ? <span className="muted" style={{ color: "var(--pk-bad)" }}>Test mode: notices go to one test person only</span> : null}
          {data.missing ? <span className="muted" style={{ color: "var(--pk-bad)" }}>{data.missing} question{data.missing === 1 ? "" : "s"} could not be loaded</span> : null}
        </>}
      >
        <div className="sec" id="b-top">
          <div className="hd">Overview · {data.lastMonthLabel}</div>
          <Kpis tiles>
            <Kpi value={t.reps} label="CRMs" sub="on the Commercial divisions" />
            <Kpi value={t.attention} label="Need attention" tone={t.attention ? "bad" : "good"} sub={t.noManager ? `${t.noManager} with no manager set in Members` : "their manager is told once a month"} />
            <Kpi value={t.watch} label="Watch" sub="under target, not far under" />
            <Kpi value={t.ok} label="On track" tone="good" />
            <Kpi value={t.nodata} label="No sales yet" />
          </Kpis>
          <div className="hint">The last complete month ({data.lastMonthLabel}) is measured. A CRM <b>needs attention</b> when it is under {Math.round(data.thresholds.average * 100)}% of their own average of the 3 months before, when it has fallen two months in a row, or when it is under {Math.round(data.thresholds.target * 100)}% of the monthly target. <b>Watch</b> means under target but not far under. The month in progress is not judged.</div>
        </div>

        <div className="sec alt" id="b-crms">
          <div className="hd">CRMs</div>
          <div className="tools" style={{ flexWrap: "wrap" }}>
            <span className="muted">Measure by</span>
            {([["month", "Month"], ["quarter", "Quarter"], ["year", "Year"]] as const).map(([k, l]) => <button key={k} type="button" className={`pill${view === k ? " on" : ""}`} onClick={() => setView(k)}>{l}</button>)}
            <span className="muted">Show</span>
            {([["all", "Everyone"], ["attention", "Need attention"], ["watch", "Watch"], ["ok", "On track"]] as const).map(([k, l]) => <button key={k} type="button" className={`pill${filter === k ? " on" : ""}`} onClick={() => setFilter(k)}>{l}<span className="cnt">{k === "all" ? data.reps.length : data.reps.filter((r) => r.status === k).length}</span></button>)}
          </div>
          <Tbl
            name={`Billing monitor ${view}`}
            head={["CRM", "Division", "Manager", ...head2, "Last 14 months", "Total MRC this month", "Status"]}
            rows={list.map((r) => {
              const c = cells(r);
              const row = view === "year" ? [c[0], c[1], c[3], c[4]] : c;
              return [
                <b key="n">{r.rep}</b>, r.divisionName, r.manager || <span key="m" className="muted">not set in Members</span>, ...row,
                <Spark key="s" r={r} />, r.totalMrc ? rand(r.totalMrc) : "–",
                <span key="b"><Badge tone={TONE[r.status]}>{LABEL[r.status]}</Badge> {ARROW[r.trend]}</span>,
              ];
            })}
            onRow={(i) => { setPick(list[i].rep); document.getElementById("b-detail")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}
            active={list.findIndex((r) => r.rep === sel?.rep)}
            empty="Nobody matches this view."
          />
          <div className="hint">Click a row to see that CRM's last 14 months below. New MRC is signed or ordered in the month. Total MRC this month is what the leaderboard holds so far this month (history for it builds from now). The target is the one set in SLiM, otherwise the one Metabase holds. The arrow compares the last month with their 3-month average.</div>
        </div>

        {sel ? (
          <div className="sec" id="b-detail">
            <div className="hd">{sel.rep} · last 14 months</div>
            <Kpis tiles>
              <Kpi value={rand(sel.month.value)} label={`New MRC ${sel.lastMonthLabel}`} sub={`${pct(sel.month.vsAverage)} of their 3-month average`} tone={sel.status === "attention" ? "bad" : undefined} />
              <Kpi value={sel.month.target ? pct(sel.month.vsTarget) : "–"} label="Of monthly target" sub={sel.month.target ? `${rand(sel.month.target)} (${sel.targetSource})` : "no target set"} tone={toneOf(sel.month.vsTarget)} />
              <Kpi value={rand(sel.quarter.value)} label="Last 3 months" sub={`${rand(sel.quarter.previous)} the 3 months before`} />
              <Kpi value={rand(sel.year.value)} label="Last 12 months" sub={sel.year.target ? `${pct(sel.year.vsTarget)} of the year's target` : sel.year.label} />
              <Kpi value={sel.manager || "–"} label="Manager" sub={sel.manager ? "gets the notice" : "not set in Members: nobody would be told"} />
            </Kpis>
            <div className="card up" style={{ marginTop: 14 }}>
              <div className="ttl">New MRC by month <small>the last bar is the month in progress</small></div>
              <Bars labels={sel.months.map((m) => m.label.replace(" 20", " "))} unit="" h={190} fs={11} series={[{ n: "New MRC", c: sel.status === "attention" ? "#FF5C5C" : "#5B85FF", v: sel.months.map((m) => m.newMrc) }]} />
            </div>
            {sel.reasons.length ? <Note><b>Why {sel.rep.split(" ")[0]} is flagged:</b> {sel.reasons.join(". ")}.</Note> : <Note>{sel.rep.split(" ")[0]} is not flagged for {sel.lastMonthLabel}.</Note>}
          </div>
        ) : null}

        <div className="sec alt" id="b-notices">
          <div className="hd">Notices to managers</div>
          <Note>Once a month, after billing has closed, SLiM tells each CRM's <b>own manager</b> (set in Members, "reports to") about every CRM who needs attention: a notice under their bell and an email. The CRM gets a short notice that their report went to management. Nobody else is told.</Note>
          <ul style={{ margin: "8px 0", paddingLeft: 18, lineHeight: 1.7 }}>
            <li>Automatic monthly run: <b>{data.auto ? `on (from day ${data.runDay} of the month)` : "off"}</b>.{data.auto ? "" : " It is switched on by the administrator once the figures have been checked."}</li>
            <li>Test mode: <b>{data.testMode ? "on, every notice and email goes to the test person only" : "off, notices go to the CRMs' managers"}</b>.</li>
            <li>Last run: <b>{data.lastRun ? `${new Date(data.lastRun.at).toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" })}, ${data.lastRun.flagged} flagged${data.lastRun.test ? " (test)" : ""}, ${data.lastRun.mode === "auto" ? "automatic" : `by ${data.lastRun.byName || "an administrator"}`}` : "never"}</b>.</li>
            {t.noManager ? <li style={{ color: "var(--pk-bad)" }}>{t.noManager} CRM{t.noManager === 1 ? " needs" : "s need"} attention but no manager is set in Members, so nobody would be told. Set "reports to" for them in Members.</li> : null}
          </ul>
          {data.canSend ? (
            <div className="tools" style={{ flexWrap: "wrap" }}>
              {data.demo ? <span className="muted">SLiM is on example data, so notices cannot be sent.</span> : !ask ? (
                <button type="button" className="pill" onClick={() => setAsk(true)} disabled={!t.attention}>Send this month's notices…</button>
              ) : (
                <>
                  <span>Send {t.attention} notice{t.attention === 1 ? "" : "s"} for {data.lastMonthLabel}{data.testMode ? " (to the test person only)" : " to the CRMs' managers"}?</span>
                  <button type="button" className="pill on" disabled={send.isPending} onClick={() => send.mutate(undefined, { onSettled: () => setAsk(false) })}>{send.isPending ? "Sending…" : "Yes, send"}</button>
                  <button type="button" className="pill" onClick={() => setAsk(false)}>Cancel</button>
                </>
              )}
            </div>
          ) : null}
          {send.data ? <Note>{send.data.ok ? `Sent ${send.data.notified?.length ?? 0} notice${send.data.notified?.length === 1 ? "" : "s"} for ${send.data.month}${send.data.test ? " (test)" : ""}: ${(send.data.notified ?? []).map((n) => `${n.rep} → ${n.sentTo}`).join("; ")}.` : send.data.message}</Note> : null}
        </div>
      </DivisionShell>
    </div>
  );
}
