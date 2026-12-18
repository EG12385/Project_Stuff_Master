import { ENTERPRISE_CEL_ID, demoMode, getCard, metabaseConfig } from "../libs/metabase.js";
import { DIVISIONS } from "../libs/performance-divisions.js";
import { canOpenDivision } from "../libs/performance-access.js";
import { shapeEnterpriseCel } from "../libs/enterprise-cel.js";

// The Enterprise division's CEL section: its orders in Aluxium, counted by billing period. Same access as the Enterprise page itself.
export const getEnterpriseCel = async (req, res) => {
  try {
    const division = DIVISIONS.find((d) => d.key === "enterprise");
    if (!division || !canOpenDivision(req.user, division)) return res.status(403).json({ message: "You do not have access to this division" });
    const got = await getCard(ENTERPRISE_CEL_ID, {});
    const team = division.team || {};
    res.status(200).json({
      team, available: got.ok !== false, live: metabaseConfig().configured && !demoMode(), demo: demoMode(),
      updatedAt: got.at ? new Date(got.at).toISOString() : null, stale: !!got.stale && got.ok,
      ...shapeEnterpriseCel(got.rows || [], { cel: team.cel }),
    });
  } catch (error) { console.log(error); res.status(500).json({ message: "Internal server error" }); }
};
