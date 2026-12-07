// Loads the ICTGlobe customers workbook (Customers sheet, active customers only = priority 1 to 3) onto Stella as a DRAFT
// client-data sheet, and fills Stella's EMPTY prompt boxes (her own "role" text is never changed).
// Usage (backend folder):  node scripts/load-stella-customers.mjs
import "dotenv/config";
import mongoose from "mongoose";
import { createRequire } from "node:module";
import Agent from "../models/tools-agent.js";
import AgentKnowledge from "../models/tools-agent-knowledge.js";
import { buildTable, scanSource } from "../agents/09-knowledge.js";

const XLSX = createRequire(import.meta.url)("C:/Users/Estelle/Dev/ProjectStuff/frontend/node_modules/xlsx");
const FILE = "CPA Consumer Flagging Workbook - ICTGlobe v2.xlsx";
const wb = XLSX.readFile("C:/Users/Estelle/OneDrive/ICTGlobe/Projects/CPA Compliance - Internal/Workbooks/" + FILE);
const r = XLSX.utils.sheet_to_json(wb.Sheets["Customers"], { header: 1, defval: "", raw: false });
const headers = r[0];
const rows = r.slice(1).filter((x) => x.some(Boolean) && !/^4/.test(String(x[0]))); // not "4 - Not active (low)"

// Kept columns. Contact name, trading name, ID/reg flags, dates, SOF lists, money, notes and team comments are NOT imported.
const KEEP = {
  "Account": "key", "Business name": "title",
  "Priority": "use", "Why this priority": "use", "Channel": "use", "Division (North / South)": "use", "Sales rep": "use",
  "Reseller / partner business name": "use", "Segment (system evidence)": "use", "Account type in system": "use",
  "Active SOFs": "use", "Longest active term (months)": "use", "Active lines over 24 months": "use",
  "Active hardware lines": "use", "Active rental lines": "use",
  "Connectivity: active services": "use", "Connectivity: active over 24 months": "use",
  "Connectivity: vendors (active)": "use", "Connectivity: access types (active)": "use", "Connectivity: longest active term (months)": "use",
};
const idx = headers.map((h, i) => ({ h, i })).filter((x) => KEEP[x.h]);
const missing = Object.keys(KEEP).filter((k) => !headers.includes(k));
if (missing.length) throw new Error("Columns not found: " + missing.join(", "));

const t = buildTable({ headers: idx.map((x) => x.h), rows: rows.map((x) => idx.map((c) => x[c.i])), mapping: Object.fromEntries(idx.map((x) => [x.h, KEEP[x.h]])), clientData: true });
if (t.error) throw new Error(t.error);

await mongoose.connect(process.env.MONGODB_URI);
const NAME = "ICTGlobe customers (CPA workbook v2, active customers)";
if (await AgentKnowledge.findOne({ agent: "stella", name: NAME })) console.log("already there:", NAME);
else {
  const doc = { agent: "stella", kind: "table", name: NAME, fileName: FILE, status: "draft", columns: t.columns, rows: t.rows, clientData: true, purpose: "knowledge", createdByName: "Sample loader", updatedByName: "Sample loader" };
  doc.flags = scanSource(doc);
  await AgentKnowledge.create(doc);
  console.log("loaded (draft):", t.rows.length, "customers,", t.columns.length, "columns, flags:", doc.flags.length);
}

// Prompt boxes: only fill what is empty.
const a = await Agent.findOne({ slug: "stella" });
const p = a.prompt || {};
const set = {};
if (!(p.knows || "").trim()) set["prompt.knows"] = [
  "You know ONLY what is inside <knowledge>. It holds ONE customer: an item whose id starts with client- lists what ICTGlobe has on record for that customer today (priority, channel, segment, sales rep, active services and terms, hardware and rental lines, connectivity vendors and access types).",
  "Items whose id starts with opp- are approved suggestions worked out by SLiM. If there are none, say honestly that no suggestions were found.",
  "You cannot see prices, contact details or personal details, so never say what a customer pays or who to phone.",
].join("\n");
if (!(p.neverDo || []).length) set["prompt.neverDo"] = [
  "Never give a price, a discount, a quote or any amount of money.",
  "Never mention another customer, or compare customers.",
  "Never invent a service, product, term or date. Use only what is in <knowledge>.",
  "Never give e-mail addresses, phone numbers, ID or registration numbers or passwords.",
  "Never promise that the customer will accept, save money or get a result.",
];
if (!(p.howTo || []).length) set["prompt.howTo"] = [
  "Start with one or two sentences on what the customer has today.",
  "Then say what could be looked at to improve their service, as short bullet points, using only facts in <knowledge> (for example long contract terms, hardware or rental lines, or connectivity that may be due for review).",
  "Do not suggest a specific product unless an opp- item says so.",
  "Cite the ids of the items you used in \"sources\" (always include the client- item).",
  "End by saying a person should confirm before you talk to the customer.",
  "Set needs_handoff to true ONLY when you could not answer from <knowledge>. When you have answered from it, needs_handoff is false.",
];
if (Object.keys(set).length) { await Agent.updateOne({ slug: "stella" }, { $set: set }); console.log("filled prompt boxes:", Object.keys(set).join(", ")); }
await mongoose.disconnect();
