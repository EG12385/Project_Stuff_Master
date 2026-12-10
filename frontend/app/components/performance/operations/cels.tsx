import { useState } from "react";
import { Link } from "react-router";
import { Bars, Legend, Lines, Pie } from "./charts";
import { Podium, Race, type RaceItem } from "../people";
import { Badge, Dl, ExportBtn, Kpi, Kpis, Note, Person, Tbl, UnitChip, shown, RefLink } from "./ui";
import { UNITS, colorFor, initials, shortDate, sum, type OperationsData } from "@/lib/operations";

// The CEL (customer experience lead) parts of the Operations page: the race, the CEL portfolio cards, and the CEL statistics.
// CELs work across every entity, so none of this follows the unit filter. Names and figures show to everyone who can open Operations.

// "No CEL assigned" / "Unassigned" is a bucket for orders nobody owns, not a person, so it is not ranked or given a card.
const isPerson = (name: unknown) => !/^(no cel|unassigned)/i.test(String(name ?? "").trim());
const byCompleted = (d: OperationsData) => d.cels.standings.filter((c) => isPerson(c.cel)).sort((a, b) => b.completed - a.completed || a.cel.localeCompare(b.cel));
const first = (name: string) => String(name).split(" ")[0];

// The orders a CEL completed this period, as hover lines: "OR#123 · customer subject", the first few and a count of the rest.
const TIP_ORDERS = 10;
// The subject starts with the order number (and sometimes a flag), so those are dropped from the hover line.
const tipSubject = (r: any) => String(r.subject ?? "").replace(/🚩[^🚩]*🚩/g, "").replace(String(r.order_ref), "").replace(/^[\s\-–:]+/, "").slice(0, 36);
const ordersTip = (rows: any[]) => [...rows.slice(0, TIP_ORDERS).map((r) => `${r.order_ref} · ${tipSubject(r)}`), ...(rows.length > TIP_ORDERS ? [`and ${rows.length - TIP_ORDERS} more`] : [])];
const sameName = (a: unknown, b: unknown) => String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();

export function Team({ d }: { d: OperationsData }) {
  const list = byCompleted(d);
  if (!list.length) return <section id="s-team"><div className="sec"><Note>The CEL figures are not available right now.</Note></div></section>;
  const t = d.cels.team, mvp = d.cels.mvp[0];
  const tot = sum(list.map((c) => c.completed)) || 1;
  const items: RaceItem[] = list.map((c) => ({
    name: c.cel, value: c.completed, valueText: `${c.completed} orders`, marker: c.on_pace_for, markerTip: `${c.cel} is on pace for ${c.on_pace_for} by period end`,
    sub: c.streak >= 3 ? `🔥 ${c.streak} day streak` : `${c.today} today`,
    tip: [`${c.cel}`, `${c.completed} completed · ${Math.round((100 * c.completed) / tot)}% of the team`, ...ordersTip(d.cels.completed.rows.filter((r) => sameName(r.cel, c.cel)))],
  }));
  const streak = [...list].sort((a, b) => b.streak - a.streak)[0];
  const closer = [...list].sort((a, b) => b.today - a.today)[0];
  const spot = (bg: string, ic: string, l1: string, l2: string, l3: string) => (
    <div className="sp up"><div className="ic" style={{ background: bg }}>{ic}</div><div><div className="l1">{l1}</div><div className="l2">{l2}</div><div className="l3">{l3}</div></div></div>
  );
  return (
    <section id="s-team">
      <div className="sec">
        <Podium items={items} />
        <Race items={items} />
        <div className="hd">Spotlights</div>
        <div className="spots">
          {spot("rgba(245,196,81,.2)", "🏆", "In the lead", t?.leader ?? list[0].cel, t ? `${t.leader_completed} orders · ${t.lead_by} ahead of ${t.runner_up}` : `${list[0].completed} orders`)}
          {spot("rgba(255,120,80,.2)", "🔥", "Longest streak", streak.cel, `${streak.streak} working day${streak.streak === 1 ? "" : "s"} in a row`)}
          {spot("rgba(165,140,255,.2)", "⭐", "Weekly MVP", mvp?.mvp ?? "–", mvp ? `${mvp.orders} orders · ${mvp.dates}` : "Most orders this week")}
          {spot("rgba(71,205,155,.2)", "🎯", "Closer of the day", closer.today > 0 ? closer.cel : "–", closer.today > 0 ? `${closer.today} completed today` : "Nothing completed yet today")}
        </div>
      </div>
    </section>
  );
}

export function Portfolios({ d }: { d: OperationsData }) {
  const list = byCompleted(d);
  const oldest = (name: string) => d.orders.register.rows.filter((r) => r.cel === name).sort((a, b) => (b.days_in_stage || 0) - (a.days_in_stage || 0))[0];
  return (
    <section id="s-cels">
      <div className="sec alt">
        <div className="hd">CEL portfolios · {list.length} team members</div>
        <div className="cels">
          {list.map((c, i) => {
            const mine = oldest(c.cel), pct = Math.min(100, Math.round((100 * c.completed) / Math.max(c.last_month, 1)));
            return (
              <div className="cc up" key={c.cel} style={{ animationDelay: `${i * 0.05}s` }}>
                <div className="cc-h">
                  <span className="avl" style={{ background: colorFor(c.cel) }}>{initials(c.cel)}</span>
                  <div><div className="cc-n">{c.cel}{c.streak >= 3 ? " 🔥" : ""}</div><div className="cc-u">CEL{c.badges ? ` · ${c.badges}` : ""}</div></div>
                  <span className="cc-rk">#{i + 1}</span>
                </div>
                <div className="cc-st"><span className="g"><b>{c.completed}</b>completed</span><span><b>{c.active}</b>active</span><span className="r"><b>{c.overdue}</b>overdue</span><span><b>{c.today}</b>today</span></div>
                <div className="cc-hl">
                  <div className="ln"><b>On pace for:</b><span>{c.on_pace_for} orders (last month {c.last_month})</span></div>
                  <div className="ln"><b>Best of the last four periods:</b><span>{c.best_previous_period} orders</span></div>
                  <div className="ln"><b>Oldest open order:</b><span>{mine ? `${mine.order_ref} · ${Math.round(mine.days_in_stage)} days` : "nothing open"}</span></div>
                  <div className="pr"><span>Of last month&apos;s total</span><b>{pct}%</b></div>
                  <div className="bar7"><i style={{ width: `${pct}%`, background: pct >= 100 ? "#47CD9B" : pct >= 60 ? "#F5C451" : "#FF8A8A" }} /></div>
                </div>
                {d.viewableCels?.some((n) => n.toLowerCase() === String(c.cel).toLowerCase()) ? <Link className="cc-btn" to={`/performance/operations/cel/${encodeURIComponent(c.cel)}`} style={{ textDecoration: "none" }}>📂 View CEL portfolio</Link> : null}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const ANNUITY: { key: string; n: string; c: string }[] = [
  { key: "new_service", n: "New service", c: "#47CD9B" }, { key: "replace_service", n: "Replacement", c: "#3FCBE2" },
  { key: "renewal", n: "Renewal", c: "#F5C451" }, { key: "migration", n: "Migration", c: "#A58CFF" }, { key: "not_captured", n: "Not captured", c: "#94a3b8" },
];
const STAGE_COLS: { key: string; n: string; c: string }[] = [
  { key: "request_check", n: "Request Check", c: "#A58CFF" }, { key: "vetting", n: "Vetting", c: "#F5C451" }, { key: "invoicing", n: "Invoicing", c: "#F477B6" }, { key: "operations", n: "Operations", c: "#3FCBE2" },
];
const LINE_COLORS = ["#F5C451", "#3FCBE2", "#47CD9B", "#F477B6", "#A58CFF"];
const signed = (v: number) => `${v > 0 ? "+" : ""}${v}`;

export function CelStats({ d }: { d: OperationsData }) {
  const list = byCompleted(d), t = d.cels.team;
  if (!list.length || !t) return <section id="s-charts"><div className="sec"><Note>The CEL statistics are not available right now.</Note></div></section>;
  const tot = sum(list.map((c) => c.completed)) || 1;
  const mix = ANNUITY.map((a) => ({ n: a.n, c: a.c, v: sum(d.cels.mix.map((m) => m[a.key])) }));
  const daily = d.cels.daily;
  const top5 = list.slice(0, 5);
  const recap = (name: string) => d.cels.recap.find((r) => r.cel === name);
  const done = d.cels.completed;
  const [day, setDay] = useState<string | null>(null); // one day picked on the "completed per day" chart
  const [doneSignal, setDoneSignal] = useState(0);
  const doneRows = day ? done.rows.filter((r) => String(r.completed_on) === day) : done.rows;
  const pickDay = (i: number) => {
    const iso = daily[i]?.day_iso;
    if (!iso) return;
    setDay(String(iso)); setDoneSignal((x) => x + 1);
    requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById("ops-done")?.scrollIntoView({ behavior: "smooth", block: "start" })));
  };
  return (
    <section id="s-charts">
      <Kpis>
        <Kpi value={t.completed} label="Completed this period" sub="team total" tone="good" />
        <Kpi value={t.today} label="Completed today" sub="expected closing today" tone="good" />
        <Kpi value={t.active} label="Active orders" sub="in the pipeline now" />
        <Kpi value={signed(t.vs_same_day)} label="Vs last month, same day" sub={`${t.last_month_same_day} at this point last month`} />
        <Kpi value={t.on_pace_for} label="On current pace" sub="orders by period end" />
        <Kpi value={t.needed_per_day} label="Needed per day to beat last month" sub={`${t.last_month} last month · ${t.wd_left} working days left`} />
      </Kpis>
      <div className="sec">
        <div className="hd">CEL standings · {list.length} team members</div>
        <div data-xl><div className="xrow"><ExportBtn name="CEL standings" /></div>
        <div className="card scroll">
          <table>
            <thead><tr>{["#", "", "CEL", "Badges", "Completed", "Today", "Streak", "On pace for", "Last month", "Same day last month", "Active", "Overdue", "Share of team"].map((h, i) => <th key={i} style={h === "Same day last month" ? { minWidth: 105 } : undefined}>{h}</th>)}</tr></thead>
            <tbody>
              {list.map((c, i) => (
                <tr key={c.cel}>
                  <td><b>{i + 1}</b></td>
                  <td className={`mv ${/▲|up|\+/.test(c.moved) ? "up" : /▼|down|-/.test(c.moved) ? "dn" : ""}`}>{c.moved || "–"}</td>
                  <td><Person name={c.cel} /></td>
                  <td style={{ whiteSpace: "normal", minWidth: 120, maxWidth: 170 }}>{c.badges || "–"}</td>
                  <td><b>{c.completed}</b></td><td>{c.today}</td><td>{c.streak}</td><td>{c.on_pace_for}</td><td>{c.last_month}</td>
                  <td>{c.last_month_same_day} <Badge tone={c.vs_same_day > 0 ? "g" : c.vs_same_day < 0 ? "r" : "n"}>{signed(c.vs_same_day)}</Badge></td>
                  <td>{c.active}</td>
                  <td><Badge tone={c.overdue > 20 ? "r" : c.overdue > 0 ? "a" : "g"}>{c.overdue}</Badge></td>
                  <td><div className="cb" style={{ minWidth: 70 }}><div className="tk"><i style={{ width: `${(100 * c.completed) / tot}%`, background: colorFor(c.cel) }} /></div>{Math.round((100 * c.completed) / tot)}%</div></td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td colSpan={4}>Team</td><td>{t.completed}</td><td>{t.today}</td><td></td><td>{t.on_pace_for}</td><td>{t.last_month}</td><td>{t.last_month_same_day}</td><td>{t.active}</td><td>{t.overdue}</td><td>100%</td></tr></tfoot>
          </table>
        </div></div>
        <div className="hd" style={{ marginTop: 20 }}>Charts</div>
        <div className="grid2e">
          <div className="card up">
            <div className="ttl">Orders completed per day <small>by business unit · click a bar for those orders</small></div>
            <Bars stacked onPick={pickDay} labels={daily.map((r) => r.day_label)} series={[
              { n: UNITS.north.name, c: UNITS.north.color, v: daily.map((r) => r.leo || 0) },
              { n: UNITS.south.name, c: UNITS.south.color, v: daily.map((r) => r.orion || 0) },
              { n: UNITS.msp.name, c: UNITS.msp.color, v: daily.map((r) => r.msp || 0) },
            ]} />
            <Legend items={(["north", "south", "msp"] as const).map((u) => ({ n: UNITS[u].name, c: UNITS[u].color }))} />
          </div>
          <div className="card up">
            <div className="ttl">What the team completed <small>by type of order</small></div>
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
        <div className="grid2e" style={{ marginTop: 16 }}>
          <div className="card up">
            <div className="ttl">Now vs last month <small>completed now · same day last month · last month&apos;s final</small></div>
            <Bars labels={list.map((c) => first(c.cel))} series={[
              { n: "Completed now", c: "#47CD9B", v: list.map((c) => c.completed) },
              { n: "Same day last month", c: "#5B85FF", v: list.map((c) => c.last_month_same_day) },
              { n: "Last month's final", c: "#A58CFF", v: list.map((c) => c.last_month) },
            ]} />
            <Legend items={[{ n: "Completed now", c: "#47CD9B" }, { n: "Same day last month", c: "#5B85FF" }, { n: "Last month's final", c: "#A58CFF" }]} />
          </div>
          <div className="card up">
            <div className="ttl">Workload by stage <small>open orders per CEL</small></div>
            <Bars stacked labels={d.cels.workload.map((c) => first(c.cel))} series={STAGE_COLS.map((s) => ({ n: s.n, c: s.c, v: d.cels.workload.map((c) => c[s.key] || 0) }))} />
            <Legend items={STAGE_COLS.map((s) => ({ n: s.n, c: s.c }))} />
          </div>
        </div>
        <div className="card up" style={{ marginTop: 16 }}>
          <div className="ttl">Last four billing periods <small>top 5 CELs · orders completed</small></div>
          <Lines labels={["4 months back", "3 months back", "2 months back", "1 month back", "This period"]} series={top5.map((c, i) => {
            const r = recap(c.cel);
            return { n: c.cel, c: LINE_COLORS[i % LINE_COLORS.length], v: [r?.four_periods_ago ?? 0, r?.three_periods_ago ?? 0, r?.prior_period ?? 0, r?.last_period ?? 0, c.completed] };
          })} />
          <Legend items={top5.map((c, i) => ({ n: c.cel, c: LINE_COLORS[i % LINE_COLORS.length] }))} />
        </div>
        <Dl title="Last four periods" count={`${d.cels.recap.length} CELs`}>
          <Tbl
            head={["CEL", "1 month back", "2 months back", "3 months back", "4 months back", "Change", "Best period", "Share of team"]}
            rows={d.cels.recap.map((r) => [<Person key="p" name={r.cel} />, r.last_period, r.prior_period, r.three_periods_ago, r.four_periods_ago, <Badge key="c" tone={r.change > 0 ? "g" : r.change < 0 ? "r" : "n"}>{signed(r.change)}</Badge>, r.best_period, `${r.share_of_team_pct}%`])}
          />
        </Dl>
        <Dl id="ops-done" title={day ? `Orders completed on ${shortDate(day)}` : "Orders completed this period"} count={shown(doneRows.length, day ? doneRows.length : done.total)} openSignal={doneSignal}>
          {day ? <div className="tools"><button type="button" className="pill on" onClick={() => setDay(null)}>Showing {shortDate(day)} only · show the whole period ✕</button></div> : null}
          <Tbl
            head={["Completed on", "Order", "SOF", "Unit", "CEL", "Type", "Order subject"]}
            rows={doneRows.map((r) => [shortDate(r.completed_on), <RefLink key="o" url={r.url}>{r.order_ref}</RefLink>, r.sof, <UnitChip key="u" unit={r.unit} />, r.cel, r.annuity_type, r.subject])}
          />
        </Dl>
      </div>
    </section>
  );
}
