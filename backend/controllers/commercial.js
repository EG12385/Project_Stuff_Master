import { backOf, COMMERCIAL_IDS, demoMode, getCard, getCards, metabaseConfig } from "../libs/metabase.js";
import { buildCommercial, isCommercialKey, repView } from "../libs/commercial.js";
import { DIVISIONS } from "../libs/performance-divisions.js";
import { canExportDivision, canManageRep, canOpenDivision, canViewRepPage, isDivisionManager, viewableCelNames } from "../libs/performance-access.js";
import { isAdminTier } from "../libs/authz.js";
import { recordActivity } from "../libs/index.js";
import PerformanceTarget from "../models/performance-target.js";
import PerformanceQuarterTarget from "../models/performance-quarter-target.js";

// The monthly targets set in SLiM for a division's reps (by the rep's manager or an admin), by rep name in lower case.
const targetsOf = async (key) => {
  const t = await PerformanceTarget.find({ division: key }).lean();
  return Object.fromEntries(t.map((x) => [String(x.rep).trim().toLowerCase(), { newMrc: x.newMrc, nrcGp: x.nrcGp, updatedByName: x.updatedByName || "", updatedAt: x.updatedAt }]));
};

// The live Commercial pages (Commercial North, Commercial South, Enterprise). Same access as opening the division
// (admins, division managers, Reporting access, people in the division); a rep's own page is for the rep, their manager and admins.
const load = async (back = 0) => {
  const cards = await getCards(COMMERCIAL_IDS, { back });
  const data = Object.fromEntries(COMMERCIAL_IDS.map((id) => [id, cards[id].rows]));
  // The Aluxium lead of each open quote, so a quote number opens its record (question 490 takes the quote numbers). A failure only means no links.
  const refs = [...new Set((data[449] || []).map((q) => String(q.reference ?? "")).filter((r) => /^\d{5,6}$/.test(r)))].sort();
  if (refs.length) { try { data[490] = (await getCard(490, { text: refs.join(",") })).rows; } catch { data[490] = []; } }
  const times = COMMERCIAL_IDS.map((id) => cards[id].at).filter(Boolean);
  return {
    data,
    meta: {
      live: metabaseConfig().configured && !demoMode(), demo: demoMode(),
      updatedAt: times.length ? new Date(Math.min(...times)).toISOString() : null,
      stale: COMMERCIAL_IDS.some((id) => cards[id].stale && cards[id].ok),
      missing: COMMERCIAL_IDS.filter((id) => !cards[id].ok).length,
    },
  };
};

const getCommercial = async (req, res) => {
  try {
    const key = String(req.params.key || "");
    const division = DIVISIONS.find((d) => d.key === key);
    if (!division || !isCommercialKey(key)) return res.status(404).json({ message: "Division not found" });
    if (!canOpenDivision(req.user, division)) return res.status(403).json({ message: "You do not have access to this division" });
    const back = backOf(req.query.back);
    const { data, meta } = await load(back);
    const targets = await targetsOf(key);
    const built = buildCommercial(data, key, { targets, back });
    const editableReps = [];
    for (const r of built.race) if (await canManageRep(req.user, r.rep.replace(/\s*\*$/, ""))) editableReps.push(r.rep);
    res.status(200).json({
      ...built, ...meta, back, name: division.name,
      canExport: canExportDivision(req.user, division),
      canSummarise: canExportDivision(req.user, division), // managers and admins may ask GIA about the whole division
      viewableReps: await viewableCelNames(req.user, built.race.map((r) => r.rep)),
      editableReps, // the reps whose monthly target this person may set (their manager and admins)
      quarterTargets: await quarterTargetsOf(key),
      canEditQuarterTargets: await canSetQuarterTargets(req.user, key, ""),
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const getCommercialRep = async (req, res) => {
  try {
    const key = String(req.params.key || "");
    const name = String(req.params.rep || "");
    if (!isCommercialKey(key)) return res.status(404).json({ message: "Division not found" });
    if (!(await canViewRepPage(req.user, name))) return res.status(403).json({ message: "This page is for the sales rep, their manager and admins" });
    const back = backOf(req.query.back);
    const { data, meta } = await load(back);
    const targets = await targetsOf(key);
    const view = repView(buildCommercial(data, key, { uncapped: true, targets, back }), name);
    if (!view) return res.status(404).json({ message: "Rep not found in this month" });
    const set = targets[name.trim().toLowerCase()] || null;
    res.status(200).json({ ...view, ...meta, back, canEditTarget: await canManageRep(req.user, name), targetSetting: set, quarterTargets: await quarterTargetsOf(key, name.trim()), canEditQuarterTargets: await canSetQuarterTargets(req.user, key, name.trim()) });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Quarterly new MRC targets of the division (rep "") or of one rep, as { "2026-3": 450000 } (financial year, quarter).
const quarterTargetsOf = async (key, rep = "") => {
  const rows = await PerformanceQuarterTarget.find({ division: key, rep }).lean();
  return Object.fromEntries(rows.map((r) => [`${r.fy}-${r.quarter}`, r.newMrc]));
};

// The division manager sets the division's quarter targets (admins too); a rep's quarter targets are set by the rep's manager or an admin.
const canSetQuarterTargets = async (user, key, rep) => {
  if (rep) return canManageRep(user, rep);
  const division = DIVISIONS.find((d) => d.key === key);
  return !!division && (isAdminTier(user) || (isDivisionManager(user) && canOpenDivision(user, division)));
};

const saveQuarterTarget = async (req, res) => {
  try {
    const key = String(req.params.key || "");
    const division = DIVISIONS.find((d) => d.key === key);
    if (!division || !isCommercialKey(key)) return res.status(404).json({ message: "Division not found" });
    const rep = String(req.body.rep || "").trim();
    if (!(await canSetQuarterTargets(req.user, key, rep))) return res.status(403).json({ message: "Only the division manager, the rep's manager or an admin can change quarterly targets" });
    const { fy, quarter, newMrc } = req.body;
    const where = { division: key, rep, fy, quarter };
    if (newMrc === null) await PerformanceQuarterTarget.deleteOne(where); // back to monthly target x 3
    else await PerformanceQuarterTarget.findOneAndUpdate(where, { $set: { newMrc, updatedBy: req.user._id, updatedByName: req.user.name || "" } }, { upsert: true, setDefaultsOnInsert: true });
    await recordActivity(req.user._id, "updated_performance", "Performance", undefined, {
      action: "Updated", subject: `${rep || division.name} quarterly target`,
      description: newMrc === null ? `cleared the Q${quarter} FY${fy} target of ${rep || division.name}` : `set the Q${quarter} FY${fy} new MRC target of ${rep || division.name} to R${newMrc}`,
    });
    res.status(200).json({ quarterTargets: await quarterTargetsOf(key, rep) });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { getCommercial, getCommercialRep, saveQuarterTarget };
