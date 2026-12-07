// Loads the two sample sheets onto Ledger as DRAFT sources (an Agent Creator still approves them in the Knowledge page).
// Safe to run twice: a sheet with the same name is skipped.
// Usage (from the backend folder):  node scripts/load-ledger-samples.mjs
import "dotenv/config";
import mongoose from "mongoose";
import { createRequire } from "node:module";
import AgentKnowledge from "../models/tools-agent-knowledge.js";
import { buildTable, scanSource } from "../agents/09-knowledge.js";

const XLSX = createRequire(import.meta.url)("C:/Users/Estelle/Dev/ProjectStuff/frontend/node_modules/xlsx");
const D = new URL("../data/sample-knowledge/", import.meta.url).pathname.replace(/^\//, "");
const sheet = (f) => { const wb = XLSX.readFile(decodeURIComponent(D + f)); const r = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: "" }); return { headers: r[0], rows: r.slice(1) }; };

await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI);
const add = async (name, fileName, t, extra) => {
  if (await AgentKnowledge.findOne({ agent: "ledger", name })) { console.log("already there:", name); return; }
  if (t.error) throw new Error(name + ": " + t.error);
  const doc = { agent: "ledger", kind: "table", name, fileName, status: "draft", columns: t.columns, rows: t.rows, createdByName: "Sample loader", updatedByName: "Sample loader", ...extra };
  doc.flags = scanSource(doc);
  await AgentKnowledge.create(doc);
  console.log("loaded (draft):", name, t.rows.length, "rows");
};

const c = sheet("Sample - Client services.xlsx");
const skip = ["Contact email", "Monthly amount"]; // personal details and money are not imported
const keep = c.headers.map((h, i) => ({ h, i })).filter((x) => !skip.includes(x.h));
const role = { "Billing account code": "key", "Client name": "title" };
await add("Sample - Client services", "Sample - Client services.xlsx",
  buildTable({ headers: keep.map((x) => x.h), rows: c.rows.map((r) => keep.map((x) => r[x.i])), mapping: Object.fromEntries(keep.map((x) => [x.h, role[x.h] || "use"])), clientData: true }), { clientData: true, purpose: "knowledge" });

const p = sheet("Sample - Add-on rules.xlsx");
await add("Sample - Add-on rules", "Sample - Add-on rules.xlsx",
  buildTable({ headers: p.headers, rows: p.rows, mapping: { "If the client has": "has", "and does not have": "missing", Suggest: "suggest", Why: "why" }, purpose: "pairs" }), { clientData: false, purpose: "pairs" });

await mongoose.disconnect();
