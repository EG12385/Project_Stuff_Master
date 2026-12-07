// Checks the agent model layer (backend/agents/01-model-layer.js).
// Part A: the safety rules, with no model needed. Part B: one real call to the configured model.
// Run from the backend folder:  node scripts/agent-model-check.mjs
import "dotenv/config";
import { ask, parseModel, pickModel, checkBeforeCall, readJson } from "../agents/01-model-layer.js";

let pass = 0, fail = 0;
const check = (name, ok) => { (ok ? pass++ : fail++); console.log(`${ok ? "PASS" : "FAIL"}  ${name}`); };
const throws = (fn) => { try { fn(); return false; } catch { return true; } };

console.log("--- PART A: safety rules (no model is called) ---");
check("A1 model setting is read as provider:model", JSON.stringify(parseModel("ollama:qwen2.5:3b")) === '{"provider":"ollama","model":"qwen2.5:3b"}');
check("A2 a bad model setting is refused", throws(() => parseModel("nonsense")) && throws(() => parseModel("bogus:x")));
check("A3 an agent's own setting wins over the tier", pickModel({ agent: "archie", tier: "fast" }, { LLM_AGENT_ARCHIE: "openai:gpt-x", LLM_FAST: "ollama:a" }).provider === "openai");
check("A4 default is the local model", pickModel({ tier: "smart" }, {}).provider === "ollama");
check("A5 cloud is refused unless allowed", throws(() => checkBeforeCall({ agent: "t", provider: "openai", user: "hi" }, {})));
check("A6 sensitive data never goes to cloud, even when allowed", throws(() => checkBeforeCall({ agent: "t", provider: "openai", user: "hi", sensitive: true }, { LLM_ALLOW_CLOUD: "true" })));
check("A7 cloud allowed for non-sensitive when switched on", !throws(() => checkBeforeCall({ agent: "t2", provider: "openai", user: "hi" }, { LLM_ALLOW_CLOUD: "true" })));
check("A8 kill switch stops everything", throws(() => checkBeforeCall({ agent: "t", provider: "ollama", user: "hi" }, { LLM_DISABLED: "true" })));
check("A9 an over-long request is refused", throws(() => checkBeforeCall({ agent: "t", provider: "ollama", user: "x".repeat(30000) }, {})));
check("A10 hourly limit stops a runaway agent", throws(() => { for (let i = 0; i < 4; i++) checkBeforeCall({ agent: "loop", provider: "ollama", user: "hi" }, { LLM_MAX_CALLS_PER_HOUR: "3" }); }));
check("A11 JSON inside extra words is still read", readJson('Sure! {"a":1} done').a === 1);
check("A12 broken JSON gives null, not a guess", readJson("not json at all") === null);
const blocked = await ask({ agent: "t", user: "hi" }, { LLM_DISABLED: "true" });
check("A13 ask() reports a failure instead of throwing", blocked.ok === false && /switched off/.test(blocked.error));

console.log("\n--- PART B: one real call to the configured model ---");
const log = [];
const r = await ask({
  agent: "check", tier: "fast", json: true, sensitive: true, maxTokens: 60,
  system: "You classify delivery messages. Answer only JSON like {\"type\":\"ROUTINE\"} or {\"type\":\"EXCEPTION\"}.",
  user: "Package scanned at depot, on its way.",
  onCall: (m) => log.push(m),
});
console.log(`model: ${r.provider}:${r.model} | ${r.ms} ms | ok: ${r.ok}${r.error ? " | error: " + r.error : ""}`);
console.log("answer:", r.ok ? JSON.stringify(r.data) : "(none)");
check("B1 the model answered with valid JSON", r.ok && r.data && typeof r.data === "object");
check("B2 the call record holds no prompt or answer", log.length === 1 && !JSON.stringify(log[0]).includes("Package scanned"));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
