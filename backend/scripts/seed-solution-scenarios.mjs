// Loads the starter scenarios (backend/data/solution-scenarios.draft.json) into MongoDB
// as "Under review". Safe to run more than once: existing scenarios are left alone unless
// you add --force, which replaces them with the file.
// Usage (from the backend folder):  node scripts/seed-solution-scenarios.mjs [--force]
import dotenv from "dotenv";
import mongoose from "mongoose";
import { readFileSync } from "node:fs";
import SolutionScenario from "../models/tools-solution-scenario.js";

dotenv.config({ quiet: true });
const force = process.argv.includes("--force");
const seed = JSON.parse(readFileSync(new URL("../data/solution-scenarios.draft.json", import.meta.url), "utf8"));

await mongoose.connect(process.env.MONGODB_URI);
let created = 0, replaced = 0, kept = 0;
for (const [order, s] of seed.scenarios.entries()) {
  const doc = {
    slug: s.id, order, title: s.title, customerType: s.customerType, situation: s.situation, profile: s.profile,
    needChips: s.needChips || [], questionsToAsk: s.questionsToAsk || [],
    core: s.recommended?.core || [], optional: s.recommended?.optional || [],
    checkBeforeQuoting: s.checkBeforeQuoting || [], talkingPoints: s.talkingPoints || [],
    watchOuts: s.watchOuts || [], confirmWithProfessionalServices: s.confirmWithProfessionalServices || [],
    status: "under_review", expertAdvice: "",
  };
  const existing = await SolutionScenario.findOne({ slug: s.id });
  if (existing && !force) { kept++; continue; }
  if (existing) { await SolutionScenario.replaceOne({ slug: s.id }, doc); replaced++; }
  else { await SolutionScenario.create(doc); created++; }
}
console.log(`Scenarios: ${created} created, ${replaced} replaced, ${kept} kept. Now in database: ${await SolutionScenario.countDocuments()}.`);
await mongoose.disconnect();
