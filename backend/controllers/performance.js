import Onboarding from "../models/onboarding.js";
import VettingCase from "../models/vetting-case.js";
import DivisionReport from "../models/division-report.js";
import PerformanceTarget from "../models/performance-target.js";
import PerformanceRepProfile from "../models/performance-rep-profile.js";
import { hasSpecial } from "../libs/special-permissions.js";
import { isAdminTier } from "../libs/authz.js";
import { recordActivity } from "../libs/index.js";
import { DIVISIONS } from "../libs/performance-divisions.js";
import { getCard, getCards } from "../libs/metabase.js";
import { SUPPORT_PAGES } from "../libs/support.js";
import { LIVE_BRANCH, bpName, liveClientRows, liveSofRows, liveTotals } from "../libs/commercial-clients.js";
import { unitKey } from "../libs/operations.js";
import { canManageRep, canOpenDivision, canViewRepPage, extraRepNames, findRepUser, isRepSelf } from "../libs/performance-access.js";
import User from "../models/user.js";
import { canCancel, canTransfer } from "./vetting.js";
import { CUSTOMER_TYPE, DIVISION, fullName, outstandingOf, stageOf } from "../libs/vetting-stage.js";

// Performance: one page per division. For the sales divisions each sales rep's client list is built from real data:
//   - the monthly performance pack (the imported Excel workbook): clients from billing, Active or Stopped,
//   - Onboarding records (clients that have been onboarded: New, Active, Suspended, Inactive), and
//   - Vetting cases (customers on their way in: not submitted, pending, in progress, awaiting information, decided).
// Vetting rows are only shown to vetting officers and admins (everything) or to the rep who created the case (their own).
// The pack's figures (MRC, gross profit, targets) and billing clients are shown to people who may view the pack, and a
// rep always sees their own billing clients. Who may import a pack: admins, or Special Permission "performance:<division>".
const norm = (s) => String(s || "").trim().toLowerCase();
const UNASSIGNED = "Unassigned";

const canEditPack = (user, d) => !!d.pack && hasSpecial(user, `performance:${d.key}`);
// Everyone who may open the division sees its monthly pack; only the importers (and admins) may import it.
const canViewPack = (user, d) => !!d.pack && (canEditPack(user, d) || canOpenDivision(user, d));

const meta = (d, repNames = d.reps || [], canOpen = true) => ({ key: d.key, name: d.name, kind: d.kind, branch: d.branch || "", description: d.description, pack: !!d.pack, canOpen, ...(d.kind === "sales" ? { repNames } : {}), ...(d.pack ? { packReps: d.reps } : {}) });

const SERVICE_LABELS = ["Connectivity", "Voice", "Cloud", "Software", "Hardware", "Support"];

// asRep: build the list for one rep's own page. Access to that page was already checked, so that rep's vetting rows and
// billing clients are included whatever the viewer's own pack or vetting rights are.
const buildSales = async (division, user, asRep) => {
  const forRep = (name) => !!asRep && norm(name) === norm(asRep);
  const seeAllVetting = user?.specialPermissions?.["vetting:manage"] === true; // officers only (admins are not officers)
  const viewPack = canViewPack(user, division);
  const [onboardings, allCases, latest] = await Promise.all([
    Onboarding.find({ branch: division.branch }, "name type status salesRep accountId activeDate").lean(),
    VettingCase.find({ branch: division.branch, status: { $ne: "cancelled" } }, "status subject salesRepName createdBy documents checks submittedAt updatedAt").lean(),
    division.pack ? DivisionReport.findOne({ division: division.key }, "report.clients report.period").sort({ updatedAt: -1 }).lean() : null,
  ]);
  const cases = seeAllVetting ? allCases : allCases.filter((c) => String(c.createdBy) === String(user._id) || forRep(c.salesRepName));
  // The commercial divisions read their clients from live billing, the same for everyone (libs/commercial-clients.js); the Excel pack is only the fallback.
  const live = LIVE_BRANCH[division.key] ? await liveTotals(division.key).catch(() => null) : null;
  const liveRows = live && asRep ? await liveClientRows(asRep).catch(() => null) : null;

  // The reps: those named in v1, plus anyone who appears in the data.
  const reps = new Map();
  const rep = (name) => {
    const display = String(name || "").trim() || UNASSIGNED;
    if (!reps.has(norm(display))) reps.set(norm(display), { name: display, clients: [], counts: { active: 0, new: 0, inactive: 0, inVetting: 0, ready: 0, notSubmitted: 0, newClients: 0 } });
    return reps.get(norm(display));
  };
  [...(division.reps || []), ...(await extraRepNames(division))].forEach(rep);

  // Billing clients from the latest pack. A rep always sees their own; others need permission to view the pack.
  const packSeen = new Set();
  if (live) {
    // Counts per rep from billing; a rep's own page also gets the client rows. A BP name is shown under SLiM's spelling of the same rep.
    for (const l of live.byRep.values()) {
      const slimName = asRep && norm(bpName(asRep)) === norm(l.name) ? asRep : (division.reps || []).find((n) => norm(bpName(n)) === norm(l.name)) || l.name;
      const r = rep(slimName);
      if (!(forRep(slimName) && liveRows)) { r.counts.active += l.active; r.counts.inactive += l.clients - l.active; }
    }
    if (asRep && liveRows) {
      const r = rep(asRep);
      for (const row of liveRows) {
        r.clients.push(row); packSeen.add(norm(row.name)); packSeen.add(norm(row.name.replace(/^[A-Za-z0-9]+\s*-\s*/, "")));
        if (row.status === "Active") r.counts.active++; else r.counts.inactive++;
      }
    }
  }
  for (const [i, c] of (live ? [] : (latest?.report?.clients ?? [])).entries()) {
    if (!viewPack && norm(c.rep) !== norm(user.name) && !forRep(c.rep)) continue;
    const r = rep(c.rep);
    packSeen.add(norm(c.name));
    r.clients.push({
      kind: "billing", id: `b${i}`, name: c.name, type: c.type || "Direct", status: c.active ? "Active" : "Stopped",
      partner: c.partner || "", lastOrder: c.lastOrder || "", stoppedDate: c.stoppedDate || "", services: (c.svc || []).map((on, n) => (on ? SERVICE_LABELS[n] : null)).filter(Boolean),
    });
    if (c.active) r.counts.active++; else r.counts.inactive++;
  }

  const onboardedNames = new Set(onboardings.map((o) => norm(o.name)));
  for (const o of onboardings) {
    if (packSeen.has(norm(o.name))) continue; // already shown from billing
    if (live && !(asRep && liveRows) && o.status !== "New") continue; // live billing already counts the clients that are Active
    const r = rep(o.salesRep);
    r.clients.push({ kind: "onboarding", id: String(o._id), name: o.name, type: o.type || "Not set", status: o.status, accountId: o.accountId || "" });
    if (o.status === "Active") r.counts.active++;
    else if (o.status === "New") r.counts.new++;
    else r.counts.inactive++;
  }
  // On a rep's own page each of their vetting rows says whether the viewer may cancel it (the rep, its creator or an admin)
  // or transfer it to another rep or division (the rep's manager or an admin).
  const actions = new Map();
  if (asRep) {
    for (const c of cases) {
      if (forRep(c.salesRepName)) actions.set(String(c._id), { canCancel: canCancel(user, c), canTransfer: await canTransfer(user, c) });
    }
  }
  for (const c of cases) {
    const stage = stageOf(c);
    // An approved customer that has since been onboarded is shown once, as the Onboarding record.
    if (c.status === "approved" && (onboardedNames.has(norm(fullName(c))) || packSeen.has(norm(fullName(c))))) continue;
    const r = rep(c.salesRepName);
    r.clients.push({
      kind: "vetting", id: String(c._id), name: fullName(c), type: CUSTOMER_TYPE[c.customerType || "individual"] || "Individual",
      stage, outcome: c.status === "approved" || c.status === "declined" ? c.status : "", status: c.status,
      canCancel: actions.get(String(c._id))?.canCancel ?? false, canTransfer: actions.get(String(c._id))?.canTransfer ?? false,
    });
    if (["pending", "in_progress", "director", "awaiting_info"].includes(stage)) r.counts.inVetting++;
    else if (stage === "not_submitted") r.counts.notSubmitted++;
    else if (c.status === "approved") r.counts.ready++;
  }

  // New clients on their way in, counted division-wide whatever this viewer may open (the Onboarding section shows the same
  // people to everyone): drafts, in vetting, needs information, and approved but not yet in Onboarding.
  const newClients = { total: 0, draft: 0, vetting: 0, info: 0, approved: 0 };
  const NEW_KEY = { draft: "draft", in_vetting: "vetting", more_info: "info", approved: "approved" };
  for (const c of allCases) {
    const key = NEW_KEY[c.status];
    if (!key || (c.status === "approved" && onboardedNames.has(norm(fullName(c))))) continue;
    newClients.total++; newClients[key]++;
    rep(c.salesRepName).counts.newClients++;
  }

  const list = [...reps.values()]
    .map((r) => ({ ...r, total: r.counts.active + r.counts.new + r.counts.inactive }))
    .sort((a, b) => (a.name === UNASSIGNED) - (b.name === UNASSIGNED) || a.name.localeCompare(b.name));
  const totals = list.reduce((t, r) => {
    t.clients += r.total; t.active += r.counts.active; t.new += r.counts.new; t.inVetting += r.counts.inVetting; t.ready += r.counts.ready;
    return t;
  }, { clients: 0, active: 0, new: 0, inVetting: 0, ready: 0 });
  totals.newClients = newClients;
  // Branch totals straight from billing: the same for everyone (a customer linked to two reps counts once). New = onboarding records still marked New.
  if (live) { totals.clients = live.branch.clients + totals.new; totals.active = live.branch.active; }
  return { totals, reps: list, vettingScope: seeAllVetting ? "all" : "own" };
};

// name -> profile picture, for the reps who have an account with a picture. One query for the whole division.
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const repPhotos = async (names) => {
  const real = names.filter((n) => n && n !== UNASSIGNED);
  if (!real.length) return {};
  const users = await User.find(
    { $or: real.map((n) => ({ name: new RegExp(`^${escapeRe(n.trim())}$`, "i") })), profilePicture: { $nin: ["", null] }, status: { $ne: "disabled" } },
    "name profilePicture"
  ).lean();
  const out = {};
  for (const n of real) {
    const u = users.find((x) => norm(x.name) === norm(n));
    if (u?.profilePicture) out[n] = u.profilePicture;
  }
  return out;
};

const fail = (res, status, message, extra = {}) => res.status(status).json({ message, ...extra });
const oops = (res, error) => { console.log(error); res.status(500).json({ message: "Internal server error" }); };

// The three numbers on the Finance card, the same ones the Finance page opens with: orders to be billed, those waiting over 10 days (highlighted) and AB removals outstanding.
const financeHeadline = async () => {
  try {
    const [kpi, ab] = await Promise.all([getCard(427), getCard(440)]);
    const all = (kpi?.rows || []).find((r) => ["all units", "all"].includes(String(r.unit || "").trim().toLowerCase()));
    if (!all) return null;
    const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
    return [
      { label: "To be billed", value: n(all.to_be_billed) },
      { label: "Over 10 days", value: n(all.to_bill_over_10_days), highlight: true },
      { label: "AB removals", value: ab?.ok ? (ab.rows || []).length : 0 },
    ];
  } catch { return null; }
};

// The three numbers on the Operations card (counts only, from the live Operations figures; empty when Metabase has no answer).
const operationsHeadline = async () => {
  try {
    const card = await getCard(414);
    const all = (card?.rows || []).find((r) => unitKey(r.unit) === "all");
    if (!all) return null;
    const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
    return [
      { label: "Received today", value: n(all.received_today) },
      { label: "Ready for billing", value: n(all.ready_billing) },
      { label: "Delayed", value: n(all.delayed), highlight: true },
    ];
  } catch { return null; }
};

// The three numbers on the Channel Support and Direct Support cards, the same ones the pages open with: open tickets, tickets resolved today and tickets out of SLA now (highlighted).
const supportHeadline = async (key) => {
  try {
    const division = SUPPORT_PAGES[key]?.division;
    const data = await getCards([556, 558]);
    const open = (data?.[556]?.rows || []).filter((r) => r.division === division);
    const today = (data?.[558]?.rows || []).find((r) => r.division === division && r.period === "today");
    if (!open.length && !today) return null;
    const out = open.filter((r) => r.sla_response_state === "out_sla" || r.sla_resolve_state === "out_sla").length;
    return [
      { label: "Open tickets", value: open.length },
      { label: "Resolved today", value: Number(today?.tickets_resolved) || 0 },
      { label: "Out of SLA", value: out, highlight: true },
    ];
  } catch { return null; }
};

// Landing page: every division, with headline numbers for the sales divisions and Operations.
const listDivisions = async (req, res) => {
  try {
    const out = [];
    for (const d of DIVISIONS) {
      const open = canOpenDivision(req.user, d);
      const item = meta(d, open ? d.reps : [], open);
      // Everyone sees the high-level numbers on the landing page; only the people who may open the division get past the card.
      if (d.kind === "sales") item.totals = (await buildSales(d, req.user)).totals;
      if (d.key === "operations") item.headline = await operationsHeadline();
      if (d.key === "finance") item.headline = await financeHeadline();
      if (SUPPORT_PAGES[d.key]) item.headline = await supportHeadline(d.key);
      out.push(item);
    }
    res.status(200).json({ divisions: out });
  } catch (error) { oops(res, error); }
};

const getDivision = async (req, res) => {
  try {
    const d = DIVISIONS.find((x) => x.key === req.params.key);
    if (!d) return fail(res, 404, "Division not found");
    if (!canOpenDivision(req.user, d)) return fail(res, 403, "You do not have access to this division");
    const body = { division: meta(d) };
    if (d.kind === "sales") {
      Object.assign(body, await buildSales(d, req.user), { pack: d.pack ? { canView: canViewPack(req.user, d), canEdit: canEditPack(req.user, d) } : null });
      body.division.repNames = body.reps.map((r) => r.name).filter((n) => n !== UNASSIGNED);
      const profiles = await PerformanceRepProfile.find({}, "rep avatar").lean();
      body.avatars = Object.fromEntries(profiles.filter((x) => x.avatar).map((x) => [x.rep, x.avatar]));
      // A rep's real profile picture (from their SLiM account, matched by name) is shown in place of the cartoon.
      body.photos = await repPhotos(body.reps.map((r) => r.name));
      // Monthly targets set in SLiM (they replace the target in the Excel workbook). Shown with the pack's figures.
      if (d.pack && canViewPack(req.user, d)) {
        const t = await PerformanceTarget.find({ division: d.key }).lean();
        body.targets = Object.fromEntries(t.map((x) => [x.rep, { newMrc: x.newMrc, nrcGp: x.nrcGp }]));
      }
    }
    res.status(200).json(body);
  } catch (error) { oops(res, error); }
};

// The Onboarding section on a division page. Everyone who belongs to the division (and managers/admins) sees every new client of the division
// and where it is (Draft, Vetting in progress, Needs information, Approved, in Onboarding, recently Active), so two
// people never approach the same client, and so it is transparent. It is read-only: a client is worked on from the sales
// rep's own page. Only the stage, the sales rep, when it last changed and what is outstanding are shown: no ID numbers,
// documents or credit check results. Active = went Active in the last 90 days; older clients stay in the rep's customer list.
const RECENT_DAYS = 90;
const canSeeOnboarding = (user, d) => canOpenDivision(user, d);

const getDivisionOnboarding = async (req, res) => {
  try {
    const d = DIVISIONS.find((x) => x.key === req.params.key);
    if (!d || d.kind !== "sales") return fail(res, 404, "Division not found");
    if (!canSeeOnboarding(req.user, d)) return fail(res, 403, "The onboarding list is for the people who belong to this division");
    const since = new Date(Date.now() - RECENT_DAYS * 86400000);
    const [cases, records] = await Promise.all([
      VettingCase.find({ branch: d.branch, status: { $nin: ["declined", "cancelled"] } }).sort({ updatedAt: -1 }).limit(300),
      Onboarding.find({ branch: d.branch, status: { $in: ["New", "Active"] } }, "name type status salesRep activeDate mra nrc nda updatedAt createdAt").sort({ updatedAt: -1 }).lean(),
    ]);
    const onboardedNames = new Set((await Onboarding.find({ branch: d.branch }, "name").lean()).map((o) => norm(o.name)));
    const seeRep = new Map(); // may the viewer open this rep's page?
    const repLink = async (name) => {
      if (!name) return null;
      if (!seeRep.has(norm(name))) seeRep.set(norm(name), await canViewRepPage(req.user, name));
      return seeRep.get(norm(name)) ? `/performance/${d.key}/rep/${encodeURIComponent(name)}` : null;
    };
    const STAGE = { draft: "draft", in_vetting: "vetting", more_info: "info", approved: "approved" };
    const items = [];
    for (const c of cases) {
      if (c.status === "approved" && onboardedNames.has(norm(fullName(c)))) continue; // shown as the Onboarding record instead
      items.push({
        key: `v${c._id}`, kind: "vetting", name: fullName(c), stage: STAGE[c.status], salesRepName: c.salesRepName || "",
        updatedAt: c.updatedAt, outstanding: outstandingOf(c), repLink: await repLink(c.salesRepName),
      });
    }
    for (const o of records) {
      const recent = o.status === "New" || new Date(o.activeDate || o.updatedAt || o.createdAt) >= since;
      if (!recent) continue;
      const pending = [["MRA", o.mra], ["NRC", o.nrc], ["NDA", o.nda]].filter(([, v]) => v === "Pending").map(([k]) => k);
      items.push({
        key: `o${o._id}`, kind: "onboarding", name: o.name, stage: o.status === "Active" ? "active" : "onboarding", salesRepName: o.salesRep || "",
        updatedAt: o.updatedAt, outstanding: o.status === "New" ? (pending.length ? [`Signed documents to confirm: ${pending.join(", ")}`] : ["Onboarding in progress"]) : [], repLink: await repLink(o.salesRep),
      });
    }
    items.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    const totals = Object.fromEntries(["draft", "vetting", "info", "approved", "onboarding", "active"].map((s) => [s, items.filter((i) => i.stage === s).length]));
    res.status(200).json({ items, totals, activeDays: RECENT_DAYS });
  } catch (error) { oops(res, error); }
};

/* ---------- the monthly performance pack (imported Excel workbook) ---------- */
const packDivision = (req, res) => {
  const d = DIVISIONS.find((x) => x.key === req.params.key);
  if (!d) { fail(res, 404, "Division not found"); return null; }
  if (!d.pack) { fail(res, 404, "This division has no monthly pack yet"); return null; }
  return d;
};

// The imported periods, newest import first. People who may not view the pack get an empty list.
const listReports = async (req, res) => {
  try {
    const d = packDivision(req, res); if (!d) return;
    const view = canViewPack(req.user, d);
    const rows = view ? await DivisionReport.find({ division: d.key }, "period importedByName updatedAt sourceFile").sort({ updatedAt: -1 }).lean() : [];
    res.status(200).json({
      canView: view, canEdit: canEditPack(req.user, d),
      periods: rows.map((r) => ({ id: r._id, period: r.period, importedAt: r.updatedAt, importedByName: r.importedByName, sourceFile: r.sourceFile })),
    });
  } catch (error) { oops(res, error); }
};

const getReport = async (req, res) => {
  try {
    const d = packDivision(req, res); if (!d) return;
    if (!canViewPack(req.user, d)) return fail(res, 403, "You do not have access to this division's monthly pack");
    const row = req.params.id === "latest"
      ? await DivisionReport.findOne({ division: d.key }).sort({ updatedAt: -1 }).lean()
      : await DivisionReport.findOne({ _id: req.params.id, division: d.key }).lean();
    if (!row) return fail(res, 404, "No report found");
    res.status(200).json({ id: row._id, period: row.period, importedAt: row.updatedAt, importedByName: row.importedByName, sourceFile: row.sourceFile, report: row.report });
  } catch (error) { oops(res, error); }
};

// Import (or replace) the report for a period.
const saveReport = async (req, res) => {
  try {
    const d = packDivision(req, res); if (!d) return;
    if (!canEditPack(req.user, d)) return fail(res, 403, "You do not have permission to import this division's monthly pack");
    const { report, sourceFile = "" } = req.body;
    const existed = !!(await DivisionReport.exists({ division: d.key, period: report.period }));
    const row = await DivisionReport.findOneAndUpdate(
      { division: d.key, period: report.period },
      { $set: { report, sourceFile, importedBy: req.user._id, importedByName: req.user.name || "" } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    await recordActivity(req.user._id, "imported_performance", "Performance", row._id, {
      action: existed ? "Replaced" : "Imported", subject: `${d.name} ${report.period}`, description: `${existed ? "replaced" : "imported"} the ${d.name} monthly pack for ${report.period}`,
    });
    res.status(existed ? 200 : 201).json({ id: row._id, period: row.period, replaced: existed });
  } catch (error) { oops(res, error); }
};

const deleteReport = async (req, res) => {
  try {
    const d = packDivision(req, res); if (!d) return;
    if (!canEditPack(req.user, d)) return fail(res, 403, "You do not have permission to remove this division's monthly pack");
    const row = await DivisionReport.findOneAndDelete({ _id: req.params.id, division: d.key });
    if (!row) return fail(res, 404, "No report found");
    await recordActivity(req.user._id, "deleted_performance", "Performance", row._id, { action: "Removed", subject: `${d.name} ${row.period}`, description: `removed the ${d.name} monthly pack for ${row.period}` });
    res.status(200).json({ ok: true });
  } catch (error) { oops(res, error); }
};

/* ---------- a sales rep's page ---------- */
const getRep = async (req, res) => {
  try {
    const d = DIVISIONS.find((x) => x.key === req.params.key);
    if (!d || d.kind !== "sales") return fail(res, 404, "Division not found");
    const repName = req.params.rep;
    if (!(await canViewRepPage(req.user, repName))) return fail(res, 403, "This page is for the sales rep, their manager and admins");
    const built = await buildSales(d, req.user, repName);
    const rep = built.reps.find((r) => norm(r.name) === norm(repName));
    if (!rep) return fail(res, 404, "Sales rep not found in this division");

    const latest = d.pack ? await DivisionReport.findOne({ division: d.key }).sort({ updatedAt: -1 }).lean() : null;
    const report = latest?.report;
    const perf = report?.reps?.find((r) => norm(r.name) === norm(rep.name));
    // This rep's SOFs: those of their billing clients, matched by name (as in v1).
    const strip = (x) => norm(x).replace(/^[a-z0-9]+\s*-\s*/, "");
    const names = new Set((report?.clients ?? []).filter((c) => norm(c.rep) === norm(rep.name)).flatMap((c) => [norm(c.name), strip(c.name)]));
    // The commercial divisions list the rep's active SOFs from live billing; the pack is only the fallback.
    const liveSofs = LIVE_BRANCH[d.key] ? await liveSofRows(rep.name).catch(() => null) : null;
    const sofs = liveSofs ?? (report?.sofs ?? []).filter((s) => names.has(norm(s.company)) || names.has(strip(s.company)));
    const setting = await PerformanceTarget.findOne({ division: d.key, rep: rep.name }).lean();
    const profile = await PerformanceRepProfile.findOne({ rep: rep.name }).lean();
    const repUser = await findRepUser(rep.name);
    res.status(200).json({
      avatar: profile?.avatar || null,
      photo: repUser?.profilePicture || null, // the rep's real profile picture, shown instead of the cartoon when set
      division: meta(d),
      rep: { name: rep.name, total: rep.total, counts: rep.counts, clients: rep.clients },
      isSelf: isRepSelf(req.user, rep.name),
      canEditTarget: await canManageRep(req.user, rep.name),
      pack: latest ? { period: latest.period, importedAt: latest.updatedAt } : null,
      months: perf?.months ?? [],
      target: setting
        ? { newMrc: setting.newMrc, nrcGp: setting.nrcGp, source: "setting", updatedByName: setting.updatedByName, updatedAt: setting.updatedAt }
        : { newMrc: perf?.target?.newMrc ?? 0, nrcGp: perf?.target?.nrcGp ?? 0, source: perf ? "pack" : "none" },
      account: report?.accounts?.find((a) => norm(a.rep) === norm(rep.name)) ?? null,
      highlight: report?.highlights?.[rep.name] ?? null,
      sofs,
      sofTotal: liveSofs ? liveSofs.length : report?.sofs?.length ?? 0,
      sofsLive: !!liveSofs,
    });
  } catch (error) { oops(res, error); }
};

const saveTarget = async (req, res) => {
  try {
    const d = DIVISIONS.find((x) => x.key === req.params.key);
    if (!d || d.kind !== "sales") return fail(res, 404, "Division not found");
    const repName = req.params.rep;
    if (!(await canManageRep(req.user, repName))) return fail(res, 403, "Only the rep's manager or an admin can change targets");
    const row = await PerformanceTarget.findOneAndUpdate(
      { division: d.key, rep: repName },
      { $set: { newMrc: req.body.newMrc, ...(req.body.nrcGp !== undefined ? { nrcGp: req.body.nrcGp } : {}), updatedBy: req.user._id, updatedByName: req.user.name || "" } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    await recordActivity(req.user._id, "updated_performance", "Performance", row._id, {
      action: "Updated", subject: `${repName} targets`, description: `set ${repName}'s targets in ${d.name}: new MRC R${row.newMrc}, NRC GP R${row.nrcGp}`,
    });
    res.status(200).json({ newMrc: row.newMrc, nrcGp: row.nrcGp, updatedByName: row.updatedByName, updatedAt: row.updatedAt });
  } catch (error) { oops(res, error); }
};

// The character picture is chosen on the person's own Profile page and kept under their rep name, so it follows them to
// the Performance pages (division cards, podium and their own page). Reps are matched to accounts by name. Their real
// photo is the account's profile picture, also set on the Profile page.
const repKeyFor = (user) => {
  const all = DIVISIONS.flatMap((d) => d.reps || []);
  return all.find((n) => norm(n) === norm(user.name)) || String(user.name || "").trim();
};

const getMyAvatar = async (req, res) => {
  try {
    const row = await PerformanceRepProfile.findOne({ rep: repKeyFor(req.user) }, "avatar").lean();
    res.status(200).json({ avatar: row?.avatar || null });
  } catch (error) { oops(res, error); }
};

const saveMyAvatar = async (req, res) => {
  try {
    const row = await PerformanceRepProfile.findOneAndUpdate(
      { rep: repKeyFor(req.user) },
      { $set: { avatar: req.body.avatar, updatedByName: req.user.name || "" } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    res.status(200).json({ avatar: row.avatar });
  } catch (error) { oops(res, error); }
};

export { listDivisions, getDivision, listReports, getReport, saveReport, deleteReport, getRep, saveTarget, getMyAvatar, saveMyAvatar, getDivisionOnboarding };
