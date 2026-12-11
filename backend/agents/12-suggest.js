// =====================================================================================
// SLiM AGENTS - STEP 12: "WHICH AGENT SHOULD I ASK?"
// =====================================================================================
// A person describes in their own words what they need help with. This file ranks the agents against that text and
// returns the best one to three, each with a short reason. A person then picks one, and the chat opens with their
// words already filled in.
//
// No language model is used here and nothing is stored: the words are compared with what each agent's card says
// (role, trained for, use when, knowledge) and with the agent's own "knows" box. That keeps it fast, free, and
// predictable, and it only gets better as the cards are written better. The text is still checked for
// "ignore your instructions" style wording before anything else.
import { scanForInjection } from "./02-safety-kit.js";
import { SYNONYMS, words } from "./05-wheeler-knowledge.js";

export const MAX_NEED_CHARS = 600;

// Everyday words that point at an agent's job. Easy to extend; each [pattern, extra words] adds the words when the pattern is in the text.
const EXTRA = [
  [/ticket|helpdesk|fault|outage|not working|is down|no connection|complain|escalat|issue|problem/, "support triage issue ticket problem"],
  [/quote|proposal|how much|cost|budget|price/, "quote draft price"],
  [/renewal|upsell|upgrade|add-?on|opportunit|review (the )?account|account review|growth|expir/, "account review opportunity renewal growth"],
  [/solution|design|recommend|what (should|do) (i|we) (sell|offer|propose)|new customer|discovery|scenario/, "solution architect scenario recommend"],
  [/mean|meaning|define|definition|flag|red|amber|delayed|stagnant|billing period|stage|figure|kpi|dashboard|card|metabase|division|operations|finance|commercial|support|pace|target|who handles|where (do|can) i (find|see|log)/, "division guide figure flag term performance"],
  [/how (is|are) .* (doing|performing)|performance|summary|trend|this month|last month|compare (the )?division/, "performance insight summary division"],
  [/product|catalogue|catalog|fibre|lte|pbx|sip|teams|cloud|backup|firewall|email|hosting/, "product guide catalogue"],
];

const expand = (text) => {
  const low = String(text || "").toLowerCase();
  const out = new Set(words(text));
  for (const [re, add] of [...SYNONYMS, ...EXTRA]) if (re.test(low)) words(add).forEach((w) => out.add(w));
  return out;
};

const bagOf = (parts) => new Set(words(parts.filter(Boolean).join(" ")));

export const suggestAgents = (need, agents, { max = 3 } = {}) => {
  const text = String(need || "").trim();
  if (text.length < 4) return { ok: false, message: "Please describe what you need in a few words." };
  if (text.length > MAX_NEED_CHARS) return { ok: false, message: `Please keep it to ${MAX_NEED_CHARS} characters.` };
  if (scanForInjection(text).hit) return { ok: false, blocked: true, message: "That message was not processed. Please describe what you need help with in plain words." };

  const q = expand(text);
  const ranked = agents
    .filter((a) => !a.hidden && a.status !== "retired")
    .map((a) => {
      const role = bagOf([a.role]);
      const card = bagOf([a.trained, a.useWhen, ...(a.knowledge || [])]);
      const knows = bagOf([a.prompt?.role, a.prompt?.knows]);
      let s = 0; const hit = new Set();
      for (const w of q) {
        if (role.has(w)) { s += 4; hit.add(w); }
        if (card.has(w)) { s += 2; hit.add(w); }
        if (knows.has(w)) { s += 1; hit.add(w); }
      }
      return { a, s, hit: [...hit].slice(0, 5) };
    })
    .filter((r) => r.s >= 3)
    .sort((x, y) => y.s - x.s);

  const best = ranked[0]?.s || 0;
  const picks = ranked.slice(0, max).map((r, i) => {
    const available = !!r.a.published && (r.a.status || "active") === "active";
    return {
      id: r.a.slug, name: r.a.name, role: r.a.role, colorId: r.a.colorId,
      fit: i === 0 && r.s >= 8 ? "Best match" : r.s >= best * 0.6 ? "Good match" : "Possible",
      reason: r.a.useWhen ? `Use when: ${r.a.useWhen}` : r.a.trained,
      matched: r.hit,
      available,
      note: available ? "" : !r.a.published ? `${r.a.name} is still in training and cannot be asked yet.` : (r.a.status && r.a.status !== "active" ? `${r.a.name} is away at the moment.` : ""),
      readsClientData: !!r.a.sensitive,
    };
  });
  return { ok: true, picks, none: picks.length === 0 };
};
