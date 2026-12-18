import { CLIENT_SUPPORT_ID, demoMode, getCard, metabaseConfig } from "../libs/metabase.js";
import { shapeTickets, supportKey } from "../libs/client-support.js";
import { buildClient, buildNinjaClients, accountOf } from "../libs/client.js";
import { ALUXIUM_LINK_ORIGIN } from "../libs/order-links.js";
import { DIVISIONS } from "../libs/performance-divisions.js";
import { isCommercialKey } from "../libs/commercial.js";
import { canOpenDivision, isDivisionManager } from "../libs/performance-access.js";
import { isAdminTier } from "../libs/authz.js";
import { recordActivity } from "../libs/index.js";
import ClientVoiceLink from "../models/client-voice-link.js";
import ProductCategory from "../models/tools-product-category.js";
import { buildProductMix } from "../libs/product-mix.js";

// One client account of a Commercial division. Who may open it: admins, division managers who can open the division, and the CRM the
// account is linked to in billing (the people who belong to the division otherwise see only their own clients).
const norm = (s) => String(s ?? "").trim().toLowerCase();
const ACCOUNT_CARDS = [492, 493, 494, 495, 496, 497, 551, 549, 552];

const ownsClient = (user, header) => isAdminTier(user) || isDivisionManager(user) || String(header?.crm || "").split(",").map(norm).includes(norm(user.name));
const divisionFor = (key) => { const d = DIVISIONS.find((x) => x.key === key); return d && isCommercialKey(key) ? d : null; };

export const getClient = async (req, res) => {
  try {
    const key = String(req.params.key || "");
    const division = DIVISIONS.find((d) => d.key === key);
    if (!division || !isCommercialKey(key)) return res.status(404).json({ message: "Division not found" });
    if (!canOpenDivision(req.user, division)) return res.status(403).json({ message: "You do not have access to this division" });
    const account = accountOf(`${req.params.account} - `) || String(req.params.account || "");
    const got = await Promise.all(ACCOUNT_CARDS.map((id) => getCard(id, { text: account })));
    const data = Object.fromEntries(ACCOUNT_CARDS.map((id, i) => [id, got[i].rows]));
    if (got[0].ok === false) return res.status(502).json({ message: "The client records could not be loaded from Metabase just now" });
    if (!data[492]?.length) return res.status(404).json({ message: "No client with that account number in billing" });
    if (!ownsClient(req.user, data[492][0])) return res.status(403).json({ message: "This client belongs to another sales rep" });
    // The Aluxium order of each SOF (question 498 takes the SOF numbers). A failure only means no links.
    const refs = [...new Set(data[494].map((r) => String(r.sof ?? "")).filter((r) => /^\d{5,6}$/.test(r)))].sort();
    if (refs.length) { try { data[498] = (await getCard(498, { text: refs.join(",") })).rows; } catch { data[498] = []; } }
    // The open quotes of this account (question 449 holds every open quote), with their Aluxium orders (question 490).
    let openQuotes = [];
    try {
      const mine = (await getCard(449)).rows.filter((q) => norm(q.account) === norm(account));
      const refs = [...new Set(mine.map((q) => String(q.reference ?? "")).filter((r) => /^\d{5,6}$/.test(r)))].sort();
      const leads = refs.length ? new Map((await getCard(490, { text: refs.join(",") })).rows.map((l) => [String(l.quote_ref), l])) : new Map();
      openQuotes = mine.map((q) => { const l = leads.get(String(q.reference)); return { reference: String(q.reference), rep: q.rep, issued_on: q.issued_on, age_days: q.age_days, mrc: q.mrc, nrc: q.nrc, order_ref: l?.order_ref ? `OR#${l.order_ref}` : "", url: l ? `${ALUXIUM_LINK_ORIGIN}/web#id=${l.lead_id}&model=crm.lead&view_type=form` : "" }; }).sort((a, b) => b.age_days - a.age_days);
    } catch { openQuotes = []; }
    const client = buildClient(data);
    // A reseller or business partner: the clients Ninja holds under it, with their services (question 550). A failure only means no table.
    let ninjaClients = null;
    if (client.kind !== "direct") { try { ninjaClients = buildNinjaClients((await getCard(550, { text: account })).rows, { sofs: client.sofs, products: client.productsInUse }); } catch { ninjaClients = null; } }
    // The customer count: billing's own customers under the account, otherwise the clients Ninja holds under it.
    if (!client.summary.customers && ninjaClients?.clients.length) { client.summary.customers = ninjaClients.clients.length; client.summary.customers_from = "Ninja"; }
    // The product mix against the Product Wheel (Tools). A failure only means no mix.
    let productMix = null;
    try {
      const cats = await ProductCategory.find().sort({ order: 1 }).lean();
      const nm = Object.fromEntries((ninjaClients?.mix || []).map((m) => [m.key, m.total]));
      productMix = cats.length ? buildProductMix(cats, client.serviceSummary.rows, { ninja: nm, voice: client.voice }) : null;
    } catch { productMix = null; }
    const times = got.map((g) => g.at).filter(Boolean);
    res.status(200).json({ ...client, openQuotes, ninjaClients, productMix, division: key, divisionName: division.name, live: metabaseConfig().configured && !demoMode(), demo: demoMode(), updatedAt: times.length ? new Date(Math.min(...times)).toISOString() : null, stale: got.some((g) => g.stale && g.ok), missing: got.filter((g) => !g.ok).length });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Ninja clients that match a name or code, to link a billing account to its Ninja account.
export const searchNinja = async (req, res) => {
  try {
    if (!divisionFor(req.params.key) || !canOpenDivision(req.user, divisionFor(req.params.key))) return res.status(403).json({ message: "You do not have access to this division" });
    const head = (await getCard(492, { text: req.params.account })).rows[0];
    if (!head || !ownsClient(req.user, head)) return res.status(403).json({ message: "This client belongs to another sales rep" });
    const q = String(req.query.q || "").trim();
    const r = await getCard(547, { text: q });
    res.status(200).json({ matches: q.length >= 2 ? r.rows.map((x) => ({ account: x.account_number, company: x.company, voiceMonths: x.voice_months, customersBilled: x.customers_billed })) : [] });
  } catch (error) { console.log(error); res.status(500).json({ message: "Internal server error" }); }
};

// Link (or unlink, with an empty ninjaAccount) the billing account to a Ninja account.
export const saveVoiceLink = async (req, res) => {
  try {
    const division = divisionFor(req.params.key);
    if (!division || !canOpenDivision(req.user, division)) return res.status(403).json({ message: "You do not have access to this division" });
    const account = String(req.params.account).toUpperCase();
    const head = (await getCard(492, { text: account })).rows[0];
    if (!head) return res.status(404).json({ message: "No client with that account number in billing" });
    if (!ownsClient(req.user, head)) return res.status(403).json({ message: "This client belongs to another sales rep" });
    const ninjaAccount = String(req.body.ninjaAccount || "").trim();
    if (!ninjaAccount) await ClientVoiceLink.deleteOne({ account });
    else await ClientVoiceLink.findOneAndUpdate({ account }, { $set: { ninjaAccount, ninjaName: String(req.body.ninjaName || "").slice(0, 120), updatedBy: req.user._id, updatedByName: req.user.name || "" } }, { upsert: true, setDefaultsOnInsert: true });
    await recordActivity(req.user._id, "updated_performance", "Performance", undefined, { action: "Updated", subject: `${account} voice link`, description: ninjaAccount ? `linked ${account} to the Ninja account ${ninjaAccount}` : `removed the Ninja link of ${account}` });
    res.status(200).json({ ok: true });
  } catch (error) { console.log(error); res.status(500).json({ message: "Internal server error" }); }
};

// The billing accounts that match a client's name (for a client whose name carries no account number). Only accounts the person may open.
export const lookupClient = async (req, res) => {
  try {
    const division = divisionFor(req.params.key);
    if (!division || !canOpenDivision(req.user, division)) return res.status(403).json({ message: "You do not have access to this division" });
    const r = await getCard(548, { text: String(req.query.name || "").trim() });
    res.status(200).json({ matches: r.rows.filter((x) => ownsClient(req.user, x)).map((x) => ({ account: x.account, company: x.company, type: x.type, crm: x.crm })) });
  } catch (error) { console.log(error); res.status(500).json({ message: "Internal server error" }); }
};

// Search a client name or account number across the division: which CRM each account is linked to. Open to everyone who can open the division page (the
// client page itself still has its own access rule).
export const findClients = async (req, res) => {
  try {
    const division = divisionFor(req.params.key);
    if (!division || !canOpenDivision(req.user, division)) return res.status(403).json({ message: "You do not have access to this division" });
    const r = await getCard(548, { text: String(req.query.q || "").trim() });
    res.status(200).json({ matches: r.rows.map((x) => ({ account: x.account, company: x.company, type: x.type, crm: x.crm || "", partnerAccount: x.partner_account || "", canOpen: ownsClient(req.user, { crm: x.crm }) })) });
  } catch (error) { console.log(error); res.status(500).json({ message: "Internal server error" }); }
};

// The support tickets of this client account (Aluxium): its own tickets and those logged by its customers, the last 400 days. The page picks the period.
// Same access rule as the client page itself: admins, division managers and the CRM the account is linked to.
export const getClientSupport = async (req, res) => {
  try {
    const key = String(req.params.key || "");
    const division = divisionFor(key);
    if (!division) return res.status(404).json({ message: "Division not found" });
    if (!canOpenDivision(req.user, division)) return res.status(403).json({ message: "You do not have access to this division" });
    const account = String(req.params.account || "");
    const head = await getCard(492, { text: account });
    if (head.ok === false) return res.status(502).json({ message: "The client records could not be loaded from Metabase just now" });
    if (!head.rows?.length) return res.status(404).json({ message: "No client with that account number in billing" });
    if (!ownsClient(req.user, head.rows[0])) return res.status(403).json({ message: "This client belongs to another sales rep" });
    const base = await getCard(495, { text: account });
    const asked = supportKey(account, head.rows[0].company, (base.rows || []).map((r) => r.company));
    const got = await getCard(CLIENT_SUPPORT_ID, { text: asked });
    const times = [head.at, got.at].filter(Boolean);
    res.status(200).json({
      account, company: head.rows[0].company, customers: (base.rows || []).length,
      tickets: shapeTickets(got.rows), capped: (got.rows || []).length >= 2000,
      available: got.ok !== false, live: metabaseConfig().configured && !demoMode(), demo: demoMode(),
      updatedAt: times.length ? new Date(Math.min(...times)).toISOString() : null, stale: !!got.stale && got.ok,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Internal server error" });
  }
};
