// =====================================================================================
// SLiM AGENTS: WHAT EACH AGENT BRINGS WITH IT
// =====================================================================================
// Whether an agent is live is decided in SLiM, on the agent itself (published and active, see the agent builder).
// This file only holds what is still written in code:
//   CODE_BRIEFS  an agent's numbered safe rules and approved wording (briefs/<slug>.js). An agent without one starts
//                with the generic rules in 07-agent-config.js. These move into the knowledge base in a later step.
//   KNOWLEDGE    knowledge that comes from inside SLiM rather than from the knowledge base. Wheeler reads the Product Wheel.
//
// knowledgeFor(slug) = that code knowledge PLUS the approved sources in the knowledge base (agents/09-knowledge.js),
// ranked together, best four. An agent with neither has no knowledge and hands every question over (safe, and visible
// in the questions log).

import * as wheeler from "./briefs/wheeler.js";
import * as ledger from "./briefs/ledger.js";
import { wheelerContext } from "./05-wheeler-knowledge.js";
import { score } from "./05-wheeler-knowledge.js";
import { approvedKnowledge } from "./09-knowledge.js";

export const CODE_BRIEFS = { wheeler, ledger };
const CODE_KNOWLEDGE = { wheeler: wheelerContext, gia: wheelerContext }; // GIA also reads the Product Wheel: she knows the most about ICTGlobe

export const MAX_ITEMS = 6; // was 4: comparison questions need three or four products plus an approved answer

export const knowledgeFor = (slug) => {
  const fromCode = CODE_KNOWLEDGE[slug] || (async () => []);
  const fromBase = approvedKnowledge(slug);
  return async (question) => {
    const [a, b] = await Promise.all([fromCode(question), fromBase(question)]);
    const seen = new Set();
    return [...a, ...b]
      .filter((i) => (seen.has(i.id) ? false : seen.add(i.id)))
      .map((item) => ({ item, s: score(item, question) }))
      .sort((x, y) => y.s - x.s)
      .slice(0, MAX_ITEMS)
      .map((x) => x.item);
  };
};
