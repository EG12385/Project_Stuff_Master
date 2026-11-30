import mongoose, { Schema } from "mongoose";

// Globe Intelligent Agents (Tools section): a 1-5 rating plus an optional comment, left at the end of a
// conversation, so the people who look after the agents can see when an agent needs checking or changing.
// Collection: tools_agent_feedback. Entries are deleted after 12 months (see jobs/solution-request-retention.js).
const agentFeedbackSchema = new Schema(
  {
    agentId: { type: String, required: true, index: true }, // e.g. "archie"
    path: { type: String, default: "" }, // which conversation: "phone-system", "backup-connection", "data-protection"
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: "" },
    // The agents are a sample for now; entries become "live" when real agents launch.
    source: { type: String, enum: ["sample", "live"], default: "sample" },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    userName: { type: String, default: "" }, // snapshot of the name at the time
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "tools_agent_feedback" }
);
agentFeedbackSchema.index({ createdAt: -1 });

const AgentFeedback = mongoose.model("AgentFeedback", agentFeedbackSchema);

export default AgentFeedback;
