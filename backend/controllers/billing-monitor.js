import { loadMonitor, lastRun, monitorConfig, runNotices } from "../libs/billing-monitor-job.js";
import { isAdminTier } from "../libs/authz.js";
import { isDivisionManager } from "../libs/performance-access.js";
import { metabaseConfig } from "../libs/metabase.js";

// The Billing monitor: managers and admins see every CRM's new MRC, measured by month, quarter and year. Only admins can send the notices by hand.
const allowed = (user) => isAdminTier(user) || isDivisionManager(user);

export const getBillingMonitor = async (req, res) => {
  try {
    if (!allowed(req.user)) return res.status(403).json({ message: "The billing monitor is for managers and administrators" });
    const [m, run] = await Promise.all([loadMonitor(), lastRun()]);
    const cfg = monitorConfig();
    res.status(200).json({ ...m, live: metabaseConfig().configured && !m.demo, canSend: isAdminTier(req.user), testMode: !!cfg.testEmail, auto: cfg.auto, runDay: cfg.day, lastRun: run ? { month: run.month, at: run.createdAt, mode: run.mode, test: run.test, flagged: run.flagged, byName: run.byName } : null });
  } catch (error) { console.log(error); res.status(500).json({ message: "Internal server error" }); }
};

export const sendBillingNotices = async (req, res) => {
  try {
    if (!isAdminTier(req.user)) return res.status(403).json({ message: "Only administrators can send the notices" });
    const r = await runNotices({ by: req.user.name || "", mode: "manual" });
    res.status(r.ok ? 200 : 409).json(r);
  } catch (error) { console.log(error); res.status(500).json({ message: "Internal server error" }); }
};
