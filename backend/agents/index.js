// =====================================================================================
// SLiM AGENTS: WHICH AGENTS ARE LIVE
// =====================================================================================
// An agent on the Tools page shows "Planning in Progress!" until it is listed here. Listing it means:
// it has a brief (its prompt and rules, agents/briefs/), a way to fetch its knowledge for a question,
// and it has passed the safety checks (scripts/agent-safety-check.mjs).
// To make the next agent live: write its brief, add its knowledge loader, add one line below.

import * as wheeler from "./briefs/wheeler.js";
import { wheelerContext } from "./05-wheeler-knowledge.js";

export const LIVE_AGENTS = {
  wheeler: { brief: wheeler, loadContext: wheelerContext },
};
