import mongoose, { Schema } from "mongoose";

// A member of staff asks for a section or an editing right they do not have. A Super Admin approves (the access is switched on)
// or declines with a reason. Collection: access_requests.
const accessRequestSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    userName: { type: String, default: "" },
    key: { type: String, required: true },   // see libs/access-catalog.js
    label: { type: String, default: "" },
    kind: { type: String, enum: ["module", "special"], required: true },
    reason: { type: String, default: "" },    // why the person needs it
    status: { type: String, enum: ["pending", "approved", "declined"], default: "pending", index: true },
    decidedByName: { type: String, default: "" },
    decidedAt: { type: Date },
    declineCode: { type: String, default: "" }, // management | content | role | other
    declineNote: { type: String, default: "" },
  },
  { timestamps: true, collection: "access_requests" }
);

export default mongoose.model("AccessRequest", accessRequestSchema);
