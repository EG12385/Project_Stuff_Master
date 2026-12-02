import express from "express";
import { z } from "zod";
import { validateRequest } from "zod-express-middleware";
import authMiddleware from "../middleware/auth-middleware.js";
import { isAdminTier } from "../libs/authz.js";
import { isDivisionManager } from "../libs/performance-access.js";
import {
  getOnboardings,
  getOnboardingActivity,
  createOnboarding,
  updateOnboarding,
  deleteOnboarding,
} from "../controllers/onboarding.js";

const router = express.Router();

// The Onboarding section is for division managers and admins only (not for other staff, and never for clients).
const managersOnly = (req, res, next) =>
  isAdminTier(req.user) || isDivisionManager(req.user) ? next() : res.status(403).json({ message: "Onboarding is for division managers and admins." });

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
});

router.get("/", authMiddleware, managersOnly, getOnboardings);

router.get("/activity", authMiddleware, managersOnly, getOnboardingActivity);

router.post(
  "/",
  authMiddleware, managersOnly,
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

router.delete(
  "/:id",
  authMiddleware, managersOnly,
  validateRequest({ params: z.object({ id: z.string() }) }),
  deleteOnboarding
);

export default router;
