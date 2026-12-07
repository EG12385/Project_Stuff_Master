// A live run of a client-data agent on the local model, using its sheets even while they are still Draft.
// Usage (backend folder):  node scripts/agent-live-test.mjs stella "<question>" ["<question>" ...]
// The questions run as an Agent Creator (sees all clients). Only an audit row per question is written.
import "dotenv/config";
import mongoose from "mongoose";
import Agent from "../models/tools-agent.js";
import AgentKnowledge from "../models/tools-agent-knowledge.js";
import { CODE_BRIEFS } from "../agents/index.js";
import { buildBrief } from "../agents/07-agent-config.js";
import { analyse } from "../agents/10-client-lookup.js";
import { runAgent } from "../agents/04-agent-runner.js";

const [slug, ...questions] = process.argv.slice(2);
await mongoose.connect(process.env.MONGODB_URI);
const agent = await Agent.findOne({ slug }).lean();
const code = CODE_BRIEFS[slug] || null;
const hasBoxes = !!(agent.prompt?.role || "").trim();
const brief = { ...buildBrief(agent, code), ...(!hasBoxes && code?.systemPrompt ? { systemPrompt: code.systemPrompt } : {}) };
const src = await AgentKnowledge.find({ agent: slug, kind: "table" }).lean();
const clientSources = src.filter((s) => s.clientData), pairSources = src.filter((s) => s.purpose === "pairs"), nameSources = src.filter((s) => s.purpose === "names");
const user = { name: "Estelle", role: "user", specialPermissions: { "agents:manage": true } };
const key = { "no-code": "needClient", "not-found": "notFound", many: "oneClient" };

for (const q of questions) {
  const a = analyse({ question: q, user, clientSources, pairSources, nameSources });
  const b = a.mode === "ok" ? brief : { ...brief, messages: { ...brief.messages, handoff: brief.messages[key[a.mode]] } };
  const t0 = Date.now();
  const r = await runAgent({ brief: b, question: q, context: a.context, user: { id: null, name: user.name } });
  console.log(`\nQ: ${q}\n  lookup: ${a.mode}, items: ${a.context.map((x) => x.id).join(", ") || "none"}\n  model: ${agent.model || "(server default)"}  outcome: ${r.outcome} (${Math.round((Date.now() - t0) / 1000)} s)`);
  if (process.env.SHOW_FACTS && a.context[0]) console.log("  FACT SHEET: " + a.context[0].text);
  const shown = (a.mode === "ok" && a.summary ? a.summary + "\n\n" : "") + r.message;
  console.log("  " + String(shown).replace(/\n/g, "\n  ") + `\n  sources: ${r.sources.join(", ")}`);
}
await mongoose.disconnect();
