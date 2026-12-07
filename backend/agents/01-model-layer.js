// =====================================================================================
// SLiM AGENTS - STEP 1: THE MODEL LAYER
// =====================================================================================
// One door for every agent to talk to a language model (LLM). Agents never call OpenAI,
// Claude or Ollama directly; they call ask() below. That gives us three things:
//   1. The model is a SETTING, not something written into each agent.
//      Switching from the free local model to a paid one changes a line in backend/.env.
//   2. The safety rules are written once, here, and every agent gets them.
//   3. Every call leaves a small record (who, which model, how long) but never the content.
//
// How to read this file (same idea as the sections in Project 3):
//   SECTION 1  Settings        what models exist and how we choose between them
//   SECTION 2  Safety rules    the checks that run before any model is called
//   SECTION 3  The providers   how we talk to Ollama, OpenAI and Claude
//   SECTION 4  Reading answers turning the model's text into data, safely
//   SECTION 5  ask()           the one function agents use
//
// Settings in backend/.env (all optional; with none set everything uses local Ollama):
//   LLM_FAST=ollama:qwen2.5:3b      the cheap, quick model: sorting, filtering, critic checks
//   LLM_SMART=ollama:qwen2.5:3b     the stronger model: reasoning and drafting messages
//   LLM_AGENT_<NAME>=provider:model one specific agent uses its own model, e.g. LLM_AGENT_ARCHIE=...
//   LLM_ALLOW_CLOUD=false           must be "true" before OpenAI or Claude may be used at all
//   LLM_DISABLED=false              "true" is the kill switch: no agent can call any model
//   LLM_MAX_CALLS_PER_HOUR=200      per agent, a simple spending / runaway guard
//   OLLAMA_URL=http://127.0.0.1:11434
//   OPENAI_API_KEY=...   ANTHROPIC_API_KEY=...   (only read here, never printed or logged)

// -------------------------------------------------------------------------------------
// SECTION 1 - SETTINGS
// -------------------------------------------------------------------------------------

// The providers we know about. "local" means the data never leaves this machine.
const PROVIDERS = {
  ollama: { local: true },
  openai: { local: false },
  anthropic: { local: false },
};

// The two tiers. An agent asks for a tier; the settings decide which model that means.
const DEFAULTS = { fast: "ollama:qwen2.5:3b", smart: "ollama:qwen2.5:3b" };

// "provider:model" -> { provider, model }. The model name may itself contain colons (qwen2.5:3b).
export const parseModel = (spec) => {
  const text = String(spec || "").trim();
  const cut = text.indexOf(":");
  const provider = cut > 0 ? text.slice(0, cut) : "";
  const model = cut > 0 ? text.slice(cut + 1) : "";
  if (!PROVIDERS[provider] || !model) {
    throw new Error(`Model setting "${text}" is not valid. Use provider:model, e.g. ollama:qwen2.5:3b`);
  }
  return { provider, model };
};

// Which model does this agent use? Order: the agent's own setting, then its tier, then the default.
// "model" is the choice made in the agent builder (stored on the agent). It wins over everything else.
export const pickModel = ({ agent, tier = "fast", model = "" }, env = process.env) => {
  const own = agent ? env[`LLM_AGENT_${String(agent).toUpperCase().replace(/[^A-Z0-9]/g, "_")}`] : "";
  const tierKey = tier === "smart" ? "LLM_SMART" : "LLM_FAST";
  return parseModel(model || own || env[tierKey] || DEFAULTS[tier === "smart" ? "smart" : "fast"]);
};

// -------------------------------------------------------------------------------------
// SECTION 2 - SAFETY RULES (run before any model is called)
// -------------------------------------------------------------------------------------

const MAX_INPUT_CHARS = 24000; // about 6,000 words: a runaway prompt is refused, not sent
const calls = new Map();       // agent -> timestamps of recent calls (for the hourly guard)

// Every check either passes or throws an error with a plain message. Nothing is sent on a failure.
export const checkBeforeCall = ({ agent, provider, system, user, sensitive }, env = process.env, now = Date.now()) => {
  // Rule 1: kill switch
  if (String(env.LLM_DISABLED).toLowerCase() === "true") {
    throw new Error("Agents are switched off (LLM_DISABLED=true).");
  }
  // Rule 2: cloud models are OFF unless somebody switched them on on purpose
  if (!PROVIDERS[provider].local) {
    if (String(env.LLM_ALLOW_CLOUD).toLowerCase() !== "true") {
      throw new Error(`"${provider}" is a cloud model and LLM_ALLOW_CLOUD is not "true". Nothing was sent.`);
    }
    // Rule 3: data marked sensitive may never leave this machine, even when cloud is allowed
    if (sensitive) {
      throw new Error(`This request carries sensitive data and may only go to a local model, not "${provider}".`);
    }
  }
  // Rule 4: size limit
  if (String(system || "").length + String(user || "").length > MAX_INPUT_CHARS) {
    throw new Error("The request is too long and was refused.");
  }
  // Rule 5: calls per hour, per agent
  const limit = Number(env.LLM_MAX_CALLS_PER_HOUR) || 200;
  const recent = (calls.get(agent || "-") || []).filter((t) => now - t < 3600000);
  if (recent.length >= limit) throw new Error(`Agent "${agent}" reached its limit of ${limit} calls per hour.`);
  recent.push(now);
  calls.set(agent || "-", recent);
};

// -------------------------------------------------------------------------------------
// SECTION 3 - THE PROVIDERS
// -------------------------------------------------------------------------------------
// Each one takes the same input and returns { text, tokensIn, tokensOut }.
// Keys are read here only and are never put into an error message.

const post = async (url, headers, body, timeoutMs) => {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const raw = await res.text();
  let data = {};
  try { data = JSON.parse(raw); } catch { /* not JSON */ }
  if (!res.ok) {
    const why = data?.error?.message || data?.error || raw.slice(0, 160);
    throw new Error(`Model service answered ${res.status}: ${String(why).slice(0, 160)}`);
  }
  return data;
};

const callProvider = {
  // Local model through Ollama. Free, private, slower and less clever.
  async ollama({ model, system, user, json, maxTokens, temperature }, env) {
    const base = (env.OLLAMA_URL || "http://127.0.0.1:11434").replace(/\/+$/, "");
    const d = await post(`${base}/api/chat`, {}, {
      model, stream: false, keep_alive: "30m", // keep the model loaded between questions: the first one after a pause is slow
      ...(json ? { format: "json" } : {}),
      messages: [{ role: "system", content: system || "" }, { role: "user", content: user }],
      options: { temperature, num_predict: maxTokens },
    }, 180000);
    return { text: d.message?.content || "", tokensIn: d.prompt_eval_count, tokensOut: d.eval_count };
  },

  // OpenAI (cloud).
  async openai({ model, system, user, json, maxTokens, temperature }, env) {
    if (!env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is not set.");
    const base = (env.OPENAI_API_BASE || "https://api.openai.com/v1").replace(/\/+$/, "");
    const d = await post(`${base}/chat/completions`, { Authorization: `Bearer ${env.OPENAI_API_KEY}` }, {
      model, temperature, max_tokens: maxTokens,
      ...(json ? { response_format: { type: "json_object" } } : {}),
      messages: [{ role: "system", content: system || "" }, { role: "user", content: user }],
    }, 60000);
    return { text: d.choices?.[0]?.message?.content || "", tokensIn: d.usage?.prompt_tokens, tokensOut: d.usage?.completion_tokens };
  },

  // Claude (cloud).
  async anthropic({ model, system, user, maxTokens, temperature }, env) {
    if (!env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set.");
    const d = await post("https://api.anthropic.com/v1/messages", {
      "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01",
    }, {
      model, max_tokens: maxTokens, temperature, system: system || "",
      messages: [{ role: "user", content: user }],
    }, 60000);
    const text = (d.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
    return { text, tokensIn: d.usage?.input_tokens, tokensOut: d.usage?.output_tokens };
  },
};

// -------------------------------------------------------------------------------------
// SECTION 4 - READING ANSWERS
// -------------------------------------------------------------------------------------
// Small models often wrap JSON in extra words. We try the whole text, then the first {...} block.
// If neither parses we return null, and the agent must treat that as "unsure" (fail safe).

export const readJson = (text) => {
  const t = String(text || "").trim();
  try { return JSON.parse(t); } catch { /* try the next way */ }
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try { return JSON.parse(t.slice(start, end + 1)); } catch { /* give up */ }
  }
  return null;
};

// -------------------------------------------------------------------------------------
// SECTION 5 - ask(): THE ONE FUNCTION AGENTS USE
// -------------------------------------------------------------------------------------
//   agent      the agent's id, e.g. "archie" (used for its own model setting and its call limit)
//   tier       "fast" (default) or "smart"
//   model      "provider:model" chosen in the agent builder; "" = use the settings above
//   system     the agent's standing instructions
//   user       this request
//   json       true when the answer must be JSON (we then parse it into `data`)
//   sensitive  true when the request holds client data: forces a local model
//   onCall     optional logger. It receives the record below, never the prompt or the answer.
//
// Returns { ok, text, data, provider, model, ms, tokensIn, tokensOut, error }.
// ask() never throws: a failure comes back as { ok:false, error } so the agent can fail safe.
export const ask = async (opts, env = process.env) => {
  const { agent = "", tier = "fast", model = "", system = "", user = "", json = false, sensitive = false,
    maxTokens = 600, temperature = 0, onCall } = opts;
  const started = Date.now();
  let chosen = { provider: "?", model: "?" };
  const record = (extra) => {
    const out = { ok: false, text: "", data: null, provider: chosen.provider, model: chosen.model,
      ms: Date.now() - started, tokensIn: null, tokensOut: null, error: null, ...extra };
    try { onCall?.({ agent, tier, provider: out.provider, model: out.model, ms: out.ms, ok: out.ok,
      tokensIn: out.tokensIn, tokensOut: out.tokensOut, error: out.error }); } catch { /* logging must never break an agent */ }
    return out;
  };
  try {
    chosen = pickModel({ agent, tier, model }, env);
    checkBeforeCall({ agent, provider: chosen.provider, system, user, sensitive }, env);
    const r = await callProvider[chosen.provider]({ model: chosen.model, system, user, json, maxTokens, temperature }, env);
    const data = json ? readJson(r.text) : null;
    if (json && data === null) return record({ ok: false, text: r.text, tokensIn: r.tokensIn, tokensOut: r.tokensOut, error: "The model did not return valid JSON." });
    return record({ ok: true, text: r.text, data, tokensIn: r.tokensIn, tokensOut: r.tokensOut });
  } catch (e) {
    return record({ error: String(e.message || e).slice(0, 300) });
  }
};
