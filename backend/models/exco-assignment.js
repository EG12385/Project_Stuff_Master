import mongoose, { Schema } from "mongoose";

// Which EXCO members own each division. Admins manage these; an assigned member
// (or any admin) may post updates for that division's ledger / KPIs.
const DIVISION_KEYS = [
  "executive", "finance", "operations",
  "commercial_north", "commercial_south", "enterprise",
  "support_resellers", "support_service_edge", "projects",
];

const excoAssignmentSchema = new Schema(
  {
    division: { type: String, required: true, unique: true, enum: DIVISION_KEYS },
    members: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true }
);

const ExcoAssignment = mongoose.model("ExcoAssignment", excoAssignmentSchema);

export { DIVISION_KEYS };
export default ExcoAssignment;
