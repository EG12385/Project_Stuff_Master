import express from "express";
import { z } from "zod";
import { validateRequest } from "zod-express-middleware";
import authMiddleware from "../middleware/auth-middleware.js";
import { requireStepUp } from "../controllers/two-factor.js";
import { isAdminTier } from "../libs/authz.js";
import { isDivisionManager } from "../libs/performance-access.js";
import {
  getOnboardings,
  getOnboardingActivity,
  createOnboarding,
  updateOnboarding,
  confirmSection,
  deleteOnboarding,
  vaultOnly,
  listDocuments,
  openDocument,
} from "../controllers/onboarding.js";

const router = express.Router();

// The Onboarding section is for division managers, admins and the vetting officer (not for other staff, and never for clients).
const managersOnly = (req, res, next) =>
  isAdminTier(req.user) || isDivisionManager(req.user) || req.user?.specialPermissions?.["vetting:manage"] === true || req.user?.specialPermissions?.["vetting:director"] === true || req.user?.modules?.onboarding === true ? next() : res.status(403).json({ message: "Onboarding is for division managers and admins." });

const onboardingBody = z.object({
  name: z.string().min(1),
  accountId: z.string().optional(),
  type: z.enum(["Reseller", "Business Partner", "Enterprise", "Direct", "Other", ""]).optional(),
  activeDate: z.string().optional(),
  salesRep: z.string().optional(),
  branch: z.enum(["ICT North", "ICT South", "Enterprise", ""]).optional(),
  monthTab: z.string().optional(),
  status: z.enum(["New", "Active", "Suspended", "Inactive"]).optional(),
  mra: z.enum(["Pending", "Yes", "No"]).optional(),
  nrc: z.enum(["Pending", "Yes", "No"]).optional(),
  nda: z.enum(["Pending", "Yes", "No"]).optional(),
  sla: z.enum(["", "Standard", "Premium", "Enterprise"]).optional(),
  totalValue: z.number().optional(),
  numClients: z.number().optional(),
  notes: z.string().optional(),
  commission: z.record(z.any()).optional(),
  contact: z.object({ cell: z.string().optional(), email: z.string().optional() }).optional(),
  rebate: z.object({ percent: z.number().nullable().optional(), none: z.boolean().optional(), notes: z.string().optional() }).optional(),
  billing: z.object({ standard: z.boolean().optional(), arrangements: z.string().optional() }).optional(),
});

router.get("/", authMiddleware, managersOnly, getOnboardings);

router.get("/activity", authMiddleware, managersOnly, getOnboardingActivity);

router.post(
  "/",
  authMiddleware,
  validateRequest({ body: onboardingBody }),
  createOnboarding
);

router.put(
  "/:id",
  authMiddleware, managersOnly,
  validateRequest({
    params: z.object({ id: z.string() }),
    body: onboardingBody.partial(),
  }),
  updateOnboarding
);

// The client's Documents folder: vault roles only, and a fresh authenticator code (the x-step-up header) for every session of use.
const idParams = z.object({ id: z.string().regex(/^[a-f0-9]{24}$/) });
router.get("/:id/documents", authMiddleware, vaultOnly, requireStepUp, validateRequest({ params: idParams }), listDocuments);
router.get("/:id/documents/:docId/file", authMiddleware, vaultOnly, requireStepUp, validateRequest({ params: idParams.extend({ docId: z.string().regex(/^[a-f0-9]{24}$/) }) }), openDocument);

router.post(
  "/:id/confirm",
  authMiddleware, managersOnly,
  validateRequest({
    params: z.object({ id: z.string() }),
    body: z.object({ section: z.enum(["commission", "rebate", "billing"]), confirmed: z.boolean().optional() }),
  }),
  confirmSection
);

router.delete(
  "/:id",
  authMiddleware, managersOnly,
  validateRequest({ params: z.object({ id: z.string() }) }),
  deleteOnboarding
);

export default router;
