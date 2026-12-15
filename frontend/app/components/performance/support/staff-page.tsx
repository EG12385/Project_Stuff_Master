import { useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, ShieldAlert, Sparkles } from "lucide-react";
import { BACK_CLASS, DESC_CLASS, TITLE_STYLE } from "../page-head";
import { DivisionShell, ago } from "../division-shell";
import { AiSection, GiaSummary } from "../ai-section";
import { RepPicture } from "../avatars";
import { Dl, Kpi, Kpis, RefLink, Tbl, shown } from "../operations/ui";
import { HeldList, RoleChip, TaskList, TicketList } from "./support-parts";
import { Loader } from "@/components/loader";
import { useSupportStaff } from "@/hooks/use-support";
import { DIVISION_COLOR } from "@/lib/divisions";
import { supportStaffSummary } from "@/lib/support-gia";
import { SUPPORT_PERIODS, type SupportClosed } from "@/lib/support";
import "./support.css";

// A Support staff member's own page (Channel Support or Direct Support), on live data, in the standard personal-page layout: Overview,
// open Tickets and Tasks (each with its Aluxium link, tickets from the other division's desks marked), tickets held elsewhere, Closed, AI.
// It is for the staff member, the person they report to and admins (the server decides).
const NAV: [string, string][] = [["r-top", "📊 Overview"], ["r-tickets", "🎫 Tickets"], ["r-tasks", "🧰 Tasks"], ["r-held", "📌 Elsewhere"], ["r-closed", "✅ Closed"], ["r-ai", "🤖 AI"]];
const Clip = ({ v, w }: { v?: string | null; w: number }) => (v ? <span title={v} style={{ display: "inline-block", maxWidth: w, overflow: "hidden", textOverflow: "ellipsis", verticalAlign: "bottom" }}>{v}</span> : null);

// Which closed tickets fall in a period choice (the server gives the last 60 days; the page groups them).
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

export function SupportStaffPage({ divisionKey, name }: { divisionKey: "support" | "service-edge"; name: string }) {
  const [periodLabel, setPeriodLabel] = useState("Last 7 days");
  const code = SUPPORT_PERIODS.find(([l]) => l === periodLabel)?.[1] ?? "7d";
  const { data, isLoading, isError, error } = useSupportStaff(divisionKey, name, code);
  const [gia, setGia] = useState<Date | null>(null);
  const home = `/performance/${divisionKey}`;
  const back = <Link to={home} className={BACK_CLASS}><ArrowLeft className="size-4" />Back to the division</Link>;
  if (isLoading) return <Loader />;
  if (isError || !data) {
    const forbidden = (error as any)?.response?.status === 403;
    return (
      <div className="space-y-2 py-10 text-center">
        {forbidden ? <ShieldAlert className="mx-auto size-8 text-muted-foreground" aria-hidden="true" /> : null}
        <p className="text-lg font-semibold">{forbidden ? "This page is private" : "We could not find that staff member"}</p>
        <p className="mx-auto max-w-md text-sm text-muted-foreground">{forbidden ? "A staff member's page is open to the staff member, the person they report to, and admins." : "They may not be on the Support staff list, or the figures could not be loaded."}</p>
        <Link to={home} className="text-sm underline">Back to the division</Link>
      </div>
    );
  }
  const m = data.me;
  const overdue = data.tasks.filter((t) => t.overdue).length;
  const closedIn = (c: string) => data.closedTickets.filter((r: SupportClosed) => inPeriod(r.closed_at, c));
  const closedShown = closedIn(code);
  const searchItems = [...data.tickets.map((r) => ({ ref: `#${r.ticket}`, title: r.subject ?? "", detail: r.desk ?? "", tag: "Open ticket", url: r.url })), ...data.closedTickets.map((r) => ({ ref: `#${r.ticket}`, title: r.subject ?? "", detail: r.desk ?? "", tag: "Closed", url: r.url }))];
  return (
    <div className="space-y-4">
      <div>{back}<h1 className="text-2xl font-bold" style={TITLE_STYLE}>{m.name}</h1><p className={DESC_CLASS}>{m.roleLabel} · {data.section} · {data.name}{m.reportsTo ? ` · reports to ${m.reportsTo}` : ""}</p></div>
      <DivisionShell badge={`${data.name} staff`} period={data.period} periodLabel="Period" demo={data.demo} live={data.live} updated={ago(data.updatedAt)} nav={NAV} accent={DIVISION_COLOR[divisionKey === "support" ? "support_resellers" : "support_service_edge"]} canExport search={{ items: searchItems, placeholder: "Find a ticket…" }} periodPicker={{ options: SUPPORT_PERIODS.map(([l]) => l), value: periodLabel, onChange: setPeriodLabel }}>
        <div className="sec" id="r-top">
          <div className="cc-h" style={{ borderRadius: 12, border: "1px solid rgba(var(--w),.14)" }}>
            <span className="avl" style={{ width: 64, height: 64, overflow: "hidden", padding: 0 }}><RepPicture name={m.name} round /></span>
            <div><div className="cc-n" style={{ fontSize: "1.25rem" }}>{m.name} <RoleChip role={m.role} label={m.roleLabel} /></div><div className="cc-u">{data.section} · {data.name}{m.note ? ` · ${m.note}` : ""}</div></div>
            <span className="cc-rk" style={{ fontSize: "1.4rem" }}>#{data.rank} of {data.teamSize}</span>
          </div>
        </div>
        <Kpis tiles>
          <Kpi value={data.tickets.length} label="Open tickets" sub={`${m.pending} waiting on the customer`} />
          <Kpi value={data.tasks.length} label="Open tasks" sub={overdue ? `${overdue} overdue` : "none overdue"} tone={overdue > 0 ? "bad" : undefined} />
          <Kpi value={data.held.length} label="Held in other desks" />
          <Kpi value={m.closedPeriod} label="Closed this period" sub={`${m.closedToday} today`} tone="good" />
        </Kpis>
        <div className="sec alt" id="r-tickets">
          <div className="hd">Open tickets · {data.tickets.length}</div>
          <TicketList rows={data.tickets} division={data.division} staffDivision={{}} showStaff={false} empty="No open tickets. 🎉" />
          <div className="hint">"Belongs to" shows when a ticket sits in the other division's desks.</div>
        </div>
        <div className="sec" id="r-tasks">
          <div className="hd">Open tasks · {data.tasks.length}</div>
          <TaskList rows={data.tasks} showStaff={false} empty="No open tasks. 🎉" />
        </div>
        <div className="sec alt" id="r-held">
          <div className="hd">Also working on tickets that belong elsewhere · {data.held.length}</div>
          <HeldList rows={data.held} showStaff={false} />
        </div>
        <div className="sec" id="r-closed">
          <div className="hd">Tickets closed</div>
          <Kpis>
            <Kpi value={m.closedPeriod} label="Closed this period" tone="good" sub={`#${data.rank} of ${data.teamSize} in ${data.section}`} />
            <Kpi value={m.closedToday} label="Closed today" />
            <Kpi value={m.closedLast} label="Closed last period" />
            <Kpi value={m.avgDaysToClose ?? "–"} label="Average days to close" />
          </Kpis>
          <Dl title={`Closed · ${periodLabel}`} count={shown(closedShown.length, closedShown.length)} open>
            <div className="tools">
              {SUPPORT_PERIODS.map(([l, c]) => <button key={c} type="button" className={`pill ${periodLabel === l ? "on" : ""}`} onClick={() => setPeriodLabel(l)}>{l}<span className="cnt">{closedIn(c).length}</span></button>)}
            </div>
            <Tbl head={["Closed on", "Ticket", "Subject", "Client", "Desk", "Status", "Days to close"]} empty="No tickets closed in this period." rows={closedShown.map((r) => [r.closed_on ?? "", <RefLink key="t" url={r.url}>#{r.ticket}</RefLink>, <Clip key="s" v={r.subject} w={360} />, <Clip key="c" v={r.client} w={180} />, r.desk ?? "", r.status ?? "", r.days_to_close ?? ""])} />
          </Dl>
        </div>
        <AiSection id="r-ai" options={[{ key: "sum", label: "Write AI Summary", hint: "Where to focus, gaps to close, coaching and opportunities", icon: <Sparkles size={17} />, onPick: () => setGia(new Date()) }]}>
          {gia ? <GiaSummary when={gia} sections={supportStaffSummary(data)} note={`Built from ${m.name.split(" ")[0]}'s own numbers only, only when asked. Suggestions to discuss, not a review.`} onHide={() => setGia(null)} /> : <p className="muted">No AI assistance requested yet. Use Ask GIA above to write a summary.</p>}
        </AiSection>
      </DivisionShell>
    </div>
  );
}
