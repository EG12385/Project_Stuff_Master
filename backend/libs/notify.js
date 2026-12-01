import Notification from "../models/notification.js";
import User from "../models/user.js";
import { sendEmail } from "./send-email.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Addresses we never send real mail to (test accounts).
const isTestAddress = (email) => /@example\.(local|com|org)$/i.test(email || "");

const emailHtml = ({ title, body, link, fromName }) => {
  const url = link ? `${process.env.FRONTEND_URL || ""}${link}` : "";
  return `<div style="font-family:Arial,sans-serif;font-size:14px;color:#222;max-width:560px">
<h3 style="margin:0 0 8px">${esc(title)}</h3>
${body ? `<p style="margin:0 0 12px;white-space:pre-line">${esc(body)}</p>` : ""}
${url ? `<p style="margin:0 0 12px"><a href="${esc(url)}" style="background:#2563eb;color:#fff;padding:8px 14px;border-radius:6px;text-decoration:none">Open in SLiM</a></p>` : ""}
<p style="color:#777;font-size:12px;margin:16px 0 0">${fromName ? `From ${esc(fromName)}. ` : ""}This message was sent by the ICTGlobe SLiM portal. You can also find it under the bell icon at the top of the portal.</p></div>`;
};

/**
 * Tell one or more users something. It always appears under their bell; when email is true it is also mailed.
 * Never throws: a failed email must not break the action that caused it.
 *   notify(users, { kind, title, body, link, fromName }, { email: true })
 * `users` can be user documents or ids; duplicates are removed.
 */
export const notify = async (users, { kind = "update", title, body = "", link = "", fromName = "" }, { email = false } = {}) => {
  try {
    const ids = [...new Set((Array.isArray(users) ? users : [users]).filter(Boolean).map((u) => String(u._id || u)))];
    if (ids.length === 0) return 0;
    await Notification.insertMany(ids.map((user) => ({ user, kind, title, body, link, fromName })));
    if (email) {
      const people = await User.find({ _id: { $in: ids } }, "email name").lean();
      for (const p of people) {
        if (!p.email || isTestAddress(p.email)) continue;
        await sendEmail(p.email, title, emailHtml({ title, body, link, fromName }));
      }
    }
    return ids.length;
  } catch (error) {
    console.log("notify failed", error);
    return 0;
  }
};
