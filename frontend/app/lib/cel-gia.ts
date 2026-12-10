import type { CelData, OpsRow } from "@/lib/operations";

// What "Ask GIA" hands back for a CEL's own page. Both are built by plain rules from this CEL's own numbers (no AI wording
// yet). When the GIA agent is built it will fill the same shapes, so the page does not change.
export interface GiaSection { h: string; color: string; lines: string[] }
export interface ChecklistItem { priority: "High" | "Medium" | "Low"; order: string; task: string; why: string }

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const first = (name: string) => String(name).split(" ")[0];
const isUntyped = (r: OpsRow) => !r.annuity_type || r.annuity_type === "not_captured";

// The AI summary: four fields aimed at helping this CEL improve.
export function celSummary(c: CelData): GiaSection[] {
  const { me, recap, completed, orders } = c;
  const f = first(me.cel);
  const days = (r: OpsRow) => num(r.days_in_stage);
  const over = orders.filter((r) => r.status === "Over stage limit" || (r.stage_limit && days(r) > num(r.stage_limit)));
  const oldest = [...orders].sort((x, y) => days(y) - days(x))[0];
  const stagnant = orders.filter((r) => r.status === "Stagnant").length;
  const pending = orders.filter((r) => r.status === "Pending cancellation").length;
  const tbc = orders.filter((r) => r.status === "Target TBC").length;
  const pace = num(me.on_pace_for), last = num(me.last_month);
  const untyped = completed.filter(isUntyped).length;
  const best = recap ? Math.max(num(recap.last_period), num(recap.prior_period), num(recap.three_periods_ago), num(recap.four_periods_ago)) : 0;
  const left = Math.max(num(c.team?.wd_left), 1);
  const needed = Math.max(0, Math.ceil((last + 1 - num(me.completed)) / left));

  const focus = [
    over.length > 0 ? `${over.length} of ${f}'s ${me.active} active orders are past the stage limit. Clearing these first gives the biggest improvement.` : `Nothing is past the stage limit across ${me.active} active orders. Keep it that way.`,
    oldest ? `Longest in its stage: ${oldest.order_ref} (${oldest.stage}), ${Math.round(days(oldest))} days.` : "No open orders in the portfolio right now.",
  ];
  const gaps = [
    pace < last ? `At the current pace ${f} finishes on about ${pace} orders, below last month's ${last}${needed > 0 ? `. About ${needed} a working day would beat last month` : ""}.` : `At the current pace ${f} finishes on about ${pace} orders, level with or above last month's ${last}.`,
    [stagnant ? `${stagnant} stagnant` : "", pending ? `${pending} pending cancellation` : "", (me.on_hold ?? 0) ? `${me.on_hold} on hold` : "", tbc ? `${tbc} with no target month` : ""].filter(Boolean).join(", ") || "No stagnant, pending-cancellation, on-hold or untargeted orders.",
  ];
  const train = untyped > 0
    ? [`${untyped} completed orders have no order type captured.`, "A reminder on capturing the type when closing an order keeps the reports accurate."]
    : ["Every completed order this period has its type captured.", "Nothing stands out from the numbers alone."];
  const opps = [
    me.streak >= 3 ? `A streak of ${me.streak} working days with completions. Worth keeping going.` : `${f} is ranked #${c.rank} of ${c.teamSize} this period.`,
    recap && best > 0 ? `Best of the last four periods was ${best} orders${num(me.completed) >= best ? ", already matched this period." : `, ${best - num(me.completed)} more would match it.`}` : "Not enough earlier periods to compare yet.",
  ];
  return [
    { h: "Where to focus", color: "var(--pk-good)", lines: focus },
    { h: "Gaps to close", color: "var(--pk-warn)", lines: gaps },
    { h: "Coaching and training", color: "var(--pk-violet-t)", lines: train },
    { h: "Opportunities", color: "var(--pk-sky-t)", lines: opps },
  ];
}

// The daily check list: what to do today, most urgent first, from the open orders.
export function celChecklist(c: CelData): ChecklistItem[] {
  const { me, orders, completed } = c;
  const days = (r: OpsRow) => num(r.days_in_stage);
  const lim = (r: OpsRow) => num(r.stage_limit);
  const byAge = (a: OpsRow, b: OpsRow) => days(b) - days(a);
  const used = new Set<string>();
  const take = (rows: OpsRow[]) => rows.filter((r) => !used.has(String(r.order_ref))).map((r) => { used.add(String(r.order_ref)); return r; });
  const items: ChecklistItem[] = [];
  const add = (priority: ChecklistItem["priority"], rows: OpsRow[], task: (r: OpsRow) => string, why: (r: OpsRow) => string, cap = 8, restTask = "") => {
    const list = take(rows);
    for (const r of list.slice(0, cap)) items.push({ priority, order: String(r.order_ref), task: task(r), why: why(r) });
    if (list.length > cap) items.push({ priority, order: "", task: restTask || `${list.length - cap} more orders of this kind`, why: "See the open orders list on the page." });
  };

  add("High", orders.filter((r) => r.high_priority).sort(byAge), (r) => `Move ${r.order_ref} forward (high priority, ${r.stage})`, (r) => `Flagged high priority, ${Math.round(days(r))} days in ${r.stage}.`);
  add("High", orders.filter((r) => r.status === "Pending cancellation").sort(byAge), (r) => `Confirm with the customer: ${r.order_ref}`, () => "Pending cancellation. Save it or close it properly.");
  add("High", orders.filter((r) => r.status === "Over stage limit" || (lim(r) && days(r) > lim(r))).sort(byAge), (r) => `Unblock ${r.order_ref} (${r.stage})`, (r) => `${Math.round(days(r))} days against a limit of ${lim(r)}.`, 10, "more orders past the stage limit");
  add("Medium", orders.filter((r) => r.status === "Stagnant").sort(byAge), (r) => `Chase ${r.order_ref} (${r.stage})`, (r) => `Stagnant for ${Math.round(days(r))} days.`, 6, "more stagnant orders");
  add("Medium", orders.filter((r) => lim(r) && days(r) / lim(r) > 0.8).sort(byAge), (r) => `Push ${r.order_ref} before it passes its limit`, (r) => `${Math.round(days(r))} of ${lim(r)} days used in ${r.stage}.`, 6, "more orders close to the limit");
  add("Low", orders.filter((r) => r.status === "Target TBC"), (r) => `Set a target month for ${r.order_ref}`, () => "No target month yet.", 5, "more orders with no target month");

  const untyped = completed.filter(isUntyped).length;
  if (untyped > 0) items.push({ priority: "Low", order: "", task: `Capture the order type on ${untyped} completed order${untyped === 1 ? "" : "s"}`, why: "Keeps the reports accurate." });

  const left = Math.max(num(c.team?.wd_left), 1);
  const need = Math.max(0, Math.ceil((num(me.last_month) + 1 - num(me.completed)) / left));
  if (need > 0) items.push({ priority: "Medium", order: "", task: `Aim to complete ${need} order${need === 1 ? "" : "s"} today`, why: `Beating last month's ${me.last_month} needs about ${need} a working day (${left} left).` });
  const rank = { High: 0, Medium: 1, Low: 2 };
  return items.sort((a, b) => rank[a.priority] - rank[b.priority]);
}
