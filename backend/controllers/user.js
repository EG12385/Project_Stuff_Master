import User from "../models/user.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { sendEmail } from "../libs/send-email.js";

// List all users — the org member directory (admin tier: superadmin + admin).
const getAllUsers = async (req, res) => {
  try {
    const users = await User.find({})
      .select("name email role status regions departments title modules specialPermissions profilePicture reportsTo is2FAEnabled")
      .sort({ name: 1 });

    res.status(200).json(users);
  } catch (error) {
    console.error("Error fetching users:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// SuperAdmin: invite a new member. Creates an "invited" account (no password)
// and returns a set-password link (also emailed best-effort).
const inviteUser = async (req, res) => {
  try {
    const { email, name, role, regions, departments, title, modules, specialPermissions, authorizedProjects, reportsTo } = req.body;

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(400).json({ message: "That email address is already in use" });
    }

    const user = await User.create({
      email: email.toLowerCase(),
      name,
      role: role || "user",
      regions: regions || [],
      departments: departments || [],
      title: title || undefined,
      modules: modules || {},
      specialPermissions: specialPermissions || {},
      authorizedProjects: authorizedProjects || [],
      reportsTo: reportsTo || null,
      status: "invited",
      isEmailVerified: true, // invite email proves ownership; no separate verify step
    });

    const token = jwt.sign(
      { userId: user._id, purpose: "invite" },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );
    const inviteLink = `${process.env.FRONTEND_URL}/accept-invite?token=${token}`;

    // Best-effort email — the link is also returned so the SuperAdmin can send it.
    try {
      await sendEmail(
        user.email,
        "You've been invited to SLiM",
        `<p>Hi ${name},</p><p>You've been added to the SLiM portal. Click <a href="${inviteLink}">here</a> to set your password and sign in.</p>`
      );
    } catch (e) {
      console.log("invite email failed (link still returned):", e?.message);
    }

    const safe = user.toObject();
    delete safe.password;
    res.status(201).json({ user: safe, inviteLink });
  } catch (error) {
    console.error("Error inviting user:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// SuperAdmin: update another user's settings. For now this covers name +
// profile picture; user attributes (region/department/title/modules) will be
// added here when the invite/authorization phase lands.
const adminUpdateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: "User not found" });

    const allowed = [
      "name", "profilePicture", "role", "status",
      "regions", "departments", "title", "modules", "specialPermissions", "authorizedProjects", "reportsTo",
    ];
    if (req.body.reportsTo && String(req.body.reportsTo) === String(id)) {
      return res.status(400).json({ message: "A person cannot report to themselves" });
    }
    for (const field of allowed) {
      if (req.body[field] !== undefined) user[field] = req.body[field];
    }
    await user.save();

    const safe = user.toObject();
    delete safe.password;
    res.status(200).json(safe);
  } catch (error) {
    console.error("Error updating user:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("-password");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    delete user.password;

    // jfkd

    res.status(200).json(user);
  } catch (error) {
    console.error("Error fetching user profile:", error);

    res.status(500).json({ message: "Server error" });
  }
};

const updateUserProfile = async (req, res) => {
  try {
    const { name, profilePicture } = req.body;

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    user.name = name;
    user.profilePicture = profilePicture;

    await user.save();

    res.status(200).json(user);
  } catch (error) {
    console.error("Error updating user profile:", error);

    res.status(500).json({ message: "Server error" });
  }
};

const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    const user = await User.findById(req.user._id).select("+password");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (newPassword !== confirmPassword) {
      return res
        .status(400)
        .json({ message: "New password and confirm password do not match" });
    }

    const isPasswordValid = await bcrypt.compare(
      currentPassword,
      user.password
    );

    if (!isPasswordValid) {
      return res.status(403).json({ message: "Invalid old password" });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    user.password = hashedPassword;
    await user.save();

    res.status(200).json({ message: "Password updated successfully" });
  } catch (error) {
    console.error("Error changing password:", error);

    res.status(500).json({ message: "Server error" });
  }
};

// SuperAdmin: send a fresh set-password link to someone who was invited but has not set a password yet.
const resendInvite = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    if (user.status !== "invited") {
      return res.status(400).json({ message: "This member has already accepted their invite." });
    }
    const token = jwt.sign({ userId: user._id, purpose: "invite" }, process.env.JWT_SECRET, { expiresIn: "7d" });
    const inviteLink = `${process.env.FRONTEND_URL}/accept-invite?token=${token}`;
    let emailed = true;
    try {
      await sendEmail(
        user.email,
        "Your SLiM invite",
        `<p>Hi ${user.name},</p><p>Here is a new link to set your password and sign in to the SLiM portal: <a href="${inviteLink}">set my password</a>. It works for 7 days.</p>`
      );
    } catch (e) {
      emailed = false;
      console.log("resend invite email failed (link still returned):", e?.message);
    }
    res.status(200).json({ inviteLink, emailed });
  } catch (error) {
    console.error("Error resending invite:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export { getAllUsers, inviteUser, resendInvite, adminUpdateUser, getUserProfile, updateUserProfile, changePassword };