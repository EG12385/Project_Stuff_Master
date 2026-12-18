import mongoose, { Schema } from "mongoose";

// One run of the billing monitor's notices (libs/billing-monitor-job.js): which month it looked at, who was told, and whether it was a test.
// Used so the automatic run happens once a month. Collection: billing_monitor_runs.
const runSchema = new Schema(
  {
    month: { type: String, required: true }, // the month looked at, e.g. "2026-11" (the last complete month)
    mode: { type: String, enum: ["auto", "manual"], default: "manual" },
    test: { type: Boolean, default: false }, // everything went to the test person only
    byName: { type: String, default: "" },
    flagged: { type: Number, default: 0 },
    notified: [{ rep: String, manager: String, sentTo: String, reasons: [String] }],
  },
  { timestamps: true, collection: "billing_monitor_runs" }
);
runSchema.index({ month: 1, createdAt: -1 });

export default mongoose.model("BillingMonitorRun", runSchema);
