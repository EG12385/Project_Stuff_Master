// =====================================================================================
// SLiM AGENTS - STEP 9: THE KNOWLEDGE BASE
// =====================================================================================
// What an Agent Creator gives an agent to know. Three kinds of source:
//   Q&A     questions with the answer the creator approved
//   Table   an uploaded sheet (the creator picks which columns to keep; the rest is never stored)
//   Link    a web page copied as plain text (only from allowed websites)
// Every source starts as a DRAFT. An Agent Creator approves it, and only approved sources are ever used.
//
// The safety ideas, in the same spirit as the rest of the kit:
//   - Agents never connect to Metabase, Aluxium or a website. They only read these copies.
//   - Columns marked "do not import" are dropped before saving, so the server never holds them.
//   - Emails, phone numbers and ID numbers are masked in everything that is stored.
//   - Everything is scanned for "ignore your instructions" style text. A source with a hit cannot be approved.
//   - Web pages: https only, allowed websites only, never an internal address (SSRF protection), size and time limits.
//   - Client data (rows about named clients) is never found by word search. It is looked up by client code, for agents
//     marked "reads client data" (the account-review step).
//
// How to read this file:
//   PART 1  Cleaning and checking what is uploaded
//   PART 2  Web pages (safe fetch)
//   PART 3  Turning a source into knowledge items
//   PART 4  The loader an agent uses for each question

import dns from "node:dns/promises";
import net from "node:net";
import crypto from "node:crypto";
import { redact, scanForInjection } from "./02-safety-kit.js";
import { retrieve } from "./05-wheeler-knowledge.js";

// -------------------------------------------------------------------------------------
// PART 1 - CLEANING AND CHECKING
// -------------------------------------------------------------------------------------
export const LIMITS = { rows: 5000, columns: 30, cell: 1000, qa: 500, textChars: 200000, totalChars: 3000000 };

export const cleanCell = (v) => redact(String(v ?? "").replace(/\s+/g, " ").trim().slice(0, LIMITS.cell));

// headers: the sheet's header row. rows: arrays of cells. mapping: { "<header>": "use" | "key" | "title" | "skip" }.
// Returns the table to store, or { error }.
const PAIR_ROLES = ["has", "missing", "suggest", "why"];
export const buildTable = ({ headers, rows, mapping, clientData = false, purpose = "knowledge" }) => {
  if (!Array.isArray(headers) || !Array.isArray(rows)) return { error: "The sheet could not be read." };
  if (headers.length > LIMITS.columns) return { error: `At most ${LIMITS.columns} columns are allowed. Remove columns in the sheet first.` };
  if (rows.length > LIMITS.rows) return { error: `At most ${LIMITS.rows} rows are allowed. Split the sheet or send fewer rows.` };
  const names = headers.map((h) => String(h ?? "").trim());
  const keep = names.map((n, i) => ({ n, i, role: mapping?.[n] || "skip" })).filter((c) => c.n && c.role !== "skip");
  if (!keep.length) return { error: "Choose at least one column to import." };
  if (new Set(keep.map((c) => c.n)).size !== keep.length) return { error: "Two chosen columns have the same heading. Rename one in the sheet." };
  if (keep.filter((c) => c.role === "key").length > 1) return { error: "Only one column can be the client code." };
  if (purpose === "pairs") {
    for (const r of PAIR_ROLES) if (keep.filter((c) => c.role === r).length > 1) return { error: "Each of the four add-on rule columns can only be chosen once." };
    if (keep.some((c) => !PAIR_ROLES.includes(c.role))) return { error: "Add-on rules use only the four rule columns." };
    if (!keep.some((c) => c.role === "has") || !keep.some((c) => c.role === "suggest")) return { error: "Add-on rules need a column for what the client has and a column for what to suggest." };
  } else if (purpose === "names") {
    if (keep.filter((c) => c.role === "code").length !== 1 || keep.filter((c) => c.role === "name").length !== 1) return { error: "Product names need one column for the item code and one for the plain name." };
    if (keep.some((c) => c.role !== "code" && c.role !== "name" && c.role !== "use")) return { error: "Product names use a code column, a name column and optional extra columns." };
  } else if (keep.some((c) => PAIR_ROLES.includes(c.role) || c.role === "code" || c.role === "name")) return { error: "Those column choices are only for add-on rules or product names." };
  if (clientData && keep.filter((c) => c.role === "key").length !== 1) return { error: "Client data needs one column marked as the client code (the billing account code)." };
  const body = rows.map((r) => keep.map((c) => cleanCell(Array.isArray(r) ? r[c.i] : ""))).filter((r) => r.some(Boolean));
  if (!body.length) return { error: "No rows with data were found." };
  const chars = body.reduce((n, r) => n + r.reduce((m, c) => m + c.length, 0), 0);
  if (chars > LIMITS.totalChars) return { error: "That sheet is too large. Send fewer rows or columns." };
  return { columns: keep.map((c) => ({ name: c.n, role: c.role })), rows: body };
};

export const cleanQa = (list) => (list || [])
  .map((q) => ({ question: cleanCell(q.question), answer: cleanCell(q.answer), sources: cleanCell(q.sources || "").slice(0, 200) }))
  .filter((q) => q.question && q.answer);

// Every piece of text in a source is scanned. Returns up to 20 flags.
export const scanSource = (s) => {
  const flags = [];
  const look = (where, text) => { const r = scanForInjection(text); if (r.hit) flags.push({ where, phrase: r.matched[0] }); };
  (s.qa || []).forEach((q, i) => { look(`Q&A ${i + 1} question`, q.question); look(`Q&A ${i + 1} answer`, q.answer); });
  (s.rows || []).forEach((r, i) => r.forEach((c, j) => { if (c) look(`Row ${i + 1}, ${s.columns?.[j]?.name || "column " + (j + 1)}`, c); }));
  if (s.text) {
    const paras = s.text.split(/\n+/);
    paras.forEach((p, i) => look(`Page text, part ${i + 1}`, p));
    look("Page text", s.text);
  }
  const seen = new Set();
  return flags.filter((f) => (seen.has(f.where + f.phrase) ? false : seen.add(f.where + f.phrase))).slice(0, 20);
};

// -------------------------------------------------------------------------------------
// PART 2 - WEB PAGES
// -------------------------------------------------------------------------------------
// Allowed websites come from AGENT_LINK_HOSTS in backend/.env (comma separated). Default: ictglobe.com and its sub-domains.
export const allowedHosts = (env = process.env) =>
  String(env.AGENT_LINK_HOSTS || "ictglobe.com").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);

// A private, loopback or otherwise internal address: never fetched.
export const isBlockedAddress = (ip) => {
  const v = net.isIP(ip);
  if (!v) return true;
  if (v === 6) {
    const low = ip.toLowerCase();
    const mapped = low.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isBlockedAddress(mapped[1]);
    return low === "::" || low === "::1" || low.startsWith("fc") || low.startsWith("fd") || low.startsWith("fe8") || low.startsWith("fe9") || low.startsWith("fea") || low.startsWith("feb") || low.startsWith("ff");
  }
  const [a, b] = ip.split(".").map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19));
};

// Returns the URL object when the address may be fetched, otherwise throws a plain message.
export const checkUrl = (raw, env = process.env, open = false) => {
  let u;
  try { u = new URL(String(raw || "").trim()); } catch { throw new Error("That is not a valid web address."); }
  if (u.protocol !== "https:") throw new Error("Only https:// addresses are allowed.");
  if (u.username || u.password) throw new Error("Addresses with a user name or password are not allowed.");
  if (u.port && u.port !== "443") throw new Error("Only the normal https port is allowed.");
  const host = u.hostname.toLowerCase();
  if (net.isIP(host)) throw new Error("Use the website's name, not an IP address.");
  if (open) {
    // Web review: any public website. Names without a dot and internal-looking names are refused; the address itself is checked again after the lookup.
    if (!host.includes(".") || /\.(local|localhost|internal|lan|intranet|home|corp)$/.test(host)) throw new Error("That does not look like a public website.");
  } else if (!allowedHosts(env).some((h) => host === h || host.endsWith("." + h))) {
    throw new Error(`That website is not on the allowed list (${allowedHosts(env).join(", ")}). An admin can add it with AGENT_LINK_HOSTS in the server settings.`);
  }
  return u;
};

export const htmlToText = (html) =>
  String(html || "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|head|nav|footer|form|iframe)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr|br|section|article)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/[ \t\r\f\v]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{2,}/g, "\n").trim();

const MAX_BYTES = 1500000;
// deps lets the tests replace the network. Every redirect is checked again, because a redirect is a way round the allow-list.
export const fetchPage = async (raw, env = process.env, deps = {}) => {
  const lookup = deps.lookup || ((h) => dns.lookup(h, { all: true }));
  const doFetch = deps.fetch || fetch;
  let url = checkUrl(raw, env, deps.open);
  for (let hop = 0; hop < 4; hop++) {
    const addrs = await lookup(url.hostname);
    if (!addrs.length || addrs.some((a) => isBlockedAddress(a.address))) throw new Error("That address points to an internal network and was not fetched.");
    const res = await doFetch(url, { redirect: "manual", signal: AbortSignal.timeout(10000), headers: { "User-Agent": deps.open ? "SLiM-Agent-WebReview/1.0" : "SLiM-Agent-Knowledge/1.0", Accept: "text/html,text/plain" } });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = checkUrl(new URL(res.headers.get("location"), url).toString(), env, deps.open);
      continue;
    }
    if (!res.ok) throw new Error(`The website answered ${res.status}.`);
    const type = String(res.headers.get("content-type") || "").toLowerCase();
    if (!/text\/html|text\/plain/.test(type)) throw new Error("Only web pages and plain text can be copied.");
    const reader = res.body.getReader();
    const chunks = []; let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_BYTES) { await reader.cancel(); throw new Error("That page is too large."); }
      chunks.push(value);
    }
    const body = Buffer.concat(chunks).toString("utf8");
    const text = (/html/.test(type) ? htmlToText(body) : body).slice(0, LIMITS.textChars);
    if (text.length < 40) throw new Error("No readable text was found on that page.");
    return { url: url.toString(), text: redact(text) };
  }
  throw new Error("Too many redirects.");
};

export const hashText = (t) => crypto.createHash("sha256").update(String(t)).digest("hex");

// -------------------------------------------------------------------------------------
// PART 3 - SOURCE -> KNOWLEDGE ITEMS
// -------------------------------------------------------------------------------------
const MAX_ITEM = 900; // short items matter most for the small local model
const MAX_QA_ITEM = 1500; // an approved answer (up to 1200 characters) is kept whole

const chunk = (text) => {
  const out = []; let cur = "";
  for (const para of String(text).split(/\n+/)) {
    if ((cur + " " + para).length > MAX_ITEM && cur) { out.push(cur.trim()); cur = para; } else cur = cur ? `${cur} ${para}` : para;
  }
  if (cur.trim()) out.push(cur.trim());
  return out.flatMap((c) => (c.length > MAX_ITEM ? c.match(new RegExp(`.{1,${MAX_ITEM}}`, "g")) : [c]));
};

export const sourceItems = (s) => {
  const id = String(s._id);
  if (s.kind === "qa") {
    return (s.qa || []).map((q, i) => ({ id: `${id}-q${i}`, name: q.question, text: `Question: ${q.question} Approved answer: ${q.answer}`.slice(0, MAX_QA_ITEM) }));
  }
  if (s.kind === "table") {
    if (s.clientData || (s.purpose && s.purpose !== "knowledge")) return []; // client data is looked up by client code; add-on rules and product names are used by code. None is searched by words
    const cols = s.columns || [];
    const titleAt = cols.findIndex((c) => c.role === "title");
    return (s.rows || []).map((r, i) => {
      const name = (titleAt >= 0 ? r[titleAt] : r.find(Boolean)) || s.name;
      const text = cols.map((c, j) => (r[j] ? `${c.name}: ${r[j]}` : "")).filter(Boolean).join("; ").slice(0, MAX_ITEM);
      return { id: `${id}-r${i}`, name, text };
    });
  }
  if (s.kind === "link") return chunk(s.text).map((t, i) => ({ id: `${id}-p${i}`, name: s.name, text: t }));
  return [];
};

// A short look at a source for the page: what an agent would be given.
export const previewOf = (s, n = 8) => {
  if (s.kind === "table") return { columns: s.columns, rows: (s.rows || []).slice(0, n) };
  if (s.kind === "qa") return { qa: (s.qa || []).slice(0, 100) }; // enough to edit a normal set in the page
  return { text: String(s.text || "").slice(0, 1500) };
};

// -------------------------------------------------------------------------------------
// PART 4 - THE LOADER AN AGENT USES
// -------------------------------------------------------------------------------------
// Returns the loader the chat route calls with the question. Reads the approved sources fresh each time, so a source
// approved or switched back to draft takes effect on the next question.
export const approvedKnowledge = (agentSlug) => async (question) => {
  const { default: AgentKnowledge } = await import("../models/tools-agent-knowledge.js");
  const sources = await AgentKnowledge.find({ agent: agentSlug, status: "approved" }).lean();
  return retrieve(sources.flatMap(sourceItems), question, { max: 6 });
};
