import type { SupportData, SupportStaffData } from "@/lib/support";
import type { GiaSection } from "@/lib/cel-gia";

// What "Ask GIA" hands back on the Channel and Direct Support pages. Built by plain rules from the numbers on the page (no AI wording yet).
const first = (name: string) => String(name).split(" ")[0];
const list = (names: string[]) => (names.length <= 3 ? names.join(", ") : `${names.slice(0, 3).join(", ")} and ${names.length - 3} more`);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function supportSummary(d: SupportData): GiaSection[] {
  const t = d.tickets.tiles, k = d.kpis, h = d.handoffs;
  const red = d.staff.filter((s) => s.open > 0).sort((a, b) => b.open - a.open).slice(0, 3).map((s) => `${first(s.name)} (${s.open})`);
  const idle = d.staff.filter((s) => s.role !== "MG" && s.role !== "SC" && s.open > 0 && s.closedPeriod === 0).map((s) => first(s.name));
  const overdue = d.grid.right.find((c) => c.key === "overdueTasks")?.value ?? 0;
  return [
    { h: "Where to focus", color: "var(--pk-good)", lines: [
      `${plural(k.open, "ticket")} are open in ${d.name}: ${k.pending} waiting on the customer, ${t.red} red in the engagement register.`,
      k.outSla > 0 ? `${plural(k.outSla, "open ticket")} are out of SLA now.` : "No open ticket is out of SLA.",
      overdue > 0 ? `${plural(overdue, "task")} are overdue.` : "No task is overdue." ] },
    { h: "Gaps to close", color: "var(--pk-warn)", lines: [
      d.grid.left.find((c) => c.key === "unassigned")?.value ? `${plural(d.grid.left.find((c) => c.key === "unassigned")!.value, "ticket")} have no owner.` : "Every open ticket has an owner.",
      k.noReply > 0 ? `${plural(k.noReply, "ticket")} have no staff reply yet.` : "Every actionable ticket has had a staff reply.",
      d.sla.responsePct != null && d.sla.responsePct < d.sla.target ? `Response SLA is ${(d.sla.target - d.sla.responsePct).toFixed(1)} points under the ${d.sla.target}% target.` : "" ].filter(Boolean) },
    { h: "Coaching and training", color: "var(--pk-violet-t)", lines: [
      h ? `Last 30 days: ${h.avgReassigns} reassignments per ticket, ${h.resolvedByFirst}% resolved by the first person, ${h.replyWithin1h}% answered within an hour.` : "",
      red.length ? `Most open tickets: ${list(red)}.` : "",
      idle.length ? `${list(idle)} ${idle.length === 1 ? "has" : "have"} open tickets but has not closed any this period.` : "" ].filter(Boolean) },
    { h: "Opportunities", color: "var(--pk-sky-t)", lines: [
      ...d.grid.middle.filter((m) => m.period === "month").map((m) => `This month ${m.resolved} tickets were resolved against ${m.opened} opened${m.resolved >= m.opened ? ": the queue is shrinking." : ": the queue is growing."}`),
      ...[...d.staff].filter((s) => s.role !== "MG").sort((a, b) => b.closedPeriod - a.closedPeriod).slice(0, 1).map((s) => `${first(s.name)} leads with ${s.closedPeriod} closed this period.`) ] },
  ];
}

export function supportStaffSummary(v: SupportStaffData): GiaSection[] {
  const m = v.me, f = first(m.name);
  return [
    { h: "Where to focus", color: "var(--pk-good)", lines: [`${f} has ${plural(v.tickets.length, "open ticket")} and ${plural(v.tasks.length, "open task")}.`, v.held.length ? `${plural(v.held.length, "ticket")} sit in desks outside Support.` : ""].filter(Boolean) },
    { h: "Gaps to close", color: "var(--pk-warn)", lines: [m.tasksOverdue > 0 ? `${plural(m.tasksOverdue, "task")} are overdue.` : "No task is overdue."] },
    { h: "Coaching and training", color: "var(--pk-violet-t)", lines: [m.avgDaysToClose != null ? `Tickets take ${m.avgDaysToClose} days on average to close.` : "No closing history yet."] },
    { h: "Opportunities", color: "var(--pk-sky-t)", lines: [`${f} closed ${m.closedPeriod} ticket${m.closedPeriod === 1 ? "" : "s"} this period (${m.closedToday} today) and is #${v.rank} of ${v.teamSize} in ${v.section}.`] },
  ];
}
