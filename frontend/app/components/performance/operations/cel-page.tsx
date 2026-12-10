import { useState } from "react";
import { BACK_CLASS, DESC_CLASS, TITLE_STYLE } from "../page-head";
import { Link } from "react-router";
import { ArrowLeft, ClipboardList, Sparkles } from "lucide-react";
import { Bars, Legend, Pie } from "./charts";
import { FILTERS, matches, statusTone } from "./orders";
import { Badge, Dl, ExportBtn, Kpi, Kpis, Tbl, UnitChip, shown, RefLink } from "./ui";
import type { NavItem } from "./jump-nav";
import { DivisionShell } from "../division-shell";
import { orderItems } from "../track-search";
import { AiSection, GiaStamp, giaTime } from "../ai-section";
import { DailyChecklist } from "../daily-checklist";
import { celChecklist, celSummary } from "@/lib/cel-gia";
import { Loader } from "@/components/loader";
import { useCel } from "@/hooks/use-operations";
import { colorFor, initials, shortDate, type CelData } from "@/lib/operations";

// One CEL's portfolio: their numbers this billing period, their open orders and what they completed. The server sends only
// this CEL's own rows, and only to the CEL, the person they report to, and admins.
const signed = (v: number) => `${v > 0 ? "+" : ""}${v}`;
const ANNUITY: { key: string; n: string; c: string }[] = [
  { key: "new_service", n: "New service", c: "#47CD9B" }, { key: "replace_service", n: "Replacement", c: "#3FCBE2" },
  { key: "renewal", n: "Renewal", c: "#F5C451" }, { key: "migration", n: "Migration", c: "#A58CFF" }, { key: "not_captured", n: "Not captured", c: "#94a3b8" },
];
const STAGES: { key: string; n: string; c: string }[] = [
  { key: "request_check", n: "Request Check", c: "#A58CFF" }, { key: "vetting", n: "Vetting", c: "#F5C451" }, { key: "invoicing", n: "Invoicing", c: "#F477B6" }, { key: "operations", n: "Operations", c: "#3FCBE2" },
];

// Open orders by status (the register's own status words), coloured by how serious each is.
const STATUS_COLORS: Record<string, string> = { "Over stage limit": "#FF5C5C", Stagnant: "#F5C451", "Pending cancellation": "#FFA05C", "Target TBC": "#94a3b8", Progressing: "#47CD9B" };
const STATUS_ORDER = Object.keys(STATUS_COLORS);
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const goTo = (id: string) => requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })));

const CEL_NAV: NavItem[] = [["c-top", "📊 Overview"], ["c-vs", "📅 Last month"], ["c-charts", "📈 Charts"], ["cel-open", "📦 Open orders"], ["cel-done", "✅ Completed"], ["cel-ai", "🤖 AI"]];

function Portfolio({ c }: { c: CelData }) {
  const [flt, setFlt] = useState("all");
  const [showAll, setShowAll] = useState(false);
  const [day, setDay] = useState<string | null>(null); // one day picked on the "completed per day" chart
  const [doneSignal, setDoneSignal] = useState(0);
  const [back, setBack] = useState(0); // 0 = this billing period, 1 to 4 = that many months back
  const [gia, setGia] = useState<{ summary: Date | null; list: Date | null }>({ summary: null, list: null }); // only produced when asked

  const { me, recap, team, workload: work, mix: mixRow, completed: done } = c;
  const backLink = <Link to="/performance/operations" className={BACK_CLASS}><ArrowLeft className="size-4" />Operations</Link>;
  const idx = c.rank - 1;
  const d = { period: c.period, live: c.live, demo: c.demo };
  const people = { length: c.teamSize };

  const color = colorFor(me.cel);
  const teamTotal = team?.completed || 1;
  const mine = [...c.orders].sort((a, b) => (b.days_in_stage || 0) - (a.days_in_stage || 0));
  const statusPick = flt.startsWith("status:") ? flt.slice(7) : null;
  const open = mine.filter((r) => (statusPick ? r.status === statusPick : matches(r, flt)));
  const view = showAll ? open : open.slice(0, 100);
  const pct = Math.min(100, Math.round((100 * me.completed) / Math.max(me.last_month, 1)));
  const left = Math.max(team?.wd_left ?? 0, 1);
  const needed = Math.max(0, Math.ceil((me.last_month + 1 - me.completed) / left));

  // Completions per day, counted from the completed-orders list.
  const perDay = new Map<string, number>();
  for (const r of done) perDay.set(String(r.completed_on), (perDay.get(String(r.completed_on)) ?? 0) + 1);
  const days = [...perDay.keys()].sort();
  const today = new Date();
  const weekStart = isoDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6));
  const week = done.filter((r) => String(r.completed_on) >= weekStart).length;
  const history = c.history; // earlier periods' orders (null until that question is available)
  const periodRows = back === 0 ? done : history?.[back] ?? [];
  const doneShown = back === 0 && day ? done.filter((r) => String(r.completed_on) === day) : periodRows;
  const BACK_NAME = (n: number) => (n === 0 ? "this period" : `${n} month${n === 1 ? "" : "s"} back`);
  const BACK_COUNT = [me.completed, recap?.last_period ?? 0, recap?.prior_period ?? 0, recap?.three_periods_ago ?? 0, recap?.four_periods_ago ?? 0];
  const periodLabel = back > 0 ? String(periodRows[0]?.period_label ?? "") : "";
  const pickPeriod = (n: number) => { setBack(n); setDay(null); setDoneSignal((x) => x + 1); goTo("cel-done"); };
  const statusParts = [...new Set([...STATUS_ORDER, ...mine.map((r) => String(r.status))])]
    .map((n) => ({ n, c: STATUS_COLORS[n] ?? "#a58cff", v: mine.filter((r) => r.status === n).length })).filter((x) => x.v > 0);
  const pickStatus = (n: string) => { setFlt(`status:${n}`); setShowAll(true); goTo("cel-open"); };
  const pickDay = (i: number) => { if (!days[i]) return; setBack(0); setDay(days[i]); setDoneSignal((x) => x + 1); goTo("cel-done"); };
  const mix = ANNUITY.map((a) => ({ n: a.n, c: a.c, v: mixRow?.[a.key] ?? 0 }));

  return (
    <div className="space-y-4">
      <div>{backLink}<h1 className="text-2xl font-bold" style={TITLE_STYLE}>{me.cel}</h1><p className={DESC_CLASS}>CEL portfolio · {d.period}</p></div>
      <DivisionShell badge="CEL portfolio" period={d.period} demo={d.demo} live={d.live} nav={CEL_NAV} canExport search={{ items: [...orderItems(mine, "Open order"), ...orderItems([...done, ...Object.values(history ?? {}).flat()], "Completed")], placeholder: "Find an order…" }}>
        <div className="sec" id="c-top">
          <div className="cc-h" style={{ borderRadius: 12, border: "1px solid rgba(var(--w),.14)" }}>
            <span className="avl" style={{ background: color, width: 64, height: 64, fontSize: "1.3rem" }}>{initials(me.cel)}</span>
            <div><div className="cc-n" style={{ fontSize: "1.25rem" }}>{me.cel}{me.streak >= 3 ? " 🔥" : ""}</div><div className="cc-u">CEL{me.badges ? ` · ${me.badges}` : ""}</div></div>
            <span className="cc-rk" style={{ fontSize: "1.4rem" }}>#{idx + 1} of {people.length}</span>
          </div>
        </div>
        <Kpis>
          <Kpi value={me.completed} label="Completed this period" tone="good" />
          <Kpi value={week} label="Completed, last 7 days" />
          <Kpi value={me.active} label="Active orders" sub="in their portfolio" />
          <Kpi value={me.overdue} label="Overdue" sub="past the stage limit" tone={me.overdue > 0 ? "bad" : "good"} />
          <Kpi value={me.on_hold ?? 0} label="On hold" />
          <Kpi value={me.on_pace_for} label="On current pace" sub={`last month ${me.last_month}`} />
          <Kpi value={me.streak} label="Streak" sub="working days in a row" />
        </Kpis>
        <div className="sec alt" id="c-vs">
          <div className="hd">This period against last month</div>
          <div className="grid2e">
            <div className="card up">
              <div className="ttl">Against last month&apos;s final <small>{me.completed} of {me.last_month} orders</small></div>
              <div className="bar7"><i style={{ width: `${pct}%`, background: pct >= 100 ? "#47CD9B" : pct >= 60 ? "#F5C451" : "#FF8A8A" }} /></div>
              <div className="muted" style={{ marginTop: 8 }}>{pct}% of last month&apos;s total{needed > 0 ? ` · needs about ${needed} a working day to beat it (${left} left)` : " · already beaten"}</div>
            </div>
            <div className="card up">
              <div className="ttl">Against the same day last month <small>{team?.same_day_last_month ?? ""}</small></div>
              <div><b style={{ fontSize: "1.4rem", color: "var(--pk-ink)" }}>{me.last_month_same_day}</b> <span className="muted">then</span> → <b style={{ fontSize: "1.4rem", color: "var(--pk-ink)" }}>{me.completed}</b> <span className="muted">now</span> <Badge tone={me.vs_same_day > 0 ? "g" : me.vs_same_day < 0 ? "r" : "n"}>{signed(me.vs_same_day)}</Badge></div>
              {recap ? <div className="muted" style={{ marginTop: 8 }}>Best of the last four periods: {recap.best_period} · last period {recap.last_period} ({signed(recap.change)} on the one before)</div> : null}
            </div>
          </div>
        </div>
        <div className="sec" id="c-charts">
          <div className="hd">Charts</div>
          <div className="grid2e">
            <div className="card up">
              <div className="ttl">Completed per day <small>this billing period · click a bar for those orders</small></div>
              <Bars labels={days.length ? days.map(shortDate) : ["–"]} series={[{ n: "Completed", c: color, v: days.length ? days.map((x) => perDay.get(x) ?? 0) : [0] }]} onPick={days.length ? pickDay : undefined} />
            </div>
            <div className="card up">
              <div className="ttl">What they completed <small>by type of order</small></div>
              <div style={{ display: "grid", gridTemplateColumns: "230px 1fr", gap: 14, alignItems: "center" }}>
                <Pie parts={mix} />
                <div>{mix.map((m) => (
                  <div key={m.n} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid rgba(var(--w),.07)" }}>
                    <span><i style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: m.c, marginRight: 8 }} />{m.n}</span><b>{m.v}</b>
                  </div>
                ))}</div>
              </div>
            </div>
          </div>
          <div className="card up" style={{ marginTop: 16 }}>
            <div className="ttl">Open orders by status <small>{mine.length} open · click a slice for those orders</small></div>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(260px, 380px) 1fr", gap: 28, alignItems: "center" }}>
              <Pie parts={statusParts} onPick={pickStatus} max={380} />
              <div>{statusParts.length ? statusParts.map((m) => (
                <button key={m.n} type="button" className="lgrow lgbig" onClick={() => pickStatus(m.n)} title="Show these orders in the open orders list">
                  <span><i style={{ display: "inline-block", width: 12, height: 12, borderRadius: "50%", background: m.c, marginRight: 10 }} />{m.n}</span><b>{m.v} <small>({Math.round((100 * m.v) / Math.max(mine.length, 1))}%)</small></b>
                </button>
              )) : <div className="muted">Nothing open right now. 🎉</div>}</div>
            </div>
          </div>
          <div className="grid2e" style={{ marginTop: 16 }}>
            <div className="card up">
              <div className="ttl">Open orders by stage <small>where their work sits now</small></div>
              <Bars labels={STAGES.map((s) => s.n)} series={[{ n: "Open orders", c: "#3FCBE2", v: STAGES.map((s) => work?.[s.key] ?? 0) }]} />
            </div>
            <div className="card up">
              <div className="ttl">Last four billing periods <small>orders completed{history ? " · click a bar for that period's orders" : ""}</small></div>
              <Bars labels={["4 months back", "3 months back", "2 months back", "1 month back", "This period"]} series={[{ n: "Completed", c: color, v: [4, 3, 2, 1, 0].map((n) => BACK_COUNT[n]) }]} onPick={history ? (i) => pickPeriod(4 - i) : undefined} />
              <Legend items={[{ n: "Completed", c: color }]} />
            </div>
          </div>
        </div>
        <div className="sec alt">
          <div className="hd" id="cel-open">Open orders{flt !== "all" ? ` · ${statusPick ?? FILTERS[flt]}` : ""} · {open.length}</div>
          <div className="tools">
            {Object.entries(FILTERS).filter(([k]) => k !== "nocel").map(([k, l]) => <button key={k} type="button" className={`pill ${flt === k ? "on" : ""}`} onClick={() => setFlt(k)}>{l}<span className="cnt">{mine.filter((r) => matches(r, k)).length}</span></button>)}
            {statusPick ? <button type="button" className="pill on" onClick={() => setFlt("all")} title="Clear this status">Status: {statusPick} ✕</button> : null}
          </div>
          <div className="muted" style={{ margin: "0 0 10px" }}>Showing <b>{open.length}</b> of {mine.length} open order{mine.length === 1 ? "" : "s"}</div>
          <div data-xl>
          <div className="xrow"><ExportBtn name="Open orders" /></div>
          <div className="card scroll">
            <table>
              <thead><tr>{["Order", "SOF", "Order subject", "Unit", "Stage", "Days in stage", "Target month", "Status"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
              <tbody>
                {view.map((r) => {
                  const lim = r.stage_limit || 0, dd = r.days_in_stage || 0, p = lim ? Math.min(100, (100 * dd) / lim) : 0, c = dd > lim ? "#FF5C5C" : p > 80 ? "#F5C451" : "#47CD9B";
                  return (
                    <tr key={r.order_ref}>
                      <td><RefLink url={r.url}>{r.order_ref}</RefLink></td><td>{r.sof}</td><td style={{ whiteSpace: "normal", minWidth: 380 }}>{r.subject}</td><td><UnitChip unit={r.unit} /></td><td>{r.stage}</td>
                      <td><div className="cb"><div className="tk"><i style={{ width: `${p}%`, background: c }} /></div>{Math.round(dd)} / {lim}</div></td>
                      <td>{r.target_month || "–"}</td>
                      <td><Badge tone={statusTone(r.status)}>{r.status}</Badge>{r.high_priority ? <> <Badge tone="r">High priority</Badge></> : null}</td>
                    </tr>
                  );
                })}
                {!view.length ? <tr><td colSpan={8} style={{ textAlign: "center", padding: 26 }}>Nothing here. 🎉</td></tr> : null}
              </tbody>
            </table>
          </div>
          </div>
          {open.length > 100 && !showAll ? <div className="tools" style={{ marginTop: 12 }}><button type="button" className="pill" onClick={() => setShowAll(true)}>Show all {open.length} orders</button></div> : null}
          <Dl id="cel-done" title={back > 0 ? `Completed ${BACK_NAME(back)}${periodLabel ? ` (${periodLabel})` : ""}` : day ? `Completed on ${shortDate(day)}` : "Completed this period"} count={shown(doneShown.length, doneShown.length)} open openSignal={doneSignal}>
            {history ? (
              <div className="tools">
                {[0, 1, 2, 3, 4].map((n) => <button key={n} type="button" className={`pill ${back === n ? "on" : ""}`} onClick={() => { setBack(n); setDay(null); }}>{n === 0 ? "This period" : BACK_NAME(n)}<span className="cnt">{BACK_COUNT[n]}</span></button>)}
              </div>
            ) : null}
            {back === 0 && day ? <div className="tools"><button type="button" className="pill on" onClick={() => setDay(null)}>Showing {shortDate(day)} only · show the whole period ✕</button></div> : null}
            <Tbl
              head={["Completed on", "Order", "SOF", "Unit", "Type", "Order subject"]}
              rows={doneShown.map((r) => [shortDate(r.completed_on), <RefLink key="o" url={r.url}>{r.order_ref}</RefLink>, r.sof, <UnitChip key="u" unit={r.unit} />, r.annuity_type, r.subject])}
            />
          </Dl>
        </div>
        <AiSection id="cel-ai" options={[
          { key: "sum", label: "Write AI Summary", hint: "Where to focus, gaps to close, coaching and opportunities", icon: <Sparkles size={17} />, onPick: () => setGia((g) => ({ ...g, summary: new Date() })) },
          { key: "list", label: "Task list", hint: "Today's tasks, most urgent first. Export to Excel or print", icon: <ClipboardList size={17} />, onPick: () => { setGia((g) => ({ ...g, list: new Date() })); goTo("cel-checklist"); } },
        ]}>
          {gia.summary ? (
            <>
              <GiaStamp when={gia.summary} />
              <div className="card up">
                <div className="rp-ai-grid">
                  {celSummary(c).map((i) => <div key={i.h} className="rp-ai-item"><h4 style={{ color: i.color }}>{i.h}</h4>{i.lines.map((l, k) => <p key={k}>{l}</p>)}</div>)}
                </div>
                <div className="tools" style={{ marginTop: 14 }}><button type="button" className="pill" onClick={() => setGia((g) => ({ ...g, summary: null }))}>Hide summary</button><span className="muted">Built from {me.cel.split(" ")[0]}&apos;s own numbers only, only when asked. Suggestions to discuss, not a review. Only {me.cel.split(" ")[0]}, their manager and admins see this page.</span></div>
              </div>
            </>
          ) : null}
          {gia.list ? <DailyChecklist id="cel-checklist" title={`Task list · ${me.cel}`} when={gia.list} source="open orders" items={celChecklist(c)} file={`Task list - ${me.cel} - ${isoDay(new Date())}.xlsx`} onClose={() => setGia((g) => ({ ...g, list: null }))} /> : null}
          {!gia.summary && !gia.list ? <p className="muted">No AI assistance requested yet. Use Ask GIA above to write a Globe Intelligent Agent summary or a suggested task list for today.</p> : null}
        </AiSection>
      </DivisionShell>
    </div>
  );
}

export function CelPage({ name }: { name: string }) {
  const { data, isLoading, isError, error } = useCel(name);
  if (isLoading) return <Loader />;
  const status = (error as { response?: { status?: number; data?: { message?: string } } } | null)?.response;
  if (isError || !data) {
    const msg = status?.status === 403 ? status.data?.message || "You can only open your own CEL page, or the pages of people who report to you."
      : status?.status === 404 ? "We could not find that CEL in this billing period." : "The CEL figures could not be loaded right now.";
    return <div className="space-y-2 py-10 text-center"><p className="text-lg font-semibold">{msg}</p><Link to="/performance/operations" className="text-sm underline">Back to Operations</Link></div>;
  }
  return <Portfolio c={data} />;
}
