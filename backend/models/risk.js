import mongoose, { Schema } from "mongoose";

const riskSchema = new Schema(
  {
    project: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },
    description: { type: String, required: true, trim: true },
    likelihood: {
      type: String,
      enum: ["Low", "Medium", "High"],
      default: "Medium",
    },
    impact: {
      type: String,
      enum: ["Low", "Medium", "High"],
      default: "Medium",
    },
    // Derived from likelihood × impact on save (see controller).
    severity: {
      type: String,
      enum: ["Low", "Medium", "High", "Critical"],
      default: "Medium",
    },
    strategy: {
      type: String,
      enum: [
        "Avoidance",
        "Mitigation",
        "Transference",
        "Acceptance",
        "Contingency",
      ],
      default: "Mitigation",
    },
    phase: { type: String, default: "General" },
    // A project member responsible for the risk. Owners may edit their own
    // risk's notes + status (managers/admins edit everything).
    owner: { type: Schema.Types.ObjectId, ref: "User" },
    mitigatingAction: { type: String, trim: true },
    notes: { type: String, trim: true },
    status: {
      type: String,
      enum: ["Open", "In Progress", "Mitigated", "Closed"],
      default: "Open",
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

const Risk = mongoose.model("Risk", riskSchema);

export default Risk;
