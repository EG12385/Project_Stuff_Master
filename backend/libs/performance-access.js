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
