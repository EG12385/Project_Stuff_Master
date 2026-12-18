import { useMemo, useState } from "react";
import { Bars, Legend } from "../operations/charts";
import { Badge, Dl, Kpi, Kpis, Note, RefLink, Tbl, shown } from "../operations/ui";
import { useClientSupport } from "@/hooks/use-commercial";
import { PERIODS, analyse, rangeOf, themeOf, type ClientTicket, type PeriodKey } from "@/lib/client-support";

// The Support section of the client page: this client's Aluxium tickets (its own and those logged by its customers) over a chosen period,
// and what they say about where the client struggles most and what could be improved. The server sends the last 400 days; everything here is worked
// out on the page, so changing the period is instant. A short plain-rules read-out, no AI call.
const MAX_ROWS = 300;
const COLORS = ["#5B85FF", "#FF6FA5", "#A58CFF", "#F59E0B", "#2FB5A8", "#5FD08A", "#3FCBE2", "#8A94A6"];
const SLA_TONE: Record<string, "g" | "a" | "r" | "n"> = { in_sla: "g", due_soon: "a", out_sla: "r" };
const SLA_TEXT: Record<string, string> = { in_sla: "In SLA", due_soon: "Due soon", out_sla: "Out of SLA" };
const slaOf = (t: ClientTicket) => (t.slaResolve === "out_sla" || t.slaResponse === "out_sla" ? "out_sla" : t.slaResolve === "due_soon" || t.slaResponse === "due_soon" ? "due_soon" : t.slaResponse || t.slaResolve ? "in_sla" : "");
const shortDay = (iso: string) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" }) : "–");

export function ClientSupport({ divisionKey, account }: { divisionKey: string; account: string }) {
  const q = useClientSupport(divisionKey, account);
  const [period, setPeriod] = useState<PeriodKey>("30d");
  const [custom, setCustom] = useState({ from: "", to: "" });
  const [who, setWho] = useState<"all" | "Reseller" | "Customer">("all");
  const [state, setState] = useState<"all" | "open" | "closed">("all");
  const data = q.data;
  const range = useMemo(() => rangeOf(period, custom), [period, custom]);
  const a = useMemo(() => (data ? analyse(data.tickets, range, period !== "ytd") : null), [data, range, period]);

  if (q.isLoading) return <p className="muted">Loading the support tickets…</p>;
  if (q.isError || !data || !a) return <Note>The support tickets could not be loaded just now. Try again in a moment.</Note>;
  if (!data.available) return <Note>The Aluxium support tickets are not connected yet. They appear here as soon as the connection is set up.</Note>;

  const rows = a.tickets.filter((t) => (who === "all" || t.loggedBy === who) && (state === "all" || (state === "open" ? t.open : !t.open)));
  const top = a.themes[0];
  return (
    <>
      {data.demo ? <Note><b>Example data.</b> These tickets are invented so the page can be checked away from the office. Real tickets from Aluxium replace them as soon as SLiM is connected to Metabase.</Note> : null}
      <div className="tools" style={{ flexWrap: "wrap" }}>
        <span className="muted">Period</span>
        {PERIODS.map(([k, l]) => <button key={k} type="button" className={`pill${period === k ? " on" : ""}`} onClick={() => setPeriod(k)}>{l}</button>)}
        {period === "custom" ? (
          <span style={{ display: "inline-flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
            <input type="date" className="pill" value={custom.from} max={custom.to || undefined} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} aria-label="From date" />
            <span className="muted">to</span>
            <input type="date" className="pill" value={custom.to} min={custom.from || undefined} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} aria-label="To date" />
          </span>
        ) : null}
      </div>
      <div className="muted" style={{ margin: "4px 0 10px" }}>Showing <b>{a.range.label}</b> ({shortDay(a.range.from)} to {shortDay(a.range.to)}). Tickets logged by {data.company} and by its customers ({data.customers} recorded in billing).</div>

      <Kpis tiles>
        <Kpi value={a.total} label="Tickets logged" sub={period === "ytd" ? "since 1 January" : a.change == null ? "none in the period before" : `${a.change > 0 ? "+" : ""}${a.change}% on the period before (${a.previous})`} tone={a.change != null && a.change > 20 ? "bad" : undefined} />
        <Kpi value={a.open} label="Still open" sub={a.overdueOpen ? `${a.overdueOpen} out of SLA` : "none out of SLA"} tone={a.overdueOpen ? "bad" : undefined} />
        <Kpi value={a.avgDays == null ? "–" : `${a.avgDays} days`} label="Average to resolve" sub={`${a.closed} resolved`} />
        <Kpi value={a.slaMet == null ? "–" : `${a.slaMet}%`} label="Within SLA" sub={a.slaTickets ? `of ${a.slaTickets} tickets with an SLA` : "no SLA tickets"} tone={a.slaMet != null && a.slaMet < 95 ? "bad" : a.slaMet != null ? "good" : undefined} />
        <Kpi value={`${a.own} / ${a.byCustomers}`} label="By client / by its customers" sub={`${a.p1} priority 1`} />
      </Kpis>

      {a.total === 0 ? <Note>No tickets were logged in this period.</Note> : (
        <>
          <div className="sec" style={{ padding: 0, marginTop: 14 }}>
            <div className="ttl" style={{ margin: "4px 0 8px" }}>Where they struggle most</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16, alignItems: "start" }}>
              <div className="card up">
                <div className="ttl">What the tickets are about <small>from the subject and tags</small></div>
                <Bars labels={a.themes.map((x) => x.name.replace(" and ", " & "))} unit=" tickets" h={190} fs={11} series={[{ n: "Tickets", c: "#5B85FF", v: a.themes.map((x) => x.count) }]} />
              </div>
              <div className="card up">
                <div className="ttl">Tickets over time <small>per {a.trendUnit}</small></div>
                <Bars labels={a.trend.map((x) => x.label)} stacked unit=" tickets" h={190} fs={11} series={[{ n: "Logged by the client", c: "#5B85FF", v: a.trend.map((x) => x.own) }, { n: "Logged by its customers", c: "#F59E0B", v: a.trend.map((x) => x.customers) }]} />
                <Legend items={[{ n: "Logged by the client", c: "#5B85FF" }, { n: "Logged by its customers", c: "#F59E0B" }]} />
              </div>
              <div className="card up">
                <div className="ttl">Aluxium tags</div>
                {a.tags.length ? <Bars labels={a.tags.map((x) => x.name)} unit=" tickets" h={190} fs={11} series={[{ n: "Tickets", c: "#2FB5A8", v: a.tags.map((x) => x.count) }]} /> : <Note>No tags on these tickets.</Note>}
              </div>
            </div>
          </div>

          <div className="card up" style={{ marginTop: 14, padding: 14 }}>
            <div className="ttl">What this suggests <small>from the numbers, to talk through with the client</small></div>
            <ul style={{ margin: "6px 0 0", paddingLeft: 18, lineHeight: 1.7 }}>
              {top ? <li><b>{top.name}</b> is the biggest source: {top.count} of {a.total} tickets ({Math.round((100 * top.count) / a.total)}%).</li> : null}
              {a.change != null ? <li>Ticket volume is {a.change > 0 ? `up ${a.change}%` : a.change < 0 ? `down ${Math.abs(a.change)}%` : "unchanged"} on the period before ({a.previous} before, {a.total} now).</li> : null}
              {a.byCustomers > a.own ? <li>Most tickets ({a.byCustomers} of {a.total}) are logged by the client's own customers, so a fix at the client's end (a first-line check, clearer information to its customers) would remove many of them.</li> : null}
              {a.customers[0] && a.customers[0].count >= 3 ? <li>{a.customers[0].name} logged the most for the client ({a.customers[0].count} tickets).</li> : null}
              {a.slaMet != null && a.slaMet < 95 ? <li>Only {a.slaMet}% of tickets with an SLA were within it, under the 95% target. Raise it with Support.</li> : null}
              {a.overdueOpen ? <li>{a.overdueOpen} open ticket{a.overdueOpen === 1 ? " is" : "s are"} already out of SLA.</li> : null}
              {a.advice.map((x) => <li key={x.theme}><b>{x.theme}</b> ({x.count} tickets, {x.share}%): {x.fix}</li>)}
              {a.repeat.length ? <li>Repeat issues: {a.repeat.map((r) => `"${r.subject}" (${r.count}×)`).join(", ")}.</li> : null}
            </ul>
          </div>

          {a.customers.length ? (
            <Dl title="Which of its customers log the most" count={`${a.customers.length}`}>
              <Tbl name={`Support by customer ${data.account}`} head={["Customer", "Tickets"]} rows={a.customers.map((x) => [x.name, x.count])} />
            </Dl>
          ) : null}
        </>
      )}

      <div className="tools" style={{ flexWrap: "wrap", marginTop: 14 }}>
        <span className="muted">Logged by</span>
        {([["all", "Everyone"], ["Reseller", "The client"], ["Customer", "Its customers"]] as const).map(([k, l]) => <button key={k} type="button" className={`pill${who === k ? " on" : ""}`} onClick={() => setWho(k)}>{l}</button>)}
        <span className="muted">Status</span>
        {([["all", "All"], ["open", "Open"], ["closed", "Resolved"]] as const).map(([k, l]) => <button key={k} type="button" className={`pill${state === k ? " on" : ""}`} onClick={() => setState(k)}>{l}</button>)}
      </div>
      <Dl title="Tickets in this period, newest first" count={shown(Math.min(rows.length, MAX_ROWS), rows.length)} open>
        <Tbl
          name={`Support tickets ${data.account} ${a.range.from} to ${a.range.to}`}
          head={["Ticket", "Logged", "Subject", "About", "Logged by", "Desk", "Priority", "Status", "Handled by", "Days to resolve", "SLA"]}
          rows={rows.slice(0, MAX_ROWS).map((t) => {
            const s = slaOf(t);
            return [
              <RefLink key="t" url={t.url}>#{t.ticket}</RefLink>, shortDay(t.created), t.subject, themeOf(t), t.loggedBy === "Reseller" ? `${data.company} (client)` : t.client,
              t.desk, t.priority, <Badge key="s" tone={t.open ? "a" : "g"}>{t.status}</Badge>, t.agent, t.daysToResolve == null ? "–" : t.daysToResolve, s ? <Badge key="l" tone={SLA_TONE[s] ?? "n"}>{SLA_TEXT[s] ?? s}</Badge> : "–",
            ];
          })}
          empty="No tickets match this filter."
        />
      </Dl>
      <Note>Tickets come from the Aluxium support desks for the last 400 days, matched to this client by its company name{data.capped ? " (this client has more than the 2,000 newest tickets shown)" : ""}. "About" is worked out from the subject and tags, so check a surprising result. Each ticket opens in Aluxium in a new tab.</Note>
    </>
  );
}
