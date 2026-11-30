import mongoose, { Schema } from "mongoose";

// Solutions Architect: monthly summaries of the questions log, kept for good so progress
// can be measured over time. COUNTS ONLY: no names, no question text, no customer details.
// One row per (month, scenario), plus one row per month with scenarioSlug "__all__" for the
// month's totals (so "people" across all scenarios is exact). Collection: tools_solution_request_archive.
const archiveSchema = new Schema(
  {
    month: { type: String, required: true }, // "2026-11" (UTC)
    scenarioSlug: { type: String, required: true }, // or "__all__"
    scenarioTitle: { type: String, default: "" },
    asks: { type: Number, default: 0 },
    downloads: { type: Number, default: 0 },
    people: { type: Number, default: 0 }, // different people who asked
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "tools_solution_request_archive" }
);
archiveSchema.index({ month: 1, scenarioSlug: 1 }, { unique: true });

const SolutionRequestArchive = mongoose.model("SolutionRequestArchive", archiveSchema);

export default SolutionRequestArchive;
