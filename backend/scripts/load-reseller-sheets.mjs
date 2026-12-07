// Puts the two reseller sheets (Wholesale supply guide, Partner types) on Stella's Knowledge page as DRAFTS, so they can be read,
// edited and approved there. They are not used by Stella's replies until the reseller reply layout is built.
// Re-running replaces them with the sheets from data/sample-knowledge (so it would overwrite edits made in the app).
// Usage (backend folder):  node scripts/load-reseller-sheets.mjs
import "dotenv/config";
import mongoose from "mongoose";
import { createRequire } from "node:module";
import AgentKnowledge from "../models/tools-agent-knowledge.js";
import { buildTable, scanSource } from "../agents/09-knowledge.js";

const XLSX = createRequire(import.meta.url)("C:/Users/Estelle/Dev/ProjectStuff/frontend/node_modules/xlsx");
const dir = new URL("../data/sample-knowledge/", import.meta.url).pathname.replace(/^\//, "").replace(/%20/g, " ");
const SHEETS = [
  { file: "Template - Wholesale supply guide.xlsx", tab: "Wholesale supply guide", name: "Wholesale supply guide (reseller view)", title: "Service type" },
  { file: "Template - Partner types.xlsx", tab: "Partner types", name: "Partner types (reseller view)", title: "Partner type" },
];

await mongoose.connect(process.env.MONGODB_URI);
for (const s of SHEETS) {
  const aoa = XLSX.utils.sheet_to_json(XLSX.readFile(dir + s.file).Sheets[s.tab], { header: 1, defval: "", raw: false });
  const headers = aoa[0].map(String), rows = aoa.slice(1);
  const mapping = Object.fromEntries(headers.map((h) => [h, h === s.title ? "title" : "use"]));
  const t = buildTable({ headers, rows, mapping, purpose: "knowledge" });
  if (t.error) throw new Error(`${s.file}: ${t.error}`);
  const doc = { agent: "stella", kind: "table", name: s.name, fileName: s.file, purpose: "knowledge", clientData: false, ...t, status: "draft", updatedByName: "Sample loader", createdByName: "Sample loader" };
  doc.flags = scanSource(doc);
  await AgentKnowledge.deleteMany({ agent: "stella", name: s.name });
  await AgentKnowledge.create(doc);
  console.log(`${s.name}: ${t.rows.length} rows saved as Draft, flags ${doc.flags.length}`);
}
await mongoose.disconnect();
