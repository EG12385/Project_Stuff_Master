// Read-only client for Metabase saved questions ("cards"), used by the SLiM Dashboard.
//
// Safety and speed rules built in:
//  - Only POST /api/card/<id>/query (run a SAVED question) and only for ids on the allow-list below. SLiM never sends SQL.
//  - The key stays on the server (backend/.env: METABASE_URL, METABASE_API_KEY). It is never logged or sent to the browser.
//  - Answers are kept in memory and refreshed in the background ("stale while revalidate"): a person opening the Dashboard
//    never waits for a slow query (a few take 10 to 30 seconds), and Metabase is asked once per refresh, not once per person.
//  - If Metabase is down, the last good answer is still shown, marked stale, and the page says when it was fetched.

import fs from "node:fs";
import path from "node:path";

// SLiM runs on its OWN copies of the saved questions, kept in the Metabase collection "SLiM Data Collections", so that edits made to the
// originals (Eugene's collection) never change what SLiM shows. CARDS below stay keyed by the original ids; this maps each to its copy
// (data/metabase/slim-copies.json). Set METABASE_USE_ORIGINALS=true to run on the originals again. Own questions (486 and up) have no copy.
let COPY_OF = {};
try { COPY_OF = JSON.parse(fs.readFileSync(new URL("../data/metabase/slim-copies.json", import.meta.url), "utf-8")).originalToCopy || {}; } catch { COPY_OF = {}; }
export const cardIdFor = (id, env = process.env) => (String(env.METABASE_USE_ORIGINALS) === "true" ? id : COPY_OF[id] ?? id);

// The saved questions the Dashboard may run (collection "ICTGlobe Live Dashboard"). Add an id here to allow another one.
// The client page's support question. Its id is set when the question is made in Metabase (scripts/client-support-card.mjs); 566 until then.
export const CLIENT_SUPPORT_ID = Number(process.env.CLIENT_SUPPORT_CARD_ID) || 566;
// The SOFs signed in the last 14 days with their values (data/metabase/Commercial - Major deals signed.sql); scripts/major-deals-card.mjs makes it. 567 until set.
export const MAJOR_DEALS_ID = Number(process.env.MAJOR_DEALS_CARD_ID) || 567;
// The Enterprise CEL page: every active order of the Enterprise Orders team (data/metabase/Enterprise - CEL orders.sql); scripts/enterprise-cel-card.mjs makes it. 568 until set.
export const ENTERPRISE_CEL_ID = Number(process.env.ENTERPRISE_CEL_CARD_ID) || 568;
export const CARDS = {
  414: { name: "Ops - KPIs by unit", ttl: 5 },
  415: { name: "Ops - Open orders by stage and unit", ttl: 5 },
  421: { name: "CEL - Team summary", ttl: 5 },
  434: { name: "Billing - To be billed", ttl: 10, back: true },
  427: { name: "Billing - KPIs by business unit", ttl: 5, back: true },
  444: { name: "Commercial - Rep leaderboard", ttl: 5, back: true },
  445: { name: "Commercial - Branch roll-up", ttl: 5, back: true },
  447: { name: "Commercial - Quotes KPIs", ttl: 10, back: true },
  449: { name: "Commercial - Open quotes", ttl: 10, back: true },
  452: { name: "CCC - Ticket engine (open tickets of the Commercial pipelines)", ttl: 10 },
  453: { name: "CCC - Pipeline summary", ttl: 15 }, // slow (about 17 s)
  457: { name: "SCC - Support ticket register", ttl: 10 },
  458: { name: "SCC - Support new and closed by period", ttl: 5 },
  459: { name: "SCC - Support daily volume (30 days)", ttl: 10 },
  465: { name: "FCC - Daily finance brief", ttl: 15 }, // slow (about 7 s)
  // The Operations performance page (libs/operations.js). Not part of the opening Dashboard (see DASHBOARD_IDS).
  416: { name: "Ops - Received per day", ttl: 5 },
  417: { name: "Ops - CEL workload", ttl: 5 },
  418: { name: "Ops - Live order register", ttl: 10 },
  419: { name: "Ops - Flagged orders", ttl: 10 },
  420: { name: "CEL - Standings", ttl: 5 },
  422: { name: "CEL - Completions per day", ttl: 5 },
  423: { name: "CEL - Completion mix by annuity type", ttl: 10 },
  424: { name: "CEL - Completed orders", ttl: 10 },
  425: { name: "CEL - Last four periods", ttl: 30 },
  426: { name: "CEL - Weekly MVP", ttl: 10 },
  428: { name: "Billing - By finance administrator", ttl: 10, back: true },
  429: { name: "Billing - Billed per day by FA", ttl: 10, back: true },
  430: { name: "Billing - New services billed", ttl: 10, back: true },
  431: { name: "Billing - NRC billed", ttl: 10 },
  432: { name: "Billing - Replacements billed", ttl: 10, back: true },
  433: { name: "Billing - Internal migrations billed", ttl: 10, back: true },
  435: { name: "Billing - Data quality", ttl: 10, back: true },
  436: { name: "Churn - KPIs by business unit", ttl: 10, back: true },
  437: { name: "Churn - Reconciliation summary", ttl: 10, back: true },
  438: { name: "Churn - Billing cut-off tickets", ttl: 15, back: true },
  439: { name: "Churn - AB removals completed", ttl: 15, back: true },
  440: { name: "Churn - Outstanding AB removals", ttl: 15, back: true },
  441: { name: "Churn - Reconciliation list", ttl: 15, back: true },
  442: { name: "Ops - Daily briefing", ttl: 15 },
  // The Commercial pages (libs/commercial.js).
  446: { name: "Commercial - Daily new MRC vs pace", ttl: 10, back: true },
  448: { name: "Commercial - Quotes by rep", ttl: 10, back: true },
  450: { name: "Commercial - New MRC by month", ttl: 30 },
  451: { name: "Commercial - Churn MRC by month", ttl: 30 },
  454: { name: "CCC - Rep accountability", ttl: 15 },
  // The Finance page (libs/finance.js).
  462: { name: "FCC - Finance ticket register (engine)", ttl: 10 },
  463: { name: "FCC - Billing and AB removal control (engine)", ttl: 10 },
  464: { name: "Finance - New and closed by period", ttl: 10, period: true },
  488: { name: "Finance - Tickets closed by staff member", ttl: 10, period: true }, // created in Metabase 2026-12-09 (id 488, "FCC - Tickets closed by staff member"; takes the same `period` setting as 464)
  489: { name: "FCC - Tickets closed list by staff member", ttl: 10 }, // created in Metabase 2026-12-09 (SQL in data/metabase/): the last 70 days; only fetched for a Finance staff page
  // Created 2026-12-14 for the Channel and Direct Support pages (SQL in backend/data/metabase/, files "SUP - ..."). Our own questions: no copies.
  556: { name: "SUP - Open tickets (engine)", ttl: 5 },
  557: { name: "SUP - Held in other desks", ttl: 10 },
  558: { name: "SUP - Activity by period", ttl: 5 },
  559: { name: "SUP - Tasks open", ttl: 10 },
  560: { name: "SUP - Tickets closed by staff member", ttl: 10, period: true },
  561: { name: "SUP - Tickets closed list", ttl: 10 }, // only fetched for a Support staff page
  562: { name: "SUP - Hotspots 30 days", ttl: 30 },
  563: { name: "SUP - Hand-offs 30 days", ttl: 30 },
  564: { name: "SUP - Who moves tickets on 30 days", ttl: 30 },
  565: { name: "SUP - Daily created and resolved", ttl: 15 },
  // The support tickets of one client account on the client page (data/metabase/Client - Support tickets.sql). Takes one `client` text: ACCOUNT|Name|Customer|Customer.
  [ENTERPRISE_CEL_ID]: { name: "Enterprise - CEL orders", ttl: 5 },
  [MAJOR_DEALS_ID]: { name: "Commercial - Major deals signed", ttl: 10 },
  [CLIENT_SUPPORT_ID]: { name: "Client - Support tickets", ttl: 10, text: "client" },
  // Created 2026-12-08 for the Operations page (SQL in backend/data/metabase/).
  486: { name: "Billing - All billed orders", ttl: 10, back: true },
  487: { name: "CEL - Orders completed by earlier period", ttl: 30 }, // only fetched for a CEL page
  // Created 2026-12-10 for the Commercial pages (SQL in backend/data/metabase/): the Aluxium lead of each open quote. Takes the quote numbers as its `refs` setting.
  490: { name: "Commercial - Quote links to Aluxium", ttl: 10, text: "refs" },
  // Created 2026-12-10 (SQL in backend/data/metabase/): the clients of each sales rep from billing (libs/commercial-clients.js).
  553: { name: "Commercial - Clients by CRM", ttl: 30 },
  554: { name: "Commercial - Clients of a CRM", ttl: 30, text: "name" },
  555: { name: "Commercial - Active SOFs of a CRM", ttl: 30, text: "name" },
  // Created 2026-12-10 (SQL in backend/data/metabase/): new MRC per rep for each of the last 14 months, for the quarterly view.
  491: { name: "Commercial - New MRC by month by rep", ttl: 30 },
  // The client page (libs/client.js). They live in the collection "SLiM Data Collections" and take one text setting: {{account}} (a billing
  // account number) or {{refs}} (SOF numbers).
  492: { name: "Client - Account header", ttl: 10, text: "account" },
  493: { name: "Client - Contacts and address", ttl: 10, text: "account" },
  494: { name: "Client - SOFs with terms", ttl: 10, text: "account" },
  495: { name: "Client - Customer base", ttl: 10, text: "account" },
  496: { name: "Client - Services and products", ttl: 10, text: "account" },
  497: { name: "Client - Ninja orders", ttl: 10, text: "account" },
  498: { name: "Client - SOF links to Aluxium", ttl: 10, text: "refs" },
  552: { name: "Client - Products in use", ttl: 15, text: "account" },
  551: { name: "Client - Voice from invoices", ttl: 15, text: "account" },
  550: { name: "Client - Ninja clients of a reseller", ttl: 30, text: "account" },
  549: { name: "Client - Invoice lines", ttl: 15, text: "account" },
  545: { name: "Client - Voice billing", ttl: 15, text: "account" },
  547: { name: "Client - Ninja account search", ttl: 5, text: "name" },
  548: { name: "Client - Find account by name", ttl: 5, text: "name" },
};
// What the opening Dashboard fetches and keeps warm. The Operations page asks for its own questions when it is opened.
export const DASHBOARD_IDS = [414, 415, 421, 434, 427, 444, 445, 447, 449, 453, 457, 458, 459, 465];
export const OPERATIONS_IDS = [414, 415, 416, 417, 418, 419, 420, 421, 422, 423, 424, 425, 426, 427, 428, 429, 430, 486, 432, 433, 434, 435, 436, 437, 438, 439, 440, 441, 442];
export const FINANCE_IDS = [462, 463, 464, 488, 427, 434, 440, 436, 438, 439];
// The extra question a Finance staff member's page asks for (the tickets they closed in the period).
export const FINANCE_CLOSED_ID = 489;
// The Channel and Direct Support pages: the engagement register (457), open tickets (556), held in other desks (557), activity (558), tasks (559),
// closed per staff member (560, takes the period), hotspots (562), hand-offs (563, 564) and the daily trend (565). A staff member's page also asks for the closed list.
export const SUPPORT_IDS = [457, 556, 557, 558, 559, 560, 562, 563, 564, 565];
export const SUPPORT_CLOSED_ID = 561;
export const COMMERCIAL_IDS = [444, 445, 446, 447, 448, 449, 450, 451, 452, 454, 491];
// The extra question a CEL's page asks for (their completed orders in the four earlier periods).
export const CEL_HISTORY_ID = 487;
const TIMEOUT_MS = 120000;

// True while the answers come from a demo / snapshot file instead of Metabase (development only).
export const demoMode = (env = process.env) => !!env.METABASE_DEMO_FILE;

export const metabaseConfig = (env = process.env) => {
  const url = (env.METABASE_URL || "").trim().replace(/\/+$/, "");
  const key = (env.METABASE_API_KEY || "").trim();
  const ok =!!url && !!key && (/^https:\/\//.test(url) || /^http:\/\/localhost/.test(url));
  return { url, key, configured: ok };
};

const cache = new Map();    // id -> { rows, at }
const inflight = new Map(); // id -> Promise

// Turns Metabase's { data: { cols, rows } } into an array of plain objects keyed by column name.
export const rowsOf = (json) => {
  const cols = (json?.data?.cols || []).map((c) => c.name);
  return (json?.data?.rows || []).map((row) => Object.fromEntries(row.map((v, i) => [cols[i], v])));
};

// OFFLINE MODE (development only): when METABASE_DEMO_FILE points to a JSON file { "<question id>": [rows] } the answers come from
// that file and Metabase is never contacted. Use scripts/make-demo-data.mjs (invented data) or scripts/snapshot-operations.mjs
// (a saved copy of real answers) to make one. The page then says live data is not connected.
let demoCache = null;
const demoRows = (file, id) => {
  if (!demoCache || demoCache.file !== file) demoCache = { file, data: JSON.parse(fs.readFileSync(path.resolve(file), "utf-8")) };
  return Array.isArray(demoCache.data[id]) ? demoCache.data[id] : [];
};

// Cards marked `period: true` take a "period" setting (today, yesterday, mtd, 30d; the question's own default is 7d). Metabase wants
// the setting's id as well as its name, so the question's own definition is read once and remembered.
export const PERIOD_CODES = ["today", "yesterday", "7d", "30d", "mtd"];
const paramDefs = new Map();
const periodParam = async (id, period, { url, key }, f, slug = "period") => {
  if (!paramDefs.has(id)) {
    const r = await f(`${url}/api/card/${cardIdFor(id)}`, { headers: { "x-api-key": key }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    const json = await r.json().catch(() => null);
    // Some questions list the setting under `parameters`; ones made through the API only carry it as a template tag of the query.
    const tags = json?.dataset_query?.stages?.[0]?.["template-tags"] || Object.values(json?.dataset_query?.native?.["template-tags"] || {});
    const listed = Array.isArray(json?.parameters) ? json.parameters : [];
    const fromTag = tags.filter((t) => ["period", "refs", "account", "name", "client"].includes(t?.name)).map((t) => ({ id: t.id, slug: t.name, type: "category", target: ["variable", ["template-tag", t.name]] }));
    paramDefs.set(id, [...listed, ...fromTag]);
  }
  const def = paramDefs.get(id).find((p) => p.slug === slug);
  if (!def) throw new Error(`Question ${id} has no ${slug} setting.`);
  // A number setting ("months back", on the Billing, Churn and Commercial questions) wants a number; the others a word.
  return [{ id: def.id, type: def.type, target: def.target, value: String(def.type).startsWith("number") ? Number(period) : period }];
};

const fetchCard = async (id, deps = {}, period = "", slug = "period") => {
  const demoFile = (deps.env || process.env).METABASE_DEMO_FILE;
  if (demoFile) return demoRows(demoFile, id);
  const { url, key, configured } = metabaseConfig(deps.env || process.env);
  if (!configured) throw new Error("Metabase is not set up on this server.");
  const f = deps.fetch || fetch;
  const body = period ? JSON.stringify({ parameters: await periodParam(id, period, { url, key }, f, slug) }) : "{}";
  const r = await f(`${url}/api/card/${cardIdFor(id, deps.env || process.env)}/query`, {
    method: "POST",
    headers: { "x-api-key": key, "content-type": "application/json" },
    body,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const json = await r.json().catch(() => null);
  if (!r.ok || !json || json.error || json.status === "failed") throw new Error(`Metabase answered ${r.status} for question ${id}.`);
  return rowsOf(json);
};

const refresh = (id, deps, period = "", slug = "period") => {
  const k = period ? (slug === "period" ? `${id}|${period}` : `${id}|${slug}:${period}`) : id;
  if (inflight.has(k)) return inflight.get(k);
  const p = fetchCard(id, deps, period, slug)
    .then((rows) => { cache.set(k, { rows, at: Date.now(), error: "" }); return cache.get(k); })
    .catch((e) => {
      const old = cache.get(k);
      if (old) cache.set(k, { ...old, error: String(e.message || e) });
      throw e;
    })
    .finally(() => inflight.delete(k));
  inflight.set(k, p);
  return p;
};

// Result: { ok, rows, at, stale, error }. Waits only when there is nothing cached yet.
// `deps.period` (today, yesterday, 30d, mtd) only applies to cards marked `period: true`; the default 7d needs no setting.
// `deps.back` (1 to MAX_BACK) only applies to cards marked `back: true`: how many billing periods (months) back to look; 0 = the current one, no setting.
const TEXT_RULES = { refs: /^\d{5,6}(,\d{5,6})*$/, account: /^[A-Za-z0-9-]{3,24}$/, name: /^[A-Za-z0-9 .,&'()\/-]{2,60}$/, client: /^[A-Za-z0-9-]{3,24}\|[^|"`\\<>]{2,100}(\|[^|"`\\<>]{2,100}){0,150}$/ };
export const MAX_BACK = 3;
export const backOf = (v) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= 1 && n <= MAX_BACK ? n : 0; };
export const getCard = async (id, deps = {}) => {
  if (!CARDS[id]) throw new Error(`Question ${id} is not on the Dashboard allow-list.`);
  // A card marked `text: "refs"` takes a list of quote or SOF numbers (digits and commas only); `text: "account"` takes one billing account
  // number (letters, digits and a dash). Nothing else can be sent to Metabase.
  const rule = TEXT_RULES[CARDS[id].text];
  const text = rule && rule.test(String(deps.text ?? "")) && String(deps.text).length <= 4000 ? String(deps.text) : "";
  const slug = text ? CARDS[id].text : "period";
  const period = text || (CARDS[id].period && PERIOD_CODES.includes(deps.period) && deps.period !== "7d" ? deps.period : CARDS[id].back && backOf(deps.back) ? String(backOf(deps.back)) : "");
  const k = period ? (slug === "period" ? `${id}|${period}` : `${id}|${slug}:${period}`) : id;
  const hit = cache.get(k);
  const now = deps.now ?? Date.now();
  const fresh = hit && now - hit.at < CARDS[id].ttl * 60000;
  if (hit && fresh) return { ok: true, rows: hit.rows, at: hit.at, stale: false, error: "" };
  if (hit) { refresh(id, deps, period, slug).catch(() => {}); return { ok: true, rows: hit.rows, at: hit.at, stale: true, error: hit.error || "" }; }
  try { const c = await refresh(id, deps, period, slug); return { ok: true, rows: c.rows, at: c.at, stale: false, error: "" }; }
  catch (e) { return { ok: false, rows: [], at: 0, stale: true, error: String(e.message || e) }; }
};

// Several at once; a failed one never stops the others.
export const getCards = async (ids, deps = {}) => Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await getCard(id, deps)])));

// Keeps the cache warm so the first person of the day does not wait. Safe to call once at start-up.
export const startWarming = (ids = DASHBOARD_IDS, everyMinutes = 4) => {
  if (!metabaseConfig().configured) return null;
  const go = () => { for (const id of ids) getCard(id).catch(() => {}); };
  setTimeout(go, 5000).unref?.();
  const t = setInterval(go, everyMinutes * 60000); t.unref?.();
  return t;
};

export const _clearForTests = () => { cache.clear(); inflight.clear(); paramDefs.clear(); };
