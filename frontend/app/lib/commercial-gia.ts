import { rand } from "@/lib/operations";
import type { CommercialData, CommercialRepData } from "@/lib/commercial";
import type { ChecklistItem, GiaSection } from "@/lib/cel-gia";

// What "Ask GIA" hands back on the Commercial pages. Built by plain rules from the numbers on the page (no AI wording yet);
// the GIA agent will fill the same shapes later.
const pc = (v: number) => `${Math.round(v * 10) / 10}%`;
const first = (name: string) => String(name).split(" ")[0];
const list = (names: string[]) => (names.length <= 3 ? names.join(", ") : `${names.slice(0, 3).join(", ")} and ${names.length - 3} more`);

// The division summary (managers and admins).
export function divisionSummary(d: CommercialData): GiaSection[] {
  const o = d.overview;
  const under = d.race.filter((r) => r.status === "UNDER").map((r) => r.rep);
  const lowConv = d.quotes.byRep.filter((r) => r.issued >= 5 && r.conversion_pct < 20).map((r) => r.rep);
  const stuck = d.pipelineRows.filter((r) => (r.overdue_commitments ?? 0) > 0 || (r.no_next_action ?? 0) > 0).map((r) => r.rep);
  const top = d.race[0];
  return [
    { h: "Where to focus", color: "var(--pk-good)", lines: [
      o.target > 0 ? `${d.branch} is at ${pc(o.pctTarget)} of the month's target and ${pc(o.pctPace)} of the pace expected today.` : `${d.branch} has no monthly target set.`,
      o.quotesOver30 > 0 ? `${o.quotesOver30} of ${o.openQuotes} open quotes are over 30 days old (${rand(d.quotes.rows.filter((q) => q.age_days > 30).reduce((s, q) => s + q.mrc, 0))} MRC). Decide which to win or close.` : "No open quote is over 30 days old." ] },
    { h: "Gaps to close", color: "var(--pk-warn)", lines: [
      under.length ? `${under.length} of ${o.reps} reps are under half of their pace: ${list(under.map(first))}.` : "No rep is under half of their pace.",
      o.target > 0 ? `Gap to the branch target: ${rand(Math.max(0, o.target - o.newMrc))} of new MRC.` : "" ].filter(Boolean) },
    { h: "Coaching and training", color: "var(--pk-violet-t)", lines: [
      lowConv.length ? `Quote conversion is under 20% for ${list(lowConv.map(first))}. A look at how their quotes are followed up could help.` : "Quote conversion looks healthy across the team.",
      stuck.length ? `Ticket follow-through needs attention for ${list(stuck.map(first))} (overdue commitments or no next action).` : "Ticket follow-through is on track." ] },
    { h: "Opportunities", color: "var(--pk-sky-t)", lines: [
      top ? `${first(top.rep)} leads with ${rand(top.total_mrc)} total MRC.` : "No sales yet this month.",
      `${o.openQuotes} open quotes are worth ${rand(o.openQuotesMrc)} MRC in play.` ] },
  ];
}

// A rep's own summary and daily check list.
export function repSummary(r: CommercialRepData): GiaSection[] {
  const f = first(r.me.rep), m = r.me;
  const old = r.quotes.filter((q) => q.age_days > 30);
  const a = r.accountability;
  return [
    { h: "Where to focus", color: "var(--pk-good)", lines: [
      m.target > 0 ? `${f} is at ${pc(m.pct_target)} of the monthly target and ${pc(m.pct_pace)} of the pace expected today.` : "No target is set for this month.",
      old.length ? `${old.length} open quote${old.length === 1 ? " is" : "s are"} over 30 days old (${rand(old.reduce((s, q) => s + q.mrc, 0))} MRC). A call this week could win or close them.` : "No open quote is over 30 days old." ] },
    { h: "Gaps to close", color: "var(--pk-warn)", lines: [
      m.gap_to_target > 0 ? `${rand(m.gap_to_target)} of new MRC is still needed to reach the target.` : "The monthly target is already reached.",
      a ? `${a.red ?? 0} red and ${a.amber ?? 0} amber tickets, ${a.overdue_commitments ?? 0} overdue commitments.` : "No ticket pipeline figures for this month." ] },
    { h: "Coaching and training", color: "var(--pk-violet-t)", lines: [
      r.quoteStats ? `Quote conversion is ${pc(r.quoteStats.conversion_pct)} (${r.quoteStats.signed} signed of ${r.quoteStats.issued} issued).` : "No quote history yet.",
      a && (a.no_next_action ?? 0) > 0 ? `${a.no_next_action} tickets have no next action set.` : "Every ticket has a next action." ] },
    { h: "Opportunities", color: "var(--pk-sky-t)", lines: [
      `${f} is ranked #${r.rank} of ${r.teamSize} in ${r.branch}.`,
      `${r.quotes.length} open quote${r.quotes.length === 1 ? "" : "s"} worth ${rand(r.quotes.reduce((s, q) => s + q.mrc, 0))} MRC.` ] },
  ];
}

export function repChecklist(r: CommercialRepData): ChecklistItem[] {
  const items: ChecklistItem[] = [];
  const quotes = [...r.quotes].sort((a, b) => b.age_days - a.age_days);
  const old = quotes.filter((x) => x.age_days > 30);
  for (const q of old.slice(0, 8)) items.push({ priority: q.age_days > 60 ? "High" : "Medium", order: q.reference, task: `Follow up quote ${q.reference} (${q.company})`, why: `${q.age_days} days old, ${rand(q.mrc)} MRC. Win it or close it.` });
  if (old.length > 8) items.push({ priority: "Medium", order: "", task: `${old.length - 8} more quotes over 30 days old`, why: "See the open quotes list on the page." });
  for (const q of quotes.filter((x) => x.age_days > 7 && x.age_days <= 30).slice(0, 5)) items.push({ priority: "Low", order: q.reference, task: `Check in on quote ${q.reference} (${q.company})`, why: `${q.age_days} days since it was issued.` });
  const a = r.accountability;
  if (a?.red > 0) items.push({ priority: "High", order: "", task: `Work through ${a.red} red ticket${a.red === 1 ? "" : "s"}`, why: "Red means intervention is needed." });
  if (a?.overdue_commitments > 0) items.push({ priority: "High", order: "", task: `Close ${a.overdue_commitments} overdue commitment${a.overdue_commitments === 1 ? "" : "s"}`, why: "Promises made to resellers that are past their date." });
  if (a?.no_next_action > 0) items.push({ priority: "Medium", order: "", task: `Set a next action on ${a.no_next_action} ticket${a.no_next_action === 1 ? "" : "s"}`, why: "These tickets have nothing planned." });
  if (a?.outstanding_follow_ups > 0) items.push({ priority: "Medium", order: "", task: `Send ${a.outstanding_follow_ups} outstanding follow-up${a.outstanding_follow_ups === 1 ? "" : "s"}`, why: "Resellers are waiting to hear from you." });
  if (r.me.gap_to_target > 0) items.push({ priority: "Medium", order: "", task: `Plan today's calls toward the ${rand(r.me.gap_to_target)} gap to target`, why: `${pc(r.me.pct_target)} of the target so far.` });
  const rank = { High: 0, Medium: 1, Low: 2 };
  return items.sort((x, y) => rank[x.priority] - rank[y.priority]);
}
