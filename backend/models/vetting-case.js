import mongoose, { Schema } from "mongoose";

// A customer going through vetting. Created as a draft by a sales rep on the Onboarding form, submitted for vetting,
// then reviewed by a vetting officer (documents, credit check, decision). Collection: vetting_cases.
// Uploaded files live in GridFS (bucket "vetting_files"); this record only points at them.
const docSchema = new Schema(
  {
    kind: { type: String, required: true }, // e.g. "status_form", "credit_consent", "id_copy"
    fileId: { type: Schema.Types.ObjectId, required: true },
    fileName: { type: String, default: "" },
    mime: { type: String, default: "" },
    size: { type: Number, default: 0 },
    uploadedByName: { type: String, default: "" },
    uploadedAt: { type: Date, default: Date.now },
    review: {
      state: { type: String, enum: ["pending", "ok", "issue"], default: "pending" },
      note: { type: String, default: "" },
      byName: { type: String, default: "" },
      at: { type: Date },
    },
  },
  { _id: true }
);

const checkSchema = new Schema(
  {
    mode: { type: String, enum: ["example", "uat", "live"], required: true },
    scenario: { type: String, default: "" },
    enquiryId: { type: String, default: "" },
    clientRef: { type: String, default: "" },
    requestXml: { type: String, default: "" },
    summary: { type: Object, default: {} },
    runBy: { type: Schema.Types.ObjectId, ref: "User" },
    runByName: { type: String, default: "" },
    at: { type: Date, default: Date.now },
  },
  { _id: true }
);

const vettingCaseSchema = new Schema(
  {
    customerType: { type: String, enum: ["individual"], default: "individual" },
    status: { type: String, enum: ["draft", "in_vetting", "more_info", "approved", "declined", "cancelled"], default: "draft", index: true },
    subject: {
      forename: String, forename2: String, surname: String,
      idType: { type: String, enum: ["id", "passport"], default: "id" },
      idNumber: String, gender: String, dateOfBirth: String,
      address1: String, address2: String, address3: String, postalCode: String,
      cell: String, homeTel: String, email: String,
    },
    branch: { type: String, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    salesRepName: { type: String, default: "" },
    documents: [docSchema],
    checks: [checkSchema],
    decision: {
      outcome: { type: String, enum: ["approved", "declined", "more_info", ""], default: "" },
      reason: { type: String, default: "" },
      byName: { type: String, default: "" },
      at: { type: Date },
    },
    submittedAt: { type: Date },
    // Set when the officer sends the case for Director approval (the director decides in Experian; the officer then records it).
    // Set when the vetting officer adds the approved customer to Onboarding.
    onboarding: { at: Date, byName: String, onboardingId: Schema.Types.ObjectId },
    // Once the customer is moved to Onboarding the documents leave this request and live in the client's Documents folder there.
    documentsMoved: { at: Date, byName: String, count: Number },
    directorApproval: { required: { type: Boolean, default: false }, at: Date, byName: String, approvedBy: String, feedback: String, decidedAt: Date },
    history: [{ at: { type: Date, default: Date.now }, byName: String, action: String, note: String }],
  },
  { timestamps: true, collection: "vetting_cases" }
);
vettingCaseSchema.index({ createdBy: 1, createdAt: -1 });

export default mongoose.model("VettingCase", vettingCaseSchema);
