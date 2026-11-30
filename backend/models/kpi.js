import mongoose, { Schema } from "mongoose";
import { DIVISION_KEYS } from "./exco-assignment.js";

// A KPI metric owned by a division. Edited from the EXCO page by the division's
// assigned members (or admins), or synced from external tracking later. Read by
// Global/Reporting members. Kept generic until the per-division metric sets are
// confirmed — a division can have several.
const kpiSchema = new Schema(
  {
    division: { type: String, enum: DIVISION_KEYS, required: true },
    label: { type: String, required: true, trim: true },
    value: { type: Number, default: 0 },
    target: { type: Number, default: 0 },
    unit: { type: String, default: "" },   // "R", "%", "" …
    period: { type: String, default: "" },  // e.g. "YTD", "Jul 2026"
    headline: { type: Boolean, default: false }, // the division's marquee metric
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

const Kpi = mongoose.model("Kpi", kpiSchema);

export default Kpi;
