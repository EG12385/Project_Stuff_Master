import express from "express";
import { z } from "zod";
import { validateRequest } from "zod-express-middleware";
import authMiddleware from "../middleware/auth-middleware.js";
import {
  getOnboardings,
  getOnboardingActivity,
  createOnboarding,
  updateOnboarding,
  deleteOnboarding,
} from "../controllers/onboarding.js";

const router = express.Router();

const onboardingBody = z.object({
  name: z.string().min(1),
  accountId: z.string().optional(),
  type: z.enum(["Reseller", "Business Partner", "Enterprise", "Direct", "Other", ""]).optional(),
  activeDate: z.string().optional(),
  salesRep: z.string().optional(),
  branch: z.enum(["ICT North", "ICT South", "Enterprise", ""]).optional(),
  monthTab: z.string().optional(),
  status: z.enum(["New", "Active", "Suspended", "Inactive", "Vetting", "Declined"]).optional(),
  mra: z.enum(["Pending", "Yes", "No"]).optional(),
  nrc: z.enum(["Pending", "Yes", "No"]).optional(),
  nda: z.enum(["Pending", "Yes", "No"]).optional(),
  sla: z.enum(["", "Standard", "Premium", "Enterprise"]).optional(),
  totalValue: z.number().optional(),
  numClients: z.number().optional(),
  notes: z.string().optional(),
  commission: z.record(z.any()).optional(),
});

router.get("/", authMiddleware, getOnboardings);

router.get("/activity", authMiddleware, getOnboardingActivity);

router.post(
  "/",
  authMiddleware,
  validateRequest({ body: onboardingBody }),
  createOnboarding
);

router.put(
  "/:id",
  authMiddleware,
  validateRequest({
    params: z.object({ id: z.string() }),
    body: onboardingBody.partial(),
  }),
  updateOnboarding
);

router.delete(
  "/:id",
  authMiddleware,
  validateRequest({ params: z.object({ id: z.string() }) }),
  deleteOnboarding
);

export default router;
