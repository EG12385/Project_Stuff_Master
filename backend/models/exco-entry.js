import mongoose, { Schema } from "mongoose";

// An update to one EXCO ledger section. Each "Update" appends a new entry;
// the card shows the latest, "Read full updates" shows the history. Mirrors
// v1's EXCO Division Ledger. Admin tier edits; all staff view.
const excoEntrySchema = new Schema(
  {
    section: {
      type: String,
      required: true,
      enum: [
        "upcoming_agenda",
        "exco_recap",
        // Unified 9-division taxonomy — one ledger per division.
        "executive",
        "finance",
        "operations",
        "commercial_north",
        "commercial_south",
        "enterprise",
        "support_resellers",
        "support_service_edge",
        "projects",
        // Legacy keys kept so pre-existing entries still validate.
        "support",
        "commercial",
        "completed_actions",
      ],
    },
    content: { type: String, required: true, trim: true },
    // Optional session date label shown on the agenda / recap cards.
    sessionDate: { type: String, trim: true },
    // Recap entries can be archived off the card (kept in Meeting Archive).
    archived: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

const ExcoEntry = mongoose.model("ExcoEntry", excoEntrySchema);

export default ExcoEntry;
