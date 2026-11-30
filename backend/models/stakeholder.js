import mongoose, { Schema } from "mongoose";

// A project stakeholder plotted on the classic Power/Interest grid.
// influence = power axis (Low/High), interest = interest axis (Low/Med/High).
// The engagement strategy (Keep Satisfied / Key Players / Monitor / Keep
// Informed) is DERIVED from influence × interest — never stored (see controller
// + frontend strategyOf), so it can never drift out of sync.
const stakeholderSchema = new Schema(
  {
    project: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },
    name: { type: String, required: true, trim: true },
    role: { type: String, trim: true },
    organization: { type: String, trim: true },
    influence: {
      type: String,
      enum: ["Low", "High"],
      default: "Low",
    },
    interest: {
      type: String,
      enum: ["Low", "Medium", "High"],
      default: "Medium",
    },
    notes: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

const Stakeholder = mongoose.model("Stakeholder", stakeholderSchema);

export default Stakeholder;
