import mongoose, { Schema } from "mongoose";

// A project milestone — the v2 evolution of v1's "Goals" list, but as dated
// checkpoints with an achieved status. Managers/leads/admin manage them;
// members suggest via chat (see authz).
const milestoneSchema = new Schema(
  {
    project: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    targetDate: { type: Date },
    achieved: { type: Boolean, default: false },
    achievedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

const Milestone = mongoose.model("Milestone", milestoneSchema);

export default Milestone;
