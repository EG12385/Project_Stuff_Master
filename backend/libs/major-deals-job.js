// Tells the rep's manager when a major deal (libs/major-deals.js) is signed. Checks Metabase every 30 minutes (only when MAJOR_DEALS_AUTO=true), takes the SOFs
// signed in the last 14 days (question MAJOR_DEALS_ID) and tells each one once. The first run only records what is already there, so nobody is told about old SOFs.
// TEST MODE: while BILLING_MONITOR_TEST_EMAIL is set, notices and emails go to that one person (marked TEST), as for the billing monitor.
// Nothing is ever sent while SLiM is on example data (METABASE_DEMO_FILE).
import MajorDealNotice from "../models/major-deal-notice.js";
import User from "../models/user.js";
import { DIVISIONS } from "./performance-divisions.js";
import { MAJOR_DEALS_ID, demoMode, getCard } from "./metabase.js";
import { dealText, majorDeals } from "./major-deals.js";
import { notify } from "./notify.js";

const norm = (s) => String(s ?? "").replace(/\s+/g, " ").trim().toLowerCase();
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// dry = true only lists what would be sent (nothing recorded, nobody told).
export const checkMajorDeals = async ({ dry = false } = {}) => {
  if (demoMode()) return { ok: false, message: "SLiM is on example data, so nothing is sent." };
  const card = await getCard(MAJOR_DEALS_ID);
  if (!card.ok) return { ok: false, message: "The signed SOFs could not be loaded from Metabase." };
  const deals = majorDeals(card.rows);
  const seen = new Set((await MajorDealNotice.find({ sof: { $in: deals.map((d) => d.sof) } }, "sof").lean()).map((x) => x.sof));
  const first = !(await MajorDealNotice.exists({}));
  const fresh = deals.filter((d) => !seen.has(d.sof));
  if (dry) return { ok: true, baseline: first, deals: deals.length, wouldTell: first ? [] : fresh };
  if (first) { if (fresh.length) await MajorDealNotice.insertMany(fresh.map((d) => ({ sof: d.sof, account: d.account, company: d.company, rep: d.rep, mrc: d.mrc, nrc: d.nrc, contract: d.contract, criteria: d.criteria, baseline: true }))); return { ok: true, baseline: true, recorded: fresh.length, told: 0 }; }
  const testEmail = (process.env.BILLING_MONITOR_TEST_EMAIL || "").trim();
  const tester = testEmail ? await User.findOne({ email: new RegExp(`^${escapeRe(testEmail)}$`, "i") }, "_id name").lean() : null;
  if (testEmail && !tester) return { ok: false, message: "The test address in BILLING_MONITOR_TEST_EMAIL is not a SLiM user, so nothing was sent." };
  let told = 0;
  for (const d of fresh) {
    const rep = await User.findOne({ name: new RegExp(`^${escapeRe(d.rep)}$`, "i"), status: { $ne: "disabled" } }, "reportsTo name").populate("reportsTo", "name").lean();
    const manager = rep?.reportsTo || null;
    const division = DIVISIONS.find((x) => x.kind === "sales" && x.reps?.some((n) => norm(n) === norm(d.rep)));
    const to = tester ? tester._id : manager?._id;
    if (to) {
      await notify([to], { kind: "update", title: `${testEmail ? "TEST: " : ""}Major deal signed: ${d.company || d.account}`, body: `${dealText(d)}${testEmail ? `\n\n(Test: this would have gone to ${manager?.name || "nobody, no manager is set in Members"}.)` : ""}`, link: division && d.account ? `/performance/${division.key}/client/${encodeURIComponent(d.account)}` : "/performance", fromName: "Major deals" }, { email: true });
      told++;
    }
    await MajorDealNotice.create({ sof: d.sof, account: d.account, company: d.company, rep: d.rep, mrc: d.mrc, nrc: d.nrc, contract: d.contract, criteria: d.criteria, sentTo: tester ? `${tester.name} (test)` : manager?.name || "no manager set" });
  }
  return { ok: true, baseline: false, told, found: fresh.length };
};

export const startMajorDeals = () => {
  const tick = async () => {
    try {
      if (process.env.MAJOR_DEALS_AUTO !== "true" || demoMode()) return;
      const r = await checkMajorDeals();
      if (r.ok && (r.told || r.recorded)) console.log("Major deals:", r.baseline ? `recorded ${r.recorded} existing SOFs` : `told about ${r.told}`);
    } catch (e) { console.log("Major deals check failed", e); }
  };
  setTimeout(tick, 90_000).unref?.();
  const t = setInterval(tick, 30 * 60 * 1000); t.unref?.();
  return t;
};
