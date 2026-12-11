// =====================================================================================
// SLiM AGENTS - STEP 5: WHEELER'S KNOWLEDGE (the Product Wheel catalogue)
// =====================================================================================
// Wheeler answers ONLY from the Product Wheel that SLiM already holds. This file turns the catalogue into
// small pieces of knowledge ("items") and, for each question, picks the few items that matter. That is the
// "retrieval" step of a RAG agent (the same idea as the playbook search in Project 3), done here with plain
// word matching so it is predictable and easy to test.
//
// What goes in, and what is kept OUT on purpose:
//   in:   product name, category, what it is, what is offered, who it suits, benefits, technical notes
//   out:  the reseller "opportunity" text, talking tips, and the contact details (they are internal selling
//         notes, and an agent that never sees an email address or phone number cannot leak one)
//
// How to read this file:
//   PART 1  Turning a product into an item
//   PART 2  Choosing the items for one question
//   PART 3  Loading the catalogue from the database

import { tidy } from "./02-safety-kit.js";

// -------------------------------------------------------------------------------------
// PART 1 - TURNING A PRODUCT INTO AN ITEM
// -------------------------------------------------------------------------------------
const MAX_ITEM_CHARS = 900; // keeps the prompt short, which matters most for the small local model

const sentence = (label, value) => {
  const v = Array.isArray(value) ? value.filter(Boolean).join("; ") : String(value || "").trim();
  return v ? `${label}${v}` : "";
};

export const toItem = (category, p) => ({
  id: p.slug,
  name: p.name,
  category: category.name,
  text: [
    `${p.name} (${category.name}).`,
    sentence("", p.what),
    sentence("Offer: ", p.offer),
    sentence("Suits: ", p.ideal),
    sentence("Benefits: ", p.benefits),
    sentence("Technical: ", p.tech),
  ].filter(Boolean).join(" ").slice(0, MAX_ITEM_CHARS),
});

// Wheeler's own, fuller version of a product: it ALSO carries the reseller view (the problem it solves, the question to ask the
// client and how ICTGlobe helps), because Wheeler's readers are our own sales people and resellers. Contact details stay out.
// Other agents (the web review) keep using the shorter toItem above.
const MAX_FULL_CHARS = 1300;
export const toFullItem = (category, p) => ({
  id: p.slug,
  name: p.name,
  category: category.name,
  text: [
    `${p.name} (${category.name}).`,
    sentence("", p.what),
    sentence("Offer: ", p.offer),
    sentence("Suits: ", p.ideal),
    sentence("Benefits: ", p.benefits),
    sentence("Problem it solves: ", p.opp),
    sentence("Good question to ask the client: ", p.ask),
    sentence("How ICTGlobe helps: ", p.help),
    sentence("Technical: ", p.tech),
  ].filter(Boolean).join(" ").slice(0, MAX_FULL_CHARS),
});

// -------------------------------------------------------------------------------------
// PART 2 - CHOOSING THE ITEMS FOR ONE QUESTION
// -------------------------------------------------------------------------------------
const STOPWORDS = new Set((
  "a an the and or of to for in on at is are was were be been it its this that these those what which who whom how why when where " +
  "do does did can could should would will you your we our us they them their i me my about tell give show explain compare " +
  "difference between versus vs with without from by as if so than then also any some more most please product products service services " +
  "wat is die en of van vir in op by hoe waar kan jy ons my dit"
).split(" "));

// Words as the matcher sees them: lower case, no accents, plural "s" removed ("lines" matches "line").
export const words = (text) =>
  tidy(text).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOPWORDS.has(w)).map((w) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w));

// Everyday words reps use that are not the product's own words. When the phrase is in the question, the words after it are
// added, so "which phone system?" also finds the PBX products and "backup line" finds LTE and microwave. Easy to extend.
export const SYNONYMS = [
  [/phone system|telephone system|business phone|ip phone|voip|hosted phone|call routing|ivr|switchboard/, "pbx voice"],
  [/phone line|telephone line|landline|isdn|call bundle|phone number|number port|porting/, "sip voice line trunk"],
  [/teams/, "teams microsoft"],
  [/backup line|back-?up connection|failover|redundan|fallback|second line|connection goes down|fibre (is )?down/, "lte microwave failover"],
  [/internet|connectivity|broadband|isp\b|data line/, "fibre"],
  [/wireless|radio|line of sight|no fibre|fibre (is )?not available/, "microwave lte"],
  [/mobile data|sim card|\b4g\b|\b5g\b/, "lte"],
  [/satellite|starlink|remote site|farm|mine|mining|rural/, "vsat satellite"],
  [/reseller|resell|white.?label|your own brand|own brand/, "multi-link iml ictninja"],
  [/email|e-mail|mailbox|mail hosting|webmail/, "icewarp microsoft"],
  [/office 365|o365|microsoft licen|m365/, "microsoft m365"],
  [/back ?up|restore|ransomware|disaster|recovery|continuity|downtime/, "storvault bcdr"],
  [/server|virtual machine|\bvps\b|cloud hosting|hosted server/, "cloud virtual servers"],
  [/rack|data cent|datacent|interconnect/, "colocation"],
  [/firewall|security|cyber|antivirus|hacker|attack/, "firewall faas"],
  [/it support|help ?desk|msp\b|managed service|no it (person|staff)/, "managed it"],
  [/call record|recording|dispute|compliance|popia/, "callvault recording"],
  [/call analytic|speech|sentiment|coach/, "callai"],
  [/missed call|call report|call cost|dashboard/, "calltms"],
  [/crm|contact cent|call cent|dialler|dialer|customer record/, "aluxium crm"],
  [/sla\b|service level|uptime commitment|tender/, "sla"],
  [/marketing|leads|brand awareness/, "ictdigital marketing"],
  [/training|learn|onboard staff/, "academy"],
];
const synonymWords = (question) => {
  const q = tidy(question);
  return SYNONYMS.filter(([re]) => re.test(q)).flatMap(([, add]) => words(add));
};

// Score = a product name found in the question counts most, then words from its name, then other words.
export const score = (item, question) => {
  const q = tidy(question);
  const qWords = new Set([...words(question), ...synonymWords(question)]);
  const nameWords = words(item.name);
  let s = 0;
  if (q.includes(tidy(item.name))) s += 10;
  s += nameWords.filter((w) => qWords.has(w)).length * 4;
  const body = new Set(words(item.text));
  s += [...qWords].filter((w) => body.has(w)).length;
  return s;
};

// The best few items, best first. Nothing found = an empty list, and the agent then hands over instead of guessing.
export const retrieve = (items, question, { max = 4, minScore = 3 } = {}) =>
  items
    .map((item) => ({ item, s: score(item, question) }))
    .filter((x) => x.s >= minScore)
    .sort((a, b) => b.s - a.s)
    .slice(0, max)
    .map((x) => x.item);

// -------------------------------------------------------------------------------------
// PART 3 - LOADING THE CATALOGUE
// -------------------------------------------------------------------------------------
// Read fresh for every question, so a product edited in the Product Wheel is known to Wheeler straight away.
export const loadCatalogue = async (full = false) => {
  const { default: ProductCategory } = await import("../models/tools-product-category.js");
  const categories = await ProductCategory.find().sort({ order: 1 }).lean();
  return categories.flatMap((c) => (c.products || []).map((p) => (full ? toFullItem(c, p) : toItem(c, p))));
};

// What the chat route calls: the knowledge items for this question (Wheeler gets the fuller product text).
// The knowledge base (agents/index.js) adds its approved sources and keeps the best few of all together.
export const wheelerContext = async (question) => retrieve(await loadCatalogue(true), question, { max: 6 });
