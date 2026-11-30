import mongoose, { Schema } from "mongoose";

// Globe Intelligent Agents: an audit trail of CSV downloads (who downloaded which file, and when), because
// the ratings file contains names and comments. Collection: tools_agent_exports. Deleted after 12 months.
const agentExportSchema = new Schema(
  {
    type: { type: String, enum: ["ratings", "summary", "changes"], required: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    userName: { type: String, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "tools_agent_exports" }
);
agentExportSchema.index({ createdAt: -1 });

const AgentExport = mongoose.model("AgentExport", agentExportSchema);

export default AgentExport;
