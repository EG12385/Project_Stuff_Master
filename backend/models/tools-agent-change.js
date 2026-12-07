import mongoose, { Schema } from "mongoose";

// Globe Intelligent Agents: a change log. Whenever an agent is changed (its wording, its questions, the
// products it suggests, its look), the person looking after it records what and when, so the ratings
// before and after the change can be compared. Kept permanently (it is a business record, not personal
// data). Collection: tools_agent_changes.
const agentChangeSchema = new Schema(
  {
    agentId: { type: String, required: true, index: true }, // e.g. "archie"
    path: { type: String, default: "" }, // one conversation ("phone-system"), or "" for the whole agent
    kind: { type: String, enum: ["wording", "flow", "products", "look", "knowledge", "other"], default: "other" },
    title: { type: String, required: true, trim: true },
    details: { type: String, default: "" },
    changedAt: { type: Date, required: true }, // when the change went live (can be set to an earlier day)
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    createdByName: { type: String, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "tools_agent_changes" }
);
agentChangeSchema.index({ changedAt: -1 });

const AgentChange = mongoose.model("AgentChange", agentChangeSchema);

export default AgentChange;
