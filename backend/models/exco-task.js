import mongoose, { Schema } from "mongoose";

// A division-tagged executive task on the EXCO Task Board. Admins create/assign;
// the assignee (or an admin) can advance its status.
const excoTaskSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    division: {
      type: String,
      enum: [
        "executive", "finance", "operations",
        "commercial_north", "commercial_south", "enterprise",
        "support_resellers", "support_service_edge", "projects",
        // Legacy labels kept so pre-existing tasks still validate.
        "Support", "Finance", "Commercial", "Operations",
        "Procurement", "Connectivity", "Projects",
      ],
    },
    assignee: { type: Schema.Types.ObjectId, ref: "User" },
    dueDate: { type: Date },
    status: {
      type: String,
      enum: ["Open", "In Progress", "Done"],
      default: "Open",
    },
    // Set when the task first transitions to "Done"; cleared if reopened. Used
    // to order the "Completed Actions to Date" list (most-recently-done first).
    completedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

const ExcoTask = mongoose.model("ExcoTask", excoTaskSchema);

export default ExcoTask;
