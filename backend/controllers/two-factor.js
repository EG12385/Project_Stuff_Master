import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import QRCode from "qrcode";
import User from "../models/user.js";
import { driftSteps, hashCode, newRecoveryCodes, newSecret, otpauthUri, seal, unseal, verifyCode } from "../libs/totp.js";

// Two-factor authentication (authenticator app). Policy in the server .env:
//   TWOFA_REQUIRED = off (default, until go-live) | admins (Admin and Super Admin) | all (everyone who signs in, clients included)
// "Required" means the person must set it up before they can use the rest of SLiM (see auth-middleware).
export const POLICY = () => String(process.env.TWOFA_REQUIRED || "off").toLowerCase();
export const isRequiredFor = (u) => {
  if (!u) return false;
  const p = POLICY();
  return p === "all" || (p === "admins" && (u.role === "admin" || u.role === "superadmin"));
};

const MAX_FAILS = 5, LOCK_MIN = 10;
const fail = (res, status, message, extra = {}) => res.status(status).json({ message, ...extra });
const oops = (res, e) => { console.log(e); res.status(500).json({ message: "Internal server error" }); };
const log = (u, action, by = "") => { u.twoFALog = [...(u.twoFALog || []), { at: new Date(), action, by }].slice(-30); };

// Checks a 6-digit code (or a recovery code) for a user loaded with the 2FA fields. Counts failures and locks for a while after
// too many. Returns { ok, kind } or { ok:false, message }.
const check = async (u, raw) => {
  if (u.twoFALockedUntil && u.twoFALockedUntil > new Date()) return { ok: false, message: `Too many wrong codes. Try again in ${Math.ceil((u.twoFALockedUntil - new Date()) / 60000)} minutes.`, locked: true };
  const code = String(raw || "").trim();
  let ok = false, kind = "";
  if (u.twoFASecret) {
    const step = verifyCode(unseal(u.twoFASecret), code, u.twoFALastStep || 0);
    if (step) { u.twoFALastStep = step; ok = true; kind = "app"; }
  }
  if (!ok && /^[0-9a-f]{5}-?[0-9a-f]{5}$/i.test(code)) {
    const plain = code.replace("-", "").toLowerCase();
    const h = hashCode(`${plain.slice(0, 5)}-${plain.slice(5)}`);
    const i = (u.twoFARecovery || []).indexOf(h);
    if (i >= 0) { u.twoFARecovery.splice(i, 1); ok = true; kind = "recovery"; log(u, "Recovery code used"); }
  }
  if (ok) { u.twoFAFails = 0; u.twoFALockedUntil = undefined; return { ok, kind }; }
  u.twoFAFails = (u.twoFAFails || 0) + 1;
  if (u.twoFAFails >= MAX_FAILS) { u.twoFALockedUntil = new Date(Date.now() + LOCK_MIN * 60000); u.twoFAFails = 0; log(u, "Locked after wrong codes"); }
  return { ok: false, message: "That code is not right. Check the code in your authenticator app and try again." };
};

const full = (id) => User.findById(id).select("+twoFASecret +twoFAPending +twoFALastStep +twoFARecovery +twoFAFails +twoFALockedUntil +twoFALog +password");

/* ---------- signed in ---------- */
export const status = async (req, res) => {
  try {
    const u = await full(req.user._id);
    res.status(200).json({ enabled: !!u.is2FAEnabled, enabledAt: u.twoFAEnabledAt || null, recoveryLeft: (u.twoFARecovery || []).length, required: isRequiredFor(u), policy: POLICY() });
  } catch (e) { oops(res, e); }
};

export const setup = async (req, res) => {
  try {
    const u = await full(req.user._id);
    if (u.is2FAEnabled) return fail(res, 409, "Two-factor authentication is already on. Turn it off first to set it up again.");
    const secret = newSecret();
    u.twoFAPending = seal(secret);
    await u.save();
    const uri = otpauthUri(u.email, secret);
    res.status(200).json({ secret, uri, qr: await QRCode.toDataURL(uri, { margin: 1, width: 220 }) });
  } catch (e) { oops(res, e); }
};

export const enable = async (req, res) => {
  try {
    const u = await full(req.user._id);
    if (u.is2FAEnabled) return fail(res, 409, "Two-factor authentication is already on.");
    if (!u.twoFAPending) return fail(res, 409, "Start the set-up first.");
    if (u.twoFALockedUntil && u.twoFALockedUntil > new Date()) return fail(res, 429, "Too many wrong codes. Try again in a few minutes.");
    const step = verifyCode(unseal(u.twoFAPending), req.body.code, 0);
    if (!step) {
      u.twoFAFails = (u.twoFAFails || 0) + 1;
      if (u.twoFAFails >= MAX_FAILS) { u.twoFALockedUntil = new Date(Date.now() + LOCK_MIN * 60000); u.twoFAFails = 0; }
      await u.save();
      const d = driftSteps(unseal(u.twoFAPending), req.body.code);
      const mins = d === null ? null : Math.round(Math.abs(d) / 2);
      const why = d === null
        ? " This code does not match the key on screen at any time. It is probably from a different entry in your app, or the key was typed wrongly. Delete older entries for this app and add the key again."
        : mins < 1 ? "" : " Your phone's clock looks about " + mins + " minute" + (mins === 1 ? "" : "s") + (d > 0 ? " ahead of" : " behind") + " the server. Set the phone's date, time and time zone to automatic, then try again.";
      return fail(res, 400, "That code is not right. Check the code in your authenticator app and try again." + why);
    }
    const codes = newRecoveryCodes();
    u.twoFASecret = u.twoFAPending; u.twoFAPending = undefined; u.twoFALastStep = step;
    u.twoFARecovery = codes.map(hashCode);
    u.is2FAEnabled = true; u.twoFAEnabledAt = new Date(); u.twoFAFails = 0;
    log(u, "Turned on", u.name);
    await u.save();
    res.status(200).json({ enabled: true, recoveryCodes: codes });
  } catch (e) { oops(res, e); }
};

// Turning it off needs the password AND a current code.
export const disable = async (req, res) => {
  try {
    const u = await full(req.user._id);
    if (!u.is2FAEnabled) return fail(res, 409, "Two-factor authentication is not on.");
    if (isRequiredFor(u)) return fail(res, 403, "Two-factor authentication is required for your role, so it cannot be turned off.");
    if (!(await bcrypt.compare(String(req.body.password || ""), u.password))) return fail(res, 400, "Your password is not right.");
    const r = await check(u, req.body.code);
    if (!r.ok) { await u.save(); return fail(res, r.locked ? 429 : 400, r.message); }
    u.is2FAEnabled = false; u.twoFASecret = undefined; u.twoFAPending = undefined; u.twoFARecovery = []; u.twoFAEnabledAt = undefined; u.twoFALastStep = 0;
    log(u, "Turned off", u.name);
    await u.save();
    res.status(200).json({ enabled: false });
  } catch (e) { oops(res, e); }
};

export const newRecovery = async (req, res) => {
  try {
    const u = await full(req.user._id);
    if (!u.is2FAEnabled) return fail(res, 409, "Two-factor authentication is not on.");
    const r = await check(u, req.body.code);
    if (!r.ok) { await u.save(); return fail(res, r.locked ? 429 : 400, r.message); }
    const codes = newRecoveryCodes();
    u.twoFARecovery = codes.map(hashCode);
    log(u, "New recovery codes", u.name);
    await u.save();
    res.status(200).json({ recoveryCodes: codes });
  } catch (e) { oops(res, e); }
};

// Re-checks a code for an action that needs extra care (for example opening a client's documents). Returns a short-lived
// token that the protected routes ask for in the x-step-up header (see requireStepUp).
export const stepUp = async (req, res) => {
  try {
    const u = await full(req.user._id);
    if (!u.is2FAEnabled) return fail(res, 409, "Turn on two-factor authentication first.", { code: "2FA_SETUP_REQUIRED" });
    const r = await check(u, req.body.code);
    await u.save();
    if (!r.ok) return fail(res, r.locked ? 429 : 400, r.message);
    const minutes = 10;
    res.status(200).json({ stepUpToken: jwt.sign({ userId: u._id, purpose: "step-up" }, process.env.JWT_SECRET, { expiresIn: `${minutes}m` }), expiresInMinutes: minutes });
  } catch (e) { oops(res, e); }
};

/* ---------- finishing a sign-in (no token yet) ---------- */
export const verifyLogin = async (req, res) => {
  try {
    let d;
    try { d = jwt.verify(req.body.challengeToken, process.env.JWT_SECRET); } catch { return fail(res, 401, "That sign-in has timed out. Please sign in again."); }
    if (d.purpose !== "2fa-challenge") return fail(res, 401, "Please sign in again.");
    const u = await full(d.userId);
    if (!u || u.status === "disabled" || !u.is2FAEnabled) return fail(res, 401, "Please sign in again.");
    const r = await check(u, req.body.code);
    if (!r.ok) { await u.save(); return fail(res, r.locked ? 429 : 400, r.message); }
    const token = jwt.sign({ userId: u._id, purpose: "login" }, process.env.JWT_SECRET, { expiresIn: d.remember ? "30d" : "7d" });
    u.lastLogin = new Date();
    await u.save();
    const user = (await User.findById(u._id)).toObject();
    delete user.password;
    res.status(200).json({ message: "Login successful", token, user, usedRecoveryCode: r.kind === "recovery", recoveryLeft: u.twoFARecovery.length });
  } catch (e) { oops(res, e); }
};

/* ---------- Super Admin: someone lost their phone and their recovery codes ---------- */
export const adminReset = async (req, res) => {
  try {
    const u = await full(req.params.id);
    if (!u) return fail(res, 404, "User not found");
    u.is2FAEnabled = false; u.twoFASecret = undefined; u.twoFAPending = undefined; u.twoFARecovery = []; u.twoFAEnabledAt = undefined; u.twoFALastStep = 0; u.twoFAFails = 0; u.twoFALockedUntil = undefined;
    log(u, "Reset by a Super Admin", req.user.name || "");
    await u.save();
    res.status(200).json({ enabled: false });
  } catch (e) { oops(res, e); }
};

// Route guard for sensitive data: the request must carry a valid step-up token for the signed-in user.
export const requireStepUp = (req, res, next) => {
  try {
    const d = jwt.verify(String(req.headers["x-step-up"] || ""), process.env.JWT_SECRET);
    if (d.purpose === "step-up" && String(d.userId) === String(req.user._id)) return next();
  } catch { /* fall through */ }
  return res.status(403).json({ message: "Confirm with your authenticator code to open this.", code: "STEP_UP_REQUIRED" });
};
