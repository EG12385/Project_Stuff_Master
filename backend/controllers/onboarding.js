import Onboarding from "../models/onboarding.js";
import ActivityLog from "../models/activity.js";
import { isAdminTier } from "../libs/authz.js";
import { recordActivity } from "../libs/index.js";

const isOfficer = (u) => u?.specialPermissions?.["vetting:manage"] === true;
const canEditOnb = (u) => isAdminTier(u) || isOfficer(u);
const SECTIONS = ["commission", "rebate", "billing"];
// Fields the app sets itself. They can never come from the request body.
const LOCKED = ["setup", "createdBy", "vettingCaseId", "_id"];
const clean = (b) => { const o = { ...b }; LOCKED.forEach((k) => delete o[k]); return o; };
// True when a submitted section differs from what is stored. Empty, missing and null all count as the same.
const norm = (v) => (v === undefined || v === null || v === "" || v === false ? "" : String(v).trim());
const changed = (next, prev) => Object.keys(next || {}).some((k) => norm(next[k]) !== norm(prev?.[k]));
// What has to be filled in before a section can be confirmed.
const hasContent = (o, s) => {
  if (s === "commission") return Object.values(o.commission?.toObject?.() ?? o.commission ?? {}).some((v) => v !== undefined && v !== null && String(v).trim() !== "");
  if (s === "rebate") return o.rebate?.none === true || typeof o.rebate?.percent === "number" || !!o.rebate?.notes?.trim();
  return o.billing?.standard === true || !!o.billing?.arrangements?.trim();
};

// Org-level module: any signed-in user may view; only the admin tier
// (superadmin / admin) may create, edit or delete (mirrors v1's admin-only edit).
const getOnboardings = async (req, res) => {
  try {
    const onboardings = await Onboarding.find()
      .populate("createdBy", "name")
      .sort({ createdAt: -1 });
    res.status(200).json({
      onboardings,
      permissions: { canManage: canEditOnb(req.user), canAdd: req.user?.specialPermissions?.["vetting:manage"] === true },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// The onboarding change log (who added/updated/removed which client, when).
const getOnboardingActivity = async (req, res) => {
  try {
    const activities = await ActivityLog.find({ resourceType: "Onboarding" })
      .populate("user", "name")
      .sort({ createdAt: -1 })
      .limit(100);
    res.status(200).json({ activities });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const createOnboarding = async (req, res) => {
  try {
    if (req.user?.specialPermissions?.["vetting:manage"] !== true) {
      return res.status(403).json({ message: "Only the vetting officer can add customers to Onboarding" });
    }
    const onboarding = await Onboarding.create({
      ...clean(req.body),
      createdBy: req.user._id,
    });
    await recordActivity(req.user._id, "created_onboarding", "Onboarding", onboarding._id, {
      action: "Added",
      subject: onboarding.name,
      branch: onboarding.branch,
      description: `added ${onboarding.name} on ${onboarding.branch || "—"}`,
    });
    res.status(201).json(onboarding);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const updateOnboarding = async (req, res) => {
  try {
    if (!canEditOnb(req.user)) {
      return res.status(403).json({ message: "Only admins and the vetting officer can edit onboardings" });
    }
    const before = await Onboarding.findById(req.params.id);
    if (!before) {
      return res.status(404).json({ message: "Onboarding not found" });
    }
    const body = clean(req.body);
    const $set = { ...body };
    const $unset = {};
    // A section that was confirmed and then changed has to be confirmed again.
    for (const s of SECTIONS) {
      if (body[s] !== undefined && before.setup?.[s]?.at && changed(body[s], before[s]?.toObject?.() ?? before[s])) $unset[`setup.${s}`] = "";
    }
    const onboarding = await Onboarding.findByIdAndUpdate(
      req.params.id,
      { $set, ...(Object.keys($unset).length ? { $unset } : {}) },
      { new: true, runValidators: true }
    );
    await recordActivity(req.user._id, "updated_onboarding", "Onboarding", onboarding._id, {
      action: "Updated",
      subject: onboarding.name,
      branch: onboarding.branch,
      description: `updated ${onboarding.name} on ${onboarding.branch || "—"}`,
    });
    res.status(200).json(onboarding);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// The vetting officer (or an admin) confirms that commission, rebate or billing has been completed for this customer.
const confirmSection = async (req, res) => {
  try {
    if (!canEditOnb(req.user)) return res.status(403).json({ message: "Only admins and the vetting officer can confirm these sections" });
    const { section, confirmed } = req.body;
    if (!SECTIONS.includes(section)) return res.status(400).json({ message: "Unknown section" });
    const o = await Onboarding.findById(req.params.id);
    if (!o) return res.status(404).json({ message: "Onboarding not found" });
    if (confirmed !== false && !hasContent(o, section)) {
      return res.status(409).json({ message: section === "commission" ? "Fill in the commission schedule first." : section === "rebate" ? "Enter the rebate, or tick No rebate, and save first." : "Describe the billing arrangements, or tick Standard billing, and save first." });
    }
    o.set(`setup.${section}`, confirmed === false ? undefined : { byName: req.user.name || "", at: new Date() });
    await o.save();
    const done = SECTIONS.filter((s) => o.setup?.[s]?.at).length;
    await recordActivity(req.user._id, "updated_onboarding", "Onboarding", o._id, {
      action: "Updated", subject: o.name, branch: o.branch,
      description: confirmed === false ? `reopened the ${section} section for ${o.name}` : done === SECTIONS.length ? `completed the onboarding setup for ${o.name}` : `confirmed ${section} for ${o.name} (${done} of ${SECTIONS.length})`,
    });
    res.status(200).json(o);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const deleteOnboarding = async (req, res) => {
  try {
    if (!isAdminTier(req.user)) {
      return res.status(403).json({ message: "Only admins can delete onboardings" });
    }
    const onboarding = await Onboarding.findByIdAndDelete(req.params.id);
    if (!onboarding) {
      return res.status(404).json({ message: "Onboarding not found" });
    }
    await recordActivity(req.user._id, "deleted_onboarding", "Onboarding", onboarding._id, {
      action: "Removed",
      subject: onboarding.name,
      branch: onboarding.branch,
      description: `removed ${onboarding.name} from ${onboarding.branch || "—"}`,
    });
    res.status(200).json({ message: "Onboarding deleted" });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export {
  getOnboardings,
  getOnboardingActivity,
  createOnboarding,
  updateOnboarding,
  confirmSection,
  deleteOnboarding,
};
