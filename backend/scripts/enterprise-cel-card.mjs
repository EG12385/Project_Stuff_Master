// Creates (or updates) the Metabase question "Enterprise - CEL orders" from data/metabase/Enterprise - CEL orders.sql, in the "SLiM Data Collections"
// collection (116) on the Aluxium database (4). Run it in the office:
//   node --env-file=.env scripts/enterprise-cel-card.mjs     It prints the id: put it in backend/.env as ENTERPRISE_CEL_CARD_ID (SLiM expects 568 until then).
import fs from "node:fs";
import { metabaseConfig } from "../libs/metabase.js";

const { url, key } = metabaseConfig();
if (!url || !key) { console.log("Metabase is not set up in .env."); process.exit(1); }
const h = { "x-api-key": key, "Content-Type": "application/json" };
const query = fs.readFileSync(new URL("../data/metabase/Enterprise - CEL orders.sql", import.meta.url), "utf8");
const body = { name: "Enterprise - CEL orders", type: "question", display: "table", collection_id: 116, visualization_settings: {}, dataset_query: { database: 4, type: "native", native: { query, "template-tags": {} } } };
const existing = Number(process.env.ENTERPRISE_CEL_CARD_ID) || 0;
const r = await fetch(`${url}/api/card${existing ? `/${existing}` : ""}`, { method: existing ? "PUT" : "POST", headers: h, body: JSON.stringify(body) });
const j = await r.json().catch(() => ({}));
console.log(r.ok ? `${existing ? "Updated" : "Created"} question ${j.id}. Set ENTERPRISE_CEL_CARD_ID=${j.id} in backend/.env.` : `Failed (${r.status}): ${JSON.stringify(j).slice(0, 300)}`);
process.exit(r.ok ? 0 : 1);
