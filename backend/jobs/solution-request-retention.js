import SolutionRequest from "../models/tools-solution-request.js";
import SolutionRequestArchive from "../models/tools-solution-request-archive.js";
import AgentFeedback from "../models/tools-agent-feedback.js";
import AgentFeedbackArchive from "../models/tools-agent-feedback-archive.js";
import AgentExport from "../models/tools-agent-export.js";

// Groups ratings into month -> agent -> path with a count, a sum and the 1..5 spread (numbers only).
export function summariseFeedback(entries) {
  const rows = new Map();
  for (const e of entries) {
    const month = new Date(e.createdAt).toISOString().slice(0, 7);
    const key = `${month}|${e.agentId}|${e.path || ""}`;
    if (!rows.has(key)) rows.set(key, { month, agentId: e.agentId, path: e.path || "", count: 0, sum: 0, dist: [0, 0, 0, 0, 0] });
    const r = rows.get(key);
    r.count++; r.sum += e.rating; r.dist[e.rating - 1]++;
  }
  return [...rows.values()];
}

// Questions-log retention for the Solutions Architect:
//  - every CLOSED month gets a counts-only summary in the archive (kept for good), made
//    while the raw entries still exist, so it is exact;
//  - raw entries (names, question text) are deleted once they are older than RETENTION_MONTHS.
// Safe to run any number of times. Runs at start-up and then daily (see index.js).
export const RETENTION_MONTHS = 12;
export const ALL = "__all__";

const monthKey = (d) => new Date(d).toISOString().slice(0, 7);

// Groups entries into { month -> { total, scenarios } } with exact distinct-people counts.
export function summarise(entries) {
  const months = new Map();
  for (const e of entries) {
    const m = monthKey(e.createdAt);
    if (!months.has(m)) months.set(m, { total: { asks: 0, downloads: 0, people: new Set() }, scenarios: new Map() });
    const bucket = months.get(m);
    if (!bucket.scenarios.has(e.scenarioSlug)) bucket.scenarios.set(e.scenarioSlug, { title: e.scenarioTitle, asks: 0, downloads: 0, people: new Set() });
    const s = bucket.scenarios.get(e.scenarioSlug);
    for (const x of [s, bucket.total]) {
      if (e.type === "ask") { x.asks++; x.people.add(String(e.askedBy)); } else x.downloads++;
    }
  }
  return months;
}

export const toRows = (month, bucket) => [
  { month, scenarioSlug: ALL, scenarioTitle: "All scenarios", asks: bucket.total.asks, downloads: bucket.total.downloads, people: bucket.total.people.size },
  ...[...bucket.scenarios].map(([slug, s]) => ({ month, scenarioSlug: slug, scenarioTitle: s.title, asks: s.asks, downloads: s.downloads, people: s.people.size })),
];

export async function runRetention({ now = new Date(), dryRun = false } = {}) {
  const startOfThisMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - RETENTION_MONTHS);

  // 1) summaries for closed months that do not have one yet (never overwrite an existing one)
  const done = new Set((await SolutionRequestArchive.find({ scenarioSlug: ALL }, "month").lean()).map((r) => r.month));
  const closed = await SolutionRequest.find({ createdAt: { $lt: startOfThisMonth }, demo: { $ne: true } }, "scenarioSlug scenarioTitle type askedBy createdAt").lean();
  const fresh = [...summarise(closed)].filter(([m]) => !done.has(m));
  if (!dryRun) {
    for (const [m, bucket] of fresh) await SolutionRequestArchive.insertMany(toRows(m, bucket), { ordered: false }).catch(() => {});
  }

  // 1b) the same for agent ratings: a numbers-only summary of every closed month that has none yet
  const ratedDone = new Set((await AgentFeedbackArchive.distinct("month")));
  const closedRatings = await AgentFeedback.find({ createdAt: { $lt: startOfThisMonth } }, "agentId path rating createdAt").lean();
  const freshRatings = summariseFeedback(closedRatings).filter((r) => !ratedDone.has(r.month));
  if (!dryRun && freshRatings.length) await AgentFeedbackArchive.insertMany(freshRatings, { ordered: false }).catch(() => {});

  // 2) delete raw entries past the retention period (their months are closed, so summarised above)
  const expired = await SolutionRequest.countDocuments({ createdAt: { $lt: cutoff } });
  if (!dryRun && expired) await SolutionRequest.deleteMany({ createdAt: { $lt: cutoff } });
  // Agent ratings (names and comments) are deleted after the same period.
  if (!dryRun) await AgentFeedback.deleteMany({ createdAt: { $lt: cutoff } });
  if (!dryRun) await AgentExport.deleteMany({ createdAt: { $lt: cutoff } }); // the download audit trail too

  return { archivedMonths: fresh.map(([m]) => m).sort(), deleted: dryRun ? 0 : expired, wouldDelete: expired, cutoff, dryRun };
}
