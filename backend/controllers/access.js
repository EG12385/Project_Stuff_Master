import AccessRequest from "../models/access-request.js";
import User from "../models/user.js";
import { isAdminTier } from "../libs/authz.js";
import { notify } from "../libs/notify.js";
import { BASELINE, DECLINE_REASONS, REQUESTABLE, findRequestable, publicItem } from "../libs/access-catalog.js";

const fail = (res, status, message) => res.status(status).json({ message });
const oops = (res, e) => { console.log(e); res.status(500).json({ message: "Internal server error" }); };
const isSuper = (u) => u?.role === "superadmin";

const apiRequest = (r) => ({
  id: String(r._id), userId: String(r.user), userName: r.userName, key: r.key, label: r.label, kind: r.kind, reason: r.reason, status: r.status,
  createdAt: r.createdAt, decidedByName: r.decidedByName, decidedAt: r.decidedAt,
  declineCode: r.declineCode, declineLabel: r.declineCode ? DECLINE_REASONS[r.declineCode] : "", declineNote: r.declineNote,
});

// "My access" on the profile page: what this person can open and do, what they cannot, and the state of their requests.
export const mine = async (req, res) => {
  try {
    if (req.user.role === "client") return fail(res, 403, "Not available");
    const u = req.user;
    const admin = isAdminTier(u);
    const allowed = [
      ...BASELINE.map((b) => ({ ...b, group: "Sections" })),
      ...(admin ? [{ key: "members", group: "Sections", label: "Members", what: isSuper(u) ? "See and manage every member." : "See every member. Only a Super Admin can change them." }] : []),
      ...REQUESTABLE.filter((r) => r.has(u)).map((r) => ({ ...publicItem(r), what: admin && r.kind === "module" ? "Full access as an admin." : r.what })),
    ];
    const mineReqs = await AccessRequest.find({ user: u._id }).sort({ createdAt: -1 }).lean();
    const latest = (key) => mineReqs.find((r) => r.key === key);
    const notAllowed = [
      ...(!admin ? [{ key: "members", group: "Sections", label: "Members", what: "See and manage every member.", requestable: false, note: "Admins and Super Admins only." }] : []),
      ...REQUESTABLE.filter((r) => !r.has(u)).map((r) => {
        const l = latest(r.key);
        return { ...publicItem(r), requestable: true, request: l && l.status !== "approved" ? apiRequest(l) : null };
      }),
    ];
    res.status(200).json({ allowed, notAllowed, declineReasons: DECLINE_REASONS });
  } catch (e) { oops(res, e); }
};

export const createRequest = async (req, res) => {
  try {
    const u = req.user;
    if (u.role === "client") return fail(res, 403, "Not available");
    const item = findRequestable(req.body.key);
    if (!item) return fail(res, 400, "That cannot be requested");
    if (item.has(u)) return fail(res, 409, "You already have this access");
    if (await AccessRequest.exists({ user: u._id, key: item.key, status: "pending" })) return fail(res, 409, "You have already asked for this. It is waiting for a decision.");
    const r = await AccessRequest.create({ user: u._id, userName: u.name || "", key: item.key, label: item.label, kind: item.kind, reason: String(req.body.reason || "").trim().slice(0, 500) });
    const supers = await User.find({ role: "superadmin", status: { $ne: "disabled" } }, "_id").lean();
    await notify(supers, {
      kind: "access", title: `Access request: ${u.name} asks for ${item.label}`,
      body: r.reason ? `Reason given: ${r.reason}` : "No reason was given.", link: "/members?requests=1", fromName: u.name || "",
    }, { email: true });
    res.status(201).json(apiRequest(r));
  } catch (e) { oops(res, e); }
};

// Super Admin: pending requests, and the most recent decisions.
export const listRequests = async (req, res) => {
  try {
    if (!isSuper(req.user)) return fail(res, 403, "Only a Super Admin can see access requests");
    const [pending, recent] = await Promise.all([
      AccessRequest.find({ status: "pending" }).sort({ createdAt: 1 }).lean(),
      AccessRequest.find({ status: { $ne: "pending" } }).sort({ decidedAt: -1 }).limit(15).lean(),
    ]);
    res.status(200).json({ pending: pending.map(apiRequest), recent: recent.map(apiRequest), declineReasons: DECLINE_REASONS });
  } catch (e) { oops(res, e); }
};

export const pendingCount = async (req, res) => {
  try {
    res.status(200).json({ count: isSuper(req.user) ? await AccessRequest.countDocuments({ status: "pending" }) : 0 });
  } catch (e) { oops(res, e); }
};

// Super Admin approves (the access is switched on for that person) or declines with a reason. The person is told either way.
export const decide = async (req, res) => {
  try {
    if (!isSuper(req.user)) return fail(res, 403, "Only a Super Admin can decide access requests");
    const r = await AccessRequest.findById(req.params.id);
    if (!r) return fail(res, 404, "Request not found");
    if (r.status !== "pending") return fail(res, 409, "This request has already been decided");
    const { decision, declineCode } = req.body;
    const note = String(req.body.note || "").trim().slice(0, 500);
    const item = findRequestable(r.key);
    if (decision === "approved") {
      if (!item) return fail(res, 400, "This access can no longer be granted");
      await User.updateOne({ _id: r.user }, { $set: { [`${item.kind === "module" ? "modules" : "specialPermissions"}.${item.key}`]: true } });
      r.status = "approved";
    } else {
      if (!DECLINE_REASONS[declineCode]) return fail(res, 400, "Choose a reason for declining");
      if (declineCode === "other" && !note) return fail(res, 400, "Write a short note when the reason is Other");
      r.status = "declined"; r.declineCode = declineCode;
    }
    r.declineNote = decision === "declined" ? note : "";
    r.decidedByName = req.user.name || ""; r.decidedAt = new Date();
    await r.save();
    await notify(r.user, {
      kind: "access",
      title: decision === "approved" ? `Access granted: ${r.label}` : `Access request declined: ${r.label}`,
      body: decision === "approved" ? "You now have this access. It shows in your menu and under My access on your profile." : `${DECLINE_REASONS[r.declineCode]}.${r.declineNote ? ` ${r.declineNote}` : ""}`,
      link: "/user/profile#access", fromName: req.user.name || "",
    }, { email: true });
    res.status(200).json(apiRequest(r));
  } catch (e) { oops(res, e); }
};
