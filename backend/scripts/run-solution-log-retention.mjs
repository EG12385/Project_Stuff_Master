// Runs the Solutions Architect questions-log clean-up by hand (the backend also runs it daily):
// summarises closed months into the archive, then deletes raw entries older than 12 months.
// Usage (from the backend folder):  node scripts/run-solution-log-retention.mjs [--dry-run]
import dotenv from "dotenv";
import mongoose from "mongoose";
import { runRetention } from "../jobs/solution-request-retention.js";

dotenv.config({ quiet: true });
await mongoose.connect(process.env.MONGODB_URI);
const r = await runRetention({ dryRun: process.argv.includes("--dry-run") });
console.log(r.dryRun ? "DRY RUN (nothing changed)" : "Done");
console.log("Months summarised into the archive:", r.archivedMonths.join(", ") || "none");
console.log(r.dryRun ? "Entries that would be deleted: " + r.wouldDelete : "Entries deleted: " + r.deleted, "(older than " + r.cutoff.toISOString().slice(0, 10) + ")");
await mongoose.disconnect();
