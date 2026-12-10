import mongoose, { Schema } from "mongoose";

// A quarterly new MRC target, set in SLiM by the Commercial division manager (for the whole division) or by a rep's manager (for that
// rep). It replaces "monthly target x 3" for that quarter. ICTGlobe's financial year starts on 1 March (Q1 Mar-May ... Q4 Dec-Feb),
// and fy is the year it starts in (FY2026 = Mar 2026 to Feb 2027). rep is "" for the division as a whole.
// Collection: performance_quarter_targets.
const schema = new Schema(
  {
    division: { type: String, required: true }, // e.g. "commercial-north"
    rep: { type: String, default: "" },
    fy: { type: Number, required: true },
    quarter: { type: Number, required: true, min: 1, max: 4 },
    newMrc: { type: Number, required: true, min: 0 },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedByName: { type: String, default: "" },
  },
  { timestamps: true, collection: "performance_quarter_targets" }
);
schema.index({ division: 1, rep: 1, fy: 1, quarter: 1 }, { unique: true });

export default mongoose.model("PerformanceQuarterTarget", schema);
