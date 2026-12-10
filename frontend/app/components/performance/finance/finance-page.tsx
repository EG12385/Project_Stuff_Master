import { memo, useMemo, useState } from "react";
import { Link } from "react-router";
import { Sparkles } from "lucide-react";
import { DivisionShell, ago } from "../division-shell";
import { AiSection, GiaSummary } from "../ai-section";
import { DivisionError } from "../division-error";
import { Podium, Race, type RaceItem } from "../people";
import { Bars, Legend, Pie } from "../operations/charts";
import { Badge, Dl, Kpi, Kpis, Note, Tbl, shown } from "../operations/ui";
import { BAND_COLOR, BAND_ORDER, HEALTH_COLOR, RefLink, RegisterTable, TicketKpis, bandsInOrder, healthOf } from "../tickets/ticket-parts";
import { Loader } from "@/components/loader";
import { useFinance } from "@/hooks/use-finance";
import { DIVISION_COLOR } from "@/lib/divisions";
import { financeSummary } from "@/lib/finance-gia";
import { colorFor, initials, placeName, placeText, rand } from "@/lib/operations";
import { Cancellations } from "./cancellations";
import { orderItems, ticketItems } from "../track-search";
import { FINANCE_PERIODS, type FinanceData, type TicketRow } from "@/lib/finance";

// The Finance division page on live Metabase data, in the standard division layout. Informative sections first, then the extras:
// Overview (billing figures, the ten ticket tiles that follow the chosen queue group, ageing), Queues, Billing, Escalations
// (every open ticket, highest risk first), then Race, Staff and AI last (the same last three on every division page).
const NAV: [string, string][] = [["s-overview", "📊 Overview"], ["s-queues", "🗂 Queues"], ["s-billing", "🧾 Billing"], ["s-cancellations", "🚫 Cancellations"], ["s-escalations", "🚨 Escalations"], ["s-race", "🏆 Race"], ["s-staff", "👤 Staff"]];
const MAX_ROWS = 300;
const PERIODS = FINANCE_PERIODS;
const ALL = "all";

function Overview({ d, queue, setQueue }: { d: FinanceData; queue: string; setQueue: (q: string) => void }) {
  const b = d.billing.all, t = d.tickets;
  const group = t.groups.find((g) => g.group === queue);
  const scope = group ? { ...group, periodLabel: t.tiles.periodLabel } : t.tiles;
  const bands = group ? group.bands : t.bands;
  const scopeName = group ? group.group : "All queues";
  const rows = [{ name: "All queues", ...t.tiles }, ...t.groups.map((g) => ({ name: g.group, ...g, periodLabel: t.tiles.periodLabel }))];
  // Every band is listed, also the ones with nothing in them, so a quiet band reads as 0 and not as missing.
  const ageing = BAND_ORDER.map((n) => ({ n, c: bandsInOrder(bands).find((x) => x.n === n)?.c ?? "#8A94A6", v: bands[n] ?? 0 }));
  const other = bandsInOrder(bands).filter((x) => !(BAND_ORDER as readonly string[]).includes(x.n));
  const total = Math.max(1, ageing.reduce((n, x) => n + x.v, 0) + other.reduce((n, x) => n + x.v, 0));
  // The same tickets by how many working days since anyone acted, split by the band they fall in.
  const mine = d.tickets.register.rows.filter((r) => !group || (r.queue_group ?? "Other") === group.group);
  const waits = mine.map((r) => Number(r.wd_since_progress)).filter((n) => Number.isFinite(n));
  const WAIT = [["0 days", 0, 0], ["1 day", 1, 1], ["2 days", 2, 2], ["3 days", 3, 3], ["4 days", 4, 4], ["5 days", 5, 5], ["6 to 9 days", 6, 9], ["10+ days", 10, 9999]] as const;
  const inWait = (r: TicketRow, lo: number, hi: number) => { const n = Number(r.wd_since_progress); return Number.isFinite(n) && n >= lo && n <= hi; };
  const avgWait = waits.length ? waits.reduce((a, b) => a + b, 0) / waits.length : 0;
  return (
    <section id="s-overview">
      {b ? (
        <Kpis>
          <Kpi value={b.billed ?? 0} label="Orders billed" sub={d.period} tone="good" />
          <Kpi value={b.to_be_billed ?? 0} label="Orders to be billed" />
          <Kpi value={b.to_bill_over_10_days ?? 0} label="To bill over 10 days" tone={(b.to_bill_over_10_days ?? 0) > 0 ? "bad" : "good"} />
          <Kpi value={d.billing.abRemovals.total} label="AB removals outstanding" tone={d.billing.abRemovals.total > 0 ? "bad" : "good"} />
        </Kpis>
      ) : null}
      <div className="sec">
        <div className="hd">Tickets · {scopeName}</div>
        <TicketKpis tiles t={scope} />
        <div className="hd" style={{ marginTop: 26 }}>By Queue Group</div>
        <Tbl
          head={["Queue group", "Open", "New in period", "Closed in period", "Red", "Amber", "Green", "Grey", "With ICTGlobe", "Waiting on others", "Stagnant", "Overdue promises", "Management"]}
          onRow={(i) => setQueue(i === 0 ? ALL : t.groups[i - 1].group)}
          active={group ? t.groups.indexOf(group) + 1 : 0}
          rows={rows.map((g) => [<b key="n">{g.name}</b>, g.open, g.newIn ?? "–", g.closed ?? "–", <Badge key="r" tone={g.red > 0 ? "r" : "n"}>{g.red}</Badge>, <Badge key="a" tone={g.amber > 0 ? "a" : "n"}>{g.amber}</Badge>, g.green, g.grey, g.withUs, g.withThem, g.stagnant, g.overdue, g.mgmt])}
        />
        <div className="hint">*Click a row to switch the tiles above.</div>
        <div className="grid2e" style={{ marginTop: 18 }}>
          <div className="card up">
            <div className="ttl">Ageing since last action <small>{scopeName}</small></div>
            {mine.length ? <>
              <Bars labels={WAIT.map((w) => w[0])} stacked unit=" tickets" h={230} series={[...ageing, ...other].filter((a) => a.v > 0).map((a) => ({ n: a.n, c: a.c, v: WAIT.map(([, lo, hi]) => mine.filter((r) => r.age_band === a.n && inWait(r, lo, hi)).length) }))} />
              <Legend items={[...ageing, ...other].map((a) => ({ n: a.n, c: a.c }))} />
            </> : <Note>No open tickets.</Note>}
          </div>
          <div className="card up">
            <div className="ttl">Ageing detail <small>{scopeName} · {scope.open} open</small></div>
            {ageing.map((x) => (
              <div key={x.n} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid rgba(var(--w),.07)" }}>
                <span><i style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: x.c, marginRight: 8 }} />{x.n}</span><span><b>{x.v}</b> <span className="muted">({Math.round((100 * x.v) / total)}%)</span></span>
              </div>
            ))}
            {other.map((x) => (
              <div key={x.n} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid rgba(var(--w),.07)" }}>
                <span><i style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: x.c, marginRight: 8 }} />{x.n}</span><span><b>{x.v}</b> <span className="muted">({Math.round((100 * x.v) / total)}%)</span></span>
              </div>
            ))}
            <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0" }}><span>Longest wait</span><span><b>{waits.length ? Math.max(...waits) : 0}</b> <span className="muted">working days</span></span></div>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0" }}><span>Average wait</span><span><b>{avgWait.toFixed(1)}</b> <span className="muted">working days</span></span></div>
            <div className="hint">How long since anyone last acted on the ticket, in working days. The chart splits the same tickets by the wait and the band they fall in.</div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Queues({ d }: { d: FinanceData }) {
  const t = d.tickets;
  const bands = bandsInOrder(t.bands);
  const colors = { Red: HEALTH_COLOR.r, Amber: HEALTH_COLOR.a, Green: HEALTH_COLOR.g, Grey: HEALTH_COLOR.n };
  return (
    <section id="s-queues">
      <div className="sec alt">
        <div className="hd">Queues</div>
        <div className="grid2e">
          <div className="card up">
            <div className="ttl">Open tickets by queue <small>by health</small></div>
            {t.groups.length ? <>
              <Bars labels={t.groups.map((g) => g.group)} stacked unit="" series={(Object.keys(colors) as (keyof typeof colors)[]).map((k) => ({ n: k, c: colors[k], v: t.groups.map((g) => g[k.toLowerCase() as "red" | "amber" | "green" | "grey"]) }))} />
              <Legend items={(Object.keys(colors) as (keyof typeof colors)[]).map((k) => ({ n: k, c: colors[k] }))} />
            </> : <Note>No open tickets.</Note>}
          </div>
          <div className="card up">
            <div className="ttl">Open tickets by time since progress <small>{t.register.total} tickets</small></div>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(180px, 260px) 1fr", gap: 20, alignItems: "center" }}>
              <Pie parts={bands} />
              <div>{bands.length ? [...BAND_ORDER.map((n) => ({ n, c: BAND_COLOR[n], v: t.bands[n] ?? 0 })), ...bands.filter((m) => !(BAND_ORDER as readonly string[]).includes(m.n))].map((m) => (
                <div key={m.n} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid rgba(var(--w),.07)" }}>
                  <span><i style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: m.c, marginRight: 8 }} />{m.n}</span><b>{m.v}</b>
                </div>
              )) : <div className="muted">No open tickets.</div>}</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function TeamPills({ d, team, setTeam, pool = d.staff }: { d: FinanceData; team: string; setTeam: (t: string) => void; pool?: FinanceData["staff"] }) {
  return (
    <div className="tools">
      <span className="muted">Team</span>
      {["all", ...d.teams.filter((t) => pool.some((s) => s.team === t))].map((t) => (
        <button key={t} type="button" className={`pill ${team === t ? "on" : ""}`} onClick={() => setTeam(t)}>{t === "all" ? "All teams" : t}<span className="cnt">{t === "all" ? pool.length : pool.filter((s) => s.team === t).length}</span></button>
      ))}
    </div>
  );
}

// The race: who closed the most tickets this period (one race, filtered by team).
function RaceSection({ d, team, setTeam }: { d: FinanceData; team: string; setTeam: (t: string) => void }) {
  const pool = d.staff.filter((s) => s.inRace !== false); // not everyone is in the race: some do not work the tickets themselves
  const list = pool.filter((s) => team === "all" || s.team === team);
  const items: RaceItem[] = list.map((s) => ({
    name: s.name, value: s.closedPeriod, valueText: `${s.closedPeriod} closed`, endText: `${s.closedPeriod}`,
    sub: `${s.team} · ${s.open} open${s.red ? ` · ${s.red} red` : ""}`,
    tip: [s.name, `${s.team}`, `${s.closedPeriod} closed this period · ${s.closedToday} today`, `${s.open} open · ${s.red} red · ${s.amber} amber`],
  }));
  return (
    <section id="s-race">
      <div className="sec">
        <div className="hd">The race · tickets closed this period</div>
        <TeamPills d={d} team={team} setTeam={setTeam} pool={pool} />
        {list.length ? (
          <>
            <Podium items={items} title="Most tickets closed" />
            <Race items={items} title="Tickets closed this period" />
            <Dl title="Staff table" count={`${list.length} staff`} open>
              <Tbl
                head={["Staff", "Team", "Closed (period)", "Closed today", "Closed last period", "Avg days to close", "Open", "Red", "Amber", "Stagnant", "Overdue promises", "No next action"]}
                rows={list.map((s) => [<b key="n">{s.name}</b>, s.team, s.closedPeriod, s.closedToday, s.closedLast, s.avgDaysToClose ?? "–", s.open, <Badge key="r" tone={s.red > 0 ? "r" : "n"}>{s.red}</Badge>, <Badge key="a" tone={s.amber > 0 ? "a" : "n"}>{s.amber}</Badge>, s.stagnant, s.overdue, s.noNext])}
              />
            </Dl>
          </>
        ) : <Note>No staff to show for this team yet.</Note>}
      </div>
    </section>
  );
}

// The Finance Portfolio: one card per staff member with their role (team) and a summary of the tickets they hold.
function Portfolio({ d, team, setTeam }: { d: FinanceData; team: string; setTeam: (t: string) => void }) {
  const list = d.staff.filter((s) => team === "all" || s.team === team);
  return (
    <section id="s-staff">
      <div className="sec alt">
        <div className="hd">Finance Portfolio · {d.staff.length} team members</div>
        <TeamPills d={d} team={team} setTeam={setTeam} />
        {list.length ? (
          <div className="cels">
            {list.map((s, i) => {
              const tot = Math.max(1, s.open);
              return (
                <div className="cc up" key={s.name} style={{ animationDelay: `${i * 0.05}s` }}>
                  <div className="cc-h">
                    <span className="avl" style={{ background: colorFor(s.name) }}>{initials(s.name)}</span>
                    <div><div className="cc-n">{s.name}</div><div className="cc-u">{s.team}</div></div>
                    <span className="cc-rk">{s.open} open</span>
                  </div>
                  <div className="cc-st"><span className={s.red > 0 ? "r" : ""}><b>{s.red}</b>red</span><span><b>{s.amber}</b>amber</span><span className="g"><b>{s.green}</b>green</span><span><b>{s.grey}</b>grey</span></div>
                  <div className="cc-hl">
                    <div className="ln"><b>Ball:</b><span>{s.withUs} with ICTGlobe · {s.withThem} waiting on others</span></div>
                    <div className="ln"><b>Watch:</b><span>{s.stagnant} stagnant · {s.overdue} overdue promises · {s.mgmt} with management · {s.noNext} no next action</span></div>
                    <div className="ln"><b>Closed:</b><span>{s.closedPeriod} this period · {s.closedToday} today</span></div>
                    <div className="bar7" title="Open tickets by health" style={{ display: "flex" }}>
                      <i style={{ width: `${(100 * s.red) / tot}%`, background: HEALTH_COLOR.r }} /><i style={{ width: `${(100 * s.amber) / tot}%`, background: HEALTH_COLOR.a }} /><i style={{ width: `${(100 * s.green) / tot}%`, background: HEALTH_COLOR.g }} /><i style={{ width: `${(100 * s.grey) / tot}%`, background: HEALTH_COLOR.n }} />
                    </div>
                  </div>
                  {d.viewableStaff?.some((n) => n.toLowerCase() === s.name.toLowerCase()) ? <Link className="cc-btn" to={`/performance/finance/rep/${encodeURIComponent(s.name)}`} style={{ textDecoration: "none" }}>📂 View staff page</Link> : null}
                </div>
              );
            })}
          </div>
        ) : <Note>No staff to show for this team yet.</Note>}
      </div>
    </section>
  );
}

const PIPE_PILLS: [string, string][] = [["all", "All pipelines"], ["Order Billing", "Order Billing"], ["Order Invoicing", "Order Invoicing"], ["Amend Monthly", "AB removals"]];

// Billing control: orders waiting on Finance in Aluxium (one row per pipeline, then the orders), then the billing lists.
// Every order reference opens its Aluxium record in a new tab.
function Billing({ d }: { d: FinanceData }) {
  const b = d.billing;
  const [pipe, setPipe] = useState("all");
  const orders = useMemo(() => b.orders.rows.filter((r) => pipe === "all" || r.stage === pipe), [b.orders.rows, pipe]);
  return (
    <section id="s-billing">
      <div className="sec">
        <div className="hd">Billing control: orders waiting on Finance in Aluxium <small className="muted">also shown on the Operations page</small></div>
        <Tbl
          head={["Pipeline", "Orders", "Red", "Amber", "No task / unassigned", "Carried over", "MRC", "Oldest (wd)"]}
          rows={b.control.map((c) => [<b key="n">{c.pipeline}</b>, c.orders, <Badge key="r" tone={c.red > 0 ? "r" : "n"}>{c.red}</Badge>, <Badge key="a" tone={c.amber > 0 ? "a" : "n"}>{c.amber}</Badge>, <Badge key="t" tone={c.noTask > 0 ? "r" : "n"}>{c.noTask}</Badge>, c.carried, rand(c.mrc), c.oldest])}
          empty="No orders are waiting on Finance. 🎉"
        />
        <Dl title="Orders waiting on Finance" count={shown(Math.min(orders.length, MAX_ROWS), orders.length)} open>
          <div className="tools">
            <span className="muted">Pipeline</span>
            {PIPE_PILLS.map(([k, l]) => <button key={k} type="button" className={`pill ${pipe === k ? "on" : ""}`} onClick={() => setPipe(k)}>{l}</button>)}
          </div>
          <Tbl
            head={["Order", "Customer", "Pipeline", "Unit", "Health", "Why", "Days in stage", "In stage since", "Assignee", "Salesperson", "Task", "MRC", "NRC", "Expected closing", "Carried over", "Last note", "Next action", "Owner"]}
            rows={orders.slice(0, MAX_ROWS).map((r) => {
              const h = healthOf({ ticket: "", health_code: r.health_code, health: r.health });
              return [<RefLink key="o" url={r.url}>OR#{r.order_id}</RefLink>, r.customer ?? "", r.stage === "Amend Monthly" ? "AB removal" : r.stage ?? "", placeName(r.unit), <Badge key="h" tone={h}>{r.health ?? ""}</Badge>, <TextCell key="w" v={placeText(r.why)} />, r.wd_in_stage ?? "", r.in_stage_since ?? "", r.assignee || <span key="u" className="muted">Unassigned</span>, r.salesperson ?? "", r.task_status ?? "", rand(r.mrc), rand(r.nrc), r.expected_closing ?? "", r.carry ? "Yes" : "", <TextCell key="l" v={r.last_note} />, <TextCell key="x" v={r.next_action} />, r.owner_name ?? ""];
            })}
            empty="No orders match."
          />
        </Dl>
        {b.units.length ? (
          <Dl title="Billing by business unit" count={b.all?.period ?? d.period}>
            <Tbl head={["Business unit", "Billed", "To be billed", "To bill over 10 days"]} rows={b.units.map((u) => [<b key="n">{placeName(u.unit)}</b>, u.billed ?? 0, u.to_be_billed ?? 0, <Badge key="o" tone={(u.to_bill_over_10_days ?? 0) > 0 ? "r" : "n"}>{u.to_bill_over_10_days ?? 0}</Badge>])} />
          </Dl>
        ) : null}
        <Dl title="Orders to be billed" count={shown(Math.min(b.toBill.rows.length, MAX_ROWS), b.toBill.total)}>
          <div className="muted" style={{ marginBottom: 8 }}>{Object.entries(b.toBill.bands).map(([k, v]) => `${k}: ${v}`).join(" · ")}</div>
          <Tbl
            head={["Order", "SOF", "Unit", "FA", "Completed", "Age (days)", "Age band", "MRC", "NRC", "Type"]}
            rows={b.toBill.rows.slice(0, MAX_ROWS).map((r) => [<RefLink key="o" url={r.url}>{r.order_ref}</RefLink>, r.sof ?? "", placeName(r.unit), r.fa ?? "", r.completed_on ?? "", r.age_days ?? "", <Badge key="b" tone={(r.age_days ?? 0) > 10 ? "r" : (r.age_days ?? 0) > 5 ? "a" : "g"}>{r.age_bucket ?? ""}</Badge>, rand(r.mrc), rand(r.nrc), r.annuity_type ?? ""])}
            empty="Nothing waiting to be billed. 🎉"
          />
        </Dl>
      </div>
    </section>
  );
}

const TextCell = ({ v }: { v?: string | null }) => (v ? <span title={v} style={{ display: "inline-block", maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis", verticalAlign: "bottom" }}>{v}</span> : null);

// Escalations: every open ticket, highest risk first (the Appsmith "Engagement register"). Filters on top; the Export workbook button
// downloads whichever columns are showing.
function Escalations({ d, teamOf }: { d: FinanceData; teamOf: (n: string) => string | undefined }) {
  const [health, setHealth] = useState("all");
  const [queue, setQueue] = useState("all");
  const [team, setTeam] = useState("all");
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  const rows = useMemo(() => d.tickets.register.rows.filter((r) =>
    (health === "all" || healthOf(r) === health) && (queue === "all" || r.queue_group === queue) && (team === "all" || teamOf(r.rep ?? "Unassigned") === team)
    && (!q || `${r.ticket} ${r.subject} ${r.reseller} ${r.rep}`.toLowerCase().includes(q.toLowerCase()))), [d, health, queue, team, q, teamOf]);
  return (
    <section id="s-escalations">
      <div className="sec alt">
        <div className="hd">Escalations: open tickets, highest risk first</div>
        <div className="tools">
          <span className="muted">Health</span>
          {[["all", "All"], ["r", "Red"], ["a", "Amber"], ["g", "Green"], ["n", "Grey"]].map(([k, l]) => <button key={k} type="button" className={`pill ${health === k ? "on" : ""}`} onClick={() => setHealth(k)}>{l}</button>)}
          <span className="muted">Queue</span>
          {["all", ...d.tickets.groups.map((g) => g.group)].map((g) => <button key={g} type="button" className={`pill ${queue === g ? "on" : ""}`} onClick={() => setQueue(g)}>{g === "all" ? "All queues" : g}</button>)}
          <span className="muted">Team</span>
          {["all", ...d.teams].map((t) => <button key={t} type="button" className={`pill ${team === t ? "on" : ""}`} onClick={() => setTeam(t)}>{t === "all" ? "All teams" : t}</button>)}
        </div>
        <div className="tools">
          <input className="pill" placeholder="Search ticket, subject, reseller or staff" value={q} onChange={(e) => setQ(e.target.value)} style={{ minWidth: 280 }} />
          <span className="muted">Columns</span>
          <button type="button" className={`pill ${!all ? "on" : ""}`} onClick={() => setAll(false)}>Key columns</button>
          <button type="button" className={`pill ${all ? "on" : ""}`} onClick={() => setAll(true)}>All columns</button>
        </div>
        <Dl title="Open tickets" count={shown(Math.min(rows.length, MAX_ROWS), rows.length)} open>
          <RegisterTable rows={rows.slice(0, MAX_ROWS)} teamOf={teamOf} all={all} />
        </Dl>
      </div>
    </section>
  );
}

const MOverview = memo(Overview), MQueues = memo(Queues), MRace = memo(RaceSection), MPortfolio = memo(Portfolio), MBilling = memo(Billing), MCancel = memo(Cancellations), MEsc = memo(Escalations);

export function FinancePage() {
  const [periodLabel, setPeriodLabel] = useState("Last 7 days");
  const code = PERIODS.find(([l]) => l === periodLabel)?.[1] ?? "7d";
  const { data, isLoading, isError, error } = useFinance(code);
  const [summary, setSummary] = useState<Date | null>(null);
  const [team, setTeam] = useState("all");
  const [queue, setQueue] = useState(ALL);
  const nav = useMemo<[string, string][]>(() => (data?.canSummarise ? [...NAV, ["s-ai", "🤖 AI"]] : NAV), [data?.canSummarise]);
  const teamOf = useMemo(() => { const m = new Map((data?.staff ?? []).map((s) => [s.name.toLowerCase(), s.team])); return (n: string) => m.get(n.toLowerCase()); }, [data?.staff]);
  const searchItems = useMemo(() => !data ? [] : [
    ...ticketItems(data.tickets.register.rows, "Open ticket"),
    ...orderItems(data.billing.orders.rows, "Order in billing"),
    ...orderItems(data.billing.toBill.rows, "To bill"),
    ...orderItems(data.billing.cancellations.rows, "Cancellation / AB"),
  ], [data]);
  if (isLoading) return <Loader />;
  if (isError || !data) return <DivisionError error={error} what="Finance" />;
  return (
    <DivisionShell
      badge="Finance" period={data.period} periodLabel="Billing period" demo={data.demo} live={data.live} updated={ago(data.updatedAt)} nav={nav}
      accent={DIVISION_COLOR.finance} canExport={data.canExport} search={{ items: searchItems, placeholder: "Find a ticket or order…" }}
      periodPicker={{ options: PERIODS.map(([l]) => l), value: periodLabel, onChange: setPeriodLabel }}
      notes={<>
        {data.stale ? <span className="muted">Showing the last answer while the figures refresh</span> : null}
        {data.missing ? <span className="muted" style={{ color: "var(--pk-bad)" }}>{data.missing} question{data.missing === 1 ? "" : "s"} could not be loaded</span> : null}
      </>}
    >
      <MOverview d={data} queue={queue} setQueue={setQueue} />
      <MQueues d={data} />
      <MBilling d={data} />
      <MCancel d={data} />
      <MEsc d={data} teamOf={teamOf} />
      <MRace d={data} team={team} setTeam={setTeam} />
      <MPortfolio d={data} team={team} setTeam={setTeam} />
      {data.canSummarise ? (
        <AiSection id="s-ai" options={[{ key: "sum", label: "Write AI Summary", hint: "Where to focus, gaps to close, coaching and opportunities for the team", icon: <Sparkles size={17} />, onPick: () => setSummary(new Date()) }]}>
          {summary ? <GiaSummary when={summary} sections={financeSummary(data)} note="Built from this page's numbers only, only when asked. Suggestions to discuss, not a review. Only managers and admins can ask for this." onHide={() => setSummary(null)} /> : <p className="muted">No AI assistance requested yet. Use Ask GIA above to write a summary.</p>}
        </AiSection>
      ) : null}
    </DivisionShell>
  );
}
