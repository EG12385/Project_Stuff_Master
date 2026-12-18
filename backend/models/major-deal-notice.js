import mongoose, { Schema } from "mongoose";

// A SOF that was already looked at by the major-deal notice (libs/major-deals-job.js), so each SOF is told once. `baseline` = already signed when the
// notice was first switched on, so it was recorded without telling anyone. Collection: major_deal_notices.
const schema = new Schema(
  {
    sof: { type: String, required: true, unique: true },
    account: String, company: String, rep: String,
    mrc: Number, nrc: Number, contract: Number,
    criteria: [String], // which of "monthly MRC", "once-off NRC", "contract value" passed the limit
    baseline: { type: Boolean, default: false },
    sentTo: { type: String, default: "" },
  },
  { timestamps: true, collection: "major_deal_notices" }
);

export default mongoose.model("MajorDealNotice", schema);
