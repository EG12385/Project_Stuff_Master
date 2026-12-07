// Drafts Wheeler's "which product when" question set FROM THE PRODUCT WHEEL (nothing is invented: every answer is built from each
// product's own "what it is", "who it suits" and "benefits" text). Three kinds of question:
//   1. Compare A and B           (products people confuse: phone systems, connectivity, backup, email, call intelligence...)
//   2. Which one should I choose (one per group, listing every option and who it suits)
//   3. What goes well with X     (the "related" products on the Product Wheel)
// Saved on Wheeler as ONE question set in DRAFT: an Agent Creator reads it on the Knowledge page, edits what is wrong and approves.
// Re-running replaces this set (and puts it back to Draft). Usage (backend folder):  node scripts/load-wheeler-comparisons.mjs
import "dotenv/config";
import mongoose from "mongoose";
import AgentKnowledge from "../models/tools-agent-knowledge.js";
import ProductCategory from "../models/tools-product-category.js";
import { scanSource } from "../agents/09-knowledge.js";

const NAME = "Which product when (drafted from the Product Wheel)";
const GROUPS = [
  { title: "phone system", ids: ["vpbx", "snaptel", "vodia", "3cx", "teams"], choose: "Which phone system should I choose?" },
  { title: "internet connection", ids: ["fttb", "ftth", "microwave", "lte", "vsat", "multilink"], choose: "Which internet connection should I choose?" },
  { title: "call intelligence product", ids: ["callvault", "callai", "calltms"], choose: "Which call recording or call analytics product should I choose?" },
  { title: "hosting option", ids: ["vms", "colo"], choose: "Should I choose cloud hosting or colocation?" },
  { title: "backup option", ids: ["storvault", "bcdr"], choose: "Which backup or disaster recovery product should I choose?" },
  { title: "email option", ids: ["icewarp", "m365"], choose: "Should I choose IceWarp or Microsoft 365 for email?" },
  { title: "security and support option", ids: ["faas", "managed", "sla"], choose: "Which security or managed services product should I choose?" },
  { title: "partner tool", ids: ["ninja", "ictdigital", "ictforum", "academy"], choose: "Which ICTGlobe partner tool should I use to grow my reseller business?" },
];

await mongoose.connect(process.env.MONGODB_URI);
const cats = await ProductCategory.find().sort({ order: 1 }).lean();
const P = new Map(cats.flatMap((c) => (c.products || []).map((p) => [p.slug, p])));
const list = (a, n = 99) => (a || []).filter(Boolean).slice(0, n).join("; ");
const cut = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, "") + "...");
const SHORT = { vpbx: "VPBX", snaptel: "Snaptel", vodia: "Vodia", "3cx": "3CX", teams: "Teams Calling", fttb: "Business Fibre", ftth: "Home Fibre", microwave: "Microwave", lte: "LTE", vsat: "Satellite", multilink: "Multi-Link", callvault: "CallVault", callai: "CallAI", calltms: "CallTMS", vms: "Cloud Hosting", colo: "Colocation", storvault: "StorVault", bcdr: "Disaster Recovery", icewarp: "IceWarp", m365: "Microsoft 365", faas: "Firewall as a Service", managed: "Managed IT", sla: "SLA" };
const sh = (id) => SHORT[id] || P.get(id)?.name || id;

const qa = [];
// 1. compare every pair inside a group
for (const g of GROUPS.slice(0, 7)) {
  const ids = g.ids.filter((i) => P.has(i));
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const a = P.get(ids[i]), b = P.get(ids[j]);
    const part = (p) => `${p.name}: ${p.what} Best for: ${list(p.ideal, 3)}. Benefits: ${list(p.benefits, 2)}.`;
    qa.push({
      question: `What is the difference between ${a.name} and ${b.name} (${sh(a.slug)} vs ${sh(b.slug)})?`,
      answer: cut(`${part(a)} ${part(b)} Choose by who it suits and what the client needs; a person can confirm the details.`, 1190),
      sources: `${a.slug}, ${b.slug}`,
    });
  }
}
// 2. which one should I choose
for (const g of GROUPS) {
  const ids = g.ids.filter((x) => P.has(x));
  if (ids.length < 2) continue;
  const lines = ids.map((x) => `${sh(x)}: ${cut(P.get(x).what, 110)} Suits: ${list(P.get(x).ideal, 2)}.`).join(" ");
  qa.push({ question: g.choose, answer: cut(`Our ${g.title}s, and who each suits. ${lines}`, 1190), sources: ids.join(", ") });
}
// 3. what goes well with X
for (const p of P.values()) {
  const rel = (p.related || []).filter((r) => P.has(r));
  if (!rel.length) continue;
  qa.push({
    question: `What goes well with ${p.name}? What else can I sell with ${sh(p.slug)}?`,
    answer: cut(`Products that go well with ${p.name}: ${rel.map((r) => `${P.get(r).name} (${cut(P.get(r).what, 90)})`).join(" ")}`, 1190),
    sources: [p.slug, ...rel].join(", "),
  });
}

const doc = { agent: "wheeler", kind: "qa", name: NAME, qa, status: "draft", updatedByName: "Sample loader", createdByName: "Sample loader" };
doc.flags = scanSource(doc);
await AgentKnowledge.deleteMany({ agent: "wheeler", name: NAME });
await AgentKnowledge.create(doc);
console.log(`Saved ${qa.length} questions as Draft on Wheeler. Flags: ${doc.flags.length}`);
console.log("Longest answer:", Math.max(...qa.map((q) => q.answer.length)), "characters");
console.log("Example:\n", qa[0].question, "\n", qa[0].answer);
await mongoose.disconnect();
