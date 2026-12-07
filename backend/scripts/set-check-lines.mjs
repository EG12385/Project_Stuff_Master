// Sets the "check with ..." sentence on Stella (and Sage, if she exists). Re-run to restore. Usage: node scripts/set-check-lines.mjs
import "dotenv/config";
import mongoose from "mongoose";
import Agent from "../models/tools-agent.js";
await mongoose.connect(process.env.MONGODB_URI);
const LINES = {
  stella: "If you are uncertain, check with your manager before you talk to the client.",
  sage: "If you are uncertain, check with a technical support manager before proceeding or contacting the client.",
};
for (const [slug, checkLine] of Object.entries(LINES)) {
  const r = await Agent.updateOne({ slug }, { $set: { checkLine } });
  console.log(slug, r.matchedCount ? "updated" : "not found (skipped)");
}
console.log("All agents:", (await Agent.find().lean()).map((a) => `${a.slug}${a.checkLine ? " [has line]" : ""}`).join(", "));
await mongoose.disconnect();
