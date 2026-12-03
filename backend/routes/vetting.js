import express from "express";
import { z } from "zod";
import { validateRequest } from "zod-express-middleware";
import authMiddleware from "../middleware/auth-middleware.js";
import { requireRole } from "../middleware/role-middleware.js";
import { DOC_KINDS } from "../libs/vetting-requirements.js";
import {
  listCases, getCount, getCase, createCase, updateCase, uploadDocument, deleteDocument, downloadDocument,
  submitCase, addToOnboarding, reviewDocument, runCheck, decide, getTemplate, cancelCase, transferCase,
} from "../controllers/vetting.js";

const router = express.Router();

// Vetting is for staff (clients are refused). What each person may do on a case is decided in the controller:
// the sales rep who created it, or a vetting officer (Special Permission "vetting:manage"; admins are not officers).
const staff = [authMiddleware, requireRole("superadmin", "admin", "user")];
const id = z.string().regex(/^[a-f0-9]{24}$/);
const txt = (max) => z.string().max(max);

const subjectBody = z.object({
  forename: txt(60), forename2: txt(60).optional(), surname: txt(60),
  idType: z.enum(["id", "passport"]).optional(), idNumber: txt(20),
  gender: z.enum(["M", "F"]), dateOfBirth: txt(10),
  address1: txt(80), address2: txt(80), address3: txt(80).optional(), postalCode: txt(10),
  cell: txt(20).optional(), homeTel: txt(20).optional(), email: txt(120),
  branch: z.enum(["ICT North", "ICT South", "Enterprise", ""]).optional(),
  salesRepName: txt(80).optional(), // only used when an admin onboards on behalf of a sales rep
}).strict();

router.get("/cases", ...staff, listCases);
router.get("/count", ...staff, getCount);
router.get("/templates/:key", ...staff, validateRequest({ params: z.object({ key: z.string().max(40) }) }), getTemplate);
router.post("/cases", ...staff, validateRequest({ body: subjectBody }), createCase);
router.get("/cases/:id", ...staff, validateRequest({ params: z.object({ id }) }), getCase);
router.put("/cases/:id", ...staff, validateRequest({ params: z.object({ id }), body: subjectBody }), updateCase);

// The upload body is the raw file (PDF, JPG or PNG, up to 10 MB). The file type is checked on the server, not trusted from the browser.
router.post(
  "/cases/:id/documents",
  ...staff,
  express.raw({ type: () => true, limit: "10mb" }),
  validateRequest({ params: z.object({ id }), query: z.object({ kind: z.enum(DOC_KINDS), name: z.string().max(200).optional() }) }),
  uploadDocument
);
router.delete("/cases/:id/documents/:docId", ...staff, validateRequest({ params: z.object({ id, docId: id }) }), deleteDocument);
router.get("/cases/:id/documents/:docId/file", ...staff, validateRequest({ params: z.object({ id, docId: id }) }), downloadDocument);
router.patch(
  "/cases/:id/documents/:docId/review",
  ...staff,
  validateRequest({ params: z.object({ id, docId: id }), body: z.object({ state: z.enum(["ok", "issue", "pending"]), note: txt(500).optional() }).strict() }),
  reviewDocument
);
// Cancel a request that is still open (the rep, its creator or an admin), or move it to another rep / division (manager or admin).
router.post("/cases/:id/cancel", ...staff, validateRequest({ params: z.object({ id }), body: z.object({ reason: txt(500).optional() }).strict() }), cancelCase);
router.post(
  "/cases/:id/transfer",
  ...staff,
  validateRequest({ params: z.object({ id }), body: z.object({ salesRepName: txt(80).min(2), branch: z.enum(["ICT North", "ICT South", "Enterprise"]), note: txt(300).optional() }).strict() }),
  transferCase
);
router.post("/cases/:id/submit", ...staff, validateRequest({ params: z.object({ id }) }), submitCase);
router.post("/cases/:id/check", ...staff, validateRequest({ params: z.object({ id }), body: z.object({ scenario: z.enum(["clean", "adverse", "thin"]).optional() }).strict() }), runCheck);
router.post("/cases/:id/onboard", ...staff, validateRequest({ params: z.object({ id }) }), addToOnboarding);
router.post("/cases/:id/decision", ...staff, validateRequest({ params: z.object({ id }), body: z.object({ outcome: z.enum(["approved", "declined", "more_info", "director"]), reason: txt(1000).optional(), creditCheckNotRequired: z.boolean().optional(), directorName: txt(120).optional(), directorFeedback: txt(2000).optional() }).strict() }), decide);

export default router;
