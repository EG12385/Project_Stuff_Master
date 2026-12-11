import { demoMode, FINANCE_CLOSED_ID, FINANCE_IDS, getCards, metabaseConfig, PERIOD_CODES } from "../libs/metabase.js";
import { buildFinance, staffView } from "../libs/finance.js";
import { DIVISIONS } from "../libs/performance-divisions.js";
import { canExportDivision, canOpenDivision, canViewRepPage, viewableCelNames } from "../libs/performance-access.js";

// The Finance division page. Staff in Finance, division managers, Reporting access and admins may open it; a staff member's own
// page is for that person, the person they report to, and admins. Billing and AB removals also stay on the Operations page.
const division = DIVISIONS.find((d) => d.key === "finance");

// `period` (today, yesterday, 7d, 30d, mtd) changes the new / closed figures; anything else means the default (7d).
const load = async (period, extra = []) => {
  const ids = [...FINANCE_IDS, ...extra];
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

const getFinance = async (req, res) => {
  try {
    if (!division) return res.status(404).json({ message: "Division not found" });
    if (!canOpenDivision(req.user, division)) return res.status(403).json({ message: "You do not have access to this division" });
    const { data, meta } = await load(String(req.query.period || ""));
    const built = buildFinance(data);
    res.status(200).json({
      ...built, ...meta,
      canExport: canExportDivision(req.user, division),
      canSummarise: canExportDivision(req.user, division),
      viewableStaff: await viewableCelNames(req.user, built.staff.map((s) => s.name)),
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const getFinanceStaff = async (req, res) => {
  try {
    const name = String(req.params.name || "");
    if (!(await canViewRepPage(req.user, name))) return res.status(403).json({ message: "This page is for the staff member, their manager and admins" });
    const { data, meta } = await load(String(req.query.period || ""), [FINANCE_CLOSED_ID]);
    const view = staffView(buildFinance(data, { uncapped: true }), name, data[FINANCE_CLOSED_ID]);
    if (!view) return res.status(404).json({ message: "Staff member not found" });
    res.status(200).json({ ...view, ...meta });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { getFinance, getFinanceStaff };
