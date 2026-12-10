// Links to an order in Aluxium (the CRM). Every order reference on a page (OR#145251) should open its Aluxium record in a new tab.
// The billing control question (463) gives the exact link for each order; any other list builds the same link from the order number,
// using the address of the ones it knows. Nothing is guessed when no Aluxium address is known: the reference is then plain text.

// "OR#145251", "145251" or 145251 -> "145251"; anything without a long number -> "".
export const orderNo = (ref) => (/\d{5,}/.exec(String(ref ?? "")) || [""])[0];

// The address of the order records. Pages without a billing control question (Operations) use this one.
export const ALUXIUM_LINK_ORIGIN = (process.env.ALUXIUM_LINK_URL || "https://crm.ictglobe.co.za").replace(/\/+$/, "");

export const linkMaker = (knownRows = [], fallbackOrigin = "") => {
  const exact = new Map();
  let origin = "";
  for (const r of knownRows) {
    if (!r?.url) continue;
    exact.set(String(r.order_id), r.url);
    if (!origin) { try { origin = new URL(r.url).origin; } catch { /* not a link */ } }
  }
  return (ref) => {
    const no = orderNo(ref);
    if (!no) return undefined;
    return exact.get(no) || ((origin || fallbackOrigin) ? `${origin || fallbackOrigin}/web#id=${no}&model=crm.lead&view_type=form` : undefined);
  };
};
