// Loads the six sample agents (backend/data/agents.seed.json) into MongoDB. They belong to nobody, so only
// Admins and Super Admins can change them; creators add their own agents next to these.
// Safe to run more than once: existing agents are left alone unless you add --force (replaces them with the file).
// Usage (from the backend folder):  node scripts/seed-agents.mjs [--force]
import dotenv from "dotenv";
import mongoose from "mongoose";
import { readFileSync } from "node:fs";
import Agent from "../models/tools-agent.js";

dotenv.config({ quiet: true });
const force = process.argv.includes("--force");
const seed = JSON.parse(readFileSync(new URL("../data/agents.seed.json", import.meta.url), "utf8"));

await mongoose.connect(process.env.MONGODB_URI);
let created = 0, replaced = 0, kept = 0;
for (const [order, a] of seed.agents.entries()) {
  const existing = await Agent.findOne({ slug: a.slug });
  if (existing && !force) { kept++; continue; }
  const doc = { ...a, order, hidden: false, createdBy: null, createdByName: "" };
  if (existing) { await Agent.replaceOne({ slug: a.slug }, doc); replaced++; } else { await Agent.create(doc); created++; }
}
console.log(`Agents: ${created} created, ${replaced} replaced, ${kept} kept. Now in database: ${await Agent.countDocuments()}.`);
await mongoose.disconnect();
