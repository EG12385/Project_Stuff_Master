import express from "express";
import authenticateUser from "../middleware/auth-middleware.js";
import { requireRole } from "../middleware/role-middleware.js";
import {
  changePassword,
  getAllUsers,
  inviteUser,
  resendInvite,
  adminUpdateUser,
  getUserProfile,
  updateUserProfile,
} from "../controllers/user.js";
import { z } from "zod";
import { validateRequest } from "zod-express-middleware";

import { SPECIAL_KEY } from "../libs/special-permissions.js";
import { adminReset } from "../controllers/two-factor.js";

const router = express.Router();

router.get(
  "/",
  authenticateUser,
  requireRole("superadmin", "admin"),
  getAllUsers
);

// SuperAdmin-only: invite a new member.
router.post(
  "/invite",
  authenticateUser,
  requireRole("superadmin"),
  validateRequest({
    body: z.object({
      email: z.string().email(),
      name: z.string().min(1),
      role: z.enum(["superadmin", "admin", "user", "client"]).optional(),
      regions: z.array(z.string()).optional(),
      departments: z.array(z.string()).optional(),
      title: z.string().optional(),
      modules: z.record(z.boolean()).optional(),
      specialPermissions: z.record(z.string().regex(SPECIAL_KEY), z.boolean()).optional(),
      authorizedProjects: z.array(z.string()).optional(),
      reportsTo: z.string().regex(/^[a-f0-9]{24}$/).nullable().optional(),
    }),
  }),
  inviteUser
);

// SuperAdmin-only: send a new set-password link to a member who has not accepted yet.
router.post(
  "/:id/resend-invite",
  authenticateUser,
  requireRole("superadmin"),
  resendInvite
);

router.get("/profile", authenticateUser, getUserProfile);
router.put(
  "/profile",
  authenticateUser,
  validateRequest({
    body: z.object({
      name: z.string(),
      profilePicture: z.string().optional(),
    }),
  }),
  updateUserProfile
);

router.put(
  "/change-password",
  authenticateUser,
  validateRequest({
    body: z.object({
      currentPassword: z.string(),
      newPassword: z.string(),
      confirmPassword: z.string(),
    }),
  }),
  changePassword
);

// SuperAdmin-only: update another user's settings (name / profile picture now).
router.patch(
  "/:id",
  authenticateUser,
  requireRole("superadmin"),
  validateRequest({
    params: z.object({ id: z.string() }),
    body: z.object({
      name: z.string().optional(),
      profilePicture: z.string().optional(),
      role: z.enum(["superadmin", "admin", "user", "client"]).optional(),
      status: z.enum(["invited", "active", "disabled"]).optional(),
      regions: z.array(z.string()).optional(),
      departments: z.array(z.string()).optional(),
      title: z.string().optional(),
      modules: z.record(z.boolean()).optional(),
      specialPermissions: z.record(z.string().regex(SPECIAL_KEY), z.boolean()).optional(),
      authorizedProjects: z.array(z.string()).optional(),
      reportsTo: z.string().regex(/^[a-f0-9]{24}$/).nullable().optional(),
    }),
  }),
  adminUpdateUser
);

// Super Admin: switch off someone's two-factor authentication (lost phone and recovery codes). They set it up again on their next sign-in.
router.post(
  "/:id/2fa-reset",
  authenticateUser,
  requireRole("superadmin"),
  validateRequest({ params: z.object({ id: z.string().regex(/^[a-f0-9]{24}$/) }) }),
  adminReset
);

export default router;