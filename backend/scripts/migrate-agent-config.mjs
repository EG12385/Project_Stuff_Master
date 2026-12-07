// One-time move: puts Wheeler's prompt boxes (written in code in agents/briefs/wheeler.js) into its record in SLiM, and
// marks Wheeler as published. The other starter agents become Joiners (not published yet) with status "active".
// After this, Wheeler's prompt is edited in the agent builder, not in the code file.
// Safe to run more than once: an agent whose prompt already has a Role is left alone unless you add --force.
// Usage (from the backend folder):  node scripts/migrate-agent-config.mjs [--force]
import dotenv from "dotenv";
import mongoose from "mongoose";
import Agent from "../models/tools-agent.js";
import { CODE_BRIEFS } from "../agents/index.js";

dotenv.config({ quiet: true });
const force = process.argv.includes("--force");

await mongoose.connect(process.env.MONGODB_URI);
const agents = await Agent.find();
for (const a of agents) {
  const code = CODE_BRIEFS[a.slug];
  const has = !!(a.prompt?.role || "").trim();
  const patch = { status: a.status || "active" };
  if (code && (!has || force)) {
    patch.prompt = code.promptParts;
    patch.tier = code.tier;
    patch.sensitive = !!code.sensitive;
    patch.published = code.startPublished === true; // only an agent that was already live stays live
  } else if (a.published === undefined || a.published === null) {
    patch.published = false;
  }
  await Agent.updateOne({ _id: a._id }, { $set: patch });
  console.log(`${a.slug.padEnd(10)} ${patch.published === undefined ? "(unchanged)" : patch.published ? "published, prompt loaded from code" : "joiner (not published)"}`);
}
await mongoose.disconnect();
