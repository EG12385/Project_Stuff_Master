import { useState } from "react";
import { BACK_CLASS, DESC_CLASS, TITLE_STYLE } from "../page-head";
import { Link } from "react-router";
import { ArrowLeft, ClipboardList, ShieldAlert, Sparkles } from "lucide-react";
import { DivisionShell, ago } from "../division-shell";
import { AiSection, GiaSummary } from "../ai-section";
import { DailyChecklist } from "../daily-checklist";
import { RepPicture } from "../avatars";
import { Badge, Dl, Kpi, Kpis, RefLink, Tbl, shown } from "../operations/ui";
import { HEALTH_LABEL, TicketKpis, healthOf } from "../tickets/ticket-parts";
import { ticketItems } from "../track-search";
import { Loader } from "@/components/loader";
import { useFinanceStaff } from "@/hooks/use-finance";
import { DIVISION_COLOR } from "@/lib/divisions";
import { staffChecklist, staffSummary } from "@/lib/finance-gia";
import { FINANCE_PERIODS, type ClosedTicket, type TicketRow } from "@/lib/finance";

// A Finance staff member's own page, on live data, laid out like the CEL page: Overview, open Tickets (filter pills with counts, "Showing
// N of M", days since progress against the 10-day stagnation limit), Closed (period pills with counts), AI Notes and Recommendations.
// It is for the staff member, the person they report to and admins (the server decides).
const NAV: [string, string][] = [["r-top", "📊 Overview"], ["r-tickets", "🎫 Tickets"], ["r-closed", "✅ Closed"], ["r-ai", "🤖 AI"]];

// The filters over the open tickets, with the words on the pills.
const FILTERS: Record<string, string> = { all: "All", red: "Red", amber: "Amber", stagnant: "Stagnant", overdue: "Overdue promise", unanswered: "Unanswered", nonext: "No next action", mgmt: "Management" };
const matches = (r: TicketRow, f: string) =>
  f === "all" || (f === "red" && healthOf(r) === "r") || (f === "amber" && healthOf(r) === "a") || (f === "stagnant" && !!r.stagnant) || (f === "overdue" && !!r.overdue_promise)
  || (f === "unanswered" && !!r.unanswered) || (f === "nonext" && !!r.no_next_action) || (f === "mgmt" && !!r.mgmt);

// Which closed tickets fall in a period choice (the server gives the last 70 days; the page groups them).
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const inPeriod = (closedAt: string | undefined, code: string, now = new Date()) => {
  const t = closedAt ? new Date(closedAt) : null;
  if (!t || Number.isNaN(t.getTime())) return false;
  const day = startOfDay(now), DAY = 86_400_000;
  if (code === "today") return t >= day && t <= now;
  if (code === "yesterday") { const y = new Date(day.getTime() - DAY); while (y.getDay() === 0 || y.getDay() === 6) y.setTime(y.getTime() - DAY); return t >= y && t < new Date(y.getTime() + DAY); }
  if (code === "30d") return t >= new Date(now.getTime() - 30 * DAY) && t <= now;
  if (code === "mtd") return t >= new Date(now.getFullYear(), now.getMonth(), 1) && t <= now;
  return t >= new Date(now.getTime() - 7 * DAY) && t <= now;
};
const LIMIT = 10; // working days without progress before a ticket counts as stagnant
const Clip = ({ v, w }: { v?: string | null; w: number }) => v ? <span title={v} style={{ display: "inline-block", maxWidth: w, overflow: "hidden", textOverflow: "ellipsis", verticalAlign: "bottom" }}>{v}</span> : null;

export function FinanceStaffPage({ name }: { name: string }) {
  const [periodLabel, setPeriodLabel] = useState("Last 7 days");
  const code = FINANCE_PERIODS.find(([l]) => l === periodLabel)?.[1] ?? "7d";
  const { data, isLoading, isError, error } = useFinanceStaff(name, code);
  const [flt, setFlt] = useState("all");
  const [showAll, setShowAll] = useState(false);
  const [gia, setGia] = useState<{ summary: Date | null; list: Date | null }>({ summary: null, list: null });
  const back = <Link to="/performance/finance" className={BACK_CLASS}><ArrowLeft className="size-4" />Back to the division</Link>;

  if (isLoading) return <Loader />;
  if (isError || !data) {
    const forbidden = (error as any)?.response?.status === 403;
    return (
      <div className="space-y-2 py-10 text-center">
        {forbidden ? <ShieldAlert className="mx-auto size-8 text-muted-foreground" aria-hidden="true" /> : null}
        <p className="text-lg font-semibold">{forbidden ? "This page is private" : "We could not find that staff member"}</p>
        <p className="mx-auto max-w-md text-sm text-muted-foreground">{forbidden ? "A staff member's page is open to the staff member, the person they report to, and admins." : "They may not be in Finance, or the figures could not be loaded."}</p>
        <Link to="/performance/finance" className="text-sm underline">Back to the division</Link>
      </div>
    );
  }
  const m = data.me, first = m.name.split(" ")[0];
  const mine = data.tickets; // most urgent first
  const open = mine.filter((r) => matches(r, flt));
  const view = showAll ? open : open.slice(0, 100);
  const closedIn = (c: string) => data.closedTickets.filter((r: ClosedTicket) => inPeriod(r.closed_at, c));
  const closedShown = closedIn(code);
  const searchItems = [...ticketItems(mine, "Open ticket"), ...ticketItems(data.closedTickets, "Closed")];
  return (
    <div className="space-y-4">
      <div>{back}<h1 className="text-2xl font-bold" style={TITLE_STYLE}>{m.name}</h1><p className={DESC_CLASS}>{data.team} · Finance · {data.period}</p></div>
      <DivisionShell badge="Finance staff" period={data.period} periodLabel="Billing period" demo={data.demo} live={data.live} updated={ago(data.updatedAt)} nav={NAV} accent={DIVISION_COLOR.finance} canExport search={{ items: searchItems, placeholder: "Find a ticket…" }} periodPicker={{ options: FINANCE_PERIODS.map(([l]) => l), value: periodLabel, onChange: setPeriodLabel }}>
        <div className="sec" id="r-top">
          <div className="cc-h" style={{ borderRadius: 12, border: "1px solid rgba(var(--w),.14)" }}>
            <span className="avl" style={{ width: 64, height: 64, overflow: "hidden", padding: 0 }}><RepPicture name={m.name} round /></span>
            <div><div className="cc-n" style={{ fontSize: "1.25rem" }}>{m.name}</div><div className="cc-u">{data.team} · Finance</div></div>
            <span className="cc-rk" style={{ fontSize: "1.4rem" }}>#{data.rank} of {data.teamSize}</span>
          </div>
        </div>
        <TicketKpis t={{ ...m, newIn: null, closed: null }} newClosed={false} />
        <div className="sec alt" id="r-tickets">
          <div className="hd">Open tickets{flt !== "all" ? ` · ${FILTERS[flt]}` : ""} · {open.length}</div>
          <div className="tools">
            {Object.entries(FILTERS).map(([k, l]) => <button key={k} type="button" className={`pill ${flt === k ? "on" : ""}`} onClick={() => setFlt(k)}>{l}<span className="cnt">{mine.filter((r) => matches(r, k)).length}</span></button>)}
          </div>
          <div className="muted" style={{ margin: "0 0 10px" }}>Showing <b>{open.length}</b> of {mine.length} open ticket{mine.length === 1 ? "" : "s"}</div>
          <Tbl
            head={["Ticket", "Subject", "Reseller", "Queue", "Health", "With", "Why", "Days since progress", "Next action"]}
            empty="No open tickets. 🎉"
            rows={view.map((r) => {
              const h = healthOf(r), dd = r.wd_since_progress ?? 0, p = Math.min(100, (100 * dd) / LIMIT), c = dd > LIMIT ? "#FF5C5C" : p > 50 ? "#F5C451" : "#47CD9B";
              return [
                <RefLink key="t" url={r.url}>#{r.ticket}</RefLink>, <Clip key="s" v={r.subject} w={300} />,
                r.reseller ?? "", r.queue_group ?? "", <Badge key="h" tone={h}>{HEALTH_LABEL[h]}</Badge>, r.with_whom ?? "",
                <Clip key="w" v={r.why} w={260} />,
                <div key="d" className="cb"><div className="tk"><i style={{ width: `${p}%`, background: c }} /></div>{dd} / {LIMIT}</div>,
                r.next_action ? <Clip key="n" v={r.next_action} w={260} /> : <span key="n" className="muted">none</span>,
              ];
            })}
          />
          {open.length > 100 && !showAll ? <div className="tools" style={{ marginTop: 12 }}><button type="button" className="pill" onClick={() => setShowAll(true)}>Show all {open.length} tickets</button></div> : null}
        </div>
        <div className="sec" id="r-closed">
          <div className="hd">Tickets closed</div>
          <Kpis>
            <Kpi value={m.closedPeriod} label="Closed this period" tone="good" sub={`#${data.rank} of ${data.teamSize} in ${data.team}`} />
            <Kpi value={m.closedToday} label="Closed today" />
            <Kpi value={m.closedLast} label="Closed last period" />
            <Kpi value={m.avgDaysToClose ?? "–"} label="Average days to close" />
          </Kpis>
          <Dl title={`Closed · ${periodLabel}`} count={shown(closedShown.length, closedShown.length)} open>
            <div className="tools">
              {FINANCE_PERIODS.map(([l, c]) => <button key={c} type="button" className={`pill ${periodLabel === l ? "on" : ""}`} onClick={() => setPeriodLabel(l)}>{l}<span className="cnt">{closedIn(c).length}</span></button>)}
            </div>
            <Tbl
              head={["Closed on", "Ticket", "Subject", "Reseller", "Queue", "Status", "Days to close"]}
              empty="No tickets closed in this period."
              rows={closedShown.map((r) => [r.closed_on ?? "", <RefLink key="t" url={r.url}>#{r.ticket}</RefLink>, <Clip key="s" v={r.subject} w={360} />, r.reseller ?? "", r.pipeline ?? r.queue_group ?? "", r.status ?? "", r.days_to_close ?? ""])}
            />
          </Dl>
        </div>
        <AiSection id="r-ai" options={[
          { key: "sum", label: "Write AI Summary", hint: "Where to focus, gaps to close, coaching and opportunities", icon: <Sparkles size={17} />, onPick: () => setGia((g) => ({ ...g, summary: new Date() })) },
          { key: "list", label: "Task list", hint: "Today's tasks, most urgent first. Export to Excel or print", icon: <ClipboardList size={17} />, onPick: () => setGia((g) => ({ ...g, list: new Date() })) },
        ]}>
          {gia.summary ? <GiaSummary when={gia.summary} sections={staffSummary(data)} note={`Built from ${first}'s own numbers only, only when asked. Suggestions to discuss, not a review. Only ${first}, their manager and admins see this page.`} onHide={() => setGia((g) => ({ ...g, summary: null }))} /> : null}
          {gia.list ? <DailyChecklist id="r-checklist" title={`Task list · ${m.name}`} when={gia.list} source="open tickets" items={staffChecklist(data)} file={`Task list - ${m.name} - ${new Date().toISOString().slice(0, 10)}.xlsx`} onClose={() => setGia((g) => ({ ...g, list: null }))} /> : null}
          {!gia.summary && !gia.list ? <p className="muted">No AI assistance requested yet. Use Ask GIA above to write a Globe Intelligent Agent summary or a suggested task list for today.</p> : null}
        </AiSection>
      </DivisionShell>
    </div>
  );
}
