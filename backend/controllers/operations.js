import { backOf, CEL_HISTORY_ID, demoMode, getCards, metabaseConfig, OPERATIONS_IDS } from "../libs/metabase.js";
import { buildOperations, celView, isPerson } from "../libs/operations.js";
import { DIVISIONS } from "../libs/performance-divisions.js";
import { canExportDivision, canOpenDivision, canViewCel, canWriteOpsSummary, viewableCelNames } from "../libs/performance-access.js";

// The Operations performance page. Same access as opening the Operations division (admins, division managers, Reporting
// access, the Operations department). Rand figures, order numbers and subjects show to everyone who can open it.
const division = DIVISIONS.find((d) => d.key === "operations");

const getOperations = async (req, res) => {
  try {
    if (!division) return res.status(404).json({ message: "Division not found" });
    if (!canOpenDivision(req.user, division)) return res.status(403).json({ message: "You do not have access to this division" });
    // ?back=1..3 shows an earlier billing period in Billing and Churn (the questions that take a "months back" setting). The pipeline,
    // order register and CEL questions are live and always show now.
    const back = backOf(req.query.back);
    const cards = await getCards(OPERATIONS_IDS, { back });
    const data = Object.fromEntries(OPERATIONS_IDS.map((id) => [id, cards[id].rows]));
    const times = OPERATIONS_IDS.map((id) => cards[id].at).filter(Boolean);
    const built = buildOperations(data);
    res.status(200).json({
      ...built,
      back,
      period: back ? built.billing.all?.period || built.churn.all?.period || built.period : built.period,
      overview: { ...built.overview, brief: null }, // the written summary is only produced on request (getSummary), for the Operations manager
      canSummarise: canWriteOpsSummary(req.user),
      canExport: canExportDivision(req.user, division),
      // The CEL portfolio pages this person may open (the CEL, their manager, admins).
      viewableCels: await viewableCelNames(req.user, built.cels.standings.map((c) => c.cel).filter(isPerson)),
      live: metabaseConfig().configured && !demoMode(),
      demo: demoMode(),
      updatedAt: times.length ? new Date(Math.min(...times)).toISOString() : null, // the OLDEST figure on the page
      stale: OPERATIONS_IDS.some((id) => cards[id].stale && cards[id].ok),
      missing: OPERATIONS_IDS.filter((id) => !cards[id].ok).length, // questions Metabase could not answer and we have no earlier answer for
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// The written summary of today (yesterday, what needs attention, focus), produced only when the Operations manager asks for it.
// For now the wording comes from the daily-briefing question in Metabase; AI-written wording replaces it later.
const getSummary = async (req, res) => {
  try {
    if (!canWriteOpsSummary(req.user)) return res.status(403).json({ message: "The summary is for the Operations manager." });
    const cards = await getCards([442]);
    const brief = buildOperations({ 442: cards[442].rows }).overview.brief;
    if (!brief) return res.status(404).json({ message: "No summary is available right now." });
    res.status(200).json({ ...brief, generatedAt: new Date().toISOString() });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// One CEL's portfolio. Only the CEL, the person they report to, and admins (the server decides, not the page).
const getCel = async (req, res) => {
  try {
    const name = String(req.params.cel || "");
    if (!(await canViewCel(req.user, name))) return res.status(403).json({ message: "You can only open your own CEL page, or the pages of people who report to you." });
    const cards = await getCards([...OPERATIONS_IDS, CEL_HISTORY_ID]);
    const data = Object.fromEntries(OPERATIONS_IDS.map((id) => [id, cards[id].rows]));
    const history = cards[CEL_HISTORY_ID].ok ? cards[CEL_HISTORY_ID].rows : null; // null = the earlier-periods list is not available right now
    const view = celView(buildOperations(data, { uncapped: true }), name, history);
    if (!view) return res.status(404).json({ message: "CEL not found in this billing period" });
    const times = OPERATIONS_IDS.map((id) => cards[id].at).filter(Boolean);
    res.status(200).json({ ...view, live: metabaseConfig().configured && !demoMode(), demo: demoMode(), updatedAt: times.length ? new Date(Math.min(...times)).toISOString() : null });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { getOperations, getCel, getSummary };
