// Builds the Dashboard from the REAL Metabase and SLiM data and prints it (counts only). Usage (backend folder): node scripts/dashboard-live.mjs
import "dotenv/config";
import mongoose from "mongoose";
import { getCards, CARDS } from "../libs/metabase.js";
import { buildDashboard } from "../libs/dashboard-cards.js";
import { projectFigures } from "../controllers/dashboard.js";
await mongoose.connect(process.env.MONGODB_URI);
const ids = Object.keys(CARDS).map(Number);
const t = Date.now();
const cards = await getCards(ids);
console.log(`Metabase: ${Date.now() - t} ms;`, ids.map((i) => `${i}:${cards[i].ok ? cards[i].rows.length : "FAIL " + cards[i].error}`).join(" "));
const slim = await projectFigures();
console.log("SLiM projects:", JSON.stringify(slim));
const page = buildDashboard(Object.fromEntries(ids.map((i) => [i, cards[i].rows])), slim);
for (const d of page.divisions) {
  console.log(`\n[${d.status.toUpperCase()}] ${d.title}  -> ${d.view}`);
  console.log("  numbers:", d.metrics.map((m) => `${m.label}: ${m.value}${m.note ? " (" + m.note + ")" : ""}`).join(" | "));
  for (const a of d.attention) console.log(`  ${a.level === "red" ? "RED  " : "AMBER"} ${a.count} ${a.label}${a.hint ? " (" + a.hint + ")" : ""}`);
  if (d.upcoming.length) console.log("  coming up:", d.upcoming.map((u) => `${u.label}: ${u.count}`).join(" | "));
}
console.log("\nNeeds attention today:", page.today.map((x) => `${x.division} - ${x.count} ${x.label} [${x.level}]`).join("\n   "));
await mongoose.disconnect(); process.exit(0);
