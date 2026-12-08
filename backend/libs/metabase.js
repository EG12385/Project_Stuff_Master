// Read-only client for Metabase saved questions ("cards"), used by the SLiM Dashboard.
//
// Safety and speed rules built in:
//  - Only POST /api/card/<id>/query (run a SAVED question) and only for ids on the allow-list below. SLiM never sends SQL.
//  - The key stays on the server (backend/.env: METABASE_URL, METABASE_API_KEY). It is never logged or sent to the browser.
//  - Answers are kept in memory and refreshed in the background ("stale while revalidate"): a person opening the Dashboard
//    never waits for a slow query (a few take 10 to 30 seconds), and Metabase is asked once per refresh, not once per person.
//  - If Metabase is down, the last good answer is still shown, marked stale, and the page says when it was fetched.

// The saved questions the Dashboard may run (collection "ICTGlobe Live Dashboard"). Add an id here to allow another one.
export const CARDS = {
  414: { name: "Ops - KPIs by unit", ttl: 5 },
  415: { name: "Ops - Open orders by stage and unit", ttl: 5 },
  421: { name: "CEL - Team summary", ttl: 5 },
  434: { name: "Billing - To be billed", ttl: 10 },
  427: { name: "Billing - KPIs by business unit", ttl: 5 },
  444: { name: "Commercial - Rep leaderboard", ttl: 5 },
  445: { name: "Commercial - Branch roll-up", ttl: 5 },
  447: { name: "Commercial - Quotes KPIs", ttl: 10 },
  449: { name: "Commercial - Open quotes", ttl: 10 },
  453: { name: "CCC - Pipeline summary", ttl: 15 }, // slow (about 17 s)
  457: { name: "SCC - Support ticket register", ttl: 10 },
  458: { name: "SCC - Support new and closed by period", ttl: 5 },
  459: { name: "SCC - Support daily volume (30 days)", ttl: 10 },
  465: { name: "FCC - Daily finance brief", ttl: 15 }, // slow (about 7 s)
};
const TIMEOUT_MS = 120000;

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

const fetchCard = async (id, deps = {}) => {
  const { url, key, configured } = metabaseConfig(deps.env || process.env);
  if (!configured) throw new Error("Metabase is not set up on this server.");
  const f = deps.fetch || fetch;
  const r = await f(`${url}/api/card/${id}/query`, {
    method: "POST",
    headers: { "x-api-key": key, "content-type": "application/json" },
    body: "{}",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const json = await r.json().catch(() => null);
  if (!r.ok || !json || json.error || json.status === "failed") throw new Error(`Metabase answered ${r.status} for question ${id}.`);
  return rowsOf(json);
};

const refresh = (id, deps) => {
  if (inflight.has(id)) return inflight.get(id);
  const p = fetchCard(id, deps)
    .then((rows) => { cache.set(id, { rows, at: Date.now(), error: "" }); return cache.get(id); })
    .catch((e) => {
      const old = cache.get(id);
      if (old) cache.set(id, { ...old, error: String(e.message || e) });
      throw e;
    })
    .finally(() => inflight.delete(id));
  inflight.set(id, p);
  return p;
};

// Result: { ok, rows, at, stale, error }. Waits only when there is nothing cached yet.
export const getCard = async (id, deps = {}) => {
  if (!CARDS[id]) throw new Error(`Question ${id} is not on the Dashboard allow-list.`);
  const hit = cache.get(id);
  const now = deps.now ?? Date.now();
  const fresh = hit && now - hit.at < CARDS[id].ttl * 60000;
  if (hit && fresh) return { ok: true, rows: hit.rows, at: hit.at, stale: false, error: "" };
  if (hit) { refresh(id, deps).catch(() => {}); return { ok: true, rows: hit.rows, at: hit.at, stale: true, error: hit.error || "" }; }
  try { const c = await refresh(id, deps); return { ok: true, rows: c.rows, at: c.at, stale: false, error: "" }; }
  catch (e) { return { ok: false, rows: [], at: 0, stale: true, error: String(e.message || e) }; }
};

// Several at once; a failed one never stops the others.
export const getCards = async (ids, deps = {}) => Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await getCard(id, deps)])));

// Keeps the cache warm so the first person of the day does not wait. Safe to call once at start-up.
export const startWarming = (ids = Object.keys(CARDS).map(Number), everyMinutes = 4) => {
  if (!metabaseConfig().configured) return null;
  const go = () => { for (const id of ids) getCard(id).catch(() => {}); };
  setTimeout(go, 5000).unref?.();
  const t = setInterval(go, everyMinutes * 60000); t.unref?.();
  return t;
};

export const _clearForTests = () => { cache.clear(); inflight.clear(); };
