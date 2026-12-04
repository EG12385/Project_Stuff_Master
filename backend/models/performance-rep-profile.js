import mongoose, { Schema } from "mongoose";

// Small per-rep settings for the Performance pages. Today: which cartoon picture the sales rep uses. Keyed by the rep's
// name (the same name used in libs/performance-divisions.js and in Members). Collection: performance_rep_profiles.
const profileSchema = new Schema(
  {
    rep: { type: String, required: true, unique: true },
    avatar: { type: String, default: "" }, // "a01" to "a48" (people) or "n01" to "n12" (robots, bugs, creatures); empty = none chosen (Performance picks one from the name)
    updatedByName: { type: String, default: "" },
  },
  { timestamps: true, collection: "performance_rep_profiles" }
);

export default mongoose.model("PerformanceRepProfile", profileSchema);
