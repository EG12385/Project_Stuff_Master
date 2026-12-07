// =====================================================================================
// SLiM AGENTS - STEP 3: THE AUDIT LOG
// =====================================================================================
// Every question an agent is asked leaves one row in the database (collection tools_agent_runs):
// who asked, what the agent decided (answered, refused, handed over, blocked...), which rules fired,
// which model was used and how long it took. Super Admins can read it; agents cannot.
//
// Two safety points:
//   - The question is stored with emails, phone numbers and ID numbers already masked, and cut short.
//   - Writing the log must NEVER break an agent. If the database is down, the row is lost and the person
//     still gets their answer.

import { redact } from "./02-safety-kit.js";

const cut = (text, n) => String(text ?? "").slice(0, n);

// Turns what happened into the row we store. Kept separate so it can be tested without a database.
export const buildRunRow = ({ agent, user, outcome, ruleIds = [], flags = [], question = "", answer = "", sources = [], llm = {} }) => ({
  agent,
  userId: user?.id || user?._id || null,
  userName: cut(user?.name, 120),
  outcome,
  ruleIds,
  flags: flags.slice(0, 10).map((f) => cut(f, 120)),
  question: cut(redact(question), 500),
  answer: cut(redact(answer), 1000),
  sources: sources.slice(0, 10),
  provider: llm.provider || "",
  model: llm.model || "",
  ms: llm.ms || 0,
  tokensIn: llm.tokensIn ?? null,
  tokensOut: llm.tokensOut ?? null,
});

// Saves the row. Returns the row's id, or null if it could not be saved.
export const saveRun = async (info) => {
  try {
    const { default: AgentRun } = await import("../models/tools-agent-run.js");
    const doc = await AgentRun.create(buildRunRow(info));
    return String(doc._id);
  } catch (e) {
    console.error("Agent audit log could not be saved:", String(e.message || e).slice(0, 200));
    return null;
  }
};
