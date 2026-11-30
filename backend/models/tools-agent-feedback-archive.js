import mongoose, { Schema } from "mongoose";

// Globe Intelligent Agents: monthly summaries of the ratings, kept for good so improvement can be measured
// over time. NUMBERS ONLY: no names and no comments. One row per (month, agent, conversation path).
// Collection: tools_agent_feedback_archive.
const archiveSchema = new Schema(
  {
    month: { type: String, required: true }, // "2026-11" (UTC)
    agentId: { type: String, required: true },
    path: { type: String, default: "" },
    count: { type: Number, default: 0 },
    sum: { type: Number, default: 0 }, // average = sum / count
    dist: { type: [Number], default: [0, 0, 0, 0, 0] }, // how many 1, 2, 3, 4 and 5 star ratings
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "tools_agent_feedback_archive" }
);
archiveSchema.index({ month: 1, agentId: 1, path: 1 }, { unique: true });

const AgentFeedbackArchive = mongoose.model("AgentFeedbackArchive", archiveSchema);

export default AgentFeedbackArchive;
