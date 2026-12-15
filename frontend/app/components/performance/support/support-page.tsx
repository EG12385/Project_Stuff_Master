import { Fragment, memo, useMemo, useState } from "react";
import { Link } from "react-router";
import { Sparkles } from "lucide-react";
import { DivisionShell, ago } from "../division-shell";
import { AiSection, GiaSummary } from "../ai-section";
import { DivisionError } from "../division-error";
import { Podium, Race, type RaceItem } from "../people";
import { Bars, Legend, Lines, Pie } from "../operations/charts";
import { Badge, Dl, Kpi, Kpis, Note, Tbl, shown } from "../operations/ui";
import { BAND_COLOR, BAND_ORDER, RegisterTable, bandsInOrder, healthOf } from "../tickets/ticket-parts";
import { HeldList, RoleChip, TaskList, TicketList } from "./support-parts";
import { Loader } from "@/components/loader";
import { useSupport } from "@/hooks/use-support";
import { DIVISION_COLOR } from "@/lib/divisions";
import { colorFor, initials } from "@/lib/operations";
import { supportSummary } from "@/lib/support-gia";
import { SUPPORT_PERIODS, type SupportData, type SupportTask, type SupportTicket } from "@/lib/support";
import "./support.css";

// The Channel Support ("support") and Direct Support ("service-edge") pages on live Metabase data, in the standard division layout:
// quick alerts, the card grid (every card opens the tickets or tasks behind it), hand-offs, service controllers, queues, the engagement
// register, tasks, SLA, hotspots, tickets held in other desks, graphs, then Race, Staff and AI last (the same last three on every division page).
const MAX_ROWS = 300;
const norm = (s?: string) => String(s ?? "").replace(/\s+/g, " ").trim().toLowerCase();
const first = (name: string) => String(name).split(" ")[0];
const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

type DrillKey = "open" | "noReply" | "outSla" | "red" | "vip" | "actionable" | "unassigned" | "held" | "tasks" | "overdueTasks" | "vendorTasks" | "vendorTickets";
const TICKET_FILTER: Partial<Record<DrillKey, (r: SupportTicket) => boolean>> = {
  open: () => true, noReply: (r) => !!r.actionable && !r.staff_replied, outSla: (r) => r.sla_response_state === "out_sla" || r.sla_resolve_state === "out_sla", vip: (r) => !!r.is_vip, actionable: (r) => !!r.actionable, unassigned: (r) => !!r.unassigned, vendorTickets: (r) => !!r.with_vendor,
};
const TASK_FILTER: Partial<Record<DrillKey, (r: SupportTask) => boolean>> = { tasks: () => true, overdueTasks: (r) => !!r.overdue, vendorTasks: (r) => !!r.is_vendor };

function Alerts({ d }: { d: SupportData }) {
  return (
    <section id="s-alerts">
      <div className="sec">
        <div className="hd">Quick alerts</div>
        {d.alerts.length ? (
          <div className="sg-alerts">{d.alerts.map((a) => <button key={a.text} type="button" className={`sg-alert ${a.tone}`} onClick={() => go(a.target)}>{a.tone === "bad" ? "🔴" : "🟠"} {a.text}</button>)}</div>
        ) : <Note>Nothing needs attention right now. 🎉</Note>}
      </div>
    </section>
  );
}

// A headline tile that opens the tickets behind it in the list below.
const KpiBtn = ({ k, on, set, value, label, sub, tone }: { k: DrillKey; on: DrillKey; set: (k: DrillKey) => void; value: number; label: string; sub?: string; tone?: "good" | "bad" }) => (
  <button type="button" className={`kpi ${tone ?? ""}${on === k ? " sg-on" : ""}`} onClick={() => set(k)} title="Show these tickets in the list below"><b>{value}</b><span>{label}</span>{sub ? <em>{sub}</em> : null}</button>
);

function Overview({ d, drill, setDrill }: { d: SupportData; drill: DrillKey; setDrill: (k: DrillKey) => void }) {
  const g = d.grid, sd = d.staffDivision;
  const card = (c: { key: string; label: string; value: number; tone: string }) => (
    <button key={c.key} type="button" className={`sg-card ${c.tone}${drill === c.key ? " on" : ""}`} onClick={() => setDrill(c.key as DrillKey)} title="Show these in the list below"><b>{c.value}</b><span>{c.label}</span></button>
  );
  const act = (label: string, v: number) => <div key={label} className="sg-card flow"><b>{v}</b><span>{label}</span></div>;
  const titles: Record<DrillKey, string> = { open: "All open tickets", noReply: "Open tickets with no staff reply yet", outSla: "Open tickets out of SLA", red: "Tickets that need intervention (red in the engagement register)", vip: g.left[0].label, actionable: "Actionable tickets", unassigned: "Unassigned tickets", held: "Held in other desks", tasks: "Open tasks", overdueTasks: "Overdue tasks", vendorTasks: "Vendor tasks", vendorTickets: "Tickets with a vendor task" };
  const redSet = new Set(d.tickets.register.rows.filter((r) => healthOf(r) === "r").map((r) => String(r.ticket)));
  const tf = drill === "red" ? (r: SupportTicket) => redSet.has(String(r.ticket)) : TICKET_FILTER[drill], kf = TASK_FILTER[drill];
  const tRows = tf ? d.open.rows.filter(tf) : [], kRows = kf ? d.tasks.rows.filter(kf) : [];
  const total = tf ? d.open.rows.filter(tf).length : kf ? d.tasks.rows.filter(kf).length : d.held.rows.length;
  return (
    <section id="s-overview">
      <div className="sec">
        <div className="hd">Overview · {d.name}</div>
        <Kpis tiles>
          <KpiBtn k="open" on={drill} set={setDrill} value={d.kpis.open} label="Open tickets" sub={`${d.kpis.pending} waiting on the customer`} />
          <KpiBtn k="noReply" on={drill} set={setDrill} value={d.kpis.noReply} label="No staff reply yet" tone={d.kpis.noReply > 0 ? "bad" : "good"} />
          <KpiBtn k="outSla" on={drill} set={setDrill} value={d.kpis.outSla} label="Out of SLA now" tone={d.kpis.outSla > 0 ? "bad" : "good"} />
          <KpiBtn k="red" on={drill} set={setDrill} value={d.tickets.tiles.red} label="Need intervention" sub="red in the engagement register" tone={d.tickets.tiles.red > 0 ? "bad" : "good"} />
        </Kpis>
        <div className="sg-grid">
          {g.left.map((c, i) => <Fragment key={c.key}>{card(c)}{act(`Tickets opened ${g.middle[i].label.toLowerCase()}`, g.middle[i].opened)}{act(`Tickets resolved ${g.middle[i].label.toLowerCase()}`, g.middle[i].resolved)}{act(`Tasks created ${g.middle[i].label.toLowerCase()}`, g.middle[i].tasksCreated)}{act(`Tasks completed ${g.middle[i].label.toLowerCase()}`, g.middle[i].tasksCompleted)}{card(g.right[i])}</Fragment>)}
        </div>
        <div className="hint">*Click a tile or a coloured card to list its tickets or tasks below. If a card does not highlight when you hover over it, it shows the latest counts only. The green activity cards count the whole division; "This week" starts on Monday.</div>
        <Dl title={titles[drill]} count={shown(Math.min(total, MAX_ROWS), total)} open>
          {tf ? <TicketList rows={tRows.slice(0, MAX_ROWS)} division={d.division} staffDivision={sd} /> : kf ? <TaskList rows={kRows.slice(0, MAX_ROWS)} /> : <HeldList rows={d.held.rows} />}
        </Dl>
      </div>
    </section>
  );
}

function Handoffs({ d }: { d: SupportData }) {
  const h = d.handoffs;
  const channel = d.division === "Channel";
  const roles = [...new Set(d.staff.filter((s) => s.role !== "MG").map((s) => s.roleLabel))];
  return (
    <section id="s-handoffs">
      <div className="sec alt">
        <div className="hd">{channel ? "Hand-offs: how tickets are passed on" : "Workload by level"}</div>
        <div className="sg-flow">
          {(channel ? ["Email arrives", "Bot assigns", "Service controller", "Support / General / NOC", "Resolved"] : ["Email arrives", "Bot assigns", "L1 or L2 works it", "Resolved"]).flatMap((s, i, a) => [<i key={s}>{s}</i>, i < a.length - 1 ? <span key={`a${i}`}>→</span> : null])}
        </div>
        {h ? (
          <Kpis tiles>
            <Kpi value={h.avgReassigns} label="Reassignments per ticket" sub={`${h.tickets} tickets resolved, last 30 days`} />
            <Kpi value={`${h.neverReassigned}%`} label="Never reassigned" />
            <Kpi value={`${h.resolvedByFirst}%`} label="Resolved by the first person" />
            <Kpi value={`${h.replyWithin1h}%`} label="First reply within 1 hour" sub={`median ${h.medianFirstReplyHours} hours`} tone={h.replyWithin1h < 60 ? "bad" : "good"} />
          </Kpis>
        ) : <Note>No hand-off figures yet.</Note>}
        <Tbl
          head={["Role", "People", "Open tickets", "Tasks", "Closed (period)"]}
          rows={roles.map((r) => { const l = d.staff.filter((s) => s.roleLabel === r); return [<b key="r">{r}</b>, l.length, l.reduce((n, s) => n + s.open, 0), l.reduce((n, s) => n + s.tasks, 0), l.reduce((n, s) => n + s.closedPeriod, 0)]; })}
        />
      </div>
    </section>
  );
}

function Controllers({ d }: { d: SupportData }) {
  return (
    <section id="s-controllers">
      <div className="sec">
        <div className="hd">Service controllers</div>
        <Tbl
          head={["Controller", "Tickets passed on (30 days)", "Tickets involved", "Open with them now"]}
          rows={d.controllers.map((c) => [d.viewableStaff.some((n) => norm(n) === norm(c.name)) ? <Link key="n" to={`/performance/${d.key}/rep/${encodeURIComponent(c.name)}`}><b>{c.name}</b></Link> : <b key="n">{c.name}</b>, c.movedOn, c.tickets, c.openNow])}
          empty="No service controllers on the list."
        />
        {d.managers.some((m) => m.movedOn > 0) ? <div className="hint">{d.managers.filter((m) => m.movedOn > 0).map((m) => `${m.name} (manager) also passed ${m.movedOn} tickets on.`).join(" ")}</div> : null}
        <div className="hint">A ticket is "passed on" when the person it is assigned to is changed to someone else. Last 30 days, resolved tickets.</div>
      </div>
    </section>
  );
}

function Queues({ d }: { d: SupportData }) {
  return (
    <section id="s-queues">
      <div className="sec alt">
        <div className="hd">Queues</div>
        <div className="grid2e">
          <div className="card up">
            <div className="ttl">Open tickets by desk <small>waiting on the customer or actionable</small></div>
            {d.queues.length ? <>
              <Bars labels={d.queues.map((q) => q.desk)} stacked unit="" series={[{ n: "Actionable", c: "#F5C451", v: d.queues.map((q) => q.actionable) }, { n: "Waiting on the customer", c: "#47CD9B", v: d.queues.map((q) => q.pending) }]} />
              <Legend items={[{ n: "Actionable", c: "#F5C451" }, { n: "Waiting on the customer", c: "#47CD9B" }]} />
            </> : <Note>No open tickets.</Note>}
          </div>
          <div className="card up">
            <div className="ttl">By desk</div>
            <Tbl head={["Desk", "Open", "Actionable", "Waiting", "Unassigned", "Out of SLA", "Vendor"]} rows={d.queues.map((q) => [<b key="d">{q.desk}</b>, q.open, q.actionable, q.pending, <Badge key="u" tone={q.unassigned > 0 ? "r" : "n"}>{q.unassigned}</Badge>, <Badge key="o" tone={q.outSla > 0 ? "a" : "n"}>{q.outSla}</Badge>, q.vendor])} />
          </div>
        </div>
      </div>
    </section>
  );
}

function Register({ d, sectionOf }: { d: SupportData; sectionOf: (n: string) => string | undefined }) {
  const [health, setHealth] = useState("all");
  const [desk, setDesk] = useState("all");
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  const rows = useMemo(() => d.tickets.register.rows.filter((r) => (health === "all" || healthOf(r) === health) && (desk === "all" || r.queue_group === desk) && (!q || `${r.ticket} ${r.subject} ${r.reseller} ${r.rep}`.toLowerCase().includes(q.toLowerCase()))), [d, health, desk, q]);
  return (
    <section id="s-escalations">
      <div className="sec">
        <div className="hd">Engagement register: open tickets, highest risk first</div>
        <div className="tools">
          <span className="muted">Health</span>
          {[["all", "All"], ["r", "Red"], ["a", "Amber"], ["g", "Green"], ["n", "Grey"]].map(([k, l]) => <button key={k} type="button" className={`pill ${health === k ? "on" : ""}`} onClick={() => setHealth(k)}>{l}</button>)}
          <span className="muted">Desk</span>
          {["all", ...d.tickets.groups.map((g) => g.group)].map((g) => <button key={g} type="button" className={`pill ${desk === g ? "on" : ""}`} onClick={() => setDesk(g)}>{g === "all" ? "All desks" : g}</button>)}
        </div>
        <div className="tools">
          <input className="pill" placeholder="Search ticket, subject, reseller or staff" value={q} onChange={(e) => setQ(e.target.value)} style={{ minWidth: 280 }} />
          <span className="muted">Columns</span>
          <button type="button" className={`pill ${!all ? "on" : ""}`} onClick={() => setAll(false)}>Key columns</button>
          <button type="button" className={`pill ${all ? "on" : ""}`} onClick={() => setAll(true)}>All columns</button>
        </div>
        <Dl title="Open tickets" count={shown(Math.min(rows.length, MAX_ROWS), rows.length)} open>
          <RegisterTable rows={rows.slice(0, MAX_ROWS)} teamOf={sectionOf} all={all} />
        </Dl>
        <div className="hint">{d.registerNote} Staff who also work the other division's desks keep their own section here.</div>
      </div>
    </section>
  );
}

function Tasks({ d }: { d: SupportData }) {
  const [f, setF] = useState("all");
  const projects = useMemo(() => [...new Map(d.tasks.rows.map((r) => [r.project ?? "", 0])).keys()].filter(Boolean), [d.tasks.rows]);
  const rows = d.tasks.rows.filter((r) => f === "all" || (f === "overdue" ? r.overdue : f === "vendor" ? r.is_vendor : r.project === f));
  const month = d.grid.middle.find((m) => m.period === "month");
  const people = d.staff.filter((s) => s.tasks > 0).sort((a, b) => b.tasks - a.tasks);
  return (
    <section id="s-tasks">
      <div className="sec alt">
        <div className="hd">Tasks {d.division === "Direct" ? "· field services and installation" : "· configuration, vendor and cancellations"}</div>
        <Kpis tiles>
          <Kpi value={d.tasks.total} label="Open tasks" />
          <Kpi value={d.grid.right[1].value} label="Overdue" tone={d.grid.right[1].value > 0 ? "bad" : "good"} />
          <Kpi value={d.grid.right[2].value} label="With vendors" />
          <Kpi value={month?.tasksCompleted ?? 0} label="Completed this month" tone="good" />
        </Kpis>
        <div className="grid2e" style={{ marginTop: 14 }}>
          <div className="card up">
            <div className="ttl">Open tasks per person</div>
            {people.length ? <Bars labels={people.slice(0, 12).map((s) => first(s.name))} unit=" tasks" series={[{ n: "Tasks", c: "#6CC3F0", v: people.slice(0, 12).map((s) => s.tasks) }]} /> : <Note>No open tasks.</Note>}
          </div>
          <div className="card up">
            <div className="ttl">Who has them</div>
            <Tbl head={["Staff", "Role", "Open tasks", "Overdue"]} rows={people.map((s) => [<b key="n">{s.name}</b>, <RoleChip key="r" role={s.role} label={s.roleLabel} />, s.tasks, <Badge key="o" tone={s.tasksOverdue > 0 ? "r" : "n"}>{s.tasksOverdue}</Badge>])} />
          </div>
        </div>
        <Dl title="Open tasks, oldest first" count={shown(Math.min(rows.length, MAX_ROWS), rows.length)} open>
          <div className="tools">
            <span className="muted">Show</span>
            {[["all", "All"], ["overdue", "Overdue"], ["vendor", "Vendor"], ...projects.filter((p) => p !== "Vendor").slice(0, 5).map((p) => [p, p])].map(([k, l]) => <button key={k} type="button" className={`pill ${f === k ? "on" : ""}`} onClick={() => setF(k)}>{l}</button>)}
          </div>
          <TaskList rows={rows.slice(0, MAX_ROWS)} />
        </Dl>
      </div>
    </section>
  );
}

function Sla({ d }: { d: SupportData }) {
  const s = d.sla;
  const tone = (v: number | null) => (v == null ? undefined : v < s.target ? ("bad" as const) : ("good" as const));
  return (
    <section id="s-sla">
      <div className="sec">
        <div className="hd">SLA control · target {s.target}%</div>
        <Kpis tiles>
          <Kpi value={s.responsePct != null ? `${s.responsePct}%` : "–"} label="Response SLA" sub={s.responsePct != null ? (s.responsePct < s.target ? `${(s.target - s.responsePct).toFixed(1)} points under target` : "on target") : ""} tone={tone(s.responsePct)} />
          <Kpi value={s.resolvePct != null ? `${s.resolvePct}%` : "–"} label="Resolve SLA" sub={s.resolvePct != null ? (s.resolvePct < s.target ? `${(s.target - s.resolvePct).toFixed(1)} points under target` : "on target") : ""} tone={tone(s.resolvePct)} />
          <Kpi value={s.outNow} label="Out of SLA now" sub="open tickets" tone={s.outNow > 0 ? "bad" : "good"} />
          <Kpi value={s.dueSoon} label="Due soon" sub="open tickets" />
        </Kpis>
        <div className="hint">Response and resolve SLA: the share of tickets resolved in the last 30 days, for customers with an SLA contract ({s.slaTickets} tickets), that were not out of SLA. Aluxium's Service Controllers dashboard counts differently, so its percentages can be lower.</div>
      </div>
    </section>
  );
}

function Hotspots({ d }: { d: SupportData }) {
  return (
    <section id="s-hotspots">
      <div className="sec alt">
        <div className="hd">Hotspots · who generates the tickets, last 30 days</div>
        <Tbl head={["Customer", "Tickets (30 days)", "Open now", "Reseller", "Most common tag"]} rows={d.hotspots.map((h) => [<b key="c">{h.client}</b>, h.tickets_30d, h.open_now, h.top_reseller ?? "", h.top_tag ?? ""])} empty="Nothing stands out." />
        <div className="hint">The customer is the first part of the ticket subject. Internal tickets and customers with fewer than 3 tickets are left out.</div>
      </div>
    </section>
  );
}

function Held({ d }: { d: SupportData }) {
  return (
    <section id="s-held">
      <div className="sec">
        <div className="hd">Also working on tickets that belong elsewhere</div>
        <HeldList rows={d.held.rows} />
        <div className="hint">Open tickets a {d.division} Support staff member holds in a desk that is not a Support desk (Projects, Vendor Management, Voice Ops and so on).</div>
      </div>
    </section>
  );
}

function Graphs({ d }: { d: SupportData }) {
  const days = d.daily.slice(-14);
  const bands = bandsInOrder(d.tickets.bands);
  const reg = d.tickets.register.rows;
  return (
    <section id="s-graphs">
      <div className="sec alt">
        <div className="hd">Graphs</div>
        <div className="grid2e">
          <div className="card up">
            <div className="ttl">Created and resolved <small>last 14 days</small></div>
            {days.length ? <><Lines labels={days.map((x) => x.day.slice(0, 2))} unit=" tickets" series={[{ n: "Created", c: "#6CC3F0", v: days.map((x) => x.created) }, { n: "Resolved", c: "#47CD9B", v: days.map((x) => x.resolved) }]} /><Legend items={[{ n: "Created", c: "#6CC3F0" }, { n: "Resolved", c: "#47CD9B" }]} /></> : <Note>No figures yet.</Note>}
          </div>
          <div className="card up">
            <div className="ttl">Open tickets by priority <small>per person</small></div>
            {d.byPriority.length ? <><Bars labels={d.byPriority.map((p) => first(p.agent))} stacked unit=" tickets" series={[{ n: "Priority 1", c: "#FF5C5C", v: d.byPriority.map((p) => p.p1) }, { n: "Priority 2", c: "#F5C451", v: d.byPriority.map((p) => p.p2) }, { n: "Priority 3", c: "#6CC3F0", v: d.byPriority.map((p) => p.p3) }, { n: "No priority", c: "#8A94A6", v: d.byPriority.map((p) => p.none) }]} /><Legend items={[{ n: "Priority 1", c: "#FF5C5C" }, { n: "Priority 2", c: "#F5C451" }, { n: "Priority 3", c: "#6CC3F0" }, { n: "No priority", c: "#8A94A6" }]} /></> : <Note>No open tickets.</Note>}
          </div>
          <div className="card up">
            <div className="ttl">Ageing since last progress <small>{reg.length} tickets in the engagement register</small></div>
            {bands.length ? <div style={{ display: "grid", gridTemplateColumns: "minmax(160px, 240px) 1fr", gap: 18, alignItems: "center" }}>
              <Pie parts={bands} />
              <div>{[...BAND_ORDER.map((n) => ({ n, c: BAND_COLOR[n], v: d.tickets.bands[n] ?? 0 })), ...bands.filter((m) => !(BAND_ORDER as readonly string[]).includes(m.n))].map((m) => <div key={m.n} style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", borderBottom: "1px solid rgba(var(--w),.07)" }}><span><i style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: m.c, marginRight: 8 }} />{m.n}</span><b>{m.v}</b></div>)}</div>
            </div> : <Note>No open tickets.</Note>}
          </div>
          <div className="card up">
            <div className="ttl">Tickets by who holds them <small>engagement register</small></div>
            <Bars labels={["With ICTGlobe", "Waiting on others"]} unit=" tickets" series={[{ n: "Tickets", c: "#F5C451", v: [d.tickets.tiles.withUs, d.tickets.tiles.withThem] }]} />
          </div>
        </div>
      </div>
    </section>
  );
}

// The race: who closed the most tickets this period, compared within the same role.
function RaceSection({ d, role, setRole }: { d: SupportData; role: string; setRole: (r: string) => void }) {
  const pool = d.staff.filter((s) => s.inRace);
  const roles = [...new Set(pool.map((s) => s.roleLabel))];
  const list = pool.filter((s) => role === "all" || s.roleLabel === role);
  const items: RaceItem[] = list.map((s) => ({
    name: s.name, value: s.closedPeriod, valueText: `${s.closedPeriod} closed`, endText: `${s.closedPeriod}`, sub: `${s.roleLabel} · ${s.open} open`,
    tip: [s.name, `${s.roleLabel} · ${s.section}`, `${s.closedPeriod} closed this period · ${s.closedToday} today`, `${s.open} open`],
  }));
  return (
    <section id="s-race">
      <div className="sec">
        <div className="hd">The race · tickets closed this period</div>
        <div className="tools">
          <span className="muted">Role</span>
          {["all", ...roles].map((r) => <button key={r} type="button" className={`pill ${role === r ? "on" : ""}`} onClick={() => setRole(r)}>{r === "all" ? "Everyone" : r}<span className="cnt">{r === "all" ? pool.length : pool.filter((s) => s.roleLabel === r).length}</span></button>)}
        </div>
        {list.length ? <><Podium items={items} title="Most tickets closed" /><Race items={items} title="Tickets closed this period" /></> : <Note>Nobody to show for this role yet.</Note>}
        <div className="hint">Service controllers pass tickets on and specialists close them, so pick a role to compare like with like.</div>
      </div>
    </section>
  );
}

function StaffSection({ d, section, setSection }: { d: SupportData; section: string; setSection: (s: string) => void }) {
  const list = d.staff.filter((s) => section === "all" || s.section === section);
  const can = (n: string) => d.viewableStaff.some((v) => norm(v) === norm(n));
  return (
    <section id="s-staff">
      <div className="sec alt">
        <div className="hd">{d.name} Portfolio · {d.staff.length} team members</div>
        <div className="tools">
          <span className="muted">Team</span>
          {["all", ...d.sections].map((s) => <button key={s} type="button" className={`pill ${section === s ? "on" : ""}`} onClick={() => setSection(s)}>{s === "all" ? "All teams" : s}<span className="cnt">{s === "all" ? d.staff.length : d.staff.filter((x) => x.section === s).length}</span></button>)}
        </div>
        {list.length ? (
          <div className="cels">
            {list.map((s, i) => (
              <div className="cc up" key={s.name} style={{ animationDelay: `${i * 0.04}s` }}>
                <div className="cc-h">
                  <span className="avl" style={{ background: colorFor(s.name) }}>{initials(s.name)}</span>
                  <div><div className="cc-n">{s.name}</div><div className="cc-u"><RoleChip role={s.role} label={s.roleLabel} /> {s.section}</div></div>
                  <span className="cc-rk">{s.open} open</span>
                </div>
                <div className="cc-st"><span><b>{s.pending}</b>waiting</span><span><b>{s.tasks}</b>tasks</span><span className={s.tasksOverdue > 0 ? "r" : ""}><b>{s.tasksOverdue}</b>overdue</span><span className="g"><b>{s.closedPeriod}</b>closed</span></div>
                <div className="cc-hl">
                  {s.reportsTo ? <div className="ln"><b>Reports to:</b><span>{s.reportsTo}</span></div> : null}
                  {s.note ? <div className="ln"><b>Role:</b><span>{s.note}</span></div> : null}
                  <div className="ln"><b>Elsewhere:</b><span>{s.held} held in other desks · {s.openOtherDivision} on the other division's desks</span></div>
                  <div className="ln"><b>Closed:</b><span>{s.closedPeriod} this period · {s.closedToday} today{s.avgDaysToClose != null ? ` · ${s.avgDaysToClose} days on average` : ""}</span></div>
                  <div className="bar7" title="Open tickets: actionable and waiting on the customer" style={{ display: "flex" }}>
                    <i style={{ width: `${(100 * Math.max(0, s.open - s.pending)) / Math.max(1, s.open)}%`, background: "#F5C451" }} /><i style={{ width: `${(100 * s.pending) / Math.max(1, s.open)}%`, background: "#47CD9B" }} />
                  </div>
                </div>
                {can(s.name) ? <Link className="cc-btn" to={`/performance/${d.key}/rep/${encodeURIComponent(s.name)}`} style={{ textDecoration: "none" }}>📂 View staff page</Link> : null}
              </div>
            ))}
          </div>
        ) : <Note>No staff in this section.</Note>}
        <div className="hint">Each person has their own page (open to them, their manager and admins). People who also work the other division's desks are counted here, with their tickets there shown separately.</div>
      </div>
    </section>
  );
}

const MOverview = memo(Overview), MHandoffs = memo(Handoffs), MControllers = memo(Controllers), MQueues = memo(Queues), MRegister = memo(Register), MTasks = memo(Tasks), MSla = memo(Sla), MHotspots = memo(Hotspots), MHeld = memo(Held), MGraphs = memo(Graphs), MRace = memo(RaceSection), MStaff = memo(StaffSection);

export function SupportPage({ divisionKey }: { divisionKey: "support" | "service-edge" }) {
  const [periodLabel, setPeriodLabel] = useState("Last 7 days");
  const code = SUPPORT_PERIODS.find(([l]) => l === periodLabel)?.[1] ?? "7d";
  const { data, isLoading, isError, error } = useSupport(divisionKey, code);
  const [summary, setSummary] = useState<Date | null>(null);
  const [drill, setDrill] = useState<DrillKey>("open");
  const [role, setRole] = useState("all");
  const [section, setSection] = useState("all");
  const nav = useMemo<[string, string][]>(() => {
    const base: [string, string][] = [["s-alerts", "🔔 Alerts"], ["s-overview", "📊 Overview"], ["s-handoffs", "🔁 " + (data?.division === "Channel" ? "Hand-offs" : "Workload")], ["s-controllers", "🎛 Controllers"], ["s-queues", "🗂 Queues"], ["s-escalations", "🚨 Register"], ["s-tasks", "🧰 Tasks"], ["s-sla", "⏱ SLA"], ["s-hotspots", "🔥 Hotspots"], ["s-held", "📌 Elsewhere"], ["s-graphs", "📈 Graphs"], ["s-race", "🏆 Race"], ["s-staff", "👤 Staff"]];
    return data?.canSummarise ? [...base, ["s-ai", "🤖 AI"]] : base;
  }, [data?.canSummarise, data?.division]);
  const sectionOf = useMemo(() => { const m = new Map((data?.staff ?? []).map((s) => [norm(s.name), s.section])); return (n: string) => m.get(norm(n)); }, [data?.staff]);
  const searchItems = useMemo(() => (!data ? [] : data.open.rows.map((r) => ({ ref: `#${r.ticket}`, title: r.subject ?? "", detail: `${r.agent ?? "Unassigned"} · ${r.desk ?? ""}`, tag: "Open ticket", url: r.url }))), [data]);
  if (isLoading) return <Loader />;
  if (isError || !data) return <DivisionError error={error} what={divisionKey === "support" ? "Channel Support" : "Direct Support"} />;
  return (
    <DivisionShell
      badge={data.name} period={data.period} periodLabel="Period (race and staff)" demo={data.demo} live={data.live} updated={ago(data.updatedAt)} nav={nav}
      accent={DIVISION_COLOR[divisionKey === "support" ? "support_resellers" : "support_service_edge"]} canExport={data.canExport} search={{ items: searchItems, placeholder: "Find a ticket…" }}
      periodPicker={{ options: SUPPORT_PERIODS.map(([l]) => l), value: periodLabel, onChange: setPeriodLabel, hint: "Changes who closed the most (Race and Staff). The card grid has its own fixed periods." }}
      notes={<>
        {data.stale ? <span className="muted">Showing the last answer while the figures refresh</span> : null}
        {data.missing ? <span className="muted" style={{ color: "var(--pk-bad)" }}>{data.missing} question{data.missing === 1 ? "" : "s"} could not be loaded</span> : null}
      </>}
    >
      <Alerts d={data} />
      <MOverview d={data} drill={drill} setDrill={setDrill} />
      <MHandoffs d={data} />
      <MControllers d={data} />
      <MQueues d={data} />
      <MRegister d={data} sectionOf={sectionOf} />
      <MTasks d={data} />
      <MSla d={data} />
      <MHotspots d={data} />
      <MHeld d={data} />
      <MGraphs d={data} />
      <MRace d={data} role={role} setRole={setRole} />
      <MStaff d={data} section={section} setSection={setSection} />
      {data.canSummarise ? (
        <AiSection id="s-ai" options={[{ key: "sum", label: "Write AI Summary", hint: "Where to focus, gaps to close, coaching and opportunities for the team", icon: <Sparkles size={17} />, onPick: () => setSummary(new Date()) }]}>
          {summary ? <GiaSummary when={summary} sections={supportSummary(data)} note="Built from this page's numbers only, only when asked. Suggestions to discuss, not a review. Only managers and admins can ask for this." onHide={() => setSummary(null)} /> : <p className="muted">No AI assistance requested yet. Use Ask GIA above to write a summary.</p>}
        </AiSection>
      ) : null}
    </DivisionShell>
  );
}
