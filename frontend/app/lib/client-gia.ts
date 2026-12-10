import { rand } from "@/lib/operations";
import type { ClientData } from "@/lib/client";
import type { GiaSection } from "@/lib/cel-gia";

// What "Write AI Summary" hands back on a client page: open opportunities and what could be proposed to this client. Built by plain rules
// from this client's own records (no model wording yet, like the other GIA pages); the GIA agent will fill the same shape later.
const monthName = (ym: string) => (ym ? new Date(`${ym}-01T00:00:00`).toLocaleDateString("en-ZA", { month: "short", year: "numeric" }) : "");
const kindCount = (c: ClientData, k: string) => c.services.filter((s) => s.kind === k).length;

export function clientOpportunities(c: ClientData): GiaSection[] {
  const s = c.summary;
  const soon = c.sofs.filter((x) => !x.month_to_month && (x.months_left ?? 99) <= 6);
  const m2m = c.sofs.filter((x) => x.month_to_month);
  const draft = c.ninjaOrders.filter((o) => o.status === "DRAFT");
  const have = { conn: kindCount(c, "Connectivity"), host: kindCount(c, "Hosting and cloud"), voice: kindCount(c, "Voice") + (c.voice ? 1 : 0) };
  const open = c.openQuotes.length ? [`${c.openQuotes.length} open quote${c.openQuotes.length === 1 ? "" : "s"} for this client, worth ${rand(c.openQuotes.reduce((t, q) => t + q.mrc, 0))} MRC. The oldest is ${c.openQuotes[0].age_days} days old (${c.openQuotes[0].order_ref || `quote ${c.openQuotes[0].reference}`}). Follow up before it goes cold.`] : ["No open quote for this client right now."];
  const renew: string[] = [];
  if (soon.length) renew.push(`${soon.length} SOF${soon.length === 1 ? "" : "s"} end within 6 months (${rand(soon.reduce((t, x) => t + x.mrc, 0))} per month), the first in ${monthName(soon[0].expires)}. Start the renewal or upgrade conversation now, before the client looks elsewhere.`);
  if (m2m.length) renew.push(c.kind === "reseller" ? `${m2m.length} SOF${m2m.length === 1 ? " is" : "s are"} month to month on paper (${rand(m2m.reduce((t, x) => t + x.mrc, 0))} per month). This reseller bills its own clients, so these may not be billed by us. Confirm the real terms with the reseller.` : `${m2m.length} SOF${m2m.length === 1 ? " is" : "s are"} month to month (${rand(m2m.reduce((t, x) => t + x.mrc, 0))} per month). A fixed term would secure that revenue.`);
  if (!renew.length) renew.push("No SOF ends in the next 6 months.");
  const gaps: string[] = [];
  if (!have.voice && (have.conn || have.host)) gaps.push("No voice service found. Voice or hosted PBX would be a natural addition to the connectivity and hosting already billed.");
  if (!have.host && have.conn) gaps.push("Connectivity only. Hosting, backup or cloud services could be proposed.");
  if (!have.conn && have.host) gaps.push("Hosting only. A connectivity link would complete the picture.");
  // A reseller or business partner deals with its own clients: we never approach those clients for direct sales (a breach of contract). Proposals go to the reseller to confirm.
  const partnerAcct = c.kind !== "direct";
  if (partnerAcct && c.customerBase.length === 0) gaps.push(`${c.ninjaClients?.clients.length ? `Billing has no customers under this account (Ninja lists ${c.ninjaClients.clients.length}).` : "No customers are recorded under this account."} Do not approach the clients behind its SOFs for direct sales: they belong to the reseller / business partner, and that would breach the contract. Send any proposal to the reseller / business partner to confirm. If those clients should be on record here, ask them to confirm which clients sit behind these SOFs.`);
  if (partnerAcct && c.customerBase.length > 0) { const idle = c.customerBase.filter((k) => k.services === 0 && !k.stopped).length; if (idle) gaps.push(`${idle} of its ${c.customerBase.length} customers have no billed service yet. Suggest to the reseller / business partner that they may be ready for a first order. Do not approach those customers directly.`); }
  if (draft.length) gaps.push(`${draft.length} order${draft.length === 1 ? "" : "s"} started in Ninja but not finished (${[...new Set(draft.map((d) => d.type))].join(", ")}). Ask whether ${partnerAcct ? "the reseller / business partner" : "the client"} needs help to complete ${draft.length === 1 ? "it" : "them"}.`);
  if (!gaps.length) gaps.push("The services billed look well rounded. Nothing obvious is missing.");
  const watch: string[] = [];
  if (c.stop_supply) watch.push("Supply is stopped on this account.");
  if (c.kind !== "reseller" && s.last_billed && Date.now() - new Date(s.last_billed).getTime() > 62 * 86400000) watch.push(`Last billed ${new Date(s.last_billed).toLocaleDateString("en-ZA")}, more than two months ago. Check the account is still active.`);
  const sum = c.serviceSummary;
  const removed = sum.rows.filter((r) => r.removed > 0);
  if (removed.length) watch.push(`${removed.length} service${removed.length === 1 ? "" : "s"} on active SOFs were taken off billing (about ${rand(sum.totals.removedMonthly)} per month, SOF still active). They may be cancelled and the SOF out of date. Check before proposing anything.`);
  if (c.partner?.account) watch.push(`This client sits under ${c.partner.name} (${c.partner.account}). Send proposals to the business partner to confirm rather than approaching the client directly.`);
  if (!watch.length) watch.push("No warning signs on the account.");
  // Sold on an active SOF but billing has never had a line for it.
  const never = sum.rows.filter((r) => r.not_billed > 0).sort((a, b) => (b.sold_monthly - b.billed_monthly) - (a.sold_monthly - a.billed_monthly));
  const unbilled: string[] = never.length
    ? [`${never.length} service${never.length === 1 ? " is" : "s are"} sold on active SOFs but have never been billed, worth about ${rand(sum.totals.notBilledMonthly)} per month: ${never.slice(0, 5).map((r) => `${r.name}${r.not_billed > 1 ? ` x${r.not_billed}` : ""} (${rand(r.sold_monthly - r.billed_monthly)})`).join("; ")}${never.length > 5 ? `; and ${never.length - 5} more` : ""}.`,
       partnerAcct ? "Raise it with the reseller / business partner first: some of these may be billed outside our billing, or be services they bill to their own clients. Then ask Billing to add what is ours." : "Check with Billing whether these should be billed, or whether the SOF needs correcting."]
    : ["Every service sold on an active SOF has been billed at some point."];
  return [
    { h: "Open opportunities", color: "var(--pk-good)", lines: open },
    { h: "Sold but never billed", color: "var(--pk-warn)", lines: unbilled },
    { h: "Renewals and terms", color: "var(--pk-warn)", lines: renew },
    { h: "Services that could be proposed", color: "var(--pk-sky-t)", lines: gaps },
    { h: "Watch", color: "var(--pk-violet-t)", lines: watch },
  ];
}
