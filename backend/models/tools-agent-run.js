import mongoose, { Schema } from "mongoose";

// The audit trail for the Globe Intelligent Agents: one row for every question an agent was asked.
// Only Super Admins read this. The question is stored with personal details already masked
// (email, phone and ID numbers become [email], [number], [id number]) and cut short.
// Retention period still to be agreed (see the open retention item). Collection: tools_agent_runs.
const runSchema = new Schema(
  {
    agent: { type: String, required: true, index: true }, // the agent's slug, e.g. "wheeler"
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    userName: { type: String, default: "" },
    // answered | limited (answered, with a rule's limit added) | refused | handoff | blocked (injection) | unsure (failed a check) | error
    outcome: { type: String, required: true, index: true },
    ruleIds: { type: [String], default: [] }, // policy rules that fired, e.g. ["R1"]
    flags: { type: [String], default: [] }, // injection phrases or failed output checks
    question: { type: String, default: "" }, // masked, max 500 characters
    answer: { type: String, default: "" }, // what the person was shown, max 1000 characters
    sources: { type: [String], default: [] },
    provider: { type: String, default: "" },
    model: { type: String, default: "" },
    ms: { type: Number, default: 0 },
    tokensIn: { type: Number, default: null },
    tokensOut: { type: Number, default: null },
  },
  { timestamps: true, collection: "tools_agent_runs" }
);

const AgentRun = mongoose.model("AgentRun", runSchema);
export default AgentRun;
