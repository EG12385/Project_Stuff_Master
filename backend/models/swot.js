import mongoose, { Schema } from "mongoose";

// One SWOT analysis per project (four lists of short items). Managers/leads/
// admin edit; members view (see authz). Upserted by the controller.
const swotSchema = new Schema(
  {
    project: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      unique: true,
    },
    strengths: [{ type: String, trim: true }],
    weaknesses: [{ type: String, trim: true }],
    opportunities: [{ type: String, trim: true }],
    threats: [{ type: String, trim: true }],
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

const Swot = mongoose.model("Swot", swotSchema);

export default Swot;
