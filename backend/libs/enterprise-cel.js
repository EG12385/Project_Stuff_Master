// The Enterprise CEL section: the orders of the "Enterprise Orders" team in Aluxium (question 568, data/metabase/Enterprise - CEL orders.sql).
// This only reshapes what Metabase answered: it groups completed orders into billing periods (the same ones Operations uses) and counts. Nothing personal is carried.
// Billing period: it runs from day 6 of a month (day 4 from November 2026) up to the day before the next one. A completion before that day belongs to the previous month's period.
import { ALUXIUM_LINK_ORIGIN, linkMaker } from "./order-links.js";

const link = linkMaker([], ALUXIUM_LINK_ORIGIN);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const norm = (s) => String(s ?? "").replace(/\s+/g, " ").trim().toLowerCase();
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const iso = (y, m, d) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const startDay = (y, m) => (y * 12 + m <= 2026 * 12 + 9 ? 6 : 4); // up to October 2026: the 6th; from November 2026: the 4th
const shift = (y, m, by) => { const t = y * 12 + m + by; return [Math.floor(t / 12), ((t % 12) + 12) % 12]; };
const dayLabel = (s) => { const [y, m, d] = s.split("-").map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };

// The billing period a day (YYYY-MM-DD) is in: { key: "2026-11", start, end, label }.
export const periodOf = (day) => {
  let [y, m, d] = String(day).slice(0, 10).split("-").map(Number); m -= 1;
  if (d < startDay(y, m)) [y, m] = shift(y, m, -1);
  const [ny, nm] = shift(y, m, 1);
  const start = iso(y, m, startDay(y, m));
  const endDate = new Date(Date.UTC(ny, nm, startDay(ny, nm) - 1)); // the day before the next period starts
  const end = endDate.toISOString().slice(0, 10);
  return { key: `${y}-${String(m + 1).padStart(2, "0")}`, start, end, label: `${dayLabel(start)} – ${dayLabel(end)}` };
};
const today = (now) => new Date(now.getTime() + 2 * 3600 * 1000).toISOString().slice(0, 10); // South African time
const periodBack = (key, by) => { const [y, m] = key.split("-").map(Number); const [ny, nm] = shift(y, m - 1, by); return periodOf(iso(ny, nm, startDay(ny, nm))); };

const flagsOf = (r) => [r.pending_cancel && "Pending cancellation", r.stagnant && "Stagnant", r.on_hold && "On hold", r.high_priority && "High priority", r.target_tbc && "Target TBC"].filter(Boolean);

export const shapeEnterpriseCel = (rows = [], { cel = "", now = new Date() } = {}) => {
  const cur = periodOf(today(now));
  const periods = [0, -1, -2, -3, -4].map((by) => (by ? periodBack(cur.key, by) : cur));
  const orders = rows.map((r) => ({ ...r, url: link(r.order_ref) }));
  const open = orders.filter((r) => r.is_open).sort((a, b) => num(b.days_in_stage) - num(a.days_in_stage));
  const done = orders.filter((r) => r.is_cmp && r.completed_on);
  const inPeriod = (p) => done.filter((r) => r.completed_on >= p.start && r.completed_on <= p.end);
  const counts = periods.map((p) => ({ ...p, completed: inPeriod(p).length, current: p.key === cur.key }));
  const earlier = counts.slice(1);
  const average = earlier.length ? Math.round((10 * earlier.reduce((n, p) => n + p.completed, 0)) / earlier.length) / 10 : 0;
  const owners = {};
  for (const r of orders) owners[r.cel || "Unassigned"] = (owners[r.cel || "Unassigned"] || 0) + 1;
  const mine = cel ? orders.filter((r) => norm(r.cel) === norm(cel)).length : orders.length;
  const pick = (r) => ({ ref: r.order_ref, url: r.url, subject: r.subject, sof: r.sof || "", stage: r.stage, cel: r.cel, annuity: r.annuity_type, received: r.received, daysInStage: num(r.days_in_stage), target: r.target_month || "", completedOn: r.completed_on || "", flags: flagsOf(r) });
  return {
    cel, period: cur, periods: counts,
    tiles: {
      open: open.length, completedThis: counts[0].completed, completedLast: counts[1]?.completed ?? 0, average, 
      attention: open.filter((r) => flagsOf(r).some((f) => f !== "Target TBC")).length, oldestDays: open.length ? Math.round(num(open[0].days_in_stage)) : 0,
      activeTotal: orders.length, ownedByCel: mine,
    },
    owners: Object.entries(owners).map(([name, orders]) => ({ name, orders })).sort((a, b) => b.orders - a.orders),
    open: open.map(pick),
    completed: periods.flatMap((p) => inPeriod(p).sort((a, b) => b.completed_on.localeCompare(a.completed_on)).map((r) => ({ ...pick(r), period: p.key }))),
  };
};
