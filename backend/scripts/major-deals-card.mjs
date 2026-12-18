// Creates (or updates) the Metabase question "Commercial - Major deals signed" from data/metabase/Commercial - Major deals signed.sql, in the
// "SLiM Data Collections" collection (116) on the billing database (the one the client questions use). Run it in the office:
//   node --env-file=.env scripts/major-deals-card.mjs      It prints the id: put it in backend/.env as MAJOR_DEALS_CARD_ID (SLiM expects 567 until then).
import fs from "node:fs";
import { metabaseConfig } from "../libs/metabase.js";

const { url, key } = metabaseConfig();
if (!url || !key) { console.log("Metabase is not set up in .env."); process.exit(1); }
const h = { "x-api-key": key, "Content-Type": "application/json" };
const query = fs.readFileSync(new URL("../data/metabase/Commercial - Major deals signed.sql", import.meta.url), "utf8");
// The billing database is whichever one the client questions run on (492 = Client - Account header).
const ref = await (await fetch(`${url}/api/card/492`, { headers: h })).json();
const database = ref?.dataset_query?.database ?? ref?.database_id;
if (!database) { console.log("Could not find the billing database from question 492."); process.exit(1); }
const body = { name: "Commercial - Major deals signed", type: "question", display: "table", collection_id: 116, visualization_settings: {}, dataset_query: { database, type: "native", native: { query, "template-tags": {} } } };
const existing = Number(process.env.MAJOR_DEALS_CARD_ID) || 0;
const r = await fetch(`${url}/api/card${existing ? `/${existing}` : ""}`, { method: existing ? "PUT" : "POST", headers: h, body: JSON.stringify(body) });
const j = await r.json().catch(() => ({}));
console.log(r.ok ? `${existing ? "Updated" : "Created"} question ${j.id} on database ${database}. Set MAJOR_DEALS_CARD_ID=${j.id} in backend/.env.` : `Failed (${r.status}): ${JSON.stringify(j).slice(0, 300)}`);
process.exit(r.ok ? 0 : 1);
