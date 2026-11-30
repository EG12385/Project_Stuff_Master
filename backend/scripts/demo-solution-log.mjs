// Puts DEMONSTRATION questions into the Solutions Architect questions log, so the flags
// ("Training suggested", similar questions) can be shown. The entries are marked Demo, use
// made-up people (no login accounts) and are never counted in the monthly archive.
// Usage (from the backend folder):
//   node scripts/demo-solution-log.mjs            create (replaces any earlier demo entries)
//   node scripts/demo-solution-log.mjs --remove   delete all demo entries
import dotenv from "dotenv";
import mongoose from "mongoose";
import SolutionRequest from "../models/tools-solution-request.js";
import SolutionScenario from "../models/tools-solution-scenario.js";

dotenv.config({ quiet: true });
await mongoose.connect(process.env.MONGODB_URI);

const removed = (await SolutionRequest.deleteMany({ demo: true })).deletedCount;
if (process.argv.includes("--remove")) {
  console.log(`Removed ${removed} demo entries.`);
  await mongoose.disconnect();
  process.exit(0);
}

// Made-up people. Fixed ids so the same person counts once; none of them can log in.
const people = {
  Thandi: new mongoose.Types.ObjectId("64d000000000000000000001"),
  Pieter: new mongoose.Types.ObjectId("64d000000000000000000002"),
  Sipho: new mongoose.Types.ObjectId("64d000000000000000000003"),
  Lerato: new mongoose.Types.ObjectId("64d000000000000000000004"),
  Johan: new mongoose.Types.ObjectId("64d000000000000000000005"),
};
const scenarios = await SolutionScenario.find({}, "slug title").sort({ order: 1 }).lean();
const by = (slug) => scenarios.find((s) => s.slug === slug) ?? scenarios[0];
const small = by("small-office-phone-replacement"), multi = by("multi-site-reliable-connectivity"),
  farm = by("remote-farm-or-mine"), teams = by("microsoft-365-teams-phone"), hotel = scenarios[4] ?? scenarios[1];

const hoursAgo = (h) => new Date(Date.now() - h * 3600e3);
const rows = [
  // number porting keeps coming up (similar questions, three different people)
  [small, "ask", "Thandi", 200, "How long does number porting take when a customer moves to hosted voice?"],
  [multi, "ask", "Pieter", 150, "Do we port the numbers before the new lines go live, or after?"],
  [small, "ask", "Sipho", 90, "Can the customer keep their existing numbers during porting?"],
  [teams, "ask", "Lerato", 40, "Does number porting work the same for Teams calling?"],
  // the small office scenario is asked about often (scenario flag)
  [small, "ask", "Johan", 120, "The customer has 40 staff and one fibre line. Does the VPBX option still fit?"],
  [small, "ask", "Lerato", 70, "Which handsets work with 3CX?"],
  // a few one-off questions and downloads
  [farm, "ask", "Pieter", 60, "Is satellite good enough for video calls on a farm?"],
  [hotel, "ask", "Thandi", 30, "Can we offer one link for all the units in a business park?"],
  [farm, "download", "Johan", 25, ""],
  [small, "download", "Thandi", 20, ""],
];

await SolutionRequest.collection.insertMany(rows.map(([s, type, who, h, question]) => ({
  scenarioSlug: s.slug, scenarioTitle: s.title, type, question, askedBy: people[who],
  askedByName: who, demo: true, createdAt: hoursAgo(h),
})));
console.log(`Replaced ${removed} earlier demo entries; added ${rows.length} demo entries (marked Demo, not archived).`);
await mongoose.disconnect();
