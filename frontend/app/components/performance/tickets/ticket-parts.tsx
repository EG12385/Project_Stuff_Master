import { Badge, Kpi, Kpis, RefLink, Tbl } from "../operations/ui";
import type { TicketRow, TicketTally } from "@/lib/finance";

const yn = (v: unknown) => (v === true ? "Yes" : v === false ? "No" : "");

// Ticket building blocks shared by the "ticket engine" pages: Finance now, Support (Channel and Direct) next.
export const healthOf = (r: TicketRow): "r" | "a" | "g" | "n" => {
  const h = String(r.health_code ?? r.health ?? "").toLowerCase();
  return h.startsWith("r") ? "r" : h.startsWith("a") ? "a" : h.startsWith("g") ? "g" : "n";
};
export const HEALTH_LABEL = { r: "Red", a: "Amber", g: "Green", n: "Grey" } as const;
export const HEALTH_COLOR = { r: "#FF5C5C", a: "#F5C451", g: "#47CD9B", n: "#8A94A6" } as const;

// "Time since the last action" bands, in the order they are read, and their colours: green is fine, orange is watch, yellow needs
// attention, red is stagnant and goes to management.
export const BAND_ORDER = ["On track", "Monitor", "Attention required", "Stagnant / management review"] as const;
export const BAND_COLOR: Record<string, string> = { "On track": "#47CD9B", Monitor: "#FF8A5C", "Attention required": "#F5C451", "Stagnant / management review": "#FF5C5C" };
export const bandsInOrder = (bands: Record<string, number>) => [...BAND_ORDER.filter((b) => bands[b] != null), ...Object.keys(bands).filter((b) => !(BAND_ORDER as readonly string[]).includes(b))].map((n) => ({ n, c: BAND_COLOR[n] ?? "#8A94A6", v: bands[n] }));

export { RefLink };

// The headline tiles for a set of tickets (a division, or one person).
export function TicketKpis({ t, newClosed = true, tiles = false }: { t: TicketTally & { newIn?: number | null; closed?: number | null; periodLabel?: string | null }; newClosed?: boolean; tiles?: boolean }) {
  return (
    <Kpis tiles={tiles}>
      <Kpi value={t.open} label="Total open tickets" sub={`${t.unanswered} reseller messages unanswered`} />
      {newClosed ? <Kpi value={t.newIn ?? "–"} label="New in period" sub={t.newIn != null ? `${t.closed ?? 0} resolved / closed${t.periodLabel ? ` · ${t.periodLabel}` : ""}` : "no period figures yet"} /> : null}
      <Kpi value={t.green} label="Actively progressing" sub="green: healthy" tone="good" />
      <Kpi value={t.withThem} label="Awaiting reseller / vendor" sub="with an external party" />
      <Kpi value={t.withUs} label="Awaiting ICTGlobe action" sub={`${t.unassigned} unassigned`} tone={t.unassigned > 0 ? "bad" : undefined} />
      <Kpi value={t.amber} label="Requiring follow-up" sub="amber" />
      <Kpi value={t.red} label="Need intervention" sub="red" tone={t.red > 0 ? "bad" : "good"} />
      <Kpi value={t.stagnant} label="Stagnant (over 10 working days)" sub={`${t.noNext} with no next action`} tone={t.stagnant > 0 ? "bad" : "good"} />
      <Kpi value={t.overdue} label="Overdue commitments" sub="promises past their date" tone={t.overdue > 0 ? "bad" : "good"} />
      <Kpi value={t.mgmt} label="Need management assistance" sub="flagged for management" tone={t.mgmt > 0 ? "bad" : undefined} />
    </Kpis>
  );
}

// A list of tickets, most urgent first. Staff and team columns are for division lists; a person's own list leaves them out.
export function TicketTable({ rows, teamOf, showStaff = true, empty }: { rows: TicketRow[]; teamOf?: (name: string) => string | undefined; showStaff?: boolean; empty?: string }) {
  const head = ["Ticket", "Subject", "Queue", ...(showStaff ? ["Staff", ...(teamOf ? ["Team"] : [])] : []), "Health", "With", "Why", "Days since progress", "Age", "Next action", "Flags"];
  return (
    <Tbl
      head={head}
      empty={empty ?? "No tickets match."}
      rows={rows.map((r) => {
        const h = healthOf(r), who = r.rep ?? "Unassigned";
        const flags = [r.stagnant ? "Stagnant" : "", r.overdue_promise ? "Overdue promise" : "", r.unanswered ? "Unanswered" : "", r.no_next_action ? "No next action" : "", r.mgmt ? "Management" : "", r.aluxium_escalated ? "Escalated" : ""].filter(Boolean);
        return [
          <RefLink key="t" url={r.url}>#{r.ticket}</RefLink>, r.subject ?? "", r.queue_group ?? "",
          ...(showStaff ? [who, ...(teamOf ? [teamOf(who) ?? ""] : [])] : []),
          <Badge key="h" tone={h}>{HEALTH_LABEL[h]}</Badge>, r.with_whom ?? "", r.why ?? "", r.wd_since_progress ?? "", r.age_band ?? "", r.next_action || <span key="n" className="muted">none</span>,
          flags.length ? flags.map((f) => <Badge key={f} tone="a">{f}</Badge>) : "",
        ];
      })}
    />
  );
}

// Long text stays on one line in a table cell; the full words are in the hover text and in the exported workbook.
const Txt = ({ v, w = 260 }: { v?: string | null; w?: number }) => v ? <span title={v} style={{ display: "inline-block", maxWidth: w, overflow: "hidden", textOverflow: "ellipsis", verticalAlign: "bottom" }}>{v}</span> : null;
const when = (v?: string) => (v ? v.replace("T", " ").slice(0, 16) : "");

interface Col { h: string; cell: (r: TicketRow) => React.ReactNode; more?: boolean; staff?: boolean }

// The Finance "Escalations: open tickets, highest risk first" list. Key columns are what is read every day; "All columns" adds the
// rest of the register question (SLA detail, counts, every flag). Columns that only repeated another one are not shown: the queue
// group and health code (same as Queue and Health), the second Ball, the raw date-times, the age index, the as-at stamp and the
// helper tick-boxes behind the SLA words.
export const REGISTER_COLUMNS = (teamOf?: (name: string) => string | undefined): Col[] => [
  { h: "Ticket", cell: (r) => <RefLink url={r.url}>#{r.ticket}</RefLink> },
  { h: "Health", cell: (r) => { const h = healthOf(r); return <Badge tone={h}>{HEALTH_LABEL[h]}</Badge>; } },
  { h: "Queue", cell: (r) => r.queue_group ?? "" },
  { h: "Reseller", cell: (r) => <Txt v={r.reseller} w={180} /> },
  { h: "Subject", cell: (r) => <Txt v={r.subject} w={240} /> },
  { h: "Staff", cell: (r) => r.rep ?? "Unassigned", staff: true },
  { h: "Team", cell: (r) => teamOf?.(r.rep ?? "Unassigned") ?? "", staff: true },
  { h: "Why", cell: (r) => <Txt v={r.why} /> },
  { h: "Days since progress", cell: (r) => r.wd_since_progress ?? "" },
  { h: "Ageing", cell: (r) => r.age_band ?? "" },
  { h: "With", cell: (r) => r.with_whom ?? r.ball ?? "" },
  { h: "Next action", cell: (r) => r.next_action ? <Txt v={r.next_action} /> : <span className="muted">none</span> },
  { h: "Responsible", cell: (r) => r.responsible ?? "" },
  { h: "Blocker", cell: (r) => <Txt v={r.blocker} /> },
  { h: "Last meaningful", cell: (r) => r.last_meaningful ?? "" },
  { h: "Last reseller", cell: (r) => r.last_reseller ?? "" },
  { h: "Last internal", cell: (r) => r.last_internal ?? "" },
  { h: "Escalation", cell: (r) => <Txt v={r.escalation} w={180} /> },
  { h: "Status", cell: (r) => r.status ?? "" },
  { h: "Flags", cell: (r) => { const f = [r.stagnant ? "Stagnant" : "", r.overdue_promise ? "Overdue promise" : "", r.unanswered ? "Unanswered" : "", r.no_next_action ? "No next action" : "", r.mgmt ? "Management" : "", r.aluxium_escalated ? "Escalated in Aluxium" : ""].filter(Boolean); return f.length ? f.map((x) => <Badge key={x} tone="a">{x}</Badge>) : ""; } },
  // Under "All columns"
  { h: "Priority", cell: (r) => r.priority ?? "", more: true },
  { h: "Type", cell: (r) => r.ticket_type ?? "", more: true },
  { h: "Days since last logged", cell: (r) => r.wd_since_logged ?? "", more: true },
  { h: "Why the ball is there", cell: (r) => <Txt v={r.ball_why} />, more: true },
  { h: "All reasons", cell: (r) => <Txt v={r.why_all} w={320} />, more: true },
  { h: "All escalations", cell: (r) => <Txt v={r.escalation_all} w={220} />, more: true },
  { h: "Customer SLA", cell: (r) => r.customer_sla ?? "", more: true },
  { h: "First response SLA", cell: (r) => r.first_response_sla ?? "", more: true },
  { h: "First response detail", cell: (r) => <Txt v={r.first_response_detail} />, more: true },
  { h: "Resolution SLA", cell: (r) => r.resolution_sla ?? "", more: true },
  { h: "Resolution detail", cell: (r) => <Txt v={r.resolution_detail} />, more: true },
  { h: "SLA deadline", cell: (r) => when(r.sla_deadline_at), more: true },
  { h: "Days unanswered", cell: (r) => r.unans_wd ?? "", more: true },
  { h: "Reseller messages since reply", cell: (r) => r.reseller_msgs_since_reply ?? "", more: true },
  { h: "Reseller messages", cell: (r) => r.reseller_msgs ?? "", more: true },
  { h: "Replies", cell: (r) => r.replies ?? "", more: true },
  { h: "Notes", cell: (r) => r.notes ?? "", more: true },
  { h: "Internal emails", cell: (r) => r.internal_emails ?? "", more: true },
  { h: "Repeat follow-up", cell: (r) => yn(r.repeat_fu), more: true },
  { h: "Overdue (pending)", cell: (r) => yn(r.pending_overdue), more: true },
  { h: "Quote stuck", cell: (r) => yn(r.quote_stuck), more: true },
  { h: "Closure due", cell: (r) => yn(r.closure_due), more: true },
  { h: "No reply", cell: (r) => yn(r.no_reply), more: true },
  { h: "No follow-up", cell: (r) => yn(r.no_follow_up), more: true },
  { h: "Busy, no progress", cell: (r) => yn(r.busy_no_progress), more: true },
  { h: "Reseller inferred", cell: (r) => yn(r.reseller_inferred), more: true },
  { h: "Score", cell: (r) => r.score ?? "", more: true },
];

export function RegisterTable({ rows, teamOf, all = false, empty }: { rows: TicketRow[]; teamOf?: (name: string) => string | undefined; all?: boolean; empty?: string }) {
  const cols = REGISTER_COLUMNS(teamOf).filter((c) => (all || !c.more) && (teamOf || c.h !== "Team"));
  return <Tbl head={cols.map((c) => c.h)} empty={empty ?? "No tickets match."} rows={rows.map((r) => cols.map((c) => c.cell(r)))} />;
}
