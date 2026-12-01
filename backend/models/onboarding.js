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
      enum: ["New", "Active", "Suspended", "Inactive", "Vetting", "Declined"],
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
    // Set when the customer came in through the Onboarding form and vetting (see models/vetting-case.js).
    vettingCase: { type: Schema.Types.ObjectId, ref: "VettingCase" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

const Onboarding = mongoose.model("Onboarding", onboardingSchema);

export default Onboarding;
