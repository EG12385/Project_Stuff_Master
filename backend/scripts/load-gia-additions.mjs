// Adds the 2026-12-12 corrections to GIA as ONE small Draft Q&A source, WITHOUT touching the sources Estelle already approved.
// She approves "GIA: Additions" on GIA's Knowledge page. Safe to run again: it replaces its own earlier Draft.
// Usage (backend folder):  node scripts/build-gia-workbook.mjs  then  node scripts/load-gia-additions.mjs
import "dotenv/config";
import fs from "node:fs";
import mongoose from "mongoose";
import AgentKnowledge from "../models/tools-agent-knowledge.js";
import { scanSource, cleanQa } from "../agents/09-knowledge.js";

const content = JSON.parse(fs.readFileSync(new URL("../data/knowledge/gia-content.json", import.meta.url), "utf-8"));
await mongoose.connect(process.env.MONGODB_URI);
const NAME = "GIA: Additions and corrections (12 Dec)";
await AgentKnowledge.deleteMany({ agent: "gia", name: NAME });
const qa = cleanQa(content.additions.map(([question, answer]) => ({ question, answer, sources: "GIA Knowledge Workbook v1" })));
const doc = { agent: "gia", kind: "qa", name: NAME, status: "draft", qa, createdByName: "GIA loader" };
doc.flags = scanSource(doc);
await AgentKnowledge.create(doc);
console.log(`${qa.length} answers loaded as DRAFT${doc.flags.length ? " (FLAGGED " + doc.flags.length + ")" : ""}. Approve them on GIA's Knowledge page.`);
await mongoose.disconnect();
