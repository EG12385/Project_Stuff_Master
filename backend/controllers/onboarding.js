import Onboarding from "../models/onboarding.js";
import ActivityLog from "../models/activity.js";
import { isAdminTier } from "../libs/authz.js";
import { recordActivity } from "../libs/index.js";

// Org-level module: any signed-in user may view; only the admin tier
// (superadmin / admin) may create, edit or delete (mirrors v1's admin-only edit).
const getOnboardings = async (req, res) => {
  try {
    const onboardings = await Onboarding.find()
      .populate("createdBy", "name")
      .sort({ createdAt: -1 });
    res.status(200).json({
      onboardings,
      permissions: { canManage: isAdminTier(req.user), canAdd: req.user?.specialPermissions?.["vetting:manage"] === true },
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
      ...req.body,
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
    if (!isAdminTier(req.user)) {
      return res.status(403).json({ message: "Only admins can edit onboardings" });
    }
    const onboarding = await Onboarding.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    );
    if (!onboarding) {
      return res.status(404).json({ message: "Onboarding not found" });
    }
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
  deleteOnboarding,
};
