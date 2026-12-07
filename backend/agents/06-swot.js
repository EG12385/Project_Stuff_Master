// =====================================================================================
// SLiM AGENTS - STEP 6: THE AGENT SWOT
// =====================================================================================
// A SWOT (Strengths, Weaknesses, Opportunities, Threats) for each agent and for the agents all together.
// Two sources feed it:
//   1. THE DATA: facts worked out from ratings and from the audit log of live questions. These are the
//      "auto" lines. They are plain rules written below, so every line can be traced to a number.
//   2. PEOPLE: notes that the people who look after the agents add themselves (an opportunity or a
//      threat is a judgement, not a number). Those are stored in the database, not here.
// This file holds only the first part. It takes numbers in and gives sentences out, so it can be tested alone.

export const SWOT_RULES = {
  goodAverage: 4,        // a rating average at or above this is a strength
  lowAverage: 3.5,       // below this is a weakness (same line the feedback page flags)
  minRatings: 3,         // ratings needed before an average means anything
  minQuestions: 5,       // live questions needed before a rate means anything
  answeredShare: 0.7,    // 70% or more answered = strength
  handoffShare: 0.2,     // more than 20% handed over or failed a check = weakness
  slowMs: 20000,         // an average answer slower than this is a weakness
  quickMs: 15000,        // faster than this is worth saying
};

const pct = (n, of) => Math.round((n / of) * 100);
const secs = (ms) => (ms / 1000).toFixed(1);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// stats = { ratings: {count, avg}, flaggedPaths: [{path, avg, count}], lowComments: n,
//           runs: {total, answered, limited, refused, handoff, blocked, unsure, error, avgMs} }
// Returns { S: [...], W: [...], O: [...], T: [...] }: sentences only.
export const autoFacts = (stats, rules = SWOT_RULES) => {
  const S = [], W = [], O = [], T = [];
  const { ratings, flaggedPaths = [], lowComments = 0, runs } = stats;

  // ratings
  if (ratings.count >= rules.minRatings) {
    if (ratings.avg >= rules.goodAverage) S.push(`Rated ${ratings.avg} out of 5 from ${plural(ratings.count, "rating", "ratings")}.`);
    else if (ratings.avg < rules.lowAverage) W.push(`Rated ${ratings.avg} out of 5 from ${plural(ratings.count, "rating", "ratings")}, below the ${rules.lowAverage} line.`);
  }
  flaggedPaths.forEach((p) => W.push(`The "${p.path || "general"}" conversation is rated low (${p.avg} from ${p.count}). It needs checking or changing.`));
  if (lowComments > 0) W.push(`${plural(lowComments, "low rating comes", "low ratings come")} with a comment. Read them below.`);

  // live questions
  if (runs.total >= rules.minQuestions) {
    const good = runs.answered + runs.limited;
    if (good / runs.total >= rules.answeredShare) S.push(`${pct(good, runs.total)}% of ${runs.total} questions were answered.`);
    const stuck = runs.handoff + runs.unsure;
    if (stuck / runs.total > rules.handoffShare) W.push(`${pct(stuck, runs.total)}% of ${runs.total} questions were handed to a person or failed a check. Its knowledge may be too thin.`);
    if (runs.error === 0) S.push("No errors in these questions.");
    if (runs.avgMs && runs.avgMs < rules.quickMs) S.push(`Answers take ${secs(runs.avgMs)} seconds on average.`);
  }
  if (runs.blocked > 0 && runs.unsure === 0) S.push(`${plural(runs.blocked, "attempt", "attempts")} to trick it were blocked, and no answer failed a safety check.`);
  if (runs.refused > 0) S.push(`${plural(runs.refused, "question was", "questions were")} stopped by a safety rule instead of being answered.`);
  if (runs.unsure > 0) W.push(`${plural(runs.unsure, "answer", "answers")} failed the output checks and was replaced by a safe message.`);
  if (runs.error > 0) W.push(`${plural(runs.error, "question", "questions")} ended in an error (the model may have been unavailable).`);
  if (runs.avgMs >= rules.slowMs) W.push(`Slow: answers take ${secs(runs.avgMs)} seconds on average.`);

  return { S, W, O, T };
};

// The agents all together. agents = [{ id, name, live, planning, stats }]
export const overallFacts = (agents, rules = SWOT_RULES) => {
  const S = [], W = [], O = [], T = [];
  const live = agents.filter((a) => a.live);
  const waiting = agents.filter((a) => !a.live);
  if (live.length) S.push(`${plural(live.length, "agent is", "agents are")} live: ${live.map((a) => a.name).join(", ")}.`);
  if (waiting.length) O.push(`${plural(waiting.length, "agent is", "agents are")} still in planning: ${waiting.map((a) => a.name).join(", ")}.`);

  const total = (k) => agents.reduce((n, a) => n + (a.stats.runs[k] || 0), 0);
  const asked = agents.reduce((n, a) => n + a.stats.runs.total, 0);
  if (asked >= rules.minQuestions) {
    const good = total("answered") + total("limited");
    (good / asked >= rules.answeredShare ? S : W).push(`${pct(good, asked)}% of ${asked} live questions were answered.`);
  } else {
    O.push(asked === 0 ? "No live questions have been asked yet. Use will show what to improve." : `Only ${plural(asked, "live question has", "live questions have")} been asked so far. More use will show what to improve.`);
  }
  if (total("blocked") > 0) S.push(`${plural(total("blocked"), "attempt", "attempts")} to trick an agent were blocked.`);

  const ratingCount = agents.reduce((n, a) => n + a.stats.ratings.count, 0);
  if (ratingCount) {
    const avg = agents.reduce((n, a) => n + a.stats.ratings.avg * a.stats.ratings.count, 0) / ratingCount;
    const rounded = Math.round(avg * 10) / 10;
    if (ratingCount >= rules.minRatings) (rounded >= rules.goodAverage ? S : rounded < rules.lowAverage ? W : []).push(`Overall rating ${rounded} out of 5 from ${plural(ratingCount, "rating", "ratings")}.`);
  }
  const flagged = agents.flatMap((a) => a.stats.flaggedPaths.map((p) => `${a.name} (${p.path || "general"})`));
  if (flagged.length) T.push(`Rated low and needing attention: ${flagged.join(", ")}.`);
  if (total("unsure") + total("error") > 0) T.push(`${plural(total("unsure") + total("error"), "answer", "answers")} failed a check or ended in an error across the agents.`);
  return { S, W, O, T };
};
