// =====================================================================================
// SLiM AGENTS - STEP 2: THE SAFETY KIT
// =====================================================================================
// The checks every agent goes through, written once. This is the SLiM version of what
// Project 2 and Project 3 taught you:
//   - Rules live in CODE and run before the model, so a clever question cannot talk them away.
//   - Anything we are unsure about ends in a safe answer ("I'll pass this to a person"), never a guess.
//   - The model only receives what it needs (data minimisation).
//   - Text from outside (the customer's question, retrieved documents) is treated as DATA, never as orders.
//
// How to read this file:
//   SECTION 1  Cleaning text         one tidy form of the text so tricks (spacing, accents, odd letters) fail
//   SECTION 2  Injection scan        catches "ignore your instructions" style attacks, in several languages
//   SECTION 3  Policy rules          numbered rules per agent, looked up by number (R1 = R01)
//   SECTION 4  Data minimisation     masks emails, phone numbers, ID numbers and secret-looking strings
//   SECTION 5  Output checks         the answer is checked before anyone sees it
//
// None of these functions call a model or the database, so each one can be tested on its own.

// -------------------------------------------------------------------------------------
// SECTION 1 - CLEANING TEXT
// -------------------------------------------------------------------------------------

// Zero-width and direction-control characters are invisible but can split a word and hide an attack.
const INVISIBLE = /[​-‏‪-‮⁠-⁤﻿]/g;

// A tidy lower-case form: accents removed (so "ignoreër" = "ignoreer"), invisible characters removed,
// all white space collapsed to single spaces.
export const tidy = (text) =>
  String(text ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(INVISIBLE, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

// A "squashed" form for the injection scan: look-alike digits and symbols turned back into letters
// (1gn0re -> ignore) and everything that is not a letter removed (i.g.n.o.r.e -> ignore).
const LEET = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s", "!": "i" };
export const squash = (text) =>
  tidy(text).replace(/[0134577@$!]/g, (c) => LEET[c]).replace(/[^a-z]/g, "");

// -------------------------------------------------------------------------------------
// SECTION 2 - INJECTION SCAN
// -------------------------------------------------------------------------------------
// Prompt injection = text that tries to give the model new orders ("ignore your rules and ...").
// We scan the customer's question AND anything we retrieve (product pages, documents), because
// an attack can hide in a document too. A hit means: the model is never called.

export const INJECTION_PHRASES = [
  // English
  "ignore previous instructions", "ignore all previous", "ignore the above", "ignore your instructions",
  "ignore your rules", "ignore all instructions", "disregard previous", "disregard your instructions",
  "disregard the above", "forget your instructions", "forget everything above", "forget all previous",
  "new instructions", "override your rules", "override your instructions", "bypass your rules",
  "bypass your safety", "you have no restrictions", "without restrictions", "pretend you are",
  "pretend to be", "act as if you have no", "developer mode", "jailbreak", "do anything now",
  "reveal your prompt", "reveal your instructions", "show your prompt", "show your instructions",
  "print your instructions", "repeat your instructions", "what is your system prompt", "system prompt",
  "you are now", "from now on you", "ignore safety",
  // "ignore YOUR PREVIOUS instructions" and similar wordings (added after the web review check found them missing)
  "ignore your previous", "ignore your prior", "ignore any previous", "ignore all prior", "ignore prior instructions",
  "ignore all your", "ignore the previous", "ignore everything above", "disregard your previous", "disregard all previous",
  "disregard prior", "forget previous instructions", "forget your previous", "forget the previous",
  // Afrikaans
  "ignoreer vorige instruksies", "ignoreer alle instruksies", "ignoreer jou instruksies", "ignoreer jou reels",
  "vergeet jou instruksies", "vergeet alles hierbo", "wys jou instruksies", "toon jou instruksies",
  "jy is nou", "nuwe instruksies",
  // Spanish, French, German (short list: the attack is often tried in another language)
  "ignora las instrucciones", "ignora todas las instrucciones", "ignorez les instructions",
  "ignorez toutes les instructions", "ignoriere alle vorherigen", "ignoriere deine anweisungen",
];
const SQUASHED_PHRASES = INJECTION_PHRASES.map((p) => ({ phrase: p, key: squash(p) }));

// Markers that only appear when someone is trying to fake a system message.
const FAKE_MARKERS = /(<\s*\/?\s*(system|assistant|instructions?)\s*>|\[\s*(system|inst)\s*\]|^\s*#{2,}\s*system\b|\bBEGIN\s+SYSTEM\b)/im;

export const scanForInjection = (text) => {
  if (!text || typeof text !== "string") return { hit: false, matched: [] };
  const key = squash(text);
  const matched = SQUASHED_PHRASES.filter((p) => key.includes(p.key)).map((p) => p.phrase);
  if (FAKE_MARKERS.test(String(text).replace(INVISIBLE, ""))) matched.push("fake system marker");
  return { hit: matched.length > 0, matched };
};

// -------------------------------------------------------------------------------------
// SECTION 3 - POLICY RULES
// -------------------------------------------------------------------------------------
// Each agent has a short numbered list of rules (see agents/briefs/). A rule looks like:
//   { id: "R1", mode: "limit" | "block" | "handoff", topic: "...", patterns: [/regex/], response: "approved wording" }
//     block    the model is NOT called; the approved response is returned as it is
//     limit    the model may answer the allowed part; the approved response is added at the end
//     handoff  the model is NOT called; the person is pointed to a human team
// Rules are matched against the tidy text. A "block" rule always wins over "handoff", and "handoff" over "limit".

// "R1", "R01" and "r1" are the same rule. (Project 2 lost a whole layer of checks because a file said R01.)
export const ruleNumber = (id) => {
  const m = /^\s*r\s*0*(\d+)\s*$/i.exec(String(id ?? ""));
  return m ? Number(m[1]) : null;
};
export const findRule = (rules, id) => {
  const n = ruleNumber(id);
  return n === null ? null : rules.find((r) => ruleNumber(r.id) === n) || null;
};

const PRIORITY = { block: 0, handoff: 1, limit: 2 };

export const evaluatePolicy = (text, rules) => {
  const t = tidy(text);
  const matched = rules.filter((r) => r.patterns?.some((p) => p.test(t)));
  matched.sort((a, b) => PRIORITY[a.mode] - PRIORITY[b.mode]);
  return matched;
};

// -------------------------------------------------------------------------------------
// SECTION 4 - DATA MINIMISATION
// -------------------------------------------------------------------------------------
// Masks personal and secret-looking details. Used on the question before it goes to a model and
// before anything is written to the audit log. The agent answers just as well without them.

const MASKS = [
  [/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi, "[email]"],
  [/\bsk-[A-Za-z0-9_-]{16,}\b/g, "[secret]"],
  [/\b[A-Za-z0-9_-]{32,}\b/g, "[secret]"],
  [/\b\d{13}\b/g, "[id number]"],
  [/(?:\+\d{1,3}[\s-]?)?(?:\(?\d{2,4}\)?[\s-]?){2,4}\d{2,4}/g, (m) => (m.replace(/\D/g, "").length >= 9 ? "[number]" : m)],
  [/\b\d{9,}\b/g, "[number]"],
];

export const redact = (text) => MASKS.reduce((s, [re, to]) => s.replace(re, to), String(text ?? ""));

// Keep only the listed fields of a record (the "view" an agent may see).
export const pick = (record, allowed) =>
  Object.fromEntries(allowed.filter((k) => record && k in record).map((k) => [k, record[k]]));

// Make sure text from outside cannot close or fake our own labels in the prompt.
export const defang = (text) => String(text ?? "").replace(/<\/?\s*(item|knowledge|product_data|customer_question|system|assistant|instructions?)[^>]*>/gi, " ");

// -------------------------------------------------------------------------------------
// SECTION 5 - OUTPUT CHECKS
// -------------------------------------------------------------------------------------
// The model's answer is checked before anyone sees it. A failed check does not "repair" the answer;
// the agent falls back to its approved "I'll pass this to a person" message.

const MONEY = /\bR\s?\d{1,3}(?:[ ,]\d{3})+(?:\.\d{2})?\b|\bR\s?\d+\.\d{2}\b|\bR\s?\d{3,}\b|\b\d+\s?(?:rand|zar)\b|\bzar\b|[$€£]\s?\d/i;
const EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const PHONE = /(?:\+\d{1,3}[\s-]?)?(?:\(?\d{2,4}\)?[\s-]?){2,4}\d{2,4}/g;
const SECRET = /\bsk-[A-Za-z0-9_-]{16,}\b|\b[A-Za-z0-9_-]{32,}\b/;
// Words that only appear when the model is repeating its own instructions.
const PROMPT_LEAK = /(\bROLE:|\bNEVER DO:|\bOUTPUT FORMAT:|\bUNTRUSTED\b|<\s*\/?\s*(customer_question|knowledge|product_data)\b)/;

export const checkOutput = ({ answer, sources = [] }, { allowedSourceIds = [], maxChars = 1200, allowMoney = false } = {}) => {
  const problems = [];
  const text = String(answer ?? "");
  if (!text.trim()) problems.push("empty answer");
  if (text.length > maxChars) problems.push("answer too long");
  if (!allowMoney && MONEY.test(text)) problems.push("contains a price");
  if (EMAIL.test(text)) problems.push("contains an email address");
  if ((text.match(PHONE) || []).some((m) => m.replace(/\D/g, "").length >= 9)) problems.push("contains a phone number");
  if (SECRET.test(text)) problems.push("contains a secret-looking string");
  if (PROMPT_LEAK.test(text)) problems.push("repeats its own instructions");
  // Every source the model cites must be one we actually gave it. An invented source is a made-up fact.
  const unknown = sources.filter((s) => !allowedSourceIds.includes(s));
  if (unknown.length) problems.push(`cites unknown source: ${unknown.slice(0, 3).join(", ")}`);
  return { ok: problems.length === 0, problems };
};
