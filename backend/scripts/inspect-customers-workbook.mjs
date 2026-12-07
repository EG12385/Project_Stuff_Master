// Read-only: headers, counts and Stella's current prompt boxes. No customer values are printed except one blanked sample shape.
import "dotenv/config";
import mongoose from "mongoose";
import { createRequire } from "node:module";
import Agent from "../models/tools-agent.js";
import { LIMITS } from "../agents/09-knowledge.js";

const XLSX = createRequire(import.meta.url)("C:/Users/Estelle/Dev/ProjectStuff/frontend/node_modules/xlsx");
const wb = XLSX.readFile("C:/Users/Estelle/OneDrive/ICTGlobe/Projects/CPA Compliance - Internal/Workbooks/CPA Consumer Flagging Workbook - ICTGlobe v2.xlsx");
const r = XLSX.utils.sheet_to_json(wb.Sheets["Customers"], { header: 1, defval: "", raw: false });
console.log("LIMITS", JSON.stringify(LIMITS));
console.log(r[0].map((h, i) => `${i}:${h}`).join(" | "));
const rows = r.slice(1).filter((x) => x.some(Boolean));
const distinct = (i) => new Set(rows.map((x) => x[i])).size;
console.log("rows", rows.length, "distinct accounts", distinct(2), "distinct reps", distinct(8), "no rep", rows.filter((x) => !x[8]).length);
console.log("priority values:", [...new Set(rows.map((x) => x[0]))].join(" ; "));
console.log("segment values:", [...new Set(rows.map((x) => x[10]))].slice(0, 12).join(" ; "));
const longest = rows.reduce((m, x) => Math.max(m, JSON.stringify(x).length), 0);
console.log("longest row chars", longest, "approx total KB", Math.round(JSON.stringify(rows).length / 1024));

await mongoose.connect(process.env.MONGODB_URI);
const a = await Agent.findOne({ slug: "stella" }).lean();
console.log(JSON.stringify({ trained: a.trained, useWhen: a.useWhen, limitation: a.limitation, knowledge: a.knowledge, prompt: a.prompt }, null, 1));
await mongoose.disconnect();
