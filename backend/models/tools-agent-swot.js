import mongoose, { Schema } from "mongoose";

// The notes people add to the Agent SWOT (Strengths, Weaknesses, Opportunities, Threats). One row per note.
// agentId is an agent's slug, or "all" for a note about the agents together. The "from the data" lines on the
// SWOT are worked out each time (agents/06-swot.js) and are not stored. Collection: tools_agent_swot.
const swotSchema = new Schema(
  {
    agentId: { type: String, required: true, index: true },
    quadrant: { type: String, enum: ["S", "W", "O", "T"], required: true },
    text: { type: String, required: true, trim: true, maxlength: 300 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    createdByName: { type: String, default: "" },
  },
  { timestamps: true, collection: "tools_agent_swot" }
);

const AgentSwot = mongoose.model("AgentSwot", swotSchema);
export default AgentSwot;
