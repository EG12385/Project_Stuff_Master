// Billing monitor: each CRM's new MRC month by month, measured against their own 3-month average and their monthly target, by month, quarter and year,
// so a manager can see who is improving and who needs help. Built from two Metabase answers that already feed the Commercial pages:
//   491 new MRC per month per rep (the last 14 months)   444 the rep leaderboard (this month's new and total MRC, and the fixed target Metabase holds)
// plus the monthly targets managers set in SLiM (they replace the fixed one, as on the Commercial pages). Plain rules, no AI.
//
// What counts as "needs attention" (any one of these, for the LAST COMPLETE month):
//   - the month is under 70% of the rep's own average of the 3 months before it,
//   - the month has fallen for the second month in a row,
//   - the month is under 70% of the monthly target.
// A month under target but not under 70% is "watch". The numbers are in THRESHOLDS so they are in one place.
export const THRESHOLDS = { average: 0.7, target: 0.7 };

import { bpName } from "./commercial-clients.js";

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const r2 = (v) => Math.round(v * 100) / 100;
const norm = (s) => String(s ?? "").replace(/\s+/g, " ").trim().toLowerCase();
const pct = (a, b) => (b > 0 ? Math.round((1000 * a) / b) / 10 : null);
const ym = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const sum = (l) => l.reduce((s, x) => s + x, 0);

// The last 14 months, oldest first, ending with the current (unfinished) month.
export const monthKeys = (now = new Date(), count = 14) => Array.from({ length: count }, (_, i) => ym(new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1)));
export const monthLabel = (key) => new Date(`${key}-01T00:00:00`).toLocaleDateString("en-ZA", { month: "short", year: "numeric" });

// One rep. `byMonth` = { "2026-11": 123.4 }, `target` = monthly new MRC target (0 = none).
export const measureRep = ({ byMonth, target = 0, totalMrc = 0, thisMonth = 0 }, now = new Date()) => {
  const keys = monthKeys(now);
  const cur = keys[keys.length - 1];
  const done = keys.slice(0, -1); // complete months only (13)
  const v = (k) => num(byMonth[k]);
  const months = keys.map((k) => ({ month: k, label: monthLabel(k), newMrc: r2(v(k)), partial: k === cur }));
  const last = v(done[done.length - 1]);
  const before3 = done.slice(-4, -1).map(v);
  const avg3 = r2(sum(before3) / 3);
  const q1 = done.slice(-3).map(v), q0 = done.slice(-6, -3).map(v);
  const y1 = done.slice(-12).map(v);
  const reasons = [];
  if (avg3 > 0 && last < THRESHOLDS.average * avg3) reasons.push(`New MRC of R${Math.round(last).toLocaleString("en-ZA")} is ${Math.round((100 * last) / avg3)}% of their 3-month average (R${Math.round(avg3).toLocaleString("en-ZA")})`);
  const m1 = v(done[done.length - 1]), m2 = v(done[done.length - 2]), m3 = v(done[done.length - 3]);
  if (m3 > m2 && m2 > m1) reasons.push("Down for a second month in a row");
  if (target > 0 && last < THRESHOLDS.target * target) reasons.push(`Only ${Math.round((100 * last) / target)}% of the monthly target (R${Math.round(target).toLocaleString("en-ZA")})`);
  const noData = sum(y1) === 0 && thisMonth === 0;
  const belowTarget = target > 0 && last < target;
  const status = noData ? "nodata" : reasons.length ? "attention" : belowTarget ? "watch" : "ok";
  const trend = avg3 > 0 ? (last >= 1.05 * avg3 ? "up" : last <= 0.95 * avg3 ? "down" : "flat") : "flat";
  return {
    months, lastMonth: done[done.length - 1], lastMonthLabel: monthLabel(done[done.length - 1]),
    month: { value: r2(last), average3: avg3, vsAverage: pct(last, avg3), target: r2(target), vsTarget: pct(last, target) },
    quarter: { value: r2(sum(q1)), previous: r2(sum(q0)), change: pct(sum(q1), sum(q0)), target: r2(target * 3), vsTarget: pct(sum(q1), target * 3), label: `${monthLabel(done[done.length - 3])} to ${monthLabel(done[done.length - 1])}` },
    year: { value: r2(sum(y1)), average: r2(sum(y1) / 12), target: r2(target * 12), vsTarget: pct(sum(y1), target * 12), label: `${monthLabel(done[done.length - 12])} to ${monthLabel(done[done.length - 1])}` },
    thisMonth: r2(thisMonth), totalMrc: r2(totalMrc), trend, status, reasons,
  };
};

// Everyone on the commercial divisions. `reps` = [{ name, division, divisionName, branch }], `managers` = Map(lower-case rep name -> { id, name }).
export const buildMonitor = ({ reps, rows444 = [], rows491 = [], targets = {}, managers = new Map(), now = new Date() }) => {
  const lead = new Map(rows444.map((r) => [norm(r.rep), r]));
  const monthly = new Map();
  for (const r of rows491) { const k = norm(r.rep), m = String(r.month_start ?? "").slice(0, 7); if (!monthly.has(k)) monthly.set(k, {}); monthly.get(k)[m] = (monthly.get(k)[m] || 0) + num(r.new_mrc); }
  const list = reps.map((rep) => {
    const k = norm(rep.name), bk = norm(bpName(rep.name)), l = lead.get(bk) || {}, t = targets[`${rep.division}|${k}`];
    // The target set in SLiM replaces the fixed one Metabase holds.
    const target = t && Number.isFinite(Number(t.newMrc)) && Number(t.newMrc) > 0 ? Number(t.newMrc) : num(l.target);
    const mgr = managers.get(k) || null;
    return { rep: rep.name, division: rep.division, divisionName: rep.divisionName, manager: mgr?.name || "", managerId: mgr?.id || "", targetSource: t ? "SLiM" : num(l.target) ? "Metabase" : "none", ...measureRep({ byMonth: monthly.get(bk) || {}, target, totalMrc: num(l.total_mrc), thisMonth: num(l.new_mrc) }, now) };
  });
  const order = { attention: 0, watch: 1, ok: 2, nodata: 3 };
  list.sort((a, b) => order[a.status] - order[b.status] || a.rep.localeCompare(b.rep));
  const count = (s) => list.filter((x) => x.status === s).length;
  return { reps: list, tiles: { reps: list.length, attention: count("attention"), watch: count("watch"), ok: count("ok"), nodata: count("nodata"), noManager: list.filter((x) => x.status === "attention" && !x.managerId).length }, lastMonth: list[0]?.lastMonth || monthKeys(now).slice(-2, -1)[0], lastMonthLabel: list[0]?.lastMonthLabel || "", thresholds: THRESHOLDS };
};
