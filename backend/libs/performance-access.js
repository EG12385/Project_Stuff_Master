import User from "../models/user.js";
import { isAdminTier } from "./authz.js";

// Who may open a sales rep's page in Performance: the rep themselves, the person they report to (set in Members), and
// admins. The page holds a personal overview of the rep, so nobody else gets it.
const norm = (s) => String(s || "").trim().toLowerCase();
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// The user account that matches a rep's name (reps are matched to accounts by name).
export const findRepUser = (repName) =>
  User.findOne({ name: new RegExp(`^${escapeRe(String(repName).trim())}$`, "i"), status: { $ne: "disabled" } }, "_id name reportsTo profilePicture").lean();

export const isRepSelf = (user, repName) => norm(user?.name) === norm(repName);

// May change the rep's targets: admins and the rep's manager.
export const canManageRep = async (user, repName) => {
  if (isAdminTier(user)) return true;
  const rep = await findRepUser(repName);
  return !!rep?.reportsTo && String(rep.reportsTo) === String(user._id);
};

export const canViewRepPage = async (user, repName) => isRepSelf(user, repName) || (await canManageRep(user, repName));

/* ---------- who belongs to a division, and who may open it ---------- */
// The job titles a member can have (Members). The first three are the "managers": they open every division.
export const TITLES = [
  "Chief Executive Officer", "Managing Director", "Manager", "Client Experience Liaison (CEL)", "Customer Relationship Manager (CRM)",
  "Finance Administrator (FA)", "Support Engineer (SE)", "Field Services (FS)", "Administrator", "Coordinator", "Quality Assurance (QA)",
];
export const SENIOR_TITLES = ["Chief Executive Officer", "Managing Director"];
export const MANAGER_TITLES = [...SENIOR_TITLES, "Manager"];
export const REP_TITLES = ["Customer Relationship Manager (CRM)", "Client Experience Liaison (CEL)"];
export const isSenior = (user) => SENIOR_TITLES.includes(user?.title);
// "Manager" here means a manager or above (CEO, Managing Director, Manager). Admins count separately (isAdminTier).
export const isDivisionManager = (user) => MANAGER_TITLES.includes(user?.title);
// Who may ask for the Operations AI summary: admins, the CEO and Managing Director, and the Operations manager.
export const canWriteOpsSummary = (user) =>
  isAdminTier(user) || isSenior(user) || (user?.title === "Manager" && (user?.departments || []).includes("Operations"));
// Who may export / print a division's reports: admins, the CEO and Managing Director, and a Manager only for their own division
// (the department, and region where the division has one, on their Members profile).
export const canExportDivision = (user, d) =>
  isAdminTier(user) || isSenior(user) || (user?.title === "Manager" && !!d && inDivisionProfile(user, d));

// A person belongs to a division when their profile has its department (and region), or they are one of its named reps.
const inDivisionProfile = (user, d) =>
  !!d.dept && (user?.departments || []).includes(d.dept) && (!d.region || (user?.regions || []).includes(d.region));
export const isMemberOf = (user, d) => inDivisionProfile(user, d) || (d.reps || []).some((n) => isRepSelf(user, n));

// Opening a division (its numbers, the monthly pack, the Onboarding list): admins, the CEO, the Managing Director and every Manager
// (they see all divisions), and the people who belong to that division (their Members profile has its department, and its region
// where the division has one). Nothing else opens a division. The Performance landing page itself, with the high-level numbers,
// is open to everyone. (Estelle, 11 Dec 2026; the old per-division Performance permission fell away.)
export const canOpenDivision = (user, d) => isAdminTier(user) || isDivisionManager(user) || isMemberOf(user, d);

// The sales reps of a division: the ones named in v1 plus anyone whose profile puts them in it as a sales rep.
export const extraRepNames = async (d) => {
  if (!d.dept) return [];
  const q = { status: { $ne: "disabled" }, role: { $in: ["user", "admin", "superadmin"] }, title: { $in: REP_TITLES }, departments: d.dept };
  if (d.region) q.regions = d.region;
  const users = await User.find(q, "name").lean();
  const have = new Set((d.reps || []).map(norm));
  return users.map((u) => u.name).filter((n) => n && !have.has(norm(n)));
};

// A CEL's own portfolio page (Performance → Operations → CEL): the CEL themselves, the person they report to (set in
// Members), and admins. Matched by name, like the sales reps.
export const canViewCel = async (user, celName) => isRepSelf(user, celName) || (await canManageRep(user, celName));

// Which of these CEL names this person may open: everyone for admins, otherwise themselves and the people who report to them.
export const viewableCelNames = async (user, celNames) => {
  if (isAdminTier(user)) return celNames;
  const reports = await User.find({ reportsTo: user._id, status: { $ne: "disabled" } }, "name").lean();
  const ok = new Set([norm(user?.name), ...reports.map((r) => norm(r.name))]);
  return celNames.filter((n) => ok.has(norm(n)));
};
