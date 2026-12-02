import express from "express";
import { z } from "zod";
import { validateRequest } from "zod-express-middleware";
import authMiddleware from "../middleware/auth-middleware.js";
import { requireRole } from "../middleware/role-middleware.js";
import { listDivisions, getDivision, listReports, getReport, saveReport, deleteReport, getRep, saveTarget, saveAvatar, savePhoto, getPipeline } from "../controllers/performance.js";

const router = express.Router();
const staff = [authMiddleware, requireRole("superadmin", "admin", "user")];
const key = z.string().regex(/^[a-z-]{2,30}$/);

// The monthly pack as parsed from the Excel workbook in the browser (shape: frontend/app/lib/performance-import.ts).
// Everything is checked here (types, sizes, counts) because it comes from a file upload.
const num = z.number().finite();
const str = (max) => z.string().max(max);
const monthRow = z.object({
  month: str(30), partial: z.boolean(), newMrc: num, vsTargetPct: num, upgradeMrc: num, renewalMrc: num, nrcGp: num, vsNrcPct: num, sofCount: num,
}).strict();
const repPerf = z.object({
  name: str(80), target: z.object({ newMrc: num, nrcGp: num }).strict(), months: z.array(monthRow).max(36),
}).strict();
const account = z.object({
  rep: str(80), total: num, active: num, stopped: num, direct: num, resellers: num, vsp: num, pctReseller: num, highlight: str(600),
}).strict();
const services = z.object({
  reps: z.array(str(80)).max(20),
  rows: z.array(z.object({ service: str(60), mrc: z.record(num).refine((o) => Object.keys(o).length <= 20) }).strict()).max(40),
}).strict();
const client = z.object({
  rep: str(80), name: str(200), type: z.enum(["Reseller", "Direct", "VSP", "Wholesale"]), lastOrder: str(30), orders: num, stoppedDate: str(30),
  active: z.boolean(), partner: str(200), svc: z.array(z.boolean()).length(6),
}).strict();
const sof = z.object({ ref: str(30), company: str(200), type: str(30), date: str(30), term: str(30) }).strict();
const highlight = z.object({ icon: str(8).optional(), type: str(20).optional(), name: str(200), lines: z.array(z.tuple([str(80), str(700)])).max(12) }).strict();

const reportBody = z.object({
  sourceFile: str(200).optional(),
  report: z.object({
    period: str(30).min(1),
    months: z.array(str(30)).max(36),
    reps: z.array(repPerf).max(20),
    accounts: z.array(account).max(20).nullable(),
    services: services.nullable(),
    clients: z.array(client).max(5000),
    sofs: z.array(sof).max(8000),
    highlights: z.record(highlight).refine((o) => Object.keys(o).length <= 20).nullable(),
  }).strict(),
}).strict();

router.get("/divisions", ...staff, listDivisions);
router.get("/pipeline", ...staff, getPipeline);
router.get("/divisions/:key", ...staff, validateRequest({ params: z.object({ key }) }), getDivision);

router.get("/divisions/:key/reports", ...staff, validateRequest({ params: z.object({ key }) }), listReports);
router.get("/divisions/:key/reports/:id", ...staff, validateRequest({ params: z.object({ key, id: z.union([z.literal("latest"), z.string().regex(/^[a-f0-9]{24}$/)]) }) }), getReport);
router.post("/divisions/:key/reports", ...staff, validateRequest({ params: z.object({ key }), body: reportBody }), saveReport);
router.delete("/divisions/:key/reports/:id", ...staff, validateRequest({ params: z.object({ key, id: z.string().regex(/^[a-f0-9]{24}$/) }) }), deleteReport);

const repName = z.string().min(2).max(80);
router.get("/divisions/:key/reps/:rep", ...staff, validateRequest({ params: z.object({ key, rep: repName }) }), getRep);
router.put(
  "/divisions/:key/reps/:rep/target",
  ...staff,
  validateRequest({ params: z.object({ key, rep: repName }), body: z.object({ newMrc: num.min(0).max(100000000), nrcGp: num.min(0).max(100000000) }).strict() }),
  saveTarget
);

router.put(
  "/divisions/:key/reps/:rep/avatar",
  ...staff,
  validateRequest({ params: z.object({ key, rep: repName }), body: z.object({ avatar: z.string().regex(/^a(0[1-9]|[1-3][0-9]|4[0-8])$/) }).strict() }),
  saveAvatar
);

// A real picture: a small JPEG/PNG/WebP data URL (the browser shrinks it to 256px first), or null to remove it.
router.put(
  "/divisions/:key/reps/:rep/photo",
  ...staff,
  validateRequest({
    params: z.object({ key, rep: repName }),
    body: z.object({ photo: z.string().regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/).max(400000).nullable() }).strict(),
  }),
  savePhoto
);

export default router;
