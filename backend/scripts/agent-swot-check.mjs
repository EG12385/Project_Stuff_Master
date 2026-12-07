// Checks the agent SWOT sentences (agents/06-swot.js) with made-up numbers. No database, no model.
// Run from the backend folder:  node scripts/agent-swot-check.mjs
import { autoFacts, overallFacts } from "../agents/06-swot.js";

let pass = 0, fail = 0;
const check = (name, ok) => { (ok ? pass++ : fail++); console.log(`${ok ? "PASS" : "FAIL"}  ${name}`); };
const runs = (o = {}) => ({ total: 0, answered: 0, limited: 0, refused: 0, handoff: 0, blocked: 0, unsure: 0, error: 0, avgMs: 0, ...o });
const stats = (o = {}) => ({ ratings: { count: 0, avg: 0 }, flaggedPaths: [], lowComments: 0, runs: runs(), ...o });
const has = (list, re) => list.some((s) => re.test(s));

let f = autoFacts(stats());
check("S1 a brand-new agent has no facts, so nothing is made up", !f.S.length && !f.W.length && !f.O.length && !f.T.length);

f = autoFacts(stats({ ratings: { count: 12, avg: 4.5 } }));
check("S2 a high rating is a strength", has(f.S, /Rated 4\.5 out of 5 from 12 ratings/) && !f.W.length);

f = autoFacts(stats({ ratings: { count: 2, avg: 5 } }));
check("S3 too few ratings say nothing", !f.S.length);

f = autoFacts(stats({ ratings: { count: 6, avg: 2.8 }, flaggedPaths: [{ path: "chat", avg: 2.8, count: 6 }], lowComments: 2 }));
check("S4 a low rating, a flagged conversation and low comments are weaknesses", has(f.W, /below the 3\.5 line/) && has(f.W, /"chat" conversation is rated low/) && has(f.W, /2 low ratings come with a comment/));

f = autoFacts(stats({ runs: runs({ total: 20, answered: 15, limited: 2, handoff: 1, refused: 2, avgMs: 9000 }) }));
check("S5 many answered questions, no errors and quick answers are strengths", has(f.S, /85% of 20 questions were answered/) && has(f.S, /No errors/) && has(f.S, /9\.0 seconds/));
check("S6 questions stopped by a rule are reported as a strength", has(f.S, /2 questions were stopped by a safety rule/));

f = autoFacts(stats({ runs: runs({ total: 10, answered: 4, handoff: 4, unsure: 2 }) }));
check("S7 a lot of handovers and failed checks is a weakness", has(f.W, /60% of 10 questions were handed to a person or failed a check/) && has(f.W, /2 answers failed the output checks/));

f = autoFacts(stats({ runs: runs({ total: 6, answered: 5, error: 1, avgMs: 31000 }) }));
check("S8 errors and slow answers are weaknesses", has(f.W, /1 question ended in an error/) && has(f.W, /Slow: answers take 31\.0 seconds/) && !has(f.S, /No errors/));

f = autoFacts(stats({ runs: runs({ total: 3, blocked: 3 }) }));
check("S9 blocked attacks count as a strength even with few questions", has(f.S, /3 attempts to trick it were blocked/));

f = autoFacts(stats({ runs: runs({ total: 3, answered: 1 }) }));
check("S10 under 5 questions no rate is claimed", !has(f.S, /% of/) && !has(f.W, /% of/));

const agents = [
  { id: "wheeler", name: "Wheeler", live: true, stats: stats({ ratings: { count: 10, avg: 4.2 }, runs: runs({ total: 20, answered: 18, blocked: 2 }) }) },
  { id: "archie", name: "Archie", live: false, stats: stats({ ratings: { count: 4, avg: 2.5 }, flaggedPaths: [{ path: "phone-system", avg: 2.5, count: 4 }] }) },
  { id: "quinn", name: "Quinn", live: false, stats: stats() },
];
const o = overallFacts(agents);
check("S11 overall: live agents are a strength", has(o.S, /1 agent is live: Wheeler/));
check("S12 overall: agents still in planning are an opportunity", has(o.O, /2 agents are still in planning: Archie, Quinn/));
check("S13 overall: answered share, blocked attacks and the combined rating", has(o.S, /90% of 20 live questions were answered/) && has(o.S, /2 attempts to trick an agent were blocked/) && has(o.S, /Overall rating 3\.7/) === false);
check("S14 overall: a flagged conversation is a threat", has(o.T, /Archie \(phone-system\)/));
check("S15 overall with almost no questions: an opportunity, not a claim", has(overallFacts([agents[2]]).O, /No live questions have been asked yet/));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
