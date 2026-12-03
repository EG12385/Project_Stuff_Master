import mongoose from "mongoose";
import { finished } from "node:stream/promises";
import { readFile } from "node:fs/promises";
import VettingCase from "../models/vetting-case.js";
import User from "../models/user.js";
import { isAdminTier } from "../libs/authz.js";
import { canManageRep, findRepUser, isDivisionManager } from "../libs/performance-access.js";
import { DIVISIONS } from "../libs/performance-divisions.js";
import { notify } from "../libs/notify.js";
import { meetsCriteria } from "../libs/vetting-criteria.js";
import Onboarding from "../models/onboarding.js";
import { recordActivity } from "../libs/index.js";
import { REQUIREMENTS, TEMPLATES } from "../libs/vetting-requirements.js";
import { CUSTOMER_TYPE, DIVISION, fullName, stageOf } from "../libs/vetting-stage.js";
import { EXPERIAN_MODE, SCENARIOS, buildEnquiryXml, runExample, runLive, validateSubject } from "../libs/experian.js";

// Vetting: a sales rep creates a case (Onboarding form), uploads the customer's documents and submits it; a vetting
// officer reviews the documents, runs the credit check and decides. Officer = Special Permission "vetting:manage" and
// ONLY that: Admins and Super Admins are not officers and cannot process vetting. Reps only ever see their own cases,
// and never the credit check.
const OFFICER_KEY = "vetting:manage";
const isOfficer = (u) => u?.specialPermissions?.[OFFICER_KEY] === true;
// The owner of a request: whoever created it, and the sales rep it is for (matched by name, as in Performance). So when a
// request is made on a rep's behalf, the rep can still open it, upload missing documents, resubmit and is told about it.
// Credit check results are sensitive personal information: only the vetting officer, the director (Special Permission
// "vetting:director") and a Super Admin may see them. Everyone else, including admins and the sales rep, sees only the final decision.
const isDirector = (u) => u?.specialPermissions?.["vetting:director"] === true;
const canSeeChecks = (u) => isOfficer(u) || isDirector(u) || u?.role === "superadmin";
const isOwner = (u, c) => String(c.createdBy) === String(u._id) || (!!c.salesRepName && sameName(u.name, c.salesRepName));
const escapeRe = (x) => String(x).replace(/[.*+?^${}()|[\]\\]/g, (ch) => "\\" + ch);
const mineQuery = (u) => ({ $or: [{ createdBy: u._id }, ...(u.name ? [{ salesRepName: new RegExp(`^${escapeRe(String(u.name).trim())}$`, "i") }] : [])] });
// Who is told about a decision on a request: whoever created it and the sales rep it is for.
const ownersOf = async (c) => [c.createdBy, (await findRepUser(c.salesRepName))?._id].filter(Boolean);
const canSee = (u, c) => canSeeChecks(u) || isOwner(u, c);
const requirementsFor = (c) => REQUIREMENTS[c.customerType] || [];
const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: "vetting_files" });
const fail = (res, status, message, extra = {}) => res.status(status).json({ message, ...extra });
const oops = (res, error) => { console.log(error); res.status(500).json({ message: "Internal server error" }); };

// Who gets told about new vetting requests: only the people holding the vetting officer permission.
const findOfficers = () =>
  User.find({ [`specialPermissions.${OFFICER_KEY}`]: true, role: { $ne: "client" }, status: "active" }, "_id").lean();

// Directors are told when a case is waiting for them to decide in Experian.
const findDirectors = () =>
  User.find({ "specialPermissions.vetting:director": true, role: { $ne: "client" }, status: "active" }, "_id").lean();

const addHistory = (c, user, action, note = "") => c.history.push({ at: new Date(), byName: user.name || "", action, note });

const docsSummary = (c) => {
  if (c.documentsMoved?.at) { const n = c.documentsMoved.count || 0; return { required: n, uploaded: n, approved: n }; }
  const reqs = requirementsFor(c).filter((r) => r.required);
  const have = reqs.filter((r) => c.documents.some((d) => d.kind === r.kind));
  const ok = reqs.filter((r) => c.documents.some((d) => d.kind === r.kind && d.review?.state === "ok"));
  return { required: reqs.length, uploaded: have.length, approved: ok.length };
};

// The process log shown for every request, to everyone who can open it: when each step happened and who did it, so delays
// can be seen. It carries no credit check result, no director feedback and no internal notes.
const TIMELINE_NOTE_OK = new Set(["Approved", "Declined", "More information requested", "Cancelled", "Transferred", "Credit check not required"]);
// `full` (officer, director, Super Admin): every entry with its notes, as recorded. Everyone else gets the sanitised version.
const timelineOf = (c, full = false) => {
  if (full) return c.history.map((h) => ({ at: h.at, byName: h.byName || "", action: h.action, note: h.note || "" }));
  const label = (kind) => requirementsFor(c).find((r) => r.kind === kind)?.label?.replace(/, signed$/, "") || kind;
  return c.history
    .filter((h) => h.action !== "Document opened")
    .map((h) => ({
      at: h.at, byName: h.byName || "",
      action: h.action.startsWith("Credit check run") ? "Credit check run" : h.action.startsWith("Director decision recorded") ? "Director decision recorded" : h.action,
      note: /^Document/.test(h.action) ? label(String(h.note || "").split(":")[0]) : TIMELINE_NOTE_OK.has(h.action) ? h.note || "" : "",
    }));
};

const toApi = (c, user) => {
  const officer = isOfficer(user);
  const base = {
    id: c._id, customerType: c.customerType, status: c.status, stage: stageOf(c), division: DIVISION[c.branch] || c.branch, name: fullName(c), subject: c.subject, branch: c.branch,
    salesRepName: c.salesRepName, submittedAt: c.submittedAt, createdAt: c.createdAt, updatedAt: c.updatedAt,
    isOwner: isOwner(user, c), isOfficer: officer, canViewChecks: canSeeChecks(user), docs: docsSummary(c),
    requirements: requirementsFor(c).map((r) => ({ ...r, document: (() => {
      const d = c.documents.find((x) => x.kind === r.kind);
      return d ? { id: d._id, fileName: d.fileName, size: d.size, mime: d.mime, uploadedByName: d.uploadedByName, uploadedAt: d.uploadedAt, review: d.review } : null;
    })() })),
    decision: c.decision?.outcome ? c.decision : null,
    // The rep and everyone else only learn that it is waiting for a director: never why.
    // Approved and then added to Onboarding by the vetting officer: the customer is Active.
    onboarded: !!c.onboarding?.at,
    onboardingId: c.onboarding?.onboardingId ? String(c.onboarding.onboardingId) : undefined,
    // Documents closed: they were moved to the client's Documents folder in Onboarding. Nobody reads them here again.
    documentsClosed: c.documentsMoved?.at ? { at: c.documentsMoved.at, count: c.documentsMoved.count || 0 } : undefined,
    directorPending: c.status === "in_vetting" && !!c.directorApproval?.required,
    timeline: timelineOf(c),
  };
  if (!canSeeChecks(user)) return base; // everyone else sees only the final decision, never the credit check or the internal history
  return {
    ...base,
    experianMode: EXPERIAN_MODE,
    scenarios: SCENARIOS,
    // Against the vetting officer's criteria (null = no check run). The detail stays in the check result itself.
    assessment: c.checks.length ? { meets: meetsCriteria(c.checks[c.checks.length - 1].summary), limited: c.checks[c.checks.length - 1].summary?.score < 0 } : null,
    checks: [...c.checks].reverse().map((k) => ({ id: k._id, mode: k.mode, scenario: k.scenario, enquiryId: k.enquiryId, clientRef: k.clientRef, requestXml: k.requestXml, summary: k.summary, runByName: k.runByName, at: k.at })),
    timeline: timelineOf(c, true),
  };
};

// Admins and division managers may open any request to read its Internal History (the process log) and the final outcome,
// but never the customer's details, documents or credit check.
const canViewProcess = (u) => isAdminTier(u) || isDivisionManager(u);
const toProcessApi = (c) => ({
  id: c._id, viewerOnly: true, customerType: c.customerType, status: c.status, stage: stageOf(c), division: DIVISION[c.branch] || c.branch, name: fullName(c),
  salesRepName: c.salesRepName, submittedAt: c.submittedAt, createdAt: c.createdAt, updatedAt: c.updatedAt,
  isOwner: false, isOfficer: false, canViewChecks: false, docs: docsSummary(c), requirements: [], decision: c.decision?.outcome ? c.decision : null,
  onboarded: !!c.onboarding?.at, directorPending: c.status === "in_vetting" && !!c.directorApproval?.required, timeline: timelineOf(c),
});

const toListItem = (c) => ({
  id: c._id, name: fullName(c), customerType: c.customerType, customerTypeLabel: CUSTOMER_TYPE[c.customerType] || c.customerType, status: c.status, stage: stageOf(c),
  outcome: c.status === "approved" || c.status === "declined" ? c.status : "", salesRepName: c.salesRepName, branch: c.branch, division: DIVISION[c.branch] || c.branch,
  submittedAt: c.submittedAt, updatedAt: c.updatedAt, docs: docsSummary(c), checks: c.checks.length,
});

const subjectFrom = (b) => ({
  forename: b.forename, forename2: b.forename2 || "", surname: b.surname, idType: b.idType || "id", idNumber: String(b.idNumber || "").trim(),
  gender: b.gender, dateOfBirth: b.dateOfBirth, address1: b.address1, address2: b.address2, address3: b.address3 || "",
  postalCode: b.postalCode, cell: b.cell || "", homeTel: b.homeTel || "", email: b.email,
});

const load = async (req, res) => {
  if (!/^[a-f0-9]{24}$/.test(req.params.id)) { fail(res, 404, "Case not found"); return null; }
  const c = await VettingCase.findById(req.params.id);
  if (!c || !canSee(req.user, c)) { fail(res, 404, "Case not found"); return null; } // same answer for "not yours": do not reveal it exists
  return c;
};

/* ---------- lists and counts ---------- */
const listCases = async (req, res) => {
  try {
    // Officers see everything submitted (plus their own drafts). Everyone else sees only the cases they created.
    // Cancelled requests are kept in the case history but no longer listed.
    const filter = canSeeChecks(req.user) ? { $or: [{ status: { $ne: "draft" } }, ...mineQuery(req.user).$or], status: { $ne: "cancelled" } } : { ...mineQuery(req.user), status: { $ne: "cancelled" } };
    const cases = await VettingCase.find(filter).sort({ updatedAt: -1 }).limit(300);
    res.status(200).json({ isOfficer: canSeeChecks(req.user), cases: cases.map(toListItem) });
  } catch (error) { oops(res, error); }
};

// The numbers behind the badges: officers see how many requests wait for them; reps see how many of their own need action.
const getCount = async (req, res) => {
  try {
    const officer = isOfficer(req.user);
    const [inVetting, needsAction] = await Promise.all([
      officer ? VettingCase.countDocuments({ status: "in_vetting" }) : 0,
      VettingCase.countDocuments({ ...mineQuery(req.user), status: { $in: ["more_info", "draft"] } }),
    ]);
    res.status(200).json({ isOfficer: officer, inVetting, needsAction });
  } catch (error) { oops(res, error); }
};

const getCase = async (req, res) => {
  try {
    if (/^[a-f0-9]{24}$/.test(req.params.id)) {
      const raw = await VettingCase.findById(req.params.id);
      if (raw && !canSee(req.user, raw) && canViewProcess(req.user) && raw.status !== "draft") return res.status(200).json(toProcessApi(raw));
    }
    const c = await load(req, res); if (!c) return;
    const out = toApi(c, req.user);
    // For the officer and admins: how far the Onboarding set-up has got (commission, rebate, billing confirmed).
    if (c.onboarding?.onboardingId && (isAdminTier(req.user) || req.user?.specialPermissions?.["vetting:manage"] === true)) {
      const o = await Onboarding.findById(c.onboarding.onboardingId, "setup").lean();
      if (o) out.onboardingSetup = { id: String(o._id), confirmed: ["commission", "rebate", "billing"].filter((s) => o.setup?.[s]?.at).length, total: 3 };
    }
    res.status(200).json(out);
  } catch (error) { oops(res, error); }
};

/* ---------- the rep: create, change, upload, submit ---------- */
const createCase = async (req, res) => {
  try {
    const subject = subjectFrom(req.body);
    const errors = validateSubject(subject);
    if (errors.length) return fail(res, 400, "Please correct the highlighted fields", { errors });
    const c = await VettingCase.create({
      customerType: "individual", status: "draft", subject, branch: req.body.branch || "", createdBy: req.user._id, salesRepName: (isAdminTier(req.user) && req.body.salesRepName?.trim()) || req.user.name || "",
      history: [{ at: new Date(), byName: req.user.name || "", action: "Created", note: "" }],
    });
    res.status(201).json(toApi(c, req.user));
  } catch (error) { oops(res, error); }
};

const updateCase = async (req, res) => {
  try {
    const c = await load(req, res); if (!c) return;
    if (!isOwner(req.user, c)) return fail(res, 403, "Only the sales rep who created this can change the details");
    if (!["draft", "more_info"].includes(c.status)) return fail(res, 409, "The details can only be changed before submitting, or when more information was requested");
    const subject = subjectFrom(req.body);
    const errors = validateSubject(subject);
    if (errors.length) return fail(res, 400, "Please correct the highlighted fields", { errors });
    c.subject = subject; c.branch = req.body.branch || c.branch;
    addHistory(c, req.user, "Details changed");
    await c.save();
    res.status(200).json(toApi(c, req.user));
  } catch (error) { oops(res, error); }
};

const sniff = (buf) => {
  if (buf.length > 4 && buf.subarray(0, 4).toString("latin1") === "%PDF") return "application/pdf";
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  return null;
};

// Body = the raw file. Query: kind, name. One file per requirement: uploading again replaces it.
const uploadDocument = async (req, res) => {
  try {
    const c = await load(req, res); if (!c) return;
    if (!isOwner(req.user, c)) return fail(res, 403, "Only the sales rep who created this can upload documents");
    if (!["draft", "more_info"].includes(c.status)) return fail(res, 409, "Documents can only be added before submitting, or when more information was requested");
    const kind = req.query.kind;
    if (!requirementsFor(c).some((r) => r.kind === kind)) return fail(res, 400, "Unknown document type");
    if (c.documents.some((d) => d.kind === kind && d.review?.state === "ok")) return fail(res, 409, "This document was already accepted by vetting and cannot be replaced");
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || buf.length === 0) return fail(res, 400, "No file received");
    const mime = sniff(buf);
    if (!mime) return fail(res, 400, "Only PDF, JPG or PNG files are accepted");
    const fileName = String(req.query.name || "document").replace(/[^\w .()-]/g, "_").slice(0, 120);

    const up = bucket().openUploadStream(fileName, { contentType: mime, metadata: { caseId: String(c._id), kind } });
    up.end(buf);
    await finished(up);

    const old = c.documents.find((d) => d.kind === kind);
    if (old) { try { await bucket().delete(old.fileId); } catch { /* the old file may already be gone */ } c.documents.pull(old._id); }
    c.documents.push({ kind, fileId: up.id, fileName, mime, size: buf.length, uploadedByName: req.user.name || "", uploadedAt: new Date(), review: { state: "pending" } });
    addHistory(c, req.user, old ? "Document replaced" : "Document uploaded", `${kind}: ${fileName}`);
    await c.save();
    res.status(200).json(toApi(c, req.user));
  } catch (error) { oops(res, error); }
};

const deleteDocument = async (req, res) => {
  try {
    const c = await load(req, res); if (!c) return;
    if (!isOwner(req.user, c)) return fail(res, 403, "Only the sales rep who created this can remove documents");
    if (!["draft", "more_info"].includes(c.status)) return fail(res, 409, "Documents can only be removed before submitting, or when more information was requested");
    const d = c.documents.id(req.params.docId);
    if (!d) return fail(res, 404, "Document not found");
    if (d.review?.state === "ok") return fail(res, 409, "This document was already accepted by vetting and cannot be removed");
    try { await bucket().delete(d.fileId); } catch { /* already gone */ }
    addHistory(c, req.user, "Document removed", `${d.kind}: ${d.fileName}`);
    c.documents.pull(d._id);
    await c.save();
    res.status(200).json(toApi(c, req.user));
  } catch (error) { oops(res, error); }
};

// Open a document: the rep who owns the case, or an officer. Officer opens are written to the history (it holds ID copies).
const downloadDocument = async (req, res) => {
  try {
    const c = await load(req, res); if (!c) return;
    const d = c.documents.id(req.params.docId);
    if (!d) return fail(res, 404, "Document not found");
    if (!isOwner(req.user, c)) { addHistory(c, req.user, "Document opened", `${d.kind}: ${d.fileName}`); await c.save(); }
    res.setHeader("Content-Type", d.mime || "application/octet-stream");
    res.setHeader("Content-Disposition", `inline; filename="${d.fileName.replace(/"/g, "")}"`);
    res.setHeader("Cache-Control", "private, no-store");
    const stream = bucket().openDownloadStream(d.fileId);
    stream.on("error", () => { if (!res.headersSent) fail(res, 404, "File not found"); else res.end(); });
    stream.pipe(res);
  } catch (error) { oops(res, error); }
};

// Submit for vetting: every required document present, none still flagged as a problem.
const submitCase = async (req, res) => {
  try {
    const c = await load(req, res); if (!c) return;
    if (!isOwner(req.user, c)) return fail(res, 403, "Only the sales rep who created this can submit it");
    if (!["draft", "more_info"].includes(c.status)) return fail(res, 409, "This has already been submitted");
    const missing = requirementsFor(c).filter((r) => r.required && !c.documents.some((d) => d.kind === r.kind));
    if (missing.length) return fail(res, 400, `Still to upload: ${missing.map((m) => m.label).join("; ")}`);
    const flagged = c.documents.filter((d) => d.review?.state === "issue");
    if (flagged.length) return fail(res, 400, "Some documents were flagged by vetting. Upload a new copy of each before submitting again");

    const resubmitted = c.status === "more_info";
    c.status = "in_vetting"; c.submittedAt = c.submittedAt || new Date();
    c.decision = { outcome: "", reason: "", byName: "", at: undefined };
    addHistory(c, req.user, resubmitted ? "Resubmitted for vetting" : "Submitted for vetting");

    // The customer shows in the sales rep's client list with its vetting status (see the Performance section).
    await c.save();

    const officers = await findOfficers();
    await notify(officers, {
      kind: "vetting", title: resubmitted ? `Vetting: ${fullName(c)} resubmitted` : `New vetting request: ${fullName(c)}`,
      body: `Individual, submitted by ${req.user.name || "a sales rep"}. ${resubmitted ? "The missing items were added." : "Documents are ready to review."}`, link: `/vetting/${c._id}`, fromName: req.user.name || "",
    }, { email: true });
    res.status(200).json(toApi(c, req.user));
  } catch (error) { oops(res, error); }
};

/* ---------- the vetting officer ---------- */
const needOfficer = (req, res) => { if (!isOfficer(req.user)) { fail(res, 403, "Only a vetting officer can do this"); return false; } return true; };

const reviewDocument = async (req, res) => {
  try {
    if (!needOfficer(req, res)) return;
    const c = await load(req, res); if (!c) return;
    if (!["in_vetting", "more_info"].includes(c.status)) return fail(res, 409, "This case is not open for review");
    const d = c.documents.id(req.params.docId);
    if (!d) return fail(res, 404, "Document not found");
    const { state, note = "" } = req.body;
    if (state === "issue" && !note.trim()) return fail(res, 400, "Say what is wrong with the document");
    d.review = { state, note: note.trim(), byName: req.user.name || "", at: new Date() };
    addHistory(c, req.user, state === "ok" ? "Document accepted" : state === "issue" ? "Document flagged" : "Document reset", `${d.kind}${note ? `: ${note.trim()}` : ""}`);
    await c.save();
    res.status(200).json(toApi(c, req.user));
  } catch (error) { oops(res, error); }
};

// The credit check. Today only the EXAMPLE mode exists: it builds the real request from the Experian guide and
// answers with made-up example data. No network call, no cost. The signed consent must be on file first.
const runCheck = async (req, res) => {
  try {
    if (!needOfficer(req, res)) return;
    const c = await load(req, res); if (!c) return;
    if (!["in_vetting", "more_info"].includes(c.status)) return fail(res, 409, "This case is not open for review");
    const consent = c.documents.find((d) => d.kind === "credit_consent");
    if (!consent) return fail(res, 409, "The signed credit check consent has not been uploaded");
    if (consent.review?.state === "issue") return fail(res, 409, "The credit check consent was flagged. Wait for a corrected copy");
    const errors = validateSubject(c.subject);
    if (errors.length) return fail(res, 400, "The customer's details are not complete enough for a search", { errors });

    const clientRef = `SLIM${String(c._id).slice(-8).toUpperCase()}`.slice(0, 20);
    const requestXml = buildEnquiryXml(c.subject, { clientRef, enquirer: { name: "ICTGlobe Vetting", contact: req.user.name || "", tel: "0861 999 109" } });
    let result;
    if (EXPERIAN_MODE === "example") result = runExample(c.subject, { scenario: req.body?.scenario, clientRef });
    else result = await runLive(c.subject);
    // Only the latest result is kept (the history keeps a log line that a check was run, not its content).
    c.checks = [{ mode: EXPERIAN_MODE, scenario: result.scenario || "", enquiryId: result.enquiryId, clientRef, requestXml, summary: result.summary, runBy: req.user._id, runByName: req.user.name || "", at: new Date() }];
    addHistory(c, req.user, EXPERIAN_MODE === "example" ? "Credit check run (EXAMPLE, not a real search)" : "Credit check run", result.enquiryId);
    await c.save();
    res.status(200).json(toApi(c, req.user));
  } catch (error) {
    if (error.status) return fail(res, error.status, error.message);
    oops(res, error);
  }
};

const decide = async (req, res) => {
  try {
    if (!needOfficer(req, res)) return;
    const c = await load(req, res); if (!c) return;
    if (c.status !== "in_vetting") return fail(res, 409, "Only a case that is in vetting can be decided");
    const { outcome } = req.body; const reason = (req.body.reason || "").trim();
    const waived = req.body.creditCheckNotRequired === true;
    const flagged = !!c.directorApproval?.required;
    const directorName = (req.body.directorName || "").trim();
    const directorFeedback = (req.body.directorFeedback || "").trim();
    // After a director decision the rep message is only mandatory when more information is needed.
    if (outcome === "more_info" && !reason) return fail(res, 400, "Say what information is needed");
    if (outcome === "declined" && !reason && !flagged) return fail(res, 400, "Give the reason for declining");
    if (outcome === "director") {
      if (flagged) return fail(res, 409, "This case has already been sent for director approval");
      if (c.checks.length === 0) return fail(res, 409, "Run the credit check first. Director approval is for a result that does not meet the criteria");
      c.directorApproval = { required: true, at: new Date(), byName: req.user.name || "" };
      addHistory(c, req.user, "Sent for director approval", reason);
      await c.save();
      const who = fullName(c);
      await notify(await ownersOf(c), { kind: "vetting", title: `Awaiting director approval: ${who}`, body: "The vetting officer has sent this request for director approval. You will be told the outcome.", link: `/vetting/${c._id}`, fromName: req.user.name || "" }, { email: false });
      await notify(await findDirectors(), { kind: "vetting", title: `Director approval needed: ${who}`, body: "Please review this customer in Experian and tell the vetting officer your decision.", link: `/vetting/${c._id}`, fromName: req.user.name || "" }, { email: true });
      return res.status(200).json(toApi(c, req.user));
    }
    if (flagged && ["approved", "declined", "more_info"].includes(outcome)) {
      if (!directorFeedback) return fail(res, 400, "Record the director's feedback or decision");
      if (!directorName) return fail(res, 400, "Say which director made the decision");
    }
    if (outcome === "approved") {
      const reqs = requirementsFor(c).filter((r) => r.required);
      const notOk = reqs.filter((r) => c.documents.find((d) => d.kind === r.kind)?.review?.state !== "ok");
      if (notOk.length) return fail(res, 409, `Accept these documents first: ${notOk.map((r) => r.label).join("; ")}`);
      if (c.checks.length === 0 && !waived) return fail(res, 409, "Run the credit check before approving, or tick that a credit check is not required");
      if (c.checks.length === 0 && waived && !reason) return fail(res, 400, "Say why a credit check is not required");
      if (c.checks.length > 0 && !flagged && !meetsCriteria(c.checks[c.checks.length - 1].summary)) return fail(res, 409, "This result does not meet the criteria. Send it for director approval first");
    }
    c.decision = { outcome, reason, byName: req.user.name || "", at: new Date() };
    c.status = outcome;
    if (flagged) {
      const said = outcome === "approved" ? "Approved" : outcome === "declined" ? "Declined" : "More information required";
      addHistory(c, req.user, `Director decision recorded: ${directorName}`, `${said}. ${directorFeedback}`);
      c.directorApproval.approvedBy = directorName;
      c.directorApproval.feedback = directorFeedback;
      c.directorApproval.decidedAt = new Date();
      // More information needed: the case goes back to the rep and is no longer waiting for the director.
      if (outcome === "more_info") c.directorApproval.required = false;
    }
    if (outcome === "approved" && c.checks.length === 0 && waived) addHistory(c, req.user, "Credit check not required", reason);
    addHistory(c, req.user, outcome === "approved" ? "Approved" : outcome === "declined" ? "Declined" : "More information requested", reason);
    await c.save();

    const verb = outcome === "approved" ? "approved" : outcome === "declined" ? "declined" : "needs more information";
    await notify(await ownersOf(c), {
      kind: "vetting", title: `Vetting ${verb}: ${fullName(c)}`,
      body: reason || (outcome === "approved" ? "Vetting is complete. The customer can now be onboarded." : ""), link: `/vetting/${c._id}`, fromName: req.user.name || "",
    }, { email: true });
    res.status(200).json(toApi(c, req.user));
  } catch (error) { oops(res, error); }
};

/* ---------- blank forms to hand to the customer ---------- */
const getTemplate = async (req, res) => {
  try {
    const t = TEMPLATES[req.params.key];
    if (!t) return fail(res, 404, "Template not found");
    const buf = await readFile(new URL(`../data/vetting-templates/${t.file}`, import.meta.url));
    res.setHeader("Content-Type", t.mime);
    res.setHeader("Content-Disposition", `attachment; filename="${t.name}"`);
    res.status(200).send(buf);
  } catch (error) { oops(res, error); }
};

/* ---------- cancel or transfer a request (vetting only; everything else comes from the company systems) ---------- */
const OPEN_STATUSES = ["draft", "in_vetting", "more_info"];
const sameName = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

// Who may cancel: the rep the client belongs to, whoever created the request, or an admin.
export const canCancel = (user, c) => OPEN_STATUSES.includes(c.status) && (isAdminTier(user) || isOwner(user, c) || sameName(user.name, c.salesRepName));
// Who may transfer: the rep's manager (set in Members) or an admin.
export const canTransfer = async (user, c) => [...OPEN_STATUSES, "approved"].includes(c.status) && (isAdminTier(user) || (await canManageRep(user, c.salesRepName)));

const cancelCase = async (req, res) => {
  try {
    const c = /^[a-f0-9]{24}$/.test(req.params.id) ? await VettingCase.findById(req.params.id) : null;
    if (!c || !(canSee(req.user, c) || sameName(req.user.name, c.salesRepName))) return fail(res, 404, "Case not found");
    if (!canCancel(req.user, c)) return fail(res, 409, OPEN_STATUSES.includes(c.status) ? "Only the sales rep, the person who created it or an admin can cancel this request" : "Only a request that is still open can be cancelled");
    const wasInVetting = c.status === "in_vetting";
    c.status = "cancelled";
    addHistory(c, req.user, "Cancelled", String(req.body.reason || "").trim());
    await c.save();
    if (wasInVetting) {
      await notify(await findOfficers(), { kind: "vetting", title: `Vetting request cancelled: ${fullName(c)}`, body: `Cancelled by ${req.user.name || "the sales rep"}. No further work is needed.`, link: "/vetting", fromName: req.user.name || "" }, { email: false });
    }
    res.status(200).json({ id: c._id, status: c.status });
  } catch (error) { oops(res, error); }
};

const transferCase = async (req, res) => {
  try {
    const c = /^[a-f0-9]{24}$/.test(req.params.id) ? await VettingCase.findById(req.params.id) : null;
    if (!c) return fail(res, 404, "Case not found");
    if (!(await canTransfer(req.user, c))) return fail(res, 403, "Only the sales rep's manager or an admin can transfer a client");
    const toName = String(req.body.salesRepName).trim();
    const known = DIVISIONS.filter((d) => d.branch === req.body.branch).flatMap((d) => d.reps || []).find((n) => sameName(n, toName));
    const account = await findRepUser(toName);
    if (!known && !account) return fail(res, 400, "Choose a sales rep from the list");
    const target = known || account.name;
    if (sameName(target, c.salesRepName) && c.branch === req.body.branch) return fail(res, 400, "That client already belongs to this sales rep");
    const from = `${c.salesRepName || "no sales rep"} (${DIVISION[c.branch] || c.branch || "no division"})`;
    const previousOwner = c.createdBy;
    c.salesRepName = target;
    c.branch = req.body.branch;
    if (account) c.createdBy = account._id; // the new rep now owns the request and sees it on their own page
    addHistory(c, req.user, "Transferred", `From ${from} to ${target} (${DIVISION[c.branch] || c.branch}).${req.body.note ? ` ${String(req.body.note).trim()}` : ""}`);
    await c.save();
    const people = [account?._id, previousOwner].filter(Boolean).filter((id, i, all) => String(id) !== String(req.user._id) && all.findIndex((x) => String(x) === String(id)) === i);
    if (people.length) {
      await notify(people, { kind: "vetting", title: `Client transferred: ${fullName(c)}`, body: `Moved from ${from} to ${target} by ${req.user.name || "a manager"}.`, link: "/performance", fromName: req.user.name || "" }, { email: false });
    }
    res.status(200).json({ id: c._id, salesRepName: c.salesRepName, branch: c.branch });
  } catch (error) { oops(res, error); }
};

// The vetting officer adds an approved customer to Onboarding. The customer is then Active.
const addToOnboarding = async (req, res) => {
  try {
    if (!needOfficer(req, res)) return;
    const c = await load(req, res); if (!c) return;
    if (c.status !== "approved") return fail(res, 409, "Only an approved customer can be added to Onboarding");
    if (c.onboarding?.at) return fail(res, 409, "This customer has already been added to Onboarding");
    const existing = await Onboarding.findOne({ name: new RegExp(`^${escapeRe(fullName(c))}$`, "i"), branch: c.branch }, "_id").lean();
    if (existing) return fail(res, 409, "A customer with this name is already in Onboarding");
    // The documents move to the client's Documents folder on the Onboarding record. They no longer show on this request.
    const labelOf = (kind) => requirementsFor(c).find((r) => r.kind === kind)?.label?.replace(/, signed$/, "") || kind;
    const moved = c.documents.map((d) => ({ kind: d.kind, label: labelOf(d.kind), fileId: d.fileId, fileName: d.fileName, mime: d.mime, size: d.size, uploadedByName: d.uploadedByName, uploadedAt: d.uploadedAt, reviewState: d.review?.state || "pending", reviewedByName: d.review?.byName || "" }));
    const o = await Onboarding.create({
      documents: moved, documentsMovedAt: new Date(), documentLog: [{ at: new Date(), byName: req.user.name || "", action: "Documents moved here from the vetting request", fileName: `${moved.length} file${moved.length === 1 ? "" : "s"}` }],
      name: fullName(c), salesRep: c.salesRepName, branch: c.branch || "ICT North", type: "Direct", status: "Active", activeDate: new Date(),
      notes: "Moved from an approved vetting request.", createdBy: req.user._id,
      vettingCaseId: c._id, contact: { cell: c.subject?.cell || "", email: c.subject?.email || "" },
    });
    c.documents = [];
    c.documentsMoved = { at: new Date(), byName: req.user.name || "", count: moved.length };
    c.onboarding = { at: new Date(), byName: req.user.name || "", onboardingId: o._id };
    addHistory(c, req.user, "Documents moved to the client's Documents folder", `${moved.length} file${moved.length === 1 ? "" : "s"}`);
    addHistory(c, req.user, "Moved to Onboarding (Active). Commission, rebate and billing still to be confirmed");
    await c.save();
    await recordActivity(req.user._id, "created_onboarding", "Onboarding", o._id, { action: "Added", subject: o.name, branch: o.branch, description: `added ${o.name} on ${o.branch || "—"} from vetting` });
    await notify(await ownersOf(c), { kind: "vetting", title: `Active: ${fullName(c)}`, body: "The customer has been added to Onboarding and is now Active.", link: `/vetting/${c._id}`, fromName: req.user.name || "" }, { email: true });
    res.status(200).json(toApi(c, req.user));
  } catch (error) { oops(res, error); }
};

export { addToOnboarding, listCases, getCount, getCase, createCase, updateCase, uploadDocument, deleteDocument, downloadDocument, submitCase, reviewDocument, runCheck, decide, getTemplate, cancelCase, transferCase };
