// The client page of a Commercial division (one client account of a CRM), built from the saved Metabase questions of the collection
// "SLiM Data Collections" (492 to 498, see libs/metabase.js). Like libs/commercial.js this only reshapes what Metabase answered.
import { ALUXIUM_LINK_ORIGIN } from "./order-links.js";

const rows = (data, id) => (Array.isArray(data?.[id]) ? data[id] : []);
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);
// Product descriptions in billing can carry HTML ("<p>Octotel FTTH</p>"); the page shows plain text.
const str = (v) => (v == null ? "" : String(v).replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim());
const month = (iso) => (iso ? String(iso).slice(0, 7) : "");

// The account number in front of a billing name: "IEMI003 - EM-i.T Technologies" gives IEMI003.
export const accountOf = (name) => (/^([A-Za-z0-9-]{3,24})\s+-\s+/.exec(String(name ?? "")) || [])[1] || "";

// How the client is described to the CRM: a reseller / business partner, a direct customer, or a direct customer under a partner.
export const clientKind = (h) => {
  const t = str(h.type).toLowerCase();
  if (t === "reseller") return { label: "Reseller / Business Partner", kind: "reseller" };
  if (t === "wholesaler") return { label: "Wholesaler", kind: "wholesaler" };
  if (t === "vsp") return { label: "VSP", kind: "vsp" };
  if (h.parent_id) return { label: "Direct customer", kind: "direct", partner: { account: str(h.partner_account), name: str(h.partner_name) } };
  return { label: "Direct customer", kind: "direct" };
};

// What a service is, from its name (used for the spend graph and to pick out the voice services).
export const serviceKind = (name) => {
  const n = String(name ?? "");
  if (/\bvps\b|virtual server/i.test(n)) return "Hosting and cloud";
  if (/voice|\bsip\b|\bdids?\b|pbx|3cx|vodia|extension|telephon|trunk|calling/i.test(n)) return "Voice";
  if (/\bvps\b|hosting|server|cloud|backup|storage|domain|mailbox|exchange|licen[cs]e|microsoft|m365|office 365|\bcsp\b|firewall/i.test(n)) return "Hosting and cloud";
  if (/fibre|fiber|ftth|fttb|fttx|broadband|\blte\b|wireless|connect|mbps|radius|ip block|ipv4|uniconnect|octotel|openserve|vumatel|frogfoot|layer [23]|dark/i.test(n)) return "Connectivity";
  return "Other";
};

// The finer type used by the service summary, from the product text. Order matters: the first match wins.
export const PRODUCT_TYPES = ["Fibre and wireless", "SIP and voice", "Hosted PBX", "Microsoft 365", "Servers and hosting", "Domains and email", "Support and SLAs", "Hardware", "Fees and once-off", "Other"];
export const productType = (text, recurring = true) => {
  const n = String(text ?? "").toLowerCase();
  if (/call ?out|travel|labour|labor|configuration|installation|set-?up|payment fee|migration|ad hoc|courier|delivery|pro rata|reconnect|site visit/.test(n) && !/\bsla\b/.test(n)) return "Fees and once-off";
  if (/office 365|microsoft 365|\bm365\b|365-|exchange online|onedrive|sharepoint/.test(n)) return "Microsoft 365";
  if (/\bvps\b|virtual server|\bserver\b|\bssd\b|storage|backup|cloud|hosting(?! domain)/.test(n)) return "Servers and hosting";
  if (/domain|\.co\.za|mailbox|e-?mail|dom[h]-/.test(n)) return "Domains and email";
  if (/fibre|fiber|ftth|fttb|dfa|openserve|frogfoot|vumatel|octotel|neometro|\blte\b|wireless|broadband|mbps|\bsim\b|vodacom|\bmtn\b|telkom|\bdia\b|layer [23]|radius|ip block|connectivity/.test(n)) return "Fibre and wireless";
  if (/3cx|pbx|vodia|hosted voice|extension|softphone/.test(n)) return "Hosted PBX";
  if (/\bsip\b|\bdids?\b|geo ?number|voice|calls|trunk|callvault|channel|porting/.test(n)) return "SIP and voice";
  if (/\bsla\b|support|managed|monitor|node access|\brms\b|licen[cs]e/.test(n)) return "Support and SLAs";
  if (!recurring && /mikrotik|router|switch|access point|ubiquiti|teltonika|iphone|samsung|handset|\bups\b|battery|cable|poe|antenna|modem|firewall|laptop|desktop|monitor/.test(n)) return "Hardware";
  if (/mikrotik|router|switch|access point|ubiquiti|iphone|handset|antenna|modem/.test(n)) return "Hardware";
  return "Other";
};
// A readable name to group on: the first line of the text, without order / SOF numbers and the client in brackets.
const cleanName = (t) => String(t ?? "").split(" · ")[0].replace(/\(?\s*OR#\s*\d+[^)]*\)?/gi, "").replace(/\bSOF\s*#?\s*\d+/gi, "").replace(/\s+-\s*$/, "").replace(/\s{2,}/g, " ").replace(/\s+[-–]\s*$/, "").trim();

// The service summary: what is sold on the active SOFs against what billing actually charges. A SOF line is billed when an annuity item points at it
// (annuity_items.product_sof_id). Recurring lines are grouped by name; once-off lines (hardware, set-up, call-outs) are grouped apart.
export const buildServiceSummary = (products, services) => {
  const billedBy = new Map();
  for (const s of services) if (s.line_id) { const a = billedBy.get(s.line_id) || { qty: 0, monthly: 0 }; a.qty += s.quantity; a.monthly += s.price * s.quantity; billedBy.set(s.line_id, a); }
  const known = new Set(products.map((p) => p.line_id));
  const groups = new Map(), once = new Map();
  for (const p of products) {
    const name = cleanName(p.description) || p.code || "Unnamed";
    const type = productType(p.description, p.recurring);
    const b = billedBy.get(p.line_id);
    if (!p.recurring) {
      const k = name.toLowerCase(); const g = once.get(k) || { name, type: type === "Other" ? "Fees and once-off" : type, qty: 0, lines: 0, value: 0, sofs: new Set() };
      g.qty += p.qty; g.lines += 1; g.value += p.price * p.qty; g.sofs.add(p.sof); once.set(k, g); continue;
    }
    const k = name.toLowerCase(); const g = groups.get(k) || { name, type, sold: 0, billed: 0, soldMonthly: 0, billedMonthly: 0, lines: 0, notBilled: 0, removed: 0, free: 0, monthsLeft: null, sofs: new Set() };
    g.sold += p.qty; g.soldMonthly += p.price * p.qty; g.lines += 1; g.sofs.add(p.sof);
    if (b) { g.billed += Math.min(b.qty, p.qty); g.billedMonthly += b.monthly; } else if (p.price <= 0) g.free += p.qty; else if (p.removed_items > 0) g.removed += p.qty; else g.notBilled += p.qty;
    if (p.months_left != null && p.term > 1) g.monthsLeft = g.monthsLeft == null ? p.months_left : Math.min(g.monthsLeft, p.months_left);
    groups.set(k, g);
  }
  // Billed with no SOF line behind it (added in Ninja or by hand), or behind a SOF that is no longer active.
  const orphan = new Map();
  for (const s of services) {
    if (s.line_id && known.has(s.line_id)) continue;
    const name = cleanName(s.service) || "Unnamed"; const k = `${name.toLowerCase()}|${s.line_id ? "old" : "none"}`;
    const g = orphan.get(k) || { name, type: productType(s.service, true), sold: 0, billed: 0, soldMonthly: 0, billedMonthly: 0, lines: 0, notBilled: 0, free: 0, monthsLeft: null, sofs: new Set(), orphan: s.line_id ? "SOF no longer active" : "No SOF" };
    g.billed += s.quantity; g.billedMonthly += s.price * s.quantity; g.lines += 1; orphan.set(k, g);
  }
  const r2 = (v) => Math.round(v * 100) / 100;
  const fin = (g) => ({ name: g.name, type: g.type, sold: g.sold, billed: g.billed, sold_monthly: r2(g.soldMonthly), billed_monthly: r2(g.billedMonthly), lines: g.lines, not_billed: g.notBilled, removed: g.removed, no_charge: g.free, months_left: g.monthsLeft, sofs: [...g.sofs].sort(), status: g.orphan ? g.orphan : g.notBilled ? (g.billed ? "Partly billed" : "Never billed") : g.removed ? (g.billed ? "Partly removed from billing" : "Removed from billing") : g.sold && !g.billed && g.free ? "No charge" : "Billed" });
  const rows = [...groups.values(), ...orphan.values()].map(fin).sort((a, b) => b.billed_monthly + b.sold_monthly - (a.billed_monthly + a.sold_monthly));
  const onceRows = [...once.values()].map((g) => ({ name: g.name, type: g.type, qty: g.qty, lines: g.lines, value: r2(g.value), sofs: g.sofs.size })).sort((a, b) => b.value - a.value);
  const notBilled = rows.filter((r) => r.not_billed > 0), removed = rows.filter((r) => r.removed > 0);
  return { rows, once: onceRows, totals: { services: rows.filter((r) => !r.status.startsWith("No SOF") && !r.status.startsWith("SOF no")).length, notBilled: notBilled.length, notBilledMonthly: r2(notBilled.reduce((t, r) => t + (r.sold_monthly - r.billed_monthly), 0)), removed: removed.length, removedMonthly: r2(removed.reduce((t, r) => t + (r.sold_monthly - r.billed_monthly), 0)), noSof: rows.filter((r) => r.status === "No SOF").length, soldMonthly: r2(rows.reduce((t, r) => t + r.sold_monthly, 0)), billedMonthly: r2(rows.reduce((t, r) => t + r.billed_monthly, 0)) } };
};

// The months left on a SOF. A term of 0 or 1 month, or none, is month to month: it has no expiry to chase.
const monthToMonth = (r) => !(num(r.term) > 1) || r.months_left == null;
// Soonest expiry first; month to month and no term last; newest signed first inside the same number of months.
export const bySoonest = (a, b) => {
  const am = monthToMonth(a) ? 9999 : num(a.months_left), bm = monthToMonth(b) ? 9999 : num(b.months_left);
  return am - bm || String(b.signed_on).localeCompare(String(a.signed_on));
};

const addMonths = (now, m) => { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + m, 1)); return d.toISOString().slice(0, 7); };

// Voice billed through Ninja (question 545): spend per month in rand (the usage figure is in cents), DIDs, and for the cycle being billed the
// quantity (seconds, shown as minutes). Earlier months have no quantity in Ninja. The year is the last 12 billed months.
export const buildVoice = (list, now = new Date()) => {
  if (!list.length) return null;
  const byMonth = new Map();
  for (const r of list.filter((x) => x.kind === "billed")) {
    const m = str(r.month); const e = byMonth.get(m) || { month: m, spend: 0, dids: 0, customers: new Set() };
    e.spend += num(r.spend); e.dids += num(r.dids); e.customers.add(str(r.customer)); byMonth.set(m, e);
  }
  const months = [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month)).map((e) => ({ month: e.month, spend: Math.round(e.spend * 100) / 100, dids: e.dids, customers: e.customers.size }));
  const since = addMonths(now, -12);
  const year = months.filter((x) => x.month >= since);
  const yearSpend = Math.round(year.reduce((t, x) => t + x.spend, 0) * 100) / 100;
  const pending = list.filter((x) => x.kind === "pending");
  const current = pending.length ? { month: str(pending[0].month), spend: Math.round(pending.reduce((t, x) => t + num(x.spend), 0) * 100) / 100, minutes: Math.round(pending.reduce((t, x) => t + num(x.quantity), 0) / 60), dids: pending.reduce((t, x) => t + num(x.dids), 0) } : null;
  const previous = months[months.length - 1] || null;
  return { months, yearSpend, yearMonths: year.length, average: year.length ? Math.round((yearSpend / year.length) * 100) / 100 : 0, previous, current, customers: Math.max(0, ...months.map((x) => x.customers)) };
};

// Voice as billed (question 551): per invoice, the voice calls and DID usage lines (rand, excl VAT). Voice is billed on a Porta invoice. Months are by
// invoice date. The year is the last 12 invoice months. Minutes are not on the invoices, so none are shown.
export const buildVoiceBilling = (list, now = new Date()) => {
  if (!list.length) return null;
  const invoices = new Map();
  for (const r of list) {
    const k = str(r.invoice); const e = invoices.get(k) || { invoice: k, month: str(r.month), date: r.date || "", reference: str(r.reference), status: str(r.status), porta: !!r.porta, calls: 0, dids: 0, total: 0, incl: 0, callsIncl: 0, didsIncl: 0, items: 0 };
    const amt = num(r.excl), inc = num(r.incl); if (str(r.kind) === "DID usage") { e.dids += amt; e.didsIncl += inc; } else { e.calls += amt; e.callsIncl += inc; e.items += num(r.items); }
    e.total += amt; e.incl += num(r.incl); invoices.set(k, e);
  }
  const r2 = (v) => Math.round(v * 100) / 100;
  const list2 = [...invoices.values()].map((e) => ({ ...e, calls: r2(e.calls), dids: r2(e.dids), total: r2(e.total), incl: r2(e.incl), callsIncl: r2(e.callsIncl), didsIncl: r2(e.didsIncl) })).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const byMonth = new Map();
  for (const e of list2) { const m = byMonth.get(e.month) || { month: e.month, calls: 0, dids: 0, total: 0, incl: 0, callsIncl: 0, didsIncl: 0, invoices: 0 }; m.calls += e.calls; m.dids += e.dids; m.total += e.total; m.incl += e.incl; m.callsIncl += e.callsIncl; m.didsIncl += e.didsIncl; m.invoices += 1; byMonth.set(e.month, m); }
  const months = [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month)).map((m) => ({ ...m, calls: r2(m.calls), dids: r2(m.dids), total: r2(m.total), incl: r2(m.incl), callsIncl: r2(m.callsIncl), didsIncl: r2(m.didsIncl) }));
  const since = addMonths(now, -12);
  const year = months.filter((m) => m.month >= since);
  const yearSpend = r2(year.reduce((t, m) => t + m.total, 0)); // excl VAT
  return { months, invoices: list2, yearSpend, yearMonths: year.length, average: year.length ? r2(yearSpend / year.length) : 0, previous: months[months.length - 1] || null, itemsLast: list2[0]?.items || 0 };
};

// The Ninja clients under a reseller / business partner (550) with how many of each service they have in Ninja, and the mix across all of them.
const NINJA_SERVICES = [["sip_accounts", "SIP accounts"], ["numbers", "Numbers"], ["pbxs", "PBXs"], ["licences", "Licences"], ["servers", "Servers"], ["connectivity", "Connectivity"], ["hosting", "Hosting and domains"], ["vpns", "VPNs"]];
const KINDS = ["Connectivity", "Hosting and cloud", "Voice", "Other"];
const norm2 = (t) => ` ${String(t ?? "").toLowerCase().replace(/\([^)]*\)/g, " ").replace(/&/g, " and ").replace(/\b(pty|ltd|cc|inc|proprietary|limited)\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim()} `.replace(/\s+/g, " ");
export const buildNinjaClients = (list, billing = {}) => {
  const clients = list.map((r) => {
    const company = str(r.company);
    const code = str(r.account_number) || (/\(([A-Z]{1,4}\d{3,4})\)\s*$/.exec(company)?.[1] ?? "");
    const counts = Object.fromEntries(NINJA_SERVICES.map(([k]) => [k, num(r[k])]));
    return { id: str(r.client_id), company, account: code, type: str(r.type), created: month(r.created_at), sip_blocked: num(r.sip_blocked), ...counts, total: Object.values(counts).reduce((t, v) => t + v, 0) };
  });
  // Services billed on the reseller's own account are tied to a client where the SOF's Aluxium order or its product text names that client.
  const keys = clients.map((c) => ({ c, key: norm2(c.company).trim(), code: c.account ? ` ${c.account.toLowerCase()} ` : "" })).filter((k) => k.key.length >= 5 || k.code);
  const lines = new Map(); for (const p of billing.products || []) { if (!lines.has(p.sof)) lines.set(p.sof, []); lines.get(p.sof).push(p); }
  for (const c of clients) { c.billed = Object.fromEntries(KINDS.map((k) => [k, 0])); c.billed_total = 0; c.sofs = 0; }
  let unSofs = 0, unLines = 0;
  for (const sof of billing.sofs || []) {
    const ps = (lines.get(sof.sof) || []).filter((p) => p.recurring);
    const text = norm2(`${sof.order_name} ${(lines.get(sof.sof) || []).map((p) => p.description).join(" ")}`);
    const hits = keys.filter((k) => (k.key.length >= 5 && text.includes(` ${k.key} `)) || (k.code && text.includes(k.code))).sort((a, b) => b.key.length - a.key.length);
    const pick = hits.length && (hits.length === 1 || hits[0].key.length > hits[1].key.length) ? hits[0].c : null;
    if (!pick) { unSofs += 1; unLines += ps.reduce((t, p) => t + p.qty, 0); continue; }
    pick.sofs += 1;
    for (const p of ps) { pick.billed[p.kind] += p.qty; pick.billed_total += p.qty; }
    for (const p of lines.get(sof.sof) || []) p.client = pick.company;
  }
  for (const c of clients) c.total += c.billed_total;
  const mix = NINJA_SERVICES.map(([k, label]) => ({ key: k, label, total: clients.reduce((t, c) => t + c[k], 0), clients: clients.filter((c) => c[k] > 0).length }));
  clients.sort((a, b) => b.total - a.total || a.company.localeCompare(b.company));
  return { clients, mix, withServices: clients.filter((c) => c.total > 0).length, unattributed: { sofs: unSofs, services: unLines } };
};

// data = { 492: header rows, 493: contacts, 494: SOFs, 495: customer base, 496: services, 497: Ninja orders, 498: Aluxium links }
export const buildClient = (data, { now = new Date() } = {}) => {
  const h = rows(data, 492)[0];
  if (!h) return null;
  const links = new Map(rows(data, 498).map((l) => [str(l.sof_ref), l]));
  const sofs = rows(data, 494).map((r) => {
    const l = links.get(str(r.sof));
    const m2m = monthToMonth(r);
    return {
      sof: str(r.sof), signed_on: r.signed_on || "", product: str(r.product), term: num(r.term), months_left: m2m ? null : num(r.months_left), month_to_month: m2m,
      expires: m2m ? "" : addMonths(now, num(r.months_left)), mrc: num(r.mrc),
      order_ref: l?.order_ref ? `OR#${l.order_ref}` : "", order_name: str(l?.order_name), url: l ? `${ALUXIUM_LINK_ORIGIN}/web#id=${l.lead_id}&model=crm.lead&view_type=form` : "",
    };
  }).sort(bySoonest);
  // Invoice lines of the last 12 months (549). Each service shows its latest invoice line; every line is listed so voice usage (which billing does not tie to a service) can be seen too.
  const invoiceLines = rows(data, 549).map((r) => ({ invoice: str(r.invoice), date: r.date || "", status: str(r.status), category: str(r.category), description: str(r.description), quantity: num(r.quantity), excl: num(r.excl), incl: num(r.incl), item_id: r.item_id == null ? 0 : num(r.item_id), kind: serviceKind(r.description) }));
  const latest = new Map();
  for (const l of invoiceLines) if (l.item_id && !latest.has(l.item_id)) latest.set(l.item_id, l); // lines come newest first
  const services = rows(data, 496).map((r) => ({
    invoice: latest.get(num(r.item_id))?.invoice || "", invoice_date: latest.get(num(r.item_id))?.date || "", invoice_excl: latest.get(num(r.item_id))?.excl ?? null,
    service: str(r.service), code: str(r.code), line_id: r.line_id == null ? 0 : num(r.line_id), price: num(r.price), quantity: num(r.quantity) || 1, term: num(r.term), live_date: r.live_date || "", sof: str(r.sof),
    source: r.no_sof ? "Ninja or billing (no SOF)" : "SOF", frequency: str(r.frequency) || "monthly", last_billed: r.last_billed || "", kind: serviceKind(r.service),
  }));
  const productsInUse = rows(data, 552).map((r) => { const d = str(String(r.description ?? "").replace(/<\/p>\s*<p>/gi, " · ")); return { sof: str(r.sof), description: d, code: str(r.item_code), line_id: num(r.line_id), live_items: num(r.live_items), removed_items: num(r.removed_items), qty: num(r.qty) || 1, term: num(r.term), months_left: r.term_remaining == null ? null : num(r.term_remaining), recurring: !!r.recurring, price: num(r.price), start_date: r.start_date || "", signed_on: r.signed_on || "", kind: serviceKind(d), type: productType(d, !!r.recurring) }; });
  const lastBilled = services.map((s) => s.last_billed).filter(Boolean).sort().pop() || "";
  const monthly = services.reduce((t, s) => t + s.price * s.quantity, 0);
  const spendByKind = ["Connectivity", "Hosting and cloud", "Voice", "Other"].map((k) => ({ kind: k, count: services.filter((s) => s.kind === k).length, monthly: Math.round(services.filter((s) => s.kind === k).reduce((t, s) => t + s.price * s.quantity, 0) * 100) / 100 }));
  const buckets = [["0 to 3 months", (m) => m <= 3], ["4 to 6 months", (m) => m >= 4 && m <= 6], ["7 to 12 months", (m) => m >= 7 && m <= 12], ["Over 12 months", (m) => m > 12]];
  const expiry = [...buckets.map(([label, t]) => ({ label, count: sofs.filter((s) => !s.month_to_month && t(s.months_left)).length })), { label: "Month to month", count: sofs.filter((s) => s.month_to_month).length }];
  const signedByYear = Object.entries(sofs.reduce((o, s) => { const y = String(s.signed_on).slice(0, 4); if (y) o[y] = (o[y] || 0) + 1; return o; }, {})).sort(([a], [b]) => a.localeCompare(b)).map(([year, count]) => ({ year, count }));
  const base = rows(data, 495).map((r) => ({ account: str(r.account), company: str(r.company), type: str(r.type), created: month(r.created_at), stopped: !!r.stop_supply, active_sofs: num(r.active_sofs), services: num(r.services), last_billed: r.last_billed || "" }));
  const contacts = rows(data, 493);
  const kind = clientKind(h);
  return {
    account: str(h.account), customer_id: num(h.customer_id), company: str(h.company), trading_as: str(h.trading_as), ...kind, crm: str(h.crm),
    since: month(h.created_at), stop_supply: !!h.stop_supply, vat_number: str(h.vat_number), registration_number: str(h.registration_number),
    summary: {
      active_sofs: sofs.length, expiring_3: sofs.filter((s) => !s.month_to_month && s.months_left <= 3).length, expiring_6: sofs.filter((s) => !s.month_to_month && s.months_left <= 6).length,
      next_expiry: sofs.find((s) => !s.month_to_month)?.expires || "", services: services.length, monthly_billed: Math.round(monthly * 100) / 100, customers: base.length || num(h.child_count), last_billed: lastBilled,
      ninja_orders: rows(data, 497).length,
    },
    voice: buildVoiceBilling(rows(data, 551), now),
    sofs, customerBase: base, services, productsInUse, serviceSummary: buildServiceSummary(productsInUse, services), invoiceLines, spendByKind, expiry, signedByYear,
    ninjaOrders: rows(data, 497).map((r) => ({ reference: str(r.reference), ninja_reference: str(r.ninja_reference), type: str(r.type), status: str(r.status), total: num(r.total), created: r.created_at || "" })),
    contact: {
      people: contacts.filter((c) => str(c.contact)).map((c) => ({ name: str(c.contact), number: str(c.number), email: str(c.email), roles: [c.type_sales && "Sales", c.type_technical && "Technical", c.type_financial && "Financial", c.receives_invoices && "Invoices"].filter(Boolean) })),
      address: str(contacts[0]?.address), email: str(h.email), telephone: str(h.telephone), mobile: str(h.mobile),
    },
  };
};
