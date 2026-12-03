import mongoose, { Schema } from "mongoose";

// Client onboarding record — the v2 home for v1's "Activity Tracker"
// (activityMeasure). Org-level sales/onboarding pipeline. Admin tier edits;
// all signed-in staff view. Commission schedule is a sub-doc (Phase 2 UI).
const onboardingSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    accountId: { type: String, trim: true },
    type: {
      type: String,
      enum: ["Reseller", "Business Partner", "Enterprise", "Direct", "Other", ""],
      default: "",
    },
    activeDate: { type: Date },
    salesRep: { type: String, trim: true },
    branch: {
      type: String,
      enum: ["ICT North", "ICT South", "Enterprise", ""],
      default: "ICT North",
    },
    monthTab: { type: String, trim: true },
    status: {
      type: String,
      enum: ["New", "Active", "Suspended", "Inactive"],
      default: "New",
    },
    // Signed documents — "Pending" until confirmed Yes/No.
    mra: { type: String, enum: ["Pending", "Yes", "No"], default: "Pending" },
    nrc: { type: String, enum: ["Pending", "Yes", "No"], default: "Pending" },
    nda: { type: String, enum: ["Pending", "Yes", "No"], default: "Pending" },
    sla: {
      type: String,
      enum: ["", "Standard", "Premium", "Enterprise"],
      default: "",
    },
    totalValue: { type: Number, default: 0 },
    numClients: { type: Number, default: 0 },
    notes: { type: String, trim: true },
    // Commission Schedule — populated by the Phase 2 admin panel.
    commission: {
      gpAmount: { type: Number },
      tier: { type: String },
      mrc1: { type: String },
      mrc2: { type: String },
      eq1: { type: String },
      eq2: { type: String },
      eq3: { type: String },
      fttb: { type: String },
      ftth: { type: String },
      oocf: { type: String },
      fixedMonthly: { type: String },
    },
    // Filled in when the customer is moved here from an approved vetting request.
    vettingCaseId: { type: Schema.Types.ObjectId },
    contact: { cell: String, email: String },
    // Rebate and billing arrangements, agreed with the customer. "none" / "standard" mean it was considered and nothing special applies.
    rebate: { percent: { type: Number }, none: { type: Boolean, default: false }, notes: { type: String, trim: true } },
    billing: { standard: { type: Boolean, default: false }, arrangements: { type: String, trim: true } },
    // The vetting officer confirms each section once it is complete. Changing a section after that clears its confirmation.
    setup: {
      commission: { byName: String, at: Date },
      rebate: { byName: String, at: Date },
      billing: { byName: String, at: Date },
    },
    // The client's Documents folder: the files from the vetting request (GridFS bucket "vetting_files"). Only the Super Admin, the
    // vetting director and the vetting officer can open it, with a fresh authenticator code, and every opening is logged.
    documents: [{
      kind: String, label: String, fileId: Schema.Types.ObjectId, fileName: String, mime: String, size: Number,
      uploadedByName: String, uploadedAt: Date, reviewState: String, reviewedByName: String,
    }],
    documentsMovedAt: { type: Date },
    documentLog: [{ at: Date, byName: String, action: String, fileName: String }],
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

const Onboarding = mongoose.model("Onboarding", onboardingSchema);

export default Onboarding;
