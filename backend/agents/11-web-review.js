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
// The COMPARISON is also done by code (PART 2b): which kinds of service the website mentions, which of them ICTGlobe already bills
// this client for, and which it does not. That block is written by SLiM and shown above the model's words, so it is right even
// when the model is weak. The model only explains why each ICTGlobe product could suit the client.
//
// How to read this file:  PART 1 the link   PART 2 the fetch and the items   PART 2b the comparison   PART 3 the daily allowance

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

// -------------------------------------------------------------------------------------
// PART 2b - THE COMPARISON (plain keyword families, easy to read and to extend)
// -------------------------------------------------------------------------------------
// Each family is one kind of service. The same words are looked for on the website and in what ICTGlobe bills the client (the
// billing item codes are included, for example IML-OS-25MB or VPS-SSD-PROF4SC). "slug" is the Product Wheel product to suggest.
export const FAMILIES = [
  { key: "fibre", label: "fibre internet", slug: "fttb", re: /fibre|fiber|fttb|fttx|\bftth\b|\biml\b|iml-|opi-|ftt-|\bi\d+fib/ },
  { key: "lte", label: "LTE or 5G data", slug: "lte", re: /\blte\b|\b5g\b|sim-lte|\bi\d+lte|mobile data|wireless data|\bapn\b/ },
  { key: "microwave", label: "microwave or radio links", slug: "microwave", re: /microwave|point.to.point|radio link|wireless link/ },
  { key: "satellite", label: "satellite internet", slug: "vsat", re: /satellite|vsat|starlink/ },
  { key: "pbx", label: "hosted phone system (PBX)", slug: "vpbx", re: /\bpbx\b|voip|3cx|vodia|snaptel|vpbx|hosted extension|cloud phone|phone system|unified communication/ },
  { key: "sip", label: "voice lines and SIP trunks", slug: "sip", re: /sip trunk|\bsip\b|sip-|voice lines?|\bisdn\b|telephone lines?|\bdid\b|voice uncapped|call bundle/ },
  { key: "teams", label: "Microsoft Teams calling", slug: "teams", re: /teams calling|teams phone|direct routing/ },
  { key: "recording", label: "call recording", slug: "callvault", re: /call recording|callvault|callv-|call-?v\b|recording/ },
  { key: "callai", label: "call analytics", slug: "callai", re: /call analytics|speech analytics|call ai|callai/ },
  { key: "cloud", label: "cloud hosting and virtual servers", slug: "vms", re: /\bvps\b|vps-|virtual server|cloud hosting|\bvms?\b|cloud server|iaas/ },
  { key: "colo", label: "colocation or rack hosting", slug: "colo", re: /colocation|co-?location|rack hosting|rckhst|data ?cent(er|re)/ },
  { key: "backup", label: "backup and disaster recovery", slug: "storvault", re: /backup|storvault|disaster recovery|\bdr\b|bcdr|business continuity/ },
  { key: "m365", label: "Microsoft 365", slug: "m365", re: /microsoft 365|office 365|\b365-|\bo365\b|exchange online|sharepoint|onedrive/ },
  { key: "email", label: "business email hosting", slug: "icewarp", re: /icewarp|email hosting|mail hosting|hosted email/ },
  { key: "firewall", label: "firewall and managed security", slug: "faas", re: /firewall|\butm\b|fortinet|sophos|managed security|cyber ?security|antivirus|endpoint protection/ },
  { key: "managed", label: "managed IT services", slug: "managed", re: /managed (it|services)|it support|helpdesk|help desk|\bmsp\b|remote monitoring|it services/ },
];
const familiesIn = (text) => { const t = String(text || "").toLowerCase(); return FAMILIES.filter((f) => f.re.test(t)); };

// pageText: the website. billedText: everything ICTGlobe bills this client (raw item codes and plain names).
// catalogueItems: Product Wheel items ({ id, name, category, text }).
export const compare = ({ pageText, billedText, catalogueItems }) => {
  const onSite = familiesIn(pageText), billed = new Set(familiesIn(billedText).map((f) => f.key));
  const bySlug = new Map((catalogueItems || []).map((c) => [c.id, c]));
  const have = onSite.filter((f) => billed.has(f.key));
  const gaps = onSite.filter((f) => !billed.has(f.key)).map((f) => ({ family: f, product: bySlug.get(f.slug) || null })).filter((g) => g.product);
  return { onSite, have, gaps };
};

const blockOf = (host, cmp, prospect = false) => {
  const list = (a) => a.map((f) => f.label).join(", ");
  const lines = [`Website reviewed: ${host} (public page, not verified)`];
  lines.push(cmp.onSite.length ? `The website mentions: ${list(cmp.onSite)}` : "The website does not mention any service type that matches the ICTGlobe catalogue.");
  if (prospect) lines.push("New prospect check: no client record was used, so nothing is billed by ICTGlobe yet.");
  else if (cmp.onSite.length) lines.push(cmp.have.length ? `ICTGlobe already bills this client for: ${list(cmp.have)}` : "ICTGlobe does not bill this client for any of those.");
  if (cmp.gaps.length) { lines.push(prospect ? "What ICTGlobe could offer them:" : "Not yet billed by ICTGlobe (possible opportunities):"); cmp.gaps.forEach((g) => lines.push(`- ${g.product.name} (${g.product.category}), for the website's ${g.family.label}`)); }
  else if (cmp.onSite.length) lines.push("No opportunities were found: this client is already billed for everything the website mentions.");
  return lines.join("\n");
};

// catalogue() returns ALL Product Wheel items; billedText = what ICTGlobe bills this client; deps lets the tests replace the network.
// Result: { mode: "ok", host, items, block } | { mode: "blocked" } | { mode: "error", message }
export const webContext = async ({ url, catalogue = async () => [], billedText = "", prospect = false, deps = {} }) => {
  let page;
  try { page = await fetchPage(url, process.env, { ...deps, open: true }); } catch (e) { return { mode: "error", message: String(e.message || e) }; }
  if (scanForInjection(page.text).hit || page.text.split(/\n+/).some((p) => scanForInjection(p).hit)) return { mode: "blocked" };
  const host = new URL(page.url).hostname.replace(/^www\./, "");
  const pieces = items(page.text);
  if (!pieces.length) return { mode: "error", message: "No readable text was found on that page." };
  const web = pieces.slice(0, 2).map((t, i) => ({ id: `web-${i + 1}`, name: `Website ${host}`, text: `From the website ${host} (public page, not verified): ${t}` }));
  let cat = [];
  try { cat = await catalogue(); } catch { cat = []; }
  const cmp = compare({ pageText: page.text, billedText, catalogueItems: cat });
  const gaps = cmp.gaps.slice(0, 4).map((g, i) => ({
    id: `gap-${i + 1}`, name: `Opportunity: ${g.product.name}`,
    text: `Opportunity. The website offers ${g.family.label}, and ICTGlobe ${prospect ? "could offer this prospect" : "does not bill this client for it"}. ICTGlobe sells: ${g.product.text}`,
  }));
  return { mode: "ok", host, items: [...web, ...gaps], block: blockOf(host, cmp, prospect) };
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
