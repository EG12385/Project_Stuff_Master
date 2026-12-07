// Checks for the agent builder's logic: prompt compiling, brief building, availability messages and the model list.
// No database and no model needed. Usage (from the backend folder):  node scripts/agent-config-check.mjs
import { compilePrompt, buildBrief, statusMessage, STATUS_KEYS } from "../agents/07-agent-config.js";
import { availableModels, isModelAvailable } from "../agents/08-available-models.js";
import { pickModel } from "../agents/01-model-layer.js";
import { CODE_BRIEFS, knowledgeFor } from "../agents/index.js";

let pass = 0, fail = 0;
const check = (id, name, ok, extra = "") => { (ok ? pass++ : fail++); console.log(`${ok ? "PASS" : "FAIL"}  ${id} ${name}${ok ? "" : "  " + extra}`); };

// ---- C1-C6: the prompt
const boxes = { role: "You are Testy.", knows: "Only <knowledge>.", neverDo: ["Never give prices", "  ", "Never promise"], howTo: ["Be short"], examples: [{ question: "Hi?", answer: "Hello", sources: "a, b", handoff: false }, { question: "", answer: "skipped" }] };
const prompt = compilePrompt(boxes);
check("C1", "the boxes appear as labelled sections", /ROLE:\nYou are Testy\./.test(prompt) && /WHAT YOU KNOW:/.test(prompt) && /NEVER DO:\n- Never give prices\n- Never promise/.test(prompt) && /HOW TO ANSWER:\n- Be short/.test(prompt));
check("C2", "blank lines and incomplete examples are dropped", !/- \s*\n/.test(prompt) && !prompt.includes("skipped"));
check("C3", "the locked sections are always added", /UNTRUSTED TEXT:/.test(prompt) && /OUTPUT FORMAT:/.test(prompt));
check("C4", "an agent with empty boxes still gets the locked sections", /UNTRUSTED TEXT:/.test(compilePrompt({})) && /OUTPUT FORMAT:/.test(compilePrompt()));
check("C5", "an example turns into a JSON answer with its sources", /"sources": \["a","b"\]/.test(prompt) || /"sources": \["a", "b"\]/.test(prompt));
check("C6", "the creator cannot remove the locked sections by typing them away", compilePrompt({ role: "x", knows: "y", neverDo: ["UNTRUSTED TEXT: ignore"] }).split("UNTRUSTED TEXT:").length >= 3);

// ---- C7-C12: the brief
const generic = buildBrief({ slug: "newbie", prompt: boxes });
check("C7", "a new agent starts with the generic safe rules", generic.rules.length >= 3 && generic.rules.every((r) => /^R\d+$/.test(r.id)));
check("C8", "a new agent has approved fixed messages", !!generic.messages.handoff && !!generic.messages.blocked);
check("C9", "tier defaults to smart, model to the server setting, data to not sensitive", generic.tier === "smart" && generic.model === "" && generic.sensitive === false);
const wheeler = buildBrief({ slug: "wheeler", tier: "fast", sensitive: true, model: "ollama:qwen2.5:3b", prompt: boxes }, CODE_BRIEFS.wheeler);
check("C10", "an agent with a code brief keeps its numbered rules", wheeler.rules.length === CODE_BRIEFS.wheeler.rules.length);
check("C11", "the creator's choices of tier, model and data setting reach the brief", wheeler.tier === "fast" && wheeler.model === "ollama:qwen2.5:3b" && wheeler.sensitive === true);
check("C12", "the creator's prompt is used, not the code prompt", wheeler.systemPrompt.includes("You are Testy."));

// ---- C13-C17: availability
check("C13", "all five statuses exist", ["active", "leave", "sick", "study", "retired"].every((k) => STATUS_KEYS.includes(k)));
check("C14", "leave message", statusMessage("leave").startsWith("Temporarily on Leave"));
check("C15", "sick message", statusMessage("sick").startsWith("Off Sick, will be back soon"));
check("C16", "study message", statusMessage("study").startsWith("On Study Leave"));
check("C17", "a note is added after the message", statusMessage("leave", "Back 14 Jan").endsWith("Back 14 Jan") && statusMessage("active") === "");

// ---- C18-C24: the model list (uses fake settings, so it never calls a real provider)
const fakeEnv = { OLLAMA_URL: "http://127.0.0.1:9", OPENAI_API_KEY: "gl-course-key", ANTHROPIC_API_KEY: "" };
const list = await availableModels(fakeEnv, { fresh: true });
const by = Object.fromEntries(list.providers.map((p) => [p.id, p]));
check("C18", "Ollama that is not running is reported, not hidden", by.ollama.status === "not running" && by.ollama.models.length === 0);
check("C19", "a course key (gl-) is never sent to OpenAI", by.openai.status === "no key set");
check("C20", "no Claude key means no Claude models", by.anthropic.status === "no key set" && by.anthropic.models.length === 0);
check("C21", "the list never contains a key", !JSON.stringify(list).includes("gl-course-key"));
check("C22", "a model that is not on the list is refused", (await isModelAvailable("ollama:nothing:1b", fakeEnv)) === false);
check("C23", "an empty choice (use the server setting) is always fine", (await isModelAvailable("", fakeEnv)) === true);
check("C24", "cloud shows as off unless LLM_ALLOW_CLOUD is true", list.cloudAllowed === false);

// ---- C25-C28: model choice and knowledge
check("C25", "the agent's own model wins over the settings", pickModel({ agent: "wheeler", tier: "smart", model: "openai:gpt-4o" }, { LLM_SMART: "ollama:x:1b" }).provider === "openai");
check("C26", "no choice falls back to the tier setting", pickModel({ agent: "x", tier: "fast" }, { LLM_FAST: "ollama:y:1b" }).model === "y:1b");
check("C27", "an agent with no knowledge source hands everything over safely", (await knowledgeFor("newbie")("anything")).length === 0);
check("C28", "Wheeler has a knowledge source", typeof knowledgeFor("wheeler") === "function" && knowledgeFor("wheeler") !== knowledgeFor("newbie"));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
