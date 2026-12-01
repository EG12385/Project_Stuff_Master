import mongoose, { Schema } from "mongoose";

// Globe Intelligent Agents: the agents shown on the page. Creators (Special Permission "agents:manage")
// add agents and change the ones they created; Admins and Super Admins can change any. Agents are hidden,
// never deleted, so ratings and the change log always keep their meaning. Collection: tools_agents.
const agentSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true }, // fixed once created: ratings and the change log refer to it
    name: { type: String, required: true, trim: true },
    role: { type: String, default: "", trim: true },
    colorId: { type: String, required: true }, // one of the 12 palette colours
    tiles: { type: [String], default: [] }, // four icons shown around the agent
    trained: { type: String, default: "" },
    knowledge: { type: [String], default: [] },
    limitation: { type: String, default: "" },
    useWhen: { type: String, default: "" },
    hidden: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null }, // null = the starter (sample) agents: admins only
    createdByName: { type: String, default: "" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    updatedByName: { type: String, default: "" },
  },
  { timestamps: true, collection: "tools_agents" }
);

const Agent = mongoose.model("Agent", agentSchema);
export default Agent;
