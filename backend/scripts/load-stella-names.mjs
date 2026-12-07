// Builds Stella's "Product names" sheet: every item code on her customers' active recurring lines, with a plain name where the
// code itself says what it is (for example VPS-SSD-PROF8SC = virtual server (SSD), 8 cores). Codes that do not say are left
// BLANK for a person to fill in (they show as "Unnamed product" until then). Loaded as a Draft; also written to an Excel file.
// Existing names an Agent Creator typed in are never overwritten. Usage (backend folder):  node scripts/load-stella-names.mjs
import "dotenv/config";
import mongoose from "mongoose";
import { createRequire } from "node:module";
import AgentKnowledge from "../models/tools-agent-knowledge.js";
import { scanSource, cleanCell } from "../agents/09-knowledge.js";

const XLSX = createRequire(import.meta.url)("C:/Users/Estelle/Dev/ProjectStuff/frontend/node_modules/xlsx");
const Q2B = "C:/Users/Estelle/OneDrive/ICTGlobe/Projects/CPA Compliance - Internal/Queries/ICTGlobe/Q2b SOF product lines and terms - results.xlsx";
const q = XLSX.utils.sheet_to_json(XLSX.readFile(Q2B).Sheets["Query result"], { header: 1, defval: "", raw: false }).slice(1);
const NAME = "Product names (codes to plain names, please review)";
const looksNamed = (t) => /[a-z]{4,}/.test(t);

const RULES = [
  [/^(3CX )?VPS-SSD-PROF(\d+)SC$/i, (m) => `${m[1] ? "3CX virtual server" : "Virtual server"} (SSD), ${m[2]} cores`],
  [/^(3CX )?VPS-PROF(\d+)SC$/i, (m) => `${m[1] ? "3CX virtual server" : "Virtual server"}, ${m[2]} cores`],
  [/^VPS-SSD-(\d+)GB$/i, (m) => `Virtual server SSD storage, ${m[1]} GB`],
  [/^VPS-(\d+)GB$/i, (m) => `Virtual server storage, ${m[1]} GB`],
  [/^VPS-SSD-P\/GB$/i, () => "Virtual server SSD storage (per GB)"],
  [/^VPS-HDD-P\/GB$/i, () => "Virtual server HDD storage (per GB)"],
  [/^MEM-P\/GB$/i, () => "Virtual server memory (per GB)"],
  [/^VPS-CPU$/i, () => "Virtual server extra CPU core"],
  [/^IML-(OS|ICT|MFN|VUMA|DFG|FF|OFCP)-(\d+)MB(-LITE)?$/i, (m) => `Fibre line, ${m[2]} Mbps${m[3] ? " (Lite)" : ""}`],
  [/^OPI-(OFB|FF)-+(\d+)MB$/i, (m) => `Fibre line, ${m[2]} Mbps`],
  [/^FTT-I1F-(\d+)MB$/i, (m) => `Fibre line, ${m[1]} Mbps`],
  [/^I\d+FIB[A-Z0-9-]*?-(\d+)MB/i, (m) => `Fibre line, ${m[1]} Mbps`],
  [/^I\d+LTE-(\d+)GB$/i, (m) => `LTE data, ${m[1]} GB`],
  [/^WS-LTE-.*-(\d+)MB$/i, (m) => `LTE wireless data, ${m[1]} Mbps`],
  [/^SIM-LTE-.*FEE$/i, () => "LTE SIM fee"],
  [/^VPBX-(\d+)\+?$/i, (m) => `Hosted PBX, ${m[1]} extensions`],
  [/^VPBX-EXT$/i, () => "Hosted PBX extension"],
  [/^VPBX-SLA$/i, () => "Hosted PBX support agreement"],
  [/^3CXSLA/i, () => "3CX support agreement"],
  [/^SLA-STAND-(\d+)SC$/i, (m) => `Server support agreement, ${m[1]} cores`],
  [/^(OFFICE )?365-BUS-STD/i, () => "Microsoft 365 Business Standard"],
  [/^OFFICE 365-EX-ON1$/i, () => "Exchange Online (Plan 1)"],
  [/^DOMH-BASIC$/i, () => "Domain hosting (basic)"],
  [/^DOMH-INTERM$/i, () => "Domain hosting (intermediate)"],
  [/^DOMH-PARK-BASIC$/i, () => "Domain parking (basic)"],
];
const nameOf = (code) => { for (const [re, f] of RULES) { const m = code.match(re); if (m) return f(m); } return ""; };

await mongoose.connect(process.env.MONGODB_URI);
const cust = await AgentKnowledge.findOne({ agent: "stella", clientData: true }).lean();
if (!cust) throw new Error("Load the customers first.");
const key = cust.columns.findIndex((c) => c.role === "key");
const mine = new Set(cust.rows.map((r) => String(r[key]).toUpperCase()));

const use = new Map(); // code -> { n, customers:Set, cat }
for (const r of q) {
  if (!/^active$/i.test(r[4]) || r[8] !== "TRUE") continue;
  if (!mine.has(String(r[1]).trim().toUpperCase())) continue;
  const t = String(r[5]).replace(/\s+/g, " ").trim();
  if (!t || /^[\d-]+$/.test(t) || looksNamed(t)) continue; // blank, number-only, or already words
  const u = use.get(t) || { n: 0, c: new Set(), cat: "" };
  u.n++; u.c.add(r[1]); if (!u.cat && (r[6] || r[7])) u.cat = [r[6], r[7]].filter(Boolean).join(" / ");
  use.set(t, u);
}
const list = [...use.entries()].sort((a, b) => b[1].c.size - a[1].c.size);

// keep names a person already typed in
const existing = await AgentKnowledge.findOne({ agent: "stella", name: NAME });
const kept = new Map();
if (existing) { const c = existing.columns.findIndex((x) => x.role === "code"), n = existing.columns.findIndex((x) => x.role === "name"); existing.rows.forEach((r) => { if (r[n]) kept.set(String(r[c]).toLowerCase(), r[n]); }); }

const rows = list.map(([code, u]) => [cleanCell(code), cleanCell(kept.get(code.toLowerCase()) || nameOf(code)), String(u.c.size), cleanCell(u.cat)]);
const columns = [{ name: "Item code", role: "code" }, { name: "Product name", role: "name" }, { name: "Customers using it", role: "use" }, { name: "Billing category", role: "use" }];
const named = rows.filter((r) => r[1]).length;
console.log(`codes ${rows.length}, named ${named}, left for a person to name ${rows.length - named}`);

const doc = { agent: "stella", kind: "table", name: NAME, fileName: "Built from Q2b SOF product lines and terms", status: "draft", columns, rows, clientData: false, purpose: "names", createdByName: "Sample loader", updatedByName: "Sample loader" };
doc.flags = scanSource(doc);
if (existing) { existing.set({ columns, rows, status: "draft", flags: doc.flags }); existing.markModified("rows"); await existing.save(); } else await AgentKnowledge.create(doc);

// an Excel copy for filling in the blanks offline
const ws = XLSX.utils.aoa_to_sheet([["Item code", "Product name", "Customers using it", "Billing category"], ...rows]);
ws["!cols"] = [{ wch: 30 }, { wch: 44 }, { wch: 18 }, { wch: 30 }];
const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Product names");
XLSX.writeFile(wb, new URL("../data/sample-knowledge/Product names to complete (Stella).xlsx", import.meta.url).pathname.replace(/^\//, "").replace(/%20/g, " "));

// Stella's and Ledger's prompt lines about the reply shape (only the lines this change owns)
const swap = async (slug, field, prefix, line) => {
  const a = await (await import("../models/tools-agent.js")).default.findOne({ slug }).lean(); if (!a) return;
  const cur = a.prompt?.[field] || [];
  const next = cur.some((x) => x.startsWith(prefix)) ? cur.map((x) => (x.startsWith(prefix) ? line : x)) : [line, ...cur];
  await (await import("../models/tools-agent.js")).default.updateOne({ slug }, { $set: { [`prompt.${field}`]: next } });
};
const SHOWN = "The client's name, priority and the products in use with their terms are shown above your answer by SLiM, so do NOT list them again. Start with the client's name, then give your thoughts on how their service could be improved, using only facts in <knowledge>.";
await swap("stella", "howTo", "Start with one or two sentences", SHOWN);
await swap("ledger", "howTo", "Start with one sentence", "The client's name, priority and the products in use are shown above your answer by SLiM, so do NOT list them again. Start with the client's name, then the suggestions as short bullet points.");
for (const slug of ["stella", "ledger"]) await swap(slug, "neverDo", "Never write \"the client\"", "Never write \"the client\" or \"the customer\" for the person you are reviewing: use their name from the client- item.");
console.log("prompt lines updated");
await mongoose.disconnect();
