// Adds the product lines from "Q2b SOF product lines and terms - results.xlsx" to Stella's customers sheet.
// One row per customer is kept (the agent looks up ONE client), so each customer's ACTIVE, RECURRING product lines are
// folded into two columns: "Products (active, recurring)" and "Product categories (active)". Prices, once-off lines
// (hardware, labour, call-outs), start dates and SOF numbers are not imported. The source goes back to Draft.
// Usage (backend folder):  node scripts/load-stella-products.mjs
import "dotenv/config";
import mongoose from "mongoose";
import { createRequire } from "node:module";
import AgentKnowledge from "../models/tools-agent-knowledge.js";
import AgentChange from "../models/tools-agent-change.js";
import { scanSource, cleanCell } from "../agents/09-knowledge.js";

const XLSX = createRequire(import.meta.url)("C:/Users/Estelle/Dev/ProjectStuff/frontend/node_modules/xlsx");
const Q2B = "C:/Users/Estelle/OneDrive/ICTGlobe/Projects/CPA Compliance - Internal/Queries/ICTGlobe/Q2b SOF product lines and terms - results.xlsx";
const q = XLSX.utils.sheet_to_json(XLSX.readFile(Q2B).Sheets["Query result"], { header: 1, defval: "", raw: false }).slice(1);

const PRODUCTS = "Products (active, recurring)", CATS = "Product categories (active)";
const termText = (t) => (/^\d+$/.test(String(t).trim()) && Number(t) > 1 ? ` (${Number(t)}m)` : /m2m|^m$/i.test(String(t).trim()) ? " (month-to-month)" : "");
const tidyCat = (c) => String(c || "").trim().toLowerCase().replace(/^./, (x) => x.toUpperCase());

// account -> lines
const by = new Map();
for (const r of q) {
  if (!/^active$/i.test(r[4])) continue;
  const code = String(r[1] || "").trim().toUpperCase(); if (!code) continue;
  if (!by.has(code)) by.set(code, []);
  by.get(code).push(r);
}
const productsOf = (lines) => {
  const m = new Map(); // title+term -> qty
  for (const r of lines.filter((x) => x[8] === "TRUE")) {
    const k = String(r[5]).replace(/\s+/g, " ").trim() + termText(r[11]); if (!String(r[5]).trim() || /^[\d-]+$/.test(String(r[5]).trim())) continue; // blank or number-only titles are junk
    m.set(k, (m.get(k) || 0) + (parseInt(String(r[9]).replace(/\D/g, ""), 10) || 1));
  }
  const items = [...m.entries()].map(([k, n]) => (n > 1 ? `${k} x${n}` : k));
  let out = "", used = 0;
  for (const it of items) { if ((out + it).length > 880) break; out += (out ? "; " : "") + it; used++; }
  return items.length ? out + (used < items.length ? `; and ${items.length - used} more` : "") : "";
};
const catsOf = (lines) => [...new Set(lines.filter((x) => x[8] === "TRUE").map((r) => tidyCat(r[6])).filter((c) => c && !/^\d+$/.test(c)))].sort().join(", ").slice(0, 400);

await mongoose.connect(process.env.MONGODB_URI);
const s = await AgentKnowledge.findOne({ agent: "stella", clientData: true });
if (!s) throw new Error("Load the customers first (scripts/load-stella-customers.mjs).");
const key = s.columns.findIndex((c) => c.role === "key");
let columns = s.columns.filter((c) => c.name !== PRODUCTS && c.name !== CATS);
const drop = new Set(s.columns.map((c, i) => (c.name === PRODUCTS || c.name === CATS ? i : -1)).filter((i) => i >= 0));
let rows = s.rows.map((r) => r.filter((_, i) => !drop.has(i)));
columns = [...columns, { name: PRODUCTS, role: "use" }, { name: CATS, role: "use" }];
let withProducts = 0;
rows = rows.map((r) => {
  const lines = by.get(String(r[key]).toUpperCase()) || [];
  const p = productsOf(lines); if (p) withProducts++;
  return [...r, cleanCell(p), cleanCell(catsOf(lines))];
});
const total = rows.reduce((n, r) => n + r.reduce((m, c) => m + c.length, 0), 0);
console.log(`customers ${rows.length}, with products ${withProducts}, total characters ${total.toLocaleString("en-ZA")}`);

s.columns = columns; s.rows = rows; s.markModified("rows"); s.markModified("columns");
s.fileName = (s.fileName || "").includes("Q2b") ? s.fileName : `${s.fileName} + Q2b SOF product lines and terms`;
const wasApproved = s.status === "approved";
s.status = "draft"; s.flags = scanSource(s.toObject()); s.updatedByName = "Sample loader";
await s.save();
if (wasApproved) await AgentChange.create({ agentId: "stella", kind: "knowledge", title: `Knowledge taken out of use: ${s.name}`, details: "Product lines added, so it is back to Draft and needs approving again.", changedAt: new Date(), createdByName: "Sample loader" });
console.log("saved as Draft. flags:", s.flags.length);
await mongoose.disconnect();
