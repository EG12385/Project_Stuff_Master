import mongoose, { Schema } from "mongoose";

// A lightweight EXCO-specific activity register (updates, archives, reopens,
// assignments). Kept separate from the app-wide ActivityLog so its free-form
// actions don't need to live in that model's fixed enum.
const excoActivitySchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User" },
    action: { type: String, required: true },   // e.g. "Posted update", "Archived recap"
    detail: { type: String },                    // supporting info (section / title)
  },
  { timestamps: true }
);

const ExcoActivity = mongoose.model("ExcoActivity", excoActivitySchema);

export default ExcoActivity;
