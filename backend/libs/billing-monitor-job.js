// The billing monitor's data and its monthly notices.
//   loadMonitor(): builds the monitor from Metabase (444, 491), the targets set in SLiM and the managers set in Members.
//   runNotices():  for every CRM that needs attention: a notice (bell) and an email to their MANAGER (Members > reports to), and a short notice
//                  to the CRM that their report went to management. Only the CRM's own manager is told, nobody else.
//   startBillingMonitor(): checks once a day and runs the notices once a month, on or after BILLING_MONITOR_DAY (default 5, after billing has closed),
//                  only when BILLING_MONITOR_AUTO=true. Off by default.
// TEST MODE: while BILLING_MONITOR_TEST_EMAIL is set in backend/.env, every notice and email goes to that one person (marked TEST) instead of the managers.
// Nothing is ever sent while the app is on example data (METABASE_DEMO_FILE).
import BillingMonitorRun from "../models/billing-monitor-run.js";
import PerformanceTarget from "../models/performance-target.js";
import User from "../models/user.js";
import { DIVISIONS } from "./performance-divisions.js";
import { isCommercialKey } from "./commercial.js";
import { extraRepNames } from "./performance-access.js";
import { demoMode, getCards } from "./metabase.js";
import { buildMonitor, monthKeys } from "./billing-monitor.js";
import { notify } from "./notify.js";

const norm = (s) => String(s ?? "").replace(/\s+/g, " ").trim().toLowerCase();
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const monitorConfig = () => ({ testEmail: (process.env.BILLING_MONITOR_TEST_EMAIL || "").trim(), auto: process.env.BILLING_MONITOR_AUTO === "true", day: Math.min(28, Math.max(1, Number(process.env.BILLING_MONITOR_DAY) || 5)) });

export const loadMonitor = async (now = new Date()) => {
  const divisions = DIVISIONS.filter((d) => isCommercialKey(d.key));
  // The CRMs named for the division plus anyone set up in Members as a sales rep there (Enterprise has no fixed list, so it is built from Members only).
  const names = await Promise.all(divisions.map(async (d) => [...(d.reps || []), ...(await extraRepNames(d).catch(() => []))]));
  const reps = divisions.flatMap((d, i) => names[i].map((name) => ({ name, division: d.key, divisionName: d.name, branch: d.branch })));
  const got = await getCards([444, 491]);
  const t = await PerformanceTarget.find({ division: { $in: divisions.map((d) => d.key) } }).lean();
  const targets = Object.fromEntries(t.map((x) => [`${x.division}|${norm(x.rep)}`, { newMrc: x.newMrc }]));
  // The manager of a rep is whoever Members says the rep reports to (the rep's account is found by name).
  const users = await User.find({ $or: reps.map((r) => ({ name: new RegExp(`^${escapeRe(r.name)}$`, "i") })), status: { $ne: "disabled" } }, "name reportsTo").populate("reportsTo", "name").lean();
  const managers = new Map(users.filter((u) => u.reportsTo).map((u) => [norm(u.name), { id: String(u.reportsTo._id), name: u.reportsTo.name }]));
  const missing = [444, 491].filter((id) => got[id]?.ok === false).length;
  const data = buildMonitor({ reps, rows444: got[444]?.rows || [], rows491: got[491]?.rows || [], targets, managers, now });
  return { ...data, missing, demo: demoMode() };
};

export const lastRun = () => BillingMonitorRun.findOne().sort({ createdAt: -1 }).lean();

// Sends this month's notices. Returns { sent, flagged, test, skipped }.
export const runNotices = async ({ by = "", mode = "manual", now = new Date() } = {}) => {
  if (demoMode()) return { ok: false, message: "SLiM is on example data, so nothing is sent." };
  const cfg = monitorConfig();
  const m = await loadMonitor(now);
  if (m.missing) return { ok: false, message: "The figures could not be loaded from Metabase, so nothing was sent." };
  const flagged = m.reps.filter((r) => r.status === "attention");
  const tester = cfg.testEmail ? await User.findOne({ email: new RegExp(`^${escapeRe(cfg.testEmail)}$`, "i") }, "_id name").lean() : null;
  if (cfg.testEmail && !tester) return { ok: false, message: "The test address in BILLING_MONITOR_TEST_EMAIL is not a SLiM user, so nothing was sent." };
  const notified = [];
  for (const r of flagged) {
    const reasons = r.reasons.map((x) => `• ${x}`).join("\n");
    const title = `${cfg.testEmail ? "TEST: " : ""}Billing monitor: ${r.rep} needs attention (${r.lastMonthLabel})`;
    const body = `${r.rep} (${r.divisionName}) reported new MRC of R${Math.round(r.month.value).toLocaleString("en-ZA")} for ${r.lastMonthLabel}.\n${reasons}\n\nOpen the Billing monitor in SLiM to see the last 14 months, the quarter and the year.${cfg.testEmail ? `\n\n(Test: this would have gone to ${r.manager || "nobody, no manager is set in Members"}.)` : ""}`;
    const to = tester ? tester._id : r.managerId;
    if (to) await notify([to], { kind: "reminder", title, body, link: "/performance/billing-monitor", fromName: "Billing monitor" }, { email: true });
    notified.push({ rep: r.rep, manager: r.manager, sentTo: tester ? `${tester.name} (test)` : r.manager || "no manager set", reasons: r.reasons });
    // The CRM is told their report went to management (a notice only, no email). In test mode only the test person sees notices.
    const crm = tester ? null : await User.findOne({ name: new RegExp(`^${escapeRe(r.rep)}$`, "i"), status: { $ne: "disabled" } }, "_id").lean();
    if (crm && r.managerId) await notify([crm._id], { kind: "reminder", title: `Your billing report for ${r.lastMonthLabel} was sent to management`, body: "Your monthly new MRC is being looked at by your manager. This is to keep you in the loop, not a warning.", fromName: "Billing monitor" });
  }
  await BillingMonitorRun.create({ month: m.lastMonth, mode, test: !!cfg.testEmail, byName: by, flagged: flagged.length, notified });
  return { ok: true, month: m.lastMonthLabel, flagged: flagged.length, test: !!cfg.testEmail, notified };
};

// Once a month, automatically, when BILLING_MONITOR_AUTO=true.
export const startBillingMonitor = () => {
  const tick = async () => {
    try {
      const cfg = monitorConfig();
      const now = new Date();
      if (!cfg.auto || demoMode() || now.getDate() < cfg.day) return;
      const month = monthKeys(now).slice(-2, -1)[0];
      if (await BillingMonitorRun.exists({ month, mode: "auto" })) return;
      const r = await runNotices({ by: "Automatic monthly run", mode: "auto", now });
      console.log("Billing monitor:", r.ok ? `${r.flagged} flagged for ${r.month}${r.test ? " (test mode)" : ""}` : r.message);
    } catch (e) { console.log("Billing monitor run failed", e); }
  };
  setTimeout(tick, 60_000).unref?.();
  const t = setInterval(tick, 6 * 60 * 60 * 1000); t.unref?.();
  return t;
};
