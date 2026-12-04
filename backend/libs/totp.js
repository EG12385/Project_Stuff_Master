import crypto from "node:crypto";

// Time-based one-time passwords (RFC 6238) for any standard authenticator app (Microsoft Authenticator, Google
// Authenticator, Authy, 1Password...). 6 digits, 30 second steps, SHA-1: the settings every authenticator app supports.
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const STEP = 30;
export const ISSUER = "ICTGlobe SLiM";

export const base32 = (buf) => {
  let bits = "", out = "";
  for (const b of buf) bits += b.toString(2).padStart(8, "0");
  for (let i = 0; i < bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)];
  return out;
};
const unbase32 = (s) => {
  let bits = "";
  for (const ch of s.replace(/=+$/, "").toUpperCase()) bits += B32.indexOf(ch).toString(2).padStart(5, "0");
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
};

export const newSecret = () => base32(crypto.randomBytes(20));

const hotp = (secret, counter) => {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac("sha1", unbase32(secret)).update(msg).digest();
  const o = h[h.length - 1] & 0xf;
  const n = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1e6).padStart(6, "0");
};
export const codeAt = (secret, ms = Date.now()) => hotp(secret, Math.floor(ms / 1000 / STEP));

// Returns the time step the code belongs to, or null. A step that was already used (or an older one) is refused, so a
// code that was seen over someone's shoulder cannot be used a second time. One step either side allows for clock drift.
export const verifyCode = (secret, code, lastStep = 0, ms = Date.now()) => {
  const c = String(code || "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(c)) return null;
  const now = Math.floor(ms / 1000 / STEP);
  for (const d of [0, -1, 1]) {
    const step = now + d;
    if (step <= lastStep) continue;
    const want = Buffer.from(hotp(secret, step));
    if (crypto.timingSafeEqual(want, Buffer.from(c))) return step;
  }
  return null;
};

// For set-up help only: if a wrong code matches this key at another time, return how many 30-second steps away (up to 2 hours
// either side). Null when it matches nowhere, which means it came from a different entry in the app or the key was mistyped.
export const driftSteps = (secret, code, ms = Date.now()) => {
  const c = String(code || "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(c)) return null;
  const now = Math.floor(ms / 1000 / STEP);
  for (let d = -240; d <= 240; d++) if (hotp(secret, now + d) === c) return d;
  return null;
};

export const otpauthUri = (email, secret) =>
  `otpauth://totp/${encodeURIComponent(`${ISSUER}:${email}`)}?secret=${secret}&issuer=${encodeURIComponent(ISSUER)}&algorithm=SHA1&digits=6&period=${STEP}`;

/* ---------- the secret is encrypted at rest (AES-256-GCM, key from the server's environment) ---------- */
const key = () => crypto.createHash("sha256").update(String(process.env.TWOFA_KEY || process.env.JWT_SECRET || "")).digest();
export const seal = (plain) => {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
};
export const unseal = (sealed) => {
  const [iv, tag, enc] = String(sealed).split(".").map((s) => Buffer.from(s, "base64"));
  const d = crypto.createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
};

/* ---------- recovery codes: shown once, stored only as hashes ---------- */
export const newRecoveryCodes = (n = 10) => Array.from({ length: n }, () => { const h = crypto.randomBytes(5).toString("hex"); return `${h.slice(0, 5)}-${h.slice(5)}`; });
export const hashCode = (code) => crypto.createHash("sha256").update(String(code).trim().toLowerCase().replace(/\s/g, "")).digest("hex");
