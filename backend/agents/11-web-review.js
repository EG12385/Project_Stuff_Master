// =====================================================================================
// SLiM AGENTS - STEP 11: WEB REVIEW (a rep gives a link to a public website)
// =====================================================================================
// An agent switched on for web review ("webReview") can look at ONE public website a rep gives in the chat, together with a
// client ID, and compare what the website offers with what ICTGlobe already bills that client and what ICTGlobe sells.
//
// The model never browses. CODE does the fetching and hands the model plain text:
//   1. find the one link in the question (more than one = refused)
//   2. fetch it with the safe fetcher in open mode: https only, public addresses only (an internal address is refused, also
//      after every redirect), size and time limits, no cookies, and nothing about the client or rep is sent
//   3. scan the text for hidden instructions; a page that tries to instruct the agent is not used at all
//   4. hand the model a few short items (web-1..) and the closest ICTGlobe catalogue products (pw-..)
//   5. nothing is stored: the page is not added to any knowledge base; the audit row keeps only the question (with the link)
//
// How to read this file:  PART 1 the link   PART 2 the fetch and the items   PART 3 the daily allowance

import { fetchPage } from "./09-knowledge.js";
import { scanForInjection } from "./02-safety-kit.js";

// -------------------------------------------------------------------------------------
// PART 1 - THE LINK
// -------------------------------------------------------------------------------------
const LINK = /\b(?:https?:\/\/|www\.)[^\s<>"'()]+/gi;
const clean = (s) => s.replace(/[.,;:!?]+$/, "");
const toHttps = (s) => (/^https?:\/\//i.test(s) ? s.replace(/^http:\/\//i, "https://") : `https://${s}`);

// mode: "none" | "one" | "many"
export const findWebLink = (question) => {
  const found = [...new Set((String(question || "").match(LINK) || []).map((l) => toHttps(clean(l))))];
  if (!found.length) return { mode: "none" };
  return found.length > 1 ? { mode: "many" } : { mode: "one", url: found[0] };
};
export const stripLinks = (question) => String(question || "").replace(LINK, " ");

// -------------------------------------------------------------------------------------
// PART 2 - THE FETCH AND THE ITEMS
// -------------------------------------------------------------------------------------
const MAX_PAGE_ITEMS = 3, MAX_ITEM_CHARS = 900;
const items = (text) => {
  const out = []; let cur = "";
  for (const para of String(text).split(/\n+/)) {
    if ((cur + " " + para).length > MAX_ITEM_CHARS && cur) { out.push(cur.trim()); cur = para; } else cur = cur ? `${cur} ${para}` : para;
  }
  if (cur.trim()) out.push(cur.trim());
  return out.filter((t) => t.length >= 60).slice(0, MAX_PAGE_ITEMS);
};

// catalogue(query) returns ICTGlobe catalogue items; deps lets the tests replace the network.
// Result: { mode: "ok", host, items } | { mode: "blocked" } | { mode: "error", message }
export const webContext = async ({ url, catalogue = async () => [], deps = {} }) => {
  let page;
  try { page = await fetchPage(url, process.env, { ...deps, open: true }); } catch (e) { return { mode: "error", message: String(e.message || e) }; }
  if (scanForInjection(page.text).hit || page.text.split(/\n+/).some((p) => scanForInjection(p).hit)) return { mode: "blocked" };
  const host = new URL(page.url).hostname.replace(/^www\./, "");
  const pieces = items(page.text);
  if (!pieces.length) return { mode: "error", message: "No readable text was found on that page." };
  const web = pieces.map((t, i) => ({ id: `web-${i + 1}`, name: `Website ${host}`, text: `From the website ${host} (public page, not verified): ${t}` }));
  let cat = [];
  try { cat = await catalogue(`${host} ${pieces[0].slice(0, 500)}`); } catch { cat = []; }
  const products = (cat || []).slice(0, 4).map((c) => ({ id: `pw-${String(c.id).replace(/[^\w.-]/g, "")}`, name: `ICTGlobe product: ${c.name}`, text: `ICTGlobe catalogue product. ${c.text}` }));
  return { mode: "ok", host, items: [...web, ...products] };
};

// -------------------------------------------------------------------------------------
// PART 3 - THE DAILY ALLOWANCE (per person; resets when the server restarts or the day changes)
// -------------------------------------------------------------------------------------
export const WEB_PER_DAY = 15;
const used = new Map(); // "user|day" -> count
export const webAllowance = (userId, now = new Date()) => {
  const key = `${userId}|${now.toISOString().slice(0, 10)}`;
  const n = used.get(key) || 0;
  if (n >= WEB_PER_DAY) return false;
  used.set(key, n + 1);
  for (const k of used.keys()) if (!k.endsWith(key.split("|")[1])) used.delete(k); // forget older days
  return true;
};
