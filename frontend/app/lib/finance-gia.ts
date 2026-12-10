import type { FinanceData, FinanceStaffData, TicketRow } from "@/lib/finance";
import type { ChecklistItem, GiaSection } from "@/lib/cel-gia";

// What "Ask GIA" hands back on the Finance pages. Built by plain rules from the numbers on the page (no AI wording yet);
// the GIA agent will fill the same shapes later.
const first = (name: string) => String(name).split(" ")[0];
const list = (names: string[]) => (names.length <= 3 ? names.join(", ") : `${names.slice(0, 3).join(", ")} and ${names.length - 3} more`);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const yes = (v: unknown) => v === true;

// The division summary (managers and admins).
export function financeSummary(d: FinanceData): GiaSection[] {
  const t = d.tickets.tiles, b = d.billing;
  const redStaff = d.staff.filter((s) => s.red > 0).sort((a, c) => c.red - a.red).map((s) => `${first(s.name)} (${s.red})`);
  const idle = d.staff.filter((s) => s.open > 0 && s.closedPeriod === 0).map((s) => first(s.name));
  const topByTeam = d.teams.map((tm) => ({ tm, top: d.staff.filter((s) => s.team === tm).sort((a, c) => c.closedPeriod - a.closedPeriod)[0] })).filter((x) => x.top && x.top.closedPeriod > 0);
  const over10 = b.all?.to_bill_over_10_days ?? 0;
  return [
    { h: "Where to focus", color: "var(--pk-good)", lines: [
      `${plural(t.open, "ticket")} are open: ${t.red} red, ${t.amber} amber, ${t.green} green. ${t.withUs} are with ICTGlobe and ${t.withThem} are waiting on the other side.`,
      t.stagnant > 0 ? `${plural(t.stagnant, "ticket")} have had no progress for more than 10 working days. Decide who unblocks them.` : "No ticket is stagnant.",
      t.mgmt > 0 ? `${plural(t.mgmt, "ticket")} need management assistance.` : "" ].filter(Boolean) },
    { h: "Gaps to close", color: "var(--pk-warn)", lines: [
      t.unassigned > 0 ? `${plural(t.unassigned, "ticket")} have no owner. Give each one a staff member today.` : "Every ticket has an owner.",
      t.overdue > 0 ? `${plural(t.overdue, "promise")} to customers are past their date.` : "No promise to a customer is overdue.",
      t.noNext > 0 ? `${plural(t.noNext, "ticket")} have no next action set.` : "Every ticket has a next action.",
      over10 > 0 ? `${plural(over10, "order")} have been waiting more than 10 days to be billed.` : "", b.abRemovals.total > 0 ? `${plural(b.abRemovals.total, "AB removal")} are still outstanding.` : "" ].filter(Boolean) },
    { h: "Coaching and training", color: "var(--pk-violet-t)", lines: [
      redStaff.length ? `Most red tickets: ${list(redStaff)}. A short walk-through of their toughest cases could help.` : "No staff member is carrying red tickets.",
      idle.length ? `${list(idle)} ${idle.length === 1 ? "has" : "have"} open tickets but has not closed any this period.` : "Everyone with open tickets has closed work this period." ] },
    { h: "Opportunities", color: "var(--pk-sky-t)", lines: [
      t.newIn != null && t.closed != null ? `${t.closed} tickets were closed against ${t.newIn} new in ${t.periodLabel ?? "the period"}${t.closed >= t.newIn ? ": the queue is shrinking." : ": the queue is growing."}` : "",
      ...topByTeam.map((x) => `${x.tm}: ${first(x.top.name)} leads with ${x.top.closedPeriod} closed.`) ].filter(Boolean) },
  ];
}

// A staff member's own summary and daily check list.
export function staffSummary(v: FinanceStaffData): GiaSection[] {
  const m = v.me, f = first(m.name);
  return [
    { h: "Where to focus", color: "var(--pk-good)", lines: [
      `${f} has ${plural(m.open, "open ticket")}: ${m.red} red, ${m.amber} amber, ${m.green} green.`,
      m.stagnant > 0 ? `${plural(m.stagnant, "ticket")} have had no progress for more than 10 working days.` : "No ticket is stagnant." ] },
    { h: "Gaps to close", color: "var(--pk-warn)", lines: [
      m.overdue > 0 ? `${plural(m.overdue, "promise")} to customers are past their date.` : "No promise to a customer is overdue.",
      m.noNext > 0 ? `${plural(m.noNext, "ticket")} have no next action set.` : "Every ticket has a next action.",
      m.unanswered > 0 ? `${plural(m.unanswered, "customer message")} have no reply yet.` : "" ].filter(Boolean) },
    { h: "Coaching and training", color: "var(--pk-violet-t)", lines: [
      m.avgDaysToClose != null ? `Tickets take ${m.avgDaysToClose} days on average to close.` : "No closing history yet.",
      m.mgmt > 0 ? `${plural(m.mgmt, "ticket")} are with management. Ask what is needed to move them.` : "No ticket is waiting on management." ] },
    { h: "Opportunities", color: "var(--pk-sky-t)", lines: [
      `${f} closed ${m.closedPeriod} ticket${m.closedPeriod === 1 ? "" : "s"} this period (${m.closedToday} today) and is #${v.rank} of ${v.teamSize} in ${v.team}.` ] },
  ];
}

export function staffChecklist(v: FinanceStaffData): ChecklistItem[] {
  const items: ChecklistItem[] = [];
  for (const r of v.tickets as TicketRow[]) {
    const wd = r.wd_since_progress ?? 0, ref = `#${r.ticket}`, name = r.subject ?? "";
    const reasons = [yes(r.unanswered) ? "customer message has no reply" : "", yes(r.overdue_promise) ? "a promise is overdue" : "", yes(r.stagnant) ? `no progress for ${wd} working days` : "", yes(r.no_next_action) ? "no next action set" : "", yes(r.mgmt) ? "management assistance needed" : ""].filter(Boolean);
    const red = (r.health_code ?? r.health ?? "").toString().toLowerCase().startsWith("r"), amber = (r.health_code ?? r.health ?? "").toString().toLowerCase().startsWith("a");
    if (!reasons.length && !red && !amber) continue;
    items.push({ priority: red || yes(r.unanswered) || yes(r.stagnant) ? "High" : amber || yes(r.overdue_promise) ? "Medium" : "Low", order: ref, task: `${r.next_action ? `${r.next_action}: ` : "Work on "}${name}`, why: reasons.join("; ") || (red ? "Red: needs intervention." : "Amber: keep it moving.") });
  }
  const rank = { High: 0, Medium: 1, Low: 2 };
  const sorted = items.sort((a, b) => rank[a.priority] - rank[b.priority]);
  return sorted.length > 15 ? [...sorted.slice(0, 15), { priority: "Medium", order: "", task: `${sorted.length - 15} more tickets need attention`, why: "See the ticket list on the page." }] : sorted;
}
