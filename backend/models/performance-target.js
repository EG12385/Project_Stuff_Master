import mongoose, { Schema } from "mongoose";

// A sales rep's monthly targets, set and changed in SLiM by their manager or an admin (not read from the Excel workbook
// any more). newMrc = target for new MRC per month; nrcGp = target for NRC gross profit per month.
// Collection: performance_targets.
const targetSchema = new Schema(
  {
    division: { type: String, required: true }, // e.g. "commercial-north"
    rep: { type: String, required: true }, // the rep's full name, as in libs/performance-divisions.js
    newMrc: { type: Number, required: true, min: 0 },
    nrcGp: { type: Number, required: true, min: 0 },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedByName: { type: String, default: "" },
  },
  { timestamps: true, collection: "performance_targets" }
);
targetSchema.index({ division: 1, rep: 1 }, { unique: true });

export default mongoose.model("PerformanceTarget", targetSchema);
