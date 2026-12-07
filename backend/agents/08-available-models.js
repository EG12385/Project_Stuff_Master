// =====================================================================================
// SLiM AGENTS - STEP 8: WHICH MODELS CAN AN AGENT USE?
// =====================================================================================
// The agent builder only offers models that are really available on this server:
//   - local models: whatever is installed in Ollama (nothing to buy, nothing leaves the machine)
//   - OpenAI and Claude: only when a key is set in backend/.env AND the provider accepts it
// Keys are read here to ask the provider "which models can this key use?". They are never returned,
// never logged and never shown in SLiM. Answers are remembered for 5 minutes so the builder opens quickly.

const TTL_MS = 5 * 60 * 1000;
let cache = { at: 0, value: null };

const getJson = async (url, headers = {}) => {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`status ${res.status}`);
  return res.json();
};

const local = async (env) => {
  const base = (env.OLLAMA_URL || "http://127.0.0.1:11434").replace(/\/+$/, "");
  try {
    const d = await getJson(`${base}/api/tags`);
    const models = (d.models || []).map((m) => m.name).sort();
    return { id: "ollama", label: "Local (Ollama)", local: true, status: models.length ? "ready" : "no models installed", models };
  } catch {
    return { id: "ollama", label: "Local (Ollama)", local: true, status: "not running", models: [] };
  }
};

const openai = async (env) => {
  const key = env.OPENAI_API_KEY || "";
  // "gl-" keys are the course gateway's, not OpenAI's: never send them to OpenAI.
  if (!key || key.startsWith("gl-")) return { id: "openai", label: "OpenAI", local: false, status: "no key set", models: [] };
  try {
    const base = (env.OPENAI_API_BASE || "https://api.openai.com/v1").replace(/\/+$/, "");
    const d = await getJson(`${base}/models`, { Authorization: `Bearer ${key}` });
    const models = (d.data || []).map((m) => m.id).filter((id) => /^(gpt|o\d)/.test(id) && !/(audio|realtime|tts|image|embedding|transcribe|search)/.test(id)).sort();
    return { id: "openai", label: "OpenAI", local: false, status: "ready", models };
  } catch {
    return { id: "openai", label: "OpenAI", local: false, status: "key not accepted", models: [] };
  }
};

const anthropic = async (env) => {
  const key = env.ANTHROPIC_API_KEY || "";
  if (!key) return { id: "anthropic", label: "Claude", local: false, status: "no key set", models: [] };
  try {
    const d = await getJson("https://api.anthropic.com/v1/models?limit=50", { "x-api-key": key, "anthropic-version": "2023-06-01" });
    const models = (d.data || []).map((m) => m.id).sort();
    return { id: "anthropic", label: "Claude", local: false, status: "ready", models };
  } catch {
    return { id: "anthropic", label: "Claude", local: false, status: "key not accepted", models: [] };
  }
};

export const availableModels = async (env = process.env, { fresh = false } = {}) => {
  if (!fresh && cache.value && Date.now() - cache.at < TTL_MS) return cache.value;
  const providers = await Promise.all([local(env), anthropic(env), openai(env)]);
  const value = { cloudAllowed: String(env.LLM_ALLOW_CLOUD).toLowerCase() === "true", providers };
  cache = { at: Date.now(), value };
  return value;
};

// Is "provider:model" something this server can use right now? ("" = the server's default, always fine.)
export const isModelAvailable = async (spec, env = process.env) => {
  if (!spec) return true;
  const cut = spec.indexOf(":");
  const provider = spec.slice(0, cut), model = spec.slice(cut + 1);
  const found = (await availableModels(env)).providers.find((p) => p.id === provider);
  return !!found && found.status === "ready" && found.models.includes(model);
};
