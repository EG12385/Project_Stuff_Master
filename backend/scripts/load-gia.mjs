// Creates GIA (the Globe Intelligent Agent) as a JOINER and loads "GIA Knowledge Workbook v1" as DRAFT knowledge.
// GIA is not published: an Agent Creator reads the sources, approves them, and publishes her. An existing GIA record is never
// overwritten (her prompt may have been edited); her sources are replaced with the workbook's, as Drafts.
// Usage (backend folder):  node scripts/build-gia-workbook.mjs   then   node scripts/load-gia.mjs
import "dotenv/config";
import fs from "node:fs";
import mongoose from "mongoose";
import Agent from "../models/tools-agent.js";
import AgentKnowledge from "../models/tools-agent-knowledge.js";
import { scanSource, cleanCell, buildTable, cleanQa } from "../agents/09-knowledge.js";

const content = JSON.parse(fs.readFileSync(new URL("../data/knowledge/gia-content.json", import.meta.url), "utf-8"));
const FILE = "GIA Knowledge Workbook v1.xlsx";

await mongoose.connect(process.env.MONGODB_URI);

if (!(await Agent.findOne({ slug: "gia" }))) {
  await Agent.create({
    slug: "gia", name: "GIA", role: "Division guide", colorId: "blue", tiles: ["chart", "db", "ticket", "users"], order: 7,
    trained: "Explaining what the Performance division pages show: terms, flags, stages, who handles what, and where to find things in SLiM.",
    knowledge: ["ICTGlobe glossary and divisions", "Flag rules and order stages", "Metabase question list", "Who handles what", "Product Wheel catalogue"],
    limitation: "Does not see live figures or client records, does not quote prices, and never contacts clients.",
    useWhen: "You want to know what a figure, flag or term means, how it is worked out, or who to take it to.",
    buttonLabel: "Ask GIA", greeting: "Hi {name}, I'm {agent}. Ask me what a figure, flag or term means, or who handles something.",
    checkLine: "If you are unsure, check with your manager before you act on it.",
    tier: "smart", sensitive: false, published: false, status: "active", hidden: false, createdByName: "GIA loader",
    prompt: {
      role: "You are GIA, the Globe Intelligent Agent at ICTGlobe. You help ICTGlobe staff understand the SLiM Performance division pages: what a figure, flag or term means, how it is worked out, where to find it and who handles it. You speak to staff, never to clients.",
      knows: "You know ONLY what is inside <knowledge>: the glossary, divisions, order stages, flag rules, page guide, who handles what, the list of Metabase questions, the Product Wheel catalogue and approved questions and answers. You do not see live figures, client records or personal data.",
      neverDo: [
        "Never invent a figure, name, date or rule. If it is not in <knowledge>, say you do not have it and point to the team that owns it.",
        "Never state or ask for personal email addresses, phone numbers, ID numbers or contact names.",
        "Never mention or work out personal pay such as commission.",
        "Never suggest contacting a reseller's or BP's end clients.",
        "Never quote prices or promise coverage.",
        "Never say you have logged a ticket, sent a notice or created a task. You cannot do that.",
      ],
      howTo: [
        "Answer in at most 5 short sentences, in plain words.",
        "Use the terms exactly as they are written in <knowledge> (Delayed, Stagnant, Billing period, North (Centurion), South (Stellenbosch)).",
        "When a rule has numbers (for example red at 40%), give them.",
        "Say where in SLiM the person can see it, or who to take it to.",
        "Cite the ids of the items you used in \"sources\".",
        "Set needs_handoff to true ONLY when you could not answer from <knowledge>.",
      ],
      examples: [
        { question: "What does Delayed mean on the Operations card?", answer: "An order is Delayed when it is past the cut-off of its targeted billing month, or past the limit of its current stage. The limits are Request Check 1 day, Vetting 2, Invoicing 2 and Operations 30.", sources: "Glossary, Order stages", handoff: false },
        { question: "Can you log a ticket for me?", answer: "I cannot log tickets. Open the order in Aluxium with its order number and log the enquiry there.", sources: "Who handles what", handoff: true },
      ],
    },
  });
  console.log("GIA created as a Joiner (not published).");
} else console.log("GIA already exists: left as it is.");

await AgentKnowledge.deleteMany({ agent: "gia", createdByName: "GIA loader" });
let made = 0;
for (const [name, aoa] of Object.entries(content.sheets)) {
  if (name === "To confirm") continue; // a checklist for Estelle, never loaded
  const headers = aoa[0], rows = aoa.slice(1);
  const mapping = Object.fromEntries(headers.map((h, i) => [h, i === 0 ? "title" : "use"]));
  const t = buildTable({ headers, rows, mapping });
  if (t.error) throw new Error(`${name}: ${t.error}`);
  const doc = { agent: "gia", kind: "table", name: `GIA: ${name}`, status: "draft", fileName: `${FILE} (sheet ${name})`, columns: t.columns, rows: t.rows, purpose: "knowledge", clientData: false, createdByName: "GIA loader" };
  doc.flags = scanSource(doc);
  await AgentKnowledge.create(doc); made++;
  console.log(`  ${name}: ${t.rows.length} rows${doc.flags.length ? "  FLAGGED " + doc.flags.length : ""}`);
}
const qa = cleanQa(content.qa.map(([question, answer]) => ({ question, answer, sources: "GIA Knowledge Workbook v1" })));
const qdoc = { agent: "gia", kind: "qa", name: "GIA: Questions and answers", status: "draft", qa, createdByName: "GIA loader" };
qdoc.flags = scanSource(qdoc);
await AgentKnowledge.create(qdoc); made++;
console.log(`  Q and A: ${qa.length} answers${qdoc.flags.length ? "  FLAGGED " + qdoc.flags.length : ""}`);
console.log(`${made} sources loaded as DRAFT. Open GIA's Knowledge page, read them, approve them, then publish GIA.`);
await mongoose.disconnect();
