// Saves a copy of the CURRENT answers to the Operations questions, so the pages can be worked on later without Metabase.
// Run it while Metabase is reachable (backend folder):  node scripts/snapshot-operations.mjs
// Then use it offline by starting the backend with  METABASE_DEMO_FILE=data/snapshots/operations-latest.json
// The file holds REAL customer and order data: it is kept out of git (data/snapshots/ is in .gitignore). Do not share it.
import "dotenv/config";
import fs from "node:fs";
import { CEL_HISTORY_ID, getCards, OPERATIONS_IDS } from "../libs/metabase.js";

const ids = [...OPERATIONS_IDS, CEL_HISTORY_ID];
const cards = await getCards(ids);
const failed = ids.filter((id) => !cards[id].ok);
if (failed.length > 3) { console.log(`Too many questions failed (${failed.join(", ")}). Is Metabase reachable? Nothing saved.`); process.exit(1); }
const data = Object.fromEntries(ids.map((id) => [id, cards[id].rows]));
fs.mkdirSync("data/snapshots", { recursive: true });
const stamp = new Date().toISOString().slice(0, 10);
for (const name of [`operations-${stamp}.json`, "operations-latest.json"]) fs.writeFileSync(`data/snapshots/${name}`, JSON.stringify(data));
console.log(`Saved ${ids.length - failed.length} questions to data/snapshots/operations-latest.json${failed.length ? ` (not available: ${failed.join(", ")})` : ""}.`);
