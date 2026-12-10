import type { ChecklistItem } from "@/lib/cel-gia";
import type { OperationsData, OpsRow } from "@/lib/operations";

// "No CEL assigned" / "Unassigned" is a bucket for orders nobody owns, not a person.
const isNoCel = (name: unknown) => !name || /^(no cel|unassigned)/i.test(String(name).trim());

// The Operations manager's daily check list, built by plain rules from the live figures on the page (no AI wording yet; the GIA agent
// will fill the same shape later). Most urgent first. It is about what the manager should chase today, not a review of anyone.
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const days = (r: OpsRow) => num(r.days_in_stage);
const lim = (r: OpsRow) => num(r.stage_limit);
const over = (r: OpsRow) => lim(r) > 0 && days(r) > lim(r) && r.status !== "Target TBC";
const first = (n: string) => String(n).split(" ")[0];

export function opsChecklist(d: OperationsData): ChecklistItem[] {
  const reg = d.orders.register.rows;
  const byAge = (a: OpsRow, b: OpsRow) => days(b) - days(a);
  const used = new Set<string>();
  const take = (rows: OpsRow[]) => rows.filter((r) => !used.has(String(r.order_ref))).map((r) => { used.add(String(r.order_ref)); return r; });
  const items: ChecklistItem[] = [];
  const add = (priority: ChecklistItem["priority"], rows: OpsRow[], task: (r: OpsRow) => string, why: (r: OpsRow) => string, cap: number, rest: string) => {
    const list = take(rows);
    for (const r of list.slice(0, cap)) items.push({ priority, order: String(r.order_ref), task: task(r), why: why(r) });
    if (list.length > cap) items.push({ priority, order: "", task: `${list.length - cap} more ${rest}`, why: "See the live order register on the page." });
  };
  const who = (r: OpsRow) => (isNoCel(r.cel) ? "nobody" : first(String(r.cel)));

  add("High", reg.filter((r) => r.high_priority && over(r)).sort(byAge), (r) => `Get a date from ${who(r)} for ${r.order_ref} (high priority)`, (r) => `${Math.round(days(r))} days in ${r.stage}, limit ${lim(r)}.`, 8, "high priority orders past their limit");
  add("High", reg.filter((r) => isNoCel(r.cel) && over(r)).sort(byAge), (r) => `Give ${r.order_ref} a CEL`, (r) => `Past its limit (${Math.round(days(r))} of ${lim(r)} days) and nobody owns it.`, 6, "orders with no CEL");
  add("High", reg.filter((r) => r.status === "Pending cancellation").sort(byAge), (r) => `Confirm the outcome with ${who(r)}: ${r.order_ref}`, () => "Pending cancellation. Save it or close it properly.", 5, "orders pending cancellation");
  add("High", reg.filter(over).sort(byAge), (r) => `Ask ${who(r)} what is blocking ${r.order_ref} (${r.stage})`, (r) => `${Math.round(days(r) - lim(r))} days past the ${lim(r)}-day limit.`, 8, "orders past their stage limit");

  // The CELs holding the most missed orders: one line each, so the conversation is about the portfolio, not only single orders.
  for (const c of d.sla.byCel.filter((x) => x.over >= 5 && !isNoCel(x.cel)).slice(0, 4)) {
    items.push({ priority: "Medium", order: "", task: `Review ${c.over} missed orders with ${first(c.cel)}`, why: `${c.over} of ${c.open} open orders are past their limit; the longest is ${c.worst} days over.` });
  }
  add("Medium", reg.filter((r) => r.status === "Stagnant").sort(byAge), (r) => `Chase ${r.order_ref} with ${who(r)}`, (r) => `Stagnant for ${Math.round(days(r))} days.`, 5, "stagnant orders");
  add("Medium", reg.filter((r) => lim(r) > 0 && days(r) / lim(r) > 0.8 && days(r) <= lim(r)).sort(byAge), (r) => `Push ${r.order_ref} before it passes its limit`, (r) => `${Math.round(days(r))} of ${lim(r)} days used in ${r.stage}.`, 5, "orders close to their limit");

  const b = d.billing.all, c = d.churn.all;
  if (num(b?.to_bill_over_10_days) > 0) items.push({ priority: "Medium", order: "", task: `Ask finance to bill ${b!.to_bill_over_10_days} order${b!.to_bill_over_10_days === 1 ? "" : "s"} waiting more than 10 days`, why: `${b!.to_be_billed} orders are ready to be billed in total.` });
  if (num(c?.overdue) > 0) items.push({ priority: "High", order: "", task: `Clear ${c!.overdue} overdue AB removal${c!.overdue === 1 ? "" : "s"}`, why: "A billing run has already passed with the AB still active." });
  if (num(c?.overbilling_risk) > 0) items.push({ priority: "High", order: "", task: `Check ${c!.overbilling_risk} order${c!.overbilling_risk === 1 ? "" : "s"} at risk of over-billing`, why: "Billed after the last billing date while the AB is still active." });
  add("Low", reg.filter((r) => r.status === "Target TBC").sort(byAge), (r) => `Set a target month for ${r.order_ref}`, () => "No target month yet.", 4, "orders with no target month");

  const rank = { High: 0, Medium: 1, Low: 2 };
  return items.sort((a, b2) => rank[a.priority] - rank[b2.priority]);
}
