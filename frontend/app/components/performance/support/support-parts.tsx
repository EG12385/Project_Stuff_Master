import { Badge, RefLink, Tbl } from "../operations/ui";
import type { HeldTicket, SupportTask, SupportTicket } from "@/lib/support";

// Building blocks shared by the Channel / Direct Support page and a Support staff member's own page. Every ticket and task number opens Aluxium in a new tab.
const norm = (s?: string) => String(s ?? "").replace(/\s+/g, " ").trim().toLowerCase();
const Txt = ({ v, w = 260 }: { v?: string | null; w?: number }) => (v ? <span title={v} style={{ display: "inline-block", maxWidth: w, overflow: "hidden", textOverflow: "ellipsis", verticalAlign: "bottom" }}>{v}</span> : null);

export const RoleChip = ({ role, label }: { role: string; label: string }) => <span className={`sg-role ${role}`}>{label}</span>;

const slaBadge = (s?: string) => (s === "out_sla" ? <Badge tone="r">Out of SLA</Badge> : s === "due_soon" ? <Badge tone="a">Due soon</Badge> : s ? <Badge tone="g">OK</Badge> : "");

// The staff member on a ticket; a short label when they belong to the other Support division (a person may work the other division's desks).
const Who = ({ name, division, staffDivision }: { name?: string; division: string; staffDivision: Record<string, string> }) => {
  const mine = staffDivision[norm(name)];
  return <>{name ?? "Unassigned"}{mine && mine !== division ? <span className="sg-other" title={`${name} is on the ${mine} Support team`}>{mine} team</span> : null}</>;
};

export function TicketList({ rows, division, staffDivision, showStaff = true, empty }: { rows: SupportTicket[]; division: string; staffDivision: Record<string, string>; showStaff?: boolean; empty?: string }) {
  return (
    <Tbl
      name="Tickets" empty={empty ?? "No tickets here. 🎉"}
      head={["Ticket", "Subject", "Desk", "Client", ...(showStaff ? ["Staff"] : ["Belongs to"]), "Status", "Priority", "Age (days)", "Hours since update", "Response SLA", "Resolve SLA", "Vendor"]}
      rows={rows.map((r) => [
        <RefLink key="t" url={r.url}>#{r.ticket}</RefLink>, <Txt key="s" v={r.subject} w={300} />, r.desk ?? "", <Txt key="c" v={r.client} w={180} />,
        showStaff ? <Who key="w" name={r.agent} division={division} staffDivision={staffDivision} /> : (r.belongsElsewhere ? `${r.division} desk` : "This division"),
        r.status ?? "", r.priority ?? "", r.age_days ?? "", r.hours_since_update ?? "", slaBadge(r.sla_response_state), slaBadge(r.sla_resolve_state), r.with_vendor ? <Badge key="v" tone="a">Vendor</Badge> : "",
      ])}
    />
  );
}

export function TaskList({ rows, showStaff = true, empty }: { rows: SupportTask[]; showStaff?: boolean; empty?: string }) {
  return (
    <Tbl
      name="Tasks" empty={empty ?? "No tasks here. 🎉"}
      head={["Task", "Title", ...(showStaff ? ["Staff"] : []), "Project", "Stage", "Assigned", "Age (days)", "Overdue", "Ticket"]}
      rows={rows.map((r) => [
        <RefLink key="t" url={r.url}>#{r.task}</RefLink>, <Txt key="s" v={r.title} w={340} />, ...(showStaff ? [r.agent ?? ""] : []), r.project ?? "", r.stage ?? "", r.assigned_on ?? "", r.age_days ?? "",
        r.overdue ? <Badge key="o" tone="r">Overdue</Badge> : "", r.ticket_url ? <RefLink key="k" url={r.ticket_url}>#{r.ticket_id}</RefLink> : "",
      ])}
    />
  );
}

export function HeldList({ rows, showStaff = true, empty }: { rows: HeldTicket[]; showStaff?: boolean; empty?: string }) {
  return (
    <Tbl
      name="Held in other desks" empty={empty ?? "Nobody is holding tickets in other desks. 🎉"}
      head={["Ticket", "Subject", ...(showStaff ? ["Held by"] : []), "Desk", "Status", "Client", "Created", "Age (days)"]}
      rows={rows.map((r) => [<RefLink key="t" url={r.url}>#{r.ticket}</RefLink>, <Txt key="s" v={r.subject} w={300} />, ...(showStaff ? [r.agent ?? ""] : []), r.desk ?? "", r.status ?? "", <Txt key="c" v={r.client} w={180} />, r.created_on ?? "", r.age_days ?? ""])}
    />
  );
}
