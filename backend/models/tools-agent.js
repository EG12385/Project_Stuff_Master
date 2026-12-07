import mongoose, { Schema } from "mongoose";

// Globe Intelligent Agents: the agents shown on the page. Anyone with the Special Permission "agents:manage"
// (Agent Creator access, granted in Members; admins have it automatically) can add agents and edit any of them.
// Agents are never deleted: a removed agent becomes "retired" and moves to the Agents Academy, so ratings, the
// change log and the questions log always keep their meaning. Collection: tools_agents.
const exampleSchema = new Schema(
  { question: { type: String, default: "" }, answer: { type: String, default: "" }, sources: { type: String, default: "" }, handoff: { type: Boolean, default: false } },
  { _id: false }
);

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
    webReview: { type: Boolean, default: false }, // may read a public website link a rep gives in the chat (agents/11-web-review.js)
    greeting: { type: String, default: "" }, // first line of the chat; {name} = the person's first name, {agent} = this agent (empty = the standard greeting)
    checkLine: { type: String, default: "" }, // the "check with ..." sentence added to the end of answers and hand-overs, e.g. "If you are uncertain, check with your manager before you talk to the client." (empty = the agent's own default)
    buttonLabel: { type: String, default: "" }, // what the card button says, e.g. "Guide me, Stella!" (empty = "Let's roll, <name>!")
    hidden: { type: Boolean, default: false },
    order: { type: Number, default: 0 },

    // ---- the agent builder: what makes this a working agent (agents/07-agent-config.js turns this into the system prompt)
    prompt: {
      role: { type: String, default: "" },      // who the agent is and who it talks to
      knows: { type: String, default: "" },     // what it may use to answer
      neverDo: { type: [String], default: [] }, // hard limits, one per line
      howTo: { type: [String], default: [] },   // how to write the answer, one per line
      examples: { type: [exampleSchema], default: [] }, // sample questions with the approved answer
    },
    model: { type: String, default: "" },       // "provider:model" from what is configured in .env; "" = the server's setting for the tier
    tier: { type: String, enum: ["fast", "smart"], default: "smart" },
    sensitive: { type: Boolean, default: false }, // reads client data: local model only
    published: { type: Boolean, default: false }, // false = a "Joiner": in training, cannot be asked yet

    // ---- availability
    status: { type: String, enum: ["active", "leave", "sick", "study", "retired"], default: "active" },
    statusNote: { type: String, default: "" },    // optional extra line, e.g. "back on 14 January"
    retiredAt: { type: Date, default: null },
    retiredReason: { type: String, default: "" },

    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null }, // null = the starter agents
    createdByName: { type: String, default: "" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    updatedByName: { type: String, default: "" },
  },
  { timestamps: true, collection: "tools_agents" }
);

const Agent = mongoose.model("Agent", agentSchema);
export default Agent;
