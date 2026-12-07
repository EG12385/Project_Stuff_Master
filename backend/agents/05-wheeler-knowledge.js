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
const words = (text) =>
  tidy(text).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOPWORDS.has(w)).map((w) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w));

// Score = a product name found in the question counts most, then words from its name, then other words.
export const score = (item, question) => {
  const q = tidy(question);
  const qWords = new Set(words(question));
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
export const loadCatalogue = async () => {
  const { default: ProductCategory } = await import("../models/tools-product-category.js");
  const categories = await ProductCategory.find().sort({ order: 1 }).lean();
  return categories.flatMap((c) => (c.products || []).map((p) => toItem(c, p)));
};

// What the chat route calls: the knowledge items for this question.
export const wheelerContext = async (question) => retrieve(await loadCatalogue(), question);
