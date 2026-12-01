import Onboarding from "../models/onboarding.js";
import VettingCase from "../models/vetting-case.js";
import { hasSpecial } from "../libs/special-permissions.js";
import { isAdminTier } from "../libs/authz.js";
import { DIVISIONS } from "../libs/performance-divisions.js";
import { CUSTOMER_TYPE, fullName, stageOf } from "../libs/vetting-stage.js";

// Performance: one page per division. For the sales divisions each sales rep's client list is built from real data:
//   - Onboarding records (clients that have been onboarded: New, Active, Suspended, Inactive), and
//   - Vetting cases (customers on their way in: not submitted, pending, in progress, awaiting information, decided).
// Vetting rows are only shown to vetting officers and admins (everything) or to the rep who created the case (their own).
const norm = (s) => String(s || "").trim().toLowerCase();
const UNASSIGNED = "Unassigned";

const meta = (d) => ({ key: d.key, name: d.name, kind: d.kind, branch: d.branch || "", description: d.description });

const buildSales = async (division, user) => {
  const seeAllVetting = hasSpecial(user, "vetting:manage") || isAdminTier(user);
  const [onboardings, allCases] = await Promise.all([
    Onboarding.find({ branch: division.branch }, "name type status salesRep accountId activeDate").lean(),
    VettingCase.find({ branch: division.branch }, "status subject salesRepName createdBy documents checks submittedAt updatedAt").lean(),
  ]);
  const cases = seeAllVetting ? allCases : allCases.filter((c) => String(c.createdBy) === String(user._id));
  const onboardedNames = new Set(onboardings.map((o) => norm(o.name)));

  // The reps: those named in v1, plus anyone who appears in the data.
  const reps = new Map();
  const rep = (name) => {
    const display = String(name || "").trim() || UNASSIGNED;
    if (!reps.has(norm(display))) reps.set(norm(display), { name: display, clients: [], counts: { active: 0, new: 0, inactive: 0, inVetting: 0, ready: 0, notSubmitted: 0 } });
    return reps.get(norm(display));
  };
  (division.reps || []).forEach(rep);

  for (const o of onboardings) {
    const r = rep(o.salesRep);
    r.clients.push({ kind: "onboarding", id: String(o._id), name: o.name, type: o.type || "Not set", status: o.status, accountId: o.accountId || "" });
    if (o.status === "Active") r.counts.active++;
    else if (o.status === "New") r.counts.new++;
    else r.counts.inactive++;
  }
  for (const c of cases) {
    const stage = stageOf(c);
    // An approved customer that has since been onboarded is shown once, as the Onboarding record.
    if (c.status === "approved" && onboardedNames.has(norm(fullName(c)))) continue;
    const r = rep(c.salesRepName);
    r.clients.push({
      kind: "vetting", id: String(c._id), name: fullName(c), type: CUSTOMER_TYPE[c.customerType || "individual"] || "Individual",
      stage, outcome: c.status === "approved" || c.status === "declined" ? c.status : "", status: c.status,
    });
    if (["pending", "in_progress", "awaiting_info"].includes(stage)) r.counts.inVetting++;
    else if (stage === "not_submitted") r.counts.notSubmitted++;
    else if (c.status === "approved") r.counts.ready++;
  }

  const list = [...reps.values()]
    .map((r) => ({ ...r, total: r.counts.active + r.counts.new + r.counts.inactive }))
    .sort((a, b) => (a.name === UNASSIGNED) - (b.name === UNASSIGNED) || a.name.localeCompare(b.name));
  const totals = list.reduce((t, r) => {
    t.clients += r.total; t.active += r.counts.active; t.new += r.counts.new; t.inVetting += r.counts.inVetting; t.ready += r.counts.ready;
    return t;
  }, { clients: 0, active: 0, new: 0, inVetting: 0, ready: 0 });
  return { totals, reps: list, vettingScope: seeAllVetting ? "all" : "own" };
};

// Landing page: every division, with headline numbers for the sales divisions.
const listDivisions = async (req, res) => {
  try {
    const out = [];
    for (const d of DIVISIONS) {
      const item = meta(d);
      if (d.kind === "sales") item.totals = (await buildSales(d, req.user)).totals;
      out.push(item);
    }
    res.status(200).json({ divisions: out });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const getDivision = async (req, res) => {
  try {
    const d = DIVISIONS.find((x) => x.key === req.params.key);
    if (!d) return res.status(404).json({ message: "Division not found" });
    const body = { division: meta(d) };
    if (d.kind === "sales") Object.assign(body, await buildSales(d, req.user));
    res.status(200).json(body);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export { listDivisions, getDivision };
