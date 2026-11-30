import Kpi from "../models/kpi.js";
import ExcoAssignment from "../models/exco-assignment.js";
import { isAdminTier } from "../libs/authz.js";

// A KPI may be edited by an admin or a member assigned to that division.
const canEditDivision = async (user, division) => {
  if (isAdminTier(user)) return true;
  const a = await ExcoAssignment.findOne({ division });
  return !!a?.members?.some((m) => m.toString() === user._id.toString());
};

const getKpis = async (req, res) => {
  try {
    const kpis = await Kpi.find()
      .populate("updatedBy", "name")
      .sort({ division: 1, createdAt: 1 });
    res.status(200).json({ kpis, permissions: { canManage: isAdminTier(req.user) } });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const updateKpi = async (req, res) => {
  try {
    const kpi = await Kpi.findById(req.params.id);
    if (!kpi) return res.status(404).json({ message: "KPI not found" });
    if (!(await canEditDivision(req.user, kpi.division))) {
      return res.status(403).json({ message: "You cannot edit this division's KPIs" });
    }
    for (const f of ["label", "value", "target", "unit", "period", "headline"]) {
      if (req.body[f] !== undefined) kpi[f] = req.body[f];
    }
    kpi.updatedBy = req.user._id;
    await kpi.save();
    res.status(200).json(kpi);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { getKpis, updateKpi };
