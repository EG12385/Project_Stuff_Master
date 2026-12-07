import mongoose, { Schema } from "mongoose";

// The knowledge base of the Globe Intelligent Agents: pieces of knowledge an Agent Creator gives an agent. Agents never
// connect to Metabase or Aluxium themselves; what they know is a copy kept here, checked first, and approved by an
// Agent Creator. One document = one "source". Collection: tools_agent_knowledge.
//   kind "qa"      questions with the answer you approve
//   kind "table"   an uploaded sheet: the columns the creator chose, one item per row (or client data, see clientData)
//   kind "link"    a web page copied as plain text (refreshed on request; a changed page goes back to Draft)
const columnSchema = new Schema({ name: { type: String, required: true }, role: { type: String, enum: ["use", "key", "title", "has", "missing", "suggest", "why", "code", "name"], default: "use" } }, { _id: false });
const qaSchema = new Schema({ question: { type: String, required: true }, answer: { type: String, required: true }, sources: { type: String, default: "" } }, { _id: false });
const flagSchema = new Schema({ where: { type: String, default: "" }, phrase: { type: String, default: "" } }, { _id: false });

const knowledgeSchema = new Schema(
  {
    agent: { type: String, required: true, index: true }, // the agent's slug
    kind: { type: String, enum: ["qa", "table", "link"], required: true },
    name: { type: String, required: true, trim: true },
    status: { type: String, enum: ["draft", "approved"], default: "draft" }, // only approved sources are ever used
    // qa
    qa: { type: [qaSchema], default: [] },
    // table
    fileName: { type: String, default: "" },
    columns: { type: [columnSchema], default: [] }, // only the columns the creator kept ("do not import" columns are never stored)
    rows: { type: [[String]], default: [] },
    purpose: { type: String, enum: ["knowledge", "pairs", "names"], default: "knowledge" }, // "pairs" = add-on rules: client has X, lacks Y, suggest Z (used by code, never searched by words)
    clientData: { type: Boolean, default: false }, // rows are about named clients: sensitive agents only, looked up by key, never searched by words
    // link
    url: { type: String, default: "" },
    text: { type: String, default: "" },
    textHash: { type: String, default: "" },
    fetchedAt: { type: Date, default: null },
    changedSinceApproved: { type: Boolean, default: false }, // a refreshed page that differs from the approved copy
    // checks
    flags: { type: [flagSchema], default: [] }, // injection-style text found when the source was added: cannot be approved until removed
    approvedBy: { type: String, default: "" },
    approvedAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    createdByName: { type: String, default: "" },
    updatedByName: { type: String, default: "" },
  },
  { timestamps: true, collection: "tools_agent_knowledge" }
);

export default mongoose.model("AgentKnowledge", knowledgeSchema);
