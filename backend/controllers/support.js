import { demoMode, getCards, metabaseConfig, PERIOD_CODES, SUPPORT_CLOSED_ID, SUPPORT_IDS } from "../libs/metabase.js";
import { buildSupport, staffSupportView, SUPPORT_PAGES } from "../libs/support.js";
import { DIVISIONS } from "../libs/performance-divisions.js";
import { canExportDivision, canOpenDivision, canViewRepPage } from "../libs/performance-access.js";
import { staffByName } from "../libs/support-staff.js";

// The Channel Support (key "support") and Direct Support (key "service-edge") pages. Staff in the division, division managers, Reporting access
// and admins may open a page; a staff member's own page is for that person, the person they report to, and admins.
const load = async (period, extra = []) => {
  const ids = [...SUPPORT_IDS, ...extra];
  const cards = await getCards(ids, { period: PERIOD_CODES.includes(period) ? period : "7d" });
  const data = Object.fromEntries(ids.map((id) => [id, cards[id].rows]));
  const times = ids.map((id) => cards[id].at).filter(Boolean);
  return {
    data,
    meta: {
      live: metabaseConfig().configured && !demoMode(), demo: demoMode(),
      updatedAt: times.length ? new Date(Math.min(...times)).toISOString() : null,
      stale: ids.some((id) => cards[id].stale && cards[id].ok),
      missing: ids.filter((id) => !cards[id].ok).length,
    },
  };
};

const pageOf = (req) => {
  const key = String(req.params.key || "");
  const division = DIVISIONS.find((d) => d.key === key);
  return SUPPORT_PAGES[key] && division ? { key, division } : null;
};

const getSupport = async (req, res) => {
  try {
    const p = pageOf(req);
    if (!p) return res.status(404).json({ message: "Division not found" });
    if (!canOpenDivision(req.user, p.division)) return res.status(403).json({ message: "You do not have access to this division" });
    const { data, meta } = await load(String(req.query.period || ""));
    const built = buildSupport(p.key, data);
    res.status(200).json({
      ...built, ...meta,
      canExport: canExportDivision(req.user, p.division), canSummarise: canExportDivision(req.user, p.division),
      viewableStaff: (await Promise.all(built.staff.map(async (s) => ((await canViewRepPage(req.user, s.name)) ? s.name : null)))).filter(Boolean),
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const getSupportStaff = async (req, res) => {
  try {
    const p = pageOf(req);
    if (!p) return res.status(404).json({ message: "Division not found" });
    const name = String(req.params.name || "");
    if (!staffByName(name) || !(await canViewRepPage(req.user, name))) return res.status(403).json({ message: "This page is for the staff member, their manager and admins" });
    const { data, meta } = await load(String(req.query.period || ""), [SUPPORT_CLOSED_ID]);
    const view = staffSupportView(buildSupport(p.key, data, { uncapped: true }), name, data[SUPPORT_CLOSED_ID]);
    if (!view) return res.status(404).json({ message: "Staff member not found" });
    res.status(200).json({ ...view, ...meta });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { getSupport, getSupportStaff };
