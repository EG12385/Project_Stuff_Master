import express from "express";

import { z } from "zod";
import { validateRequest } from "zod-express-middleware";
import {
  emailSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "../libs/validate-schema.js";
import {
  loginUser,
  registerUser,
  acceptInvite,
  resetPasswordRequest,
  verifyEmail,
  verifyResetPasswordTokenAndResetPassword,
} from "../controllers/auth-controller.js";
import authMiddleware from "../middleware/auth-middleware.js";
import { disable, enable, newRecovery, setup, status, stepUp, verifyLogin } from "../controllers/two-factor.js";

const router = express.Router();

router.post(
  "/register",
  validateRequest({
    body: registerSchema,
  }),
  registerUser
);
router.post(
  "/login",
  validateRequest({
    body: loginSchema,
  }),
  loginUser,

);

// Two-factor authentication (authenticator app).
const code = z.object({ code: z.string().min(6).max(12) });
router.post("/2fa/verify", validateRequest({ body: z.object({ challengeToken: z.string().min(1), code: z.string().min(6).max(12) }) }), verifyLogin);
router.get("/2fa/status", authMiddleware, status);
router.post("/2fa/setup", authMiddleware, setup);
router.post("/2fa/enable", authMiddleware, validateRequest({ body: code }), enable);
router.post("/2fa/disable", authMiddleware, validateRequest({ body: z.object({ code: z.string().min(6).max(12), password: z.string().min(1) }) }), disable);
router.post("/2fa/recovery-codes", authMiddleware, validateRequest({ body: code }), newRecovery);
router.post("/2fa/step-up", authMiddleware, validateRequest({ body: code }), stepUp);

router.post(
  "/accept-invite",
  validateRequest({
    body: z.object({
      token: z.string().min(1),
      password: z.string().min(6),
    }),
  }),
  acceptInvite
);

router.post(
  "/verify-email",
  validateRequest({
    body: verifyEmailSchema,
  }),
  verifyEmail
);

router.post(
  "/reset-password-request",
  validateRequest({
    body: emailSchema,
  }),
  resetPasswordRequest
);

router.post(
  "/reset-password",
  validateRequest({
    body: resetPasswordSchema,
  }),
  verifyResetPasswordTokenAndResetPassword
);

export default router;