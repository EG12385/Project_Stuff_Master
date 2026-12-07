// A live run of Ledger on the local model, using the sample sheets even while they are still Draft.
// Nothing is changed in the database except an audit row per question. Usage (backend folder): node scripts/ledger-live-test.mjs
import "dotenv/config";
import mongoose from "mongoose";
import Agent from "../models/tools-agent.js";
import AgentKnowledge from "../models/tools-agent-knowledge.js";
import { CODE_BRIEFS } from "../agents/index.js";
import { buildBrief } from "../agents/07-agent-config.js";
import { analyse } from "../agents/10-client-lookup.js";
import { runAgent } from "../agents/04-agent-runner.js";

await mongoose.connect(process.env.MONGODB_URI);
const agent = await Agent.findOne({ slug: "ledger" }).lean();
const brief = buildBrief(agent, CODE_BRIEFS.ledger);
const src = await AgentKnowledge.find({ agent: "ledger", kind: "table" }).lean();
const clientSources = src.filter((s) => s.clientData), pairSources = src.filter((s) => s.purpose === "pairs");
const thandi = { name: "Thandi Mokoena", role: "user", specialPermissions: {} };
const messageKey = { "no-code": "needClient", "not-found": "notFound", many: "oneClient" };

for (const q of ["DEMO001 what add-ons would suit this client?", "DEMO003 what add-ons would suit this client?", "What add-ons suit a dental practice?"]) {
  const a = analyse({ question: q, user: thandi, clientSources, pairSources });
  const b = a.mode === "ok" ? brief : { ...brief, messages: { ...brief.messages, handoff: brief.messages[messageKey[a.mode]] } };
  const t0 = Date.now();
  const r = await runAgent({ brief: b, question: q, context: a.context, user: { id: null, name: thandi.name } });
  console.log(`\nQ: ${q}\n  lookup: ${a.mode}, items: ${a.context.map((x) => x.id).join(", ") || "none"}\n  outcome: ${r.outcome} (${Math.round((Date.now() - t0) / 1000)} s)\n  ${String(r.message).replace(/\n/g, "\n  ")}\n  sources: ${r.sources.join(", ")}`);
}
await mongoose.disconnect();
