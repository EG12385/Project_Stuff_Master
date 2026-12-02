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
// A division manager is someone whose Members title is one of these. Admins count too.
export const MANAGER_TITLES = ["Executive", "Regional Head", "Manager"];
export const REP_TITLES = ["Sales Representative", "Account Manager"];
export const isDivisionManager = (user) => MANAGER_TITLES.includes(user?.title);
// Section access "Reporting" (the older "performance" grant counts too): sees every division's figures.
export const hasReporting = (user) => user?.modules?.reporting === true || user?.modules?.performance === true;

// A person belongs to a division when their profile has its department (and region), or they are one of its named reps.
const inDivisionProfile = (user, d) =>
  !!d.dept && (user?.departments || []).includes(d.dept) && (!d.region || (user?.regions || []).includes(d.region));
export const isMemberOf = (user, d) => inDivisionProfile(user, d) || (d.reps || []).some((n) => isRepSelf(user, n));

// Opening a division (its numbers, the monthly pack, the Onboarding list): admins, division managers, people with Reporting
// access or the division's Reporting permission, vetting officers, and the people who belong to that division.
export const canOpenDivision = (user, d) =>
  isAdminTier(user) || isDivisionManager(user) || hasReporting(user) || user?.specialPermissions?.[`performance:${d.key}`] === true
  || user?.specialPermissions?.["vetting:manage"] === true || isMemberOf(user, d);

// The sales reps of a division: the ones named in v1 plus anyone whose profile puts them in it as a sales rep.
export const extraRepNames = async (d) => {
  if (!d.dept) return [];
  const q = { status: { $ne: "disabled" }, role: { $in: ["user", "admin", "superadmin"] }, title: { $in: REP_TITLES }, departments: d.dept };
  if (d.region) q.regions = d.region;
  const users = await User.find(q, "name").lean();
  const have = new Set((d.reps || []).map(norm));
  return users.map((u) => u.name).filter((n) => n && !have.has(norm(n)));
};
