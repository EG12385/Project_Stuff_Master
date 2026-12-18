// The client page of a Commercial division (one client account of a CRM). Built on the server from the Metabase questions in the
// collection "SLiM Data Collections" (see backend/libs/client.js).
export interface ClientSof {
  sof: string; signed_on: string; product: string; term: number; months_left: number | null; month_to_month: boolean; expires: string; mrc: number;
  order_ref: string; url: string;
}
export interface ClientService { service: string; code: string; price: number; quantity: number; term: number; live_date: string; sof: string; source: string; frequency: string; last_billed: string; kind: string; invoice: string; invoice_date: string; invoice_excl: number | null }
export interface InvoiceLine { invoice: string; date: string; status: string; category: string; description: string; quantity: number; excl: number; incl: number; item_id: number; kind: string }
export interface ProductInUse { live_items: number; removed_items: number; sof: string; description: string; code: string; qty: number; term: number; months_left: number | null; recurring: boolean; price: number; start_date: string; signed_on: string; kind: string; type: string; client?: string }
export interface ServiceSummaryRow { name: string; type: string; sold: number; billed: number; sold_monthly: number; billed_monthly: number; lines: number; not_billed: number; removed: number; no_charge: number; months_left: number | null; sofs: string[]; status: string }
export interface ServiceSummary {
  rows: ServiceSummaryRow[];
  once: { name: string; type: string; qty: number; lines: number; value: number; sofs: number }[];
  totals: { services: number; notBilled: number; notBilledMonthly: number; removed: number; removedMonthly: number; noSof: number; soldMonthly: number; billedMonthly: number };
}
export interface ProductMix {
  categories: { slug: string; name: string; wheel: string[]; color: string; used: number; total: number; products: { slug: string; name: string; used: boolean; qty: number; monthly: number; sources: string[]; lines: string[]; removed: number }[]; other?: boolean }[];
  used: number; total: number; unmatched: number;
}
export interface NinjaClient { billed: Record<string, number>; billed_total: number; sofs: number; id: string; company: string; account: string; type: string; created: string; sip_blocked: number; sip_accounts: number; numbers: number; pbxs: number; licences: number; servers: number; connectivity: number; hosting: number; vpns: number; total: number }
export interface NinjaClients { clients: NinjaClient[]; mix: { key: string; label: string; total: number; clients: number }[]; withServices: number; unattributed: { sofs: number; services: number } }
export interface ClientData {
  /** reseller / business partner only: the clients Ninja holds under this account, with their services */
  ninjaClients?: NinjaClients | null;
  account: string; customer_id: number; company: string; trading_as: string; label: string; kind: "reseller" | "direct" | "wholesaler" | "vsp";
  partner?: { account: string; name: string }; crm: string; since: string; stop_supply: boolean; vat_number: string; registration_number: string;
  summary: { active_sofs: number; expiring_3: number; expiring_6: number; next_expiry: string; services: number; monthly_billed: number; customers: number; last_billed: string; ninja_orders: number; customers_from?: string };
  sofs: ClientSof[];
  customerBase: { account: string; company: string; type: string; created: string; stopped: boolean; active_sofs: number; services: number; last_billed: string }[];
  services: ClientService[];
  /** every product line of the signed, active SOFs (what the customer has bought and is in use) */
  productsInUse: ProductInUse[];
  /** the products sold on the active SOFs grouped by service, against what billing charges */
  serviceSummary: ServiceSummary;
  /** which products of the Product Wheel the client uses */
  productMix?: ProductMix | null;
  /** every invoice line of the last 12 months, newest first (at most 3,000) */
  invoiceLines: InvoiceLine[];
  spendByKind: { kind: string; count: number; monthly: number }[];
  expiry: { label: string; count: number }[];
  signedByYear: { year: string; count: number }[];
  openQuotes: { reference: string; rep: string; issued_on: string; age_days: number; mrc: number; nrc: number; order_ref: string; url: string }[];
  voice: ClientVoice | null;
  ninjaOrders: { reference: string; ninja_reference: string; type: string; status: string; total: number; created: string }[];
  contact: { people: { name: string; number: string; email: string; roles: string[] }[]; address: string; email: string; telephone: string; mobile: string };
  division: string; divisionName: string; live: boolean; demo?: boolean; updatedAt: string | null; stale: boolean; missing: number;
}

// Voice as billed on the invoices (Porta invoices): voice calls and DID usage in rand excl VAT, per invoice and per month. No minutes on invoices.
export interface ClientVoice {
  months: { month: string; calls: number; dids: number; total: number; incl: number; callsIncl: number; didsIncl: number; invoices: number }[];
  invoices: { invoice: string; month: string; date: string; reference: string; status: string; porta: boolean; calls: number; dids: number; total: number; incl: number; items: number }[];
  yearSpend: number; yearMonths: number; average: number; previous: { month: string; calls: number; dids: number; total: number; incl: number; callsIncl: number; didsIncl: number } | null; itemsLast: number;
}
