// =====================================================================================
// SLiM AGENTS: WHAT EACH AGENT BRINGS WITH IT
// =====================================================================================
// Whether an agent is live is decided in SLiM, on the agent itself (published and active, see the agent builder).
// This file only holds what is still written in code:
//   CODE_BRIEFS  an agent's numbered safe rules and approved wording (briefs/<slug>.js). An agent without one starts
//                with the generic rules in 07-agent-config.js. These move into the knowledge base in a later step.
//   KNOWLEDGE    where an agent's knowledge comes from. Wheeler reads the Product Wheel. An agent without an entry has
//                no knowledge yet, so it will hand over every question (safe, and visible in the questions log).

import * as wheeler from "./briefs/wheeler.js";
import { wheelerContext } from "./05-wheeler-knowledge.js";

export const CODE_BRIEFS = { wheeler };
const KNOWLEDGE = { wheeler: wheelerContext };

export const knowledgeFor = (slug) => KNOWLEDGE[slug] || (async () => []);
