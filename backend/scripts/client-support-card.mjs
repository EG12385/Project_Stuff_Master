// Creates (or updates) the Metabase question "Client - Support tickets" from data/metabase/Client - Support tickets.sql in the
// "SLiM Data Collections" collection (116), on the Aluxium database (4). Run it in the office, where Metabase can be reached:
//   node --env-file=.env scripts/client-support-card.mjs            (create, or update the card whose id is CLIENT_SUPPORT_CARD_ID)
// It prints the question's id: put that in backend/.env as CLIENT_SUPPORT_CARD_ID (SLiM expects 566 until then).
import fs from "node:fs";
import crypto from "node:crypto";
import { metabaseConfig } from "../libs/metabase.js";

const c = metabaseConfig();
const url = c.url, key = c.key;
if (!url || !key) { console.log("Metabase is not set up in .env."); process.exit(1); }
const h = { "x-api-key": key, "Content-Type": "application/json" };
const query = fs.readFileSync(new URL("../data/metabase/Client - Support tickets.sql", import.meta.url), "utf8");
const tags = { client: { id: crypto.randomUUID(), name: "client", "display-name": "Client", type: "text", default: "ZZZ000|No such client" } };
const body = { name: "Client - Support tickets", type: "question", display: "table", collection_id: 116, visualization_settings: {}, dataset_query: { database: 4, type: "native", native: { query, "template-tags": tags } } };
const existing = Number(process.env.CLIENT_SUPPORT_CARD_ID) || 0;
const r = await fetch(`${url}/api/card${existing ? `/${existing}` : ""}`, { method: existing ? "PUT" : "POST", headers: h, body: JSON.stringify(body) });
const j = await r.json().catch(() => ({}));
console.log(r.ok ? `${existing ? "Updated" : "Created"} question ${j.id}. Set CLIENT_SUPPORT_CARD_ID=${j.id} in backend/.env.` : `Failed (${r.status}): ${JSON.stringify(j).slice(0, 300)}`);
process.exit(r.ok ? 0 : 1);
