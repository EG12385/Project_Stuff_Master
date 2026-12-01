import mongoose, { Schema } from "mongoose";

// One imported monthly performance pack (the Excel workbook) for a division and period, e.g. Commercial North,
// "Sep 2026". Importing the same period again replaces it. The report is the parsed workbook (see
// frontend/app/lib/performance-import.ts for its shape); the server validates it before saving. Collection: division_reports.
const divisionReportSchema = new Schema(
  {
    division: { type: String, required: true }, // e.g. "commercial-north"
    period: { type: String, required: true }, // e.g. "Sep 2026"
    report: { type: Schema.Types.Mixed, required: true },
    sourceFile: { type: String, default: "" },
    importedBy: { type: Schema.Types.ObjectId, ref: "User" },
    importedByName: { type: String, default: "" },
  },
  { timestamps: true, collection: "division_reports", minimize: false }
);
divisionReportSchema.index({ division: 1, period: 1 }, { unique: true });

export default mongoose.model("DivisionReport", divisionReportSchema);
