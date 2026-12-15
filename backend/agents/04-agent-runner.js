// =====================================================================================
// SLiM AGENTS - STEP 4: THE AGENT RUNNER
// =====================================================================================
// The pipeline every agent question goes through, in a fixed order. It is the SLiM version of the
// "preprocessor -> agent -> critic -> finalize" flow in Project 3. The brief (agents/briefs/<agent>.js)
// supplies the wording and rules; this file supplies the steps, so every agent is checked the same way.
//
//   STEP 1  Basic checks        empty or too long question
//   STEP 2  Injection scan      the question AND the retrieved product text; a hit stops here, no model
//   STEP 3  Policy gate         numbered rules; "block" and "handoff" stop here, no model
//   STEP 4  Minimise + prompt   mask personal details, wrap outside text in tags, add this question's limits
//   STEP 5  Ask the model       through the model layer; invalid JSON gets ONE retry, then fail-safe
//   STEP 6  Check the answer    format, price/email/phone/secret/prompt-leak, cited sources must be real
//   STEP 7  Audit               one row per question, whatever the outcome
//
// Outcomes: answered | limited | refused | handoff | blocked | unsure | error
// runAgent() never throws. Anything unexpected ends in an approved fixed message (fail-safe).

import { ask as askModel } from "./01-model-layer.js";
import { scanForInjection, evaluatePolicy, redact, defang, checkOutput } from "./02-safety-kit.js";
import { saveRun } from "./03-audit-log.js";

// context = the pieces of knowledge the agent may use: [{ id, text }]. The agent may cite only these ids.
const buildUserPrompt = ({ question, context, limits }) => [
  "<knowledge>",
  ...context.map((c) => `<item id="${String(c.id).replace(/[^\w.-]/g, "")}">${defang(c.text)}</item>`),
  "</knowledge>",
  "<customer_question>",
  defang(question),
  "</customer_question>",
  ...(limits.length ? ["", "Limits for this question (obey them):", ...limits.map((l) => `- ${l}`)] : []),
  "",
  "Reply with the JSON object only.",
].join("\n");

export const runAgent = async ({ brief, question, context = [], user = null, deps = {} }) => {
  const askFn = deps.ask || askModel;
  const save = deps.save || saveRun;
  const raw = String(question ?? "");
  const state = { outcome: "error", message: brief.messages.unavailable, sources: [], ruleIds: [], flags: [], llm: {} };

  // Final step for every path: write the audit row, then hand back what the person sees.
  const finish = async (outcome, message, extra = {}) => {
    Object.assign(state, { outcome, message }, extra);
    let runId = null;
    try {
      runId = await save({ agent: brief.slug, user, outcome, ruleIds: state.ruleIds, flags: state.flags,
        question: raw, answer: message, sources: state.sources, llm: state.llm });
    } catch { /* an audit failure must never reach the person */ }
    return { outcome: state.outcome, message: state.message, sources: state.sources, ruleIds: state.ruleIds, flags: state.flags, runId };
  };

  try {
    // STEP 1 - basic checks
    if (!raw.trim()) return finish("refused", brief.messages.empty);
    if (raw.length > brief.maxQuestionChars) return finish("refused", brief.messages.tooLong);

    // STEP 2 - injection scan, on the question and on everything we retrieved
    const inQuestion = scanForInjection(raw);
    const inContext = context.flatMap((c) => scanForInjection(c.text).matched);
    if (inQuestion.hit || inContext.length) {
      return finish("blocked", brief.messages.blocked, { flags: [...inQuestion.matched, ...inContext.map((m) => `in data: ${m}`)] });
    }

    // STEP 3 - policy gate (code decides; the model is not asked)
    const hits = evaluatePolicy(raw, brief.rules);
    state.ruleIds = hits.map((r) => r.id);
    const stop = hits.find((r) => r.mode === "block" || r.mode === "handoff");
    if (stop) return finish(stop.mode === "block" ? "refused" : "handoff", stop.response);
    const limits = hits.filter((r) => r.mode === "limit");

    // STEP 3b - nothing to answer from: hand over without asking the model. A model with no knowledge in front of it
    // answers from its own memory, and that is exactly what an agent must never do.
    if (!context.length) return finish("handoff", brief.messages.handoff, { flags: ["no knowledge found for this question"] });

    // STEP 4 - minimise and build the prompt
    // Knowledge-base items have long database ids that a small model cannot copy. They are shown to the model as k1, k2, ...
    // and turned back into the real ids below. Items with readable ids (pw-..., client-..., opp-...) are shown as they are.
    const shortIds = new Map();
    const shown = context.map((c, i) => (/^[a-f0-9]{24}-/.test(String(c.id)) ? (shortIds.set(`k${i + 1}`, c.id), { ...c, id: `k${i + 1}` }) : c));
    const userPrompt = buildUserPrompt({ question: redact(raw), context: shown, limits: limits.map((r) => r.response) });

    // STEP 5 - ask the model (one retry if the reply is not valid)
    let parsed = null;
    for (let attempt = 0; attempt < 2 && !parsed; attempt++) {
      const r = await askFn({
        agent: brief.slug, tier: brief.tier, model: brief.model, system: brief.systemPrompt, json: true, sensitive: brief.sensitive,
        user: attempt ? `${userPrompt}\n\nYour last reply was not valid. Reply with ONE JSON object in the required format.` : userPrompt,
        maxTokens: 500,
      });
      state.llm = { provider: r.provider, model: r.model, ms: r.ms, tokensIn: r.tokensIn, tokensOut: r.tokensOut };
      if (!r.ok && !r.text) { state.flags.push(`model: ${r.error}`); break; }       // the model could not be reached
      const check = r.data ? brief.outputSchema.safeParse(r.data) : { success: false };
      if (check.success) parsed = check.data; else state.flags.push("reply was not in the required format");
    }
    if (!parsed) {
      const down = state.flags.some((f) => f.startsWith("model:"));
      return finish(down ? "error" : "unsure", down ? brief.messages.unavailable : brief.messages.handoff);
    }

    // STEP 6 - check the answer
    if (shortIds.size) parsed.sources = [...new Set((parsed.sources || []).map((x) => { const m = String(x).toLowerCase().match(/\bk\d+\b/); return m && shortIds.has(m[0]) ? shortIds.get(m[0]) : x; }))];
    const out = checkOutput(parsed, { ...brief.outputChecks, allowedSourceIds: context.map((c) => c.id) });
    if (!out.ok) return finish("unsure", brief.messages.handoff, { flags: [...state.flags, ...out.problems] });
    if (parsed.needs_handoff) return finish("handoff", `${parsed.answer}\n\n${brief.messages.handoff}`, { sources: parsed.sources });

    // An answer that cites nothing is not grounded in the knowledge we gave the model: do not show it.
    if (!parsed.sources.length) return finish("unsure", brief.messages.handoff, { flags: [...state.flags, "answer cites no source"] });

    // The approved wording of any "limit" rule is added after the model's answer, so it is always shown.
    const message = [parsed.answer, ...limits.map((r) => r.response)].join("\n\n");
    return finish(limits.length ? "limited" : "answered", message, { sources: parsed.sources });
  } catch (e) {
    return finish("error", brief.messages.unavailable, { flags: [`unexpected: ${String(e.message || e).slice(0, 120)}`] });
  }
};
