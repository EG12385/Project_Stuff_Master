// A major deal: a SOF that has just been signed and is worth R200 000 or more in ANY of three ways (Estelle, 2026-12-17):
//   - monthly MRC,   - once-off NRC,   - the whole contract value (recurring lines x their term).
// Only the rep's manager is told (set in Members, "reports to"), by a notice under the bell and an email. Nothing else on the page changes.
export const MAJOR_DEAL_LIMIT = Number(process.env.MAJOR_DEAL_LIMIT) || 200000;

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const rand = (v) => `R${Math.round(v).toLocaleString("en-ZA")}`;

// Which of the three values reach the limit (empty = not a major deal).
export const criteriaOf = (r, limit = MAJOR_DEAL_LIMIT) => [
  num(r.mrc) >= limit ? `monthly MRC ${rand(num(r.mrc))}` : "",
  num(r.nrc) >= limit ? `once-off NRC ${rand(num(r.nrc))}` : "",
  num(r.contract) >= limit ? `contract value ${rand(num(r.contract))}` : "",
].filter(Boolean);

export const majorDeals = (rows, limit = MAJOR_DEAL_LIMIT) =>
  (Array.isArray(rows) ? rows : []).map((r) => ({ sof: String(r.sof ?? "").trim(), account: String(r.account ?? ""), company: String(r.company ?? ""), rep: String(r.rep ?? ""), signedOn: String(r.signed_on ?? "").slice(0, 10), mrc: num(r.mrc), nrc: num(r.nrc), contract: num(r.contract), term: num(r.term), criteria: criteriaOf(r, limit) }))
    .filter((d) => d.sof && d.criteria.length);

export const dealText = (d) => `${d.company || d.account} (${d.account}) signed SOF ${d.sof}${d.signedOn ? ` on ${d.signedOn}` : ""}, sold by ${d.rep || "no rep"}.\nWorth: ${d.criteria.join(", ")}.\n(Monthly MRC ${rand(d.mrc)}, once-off NRC ${rand(d.nrc)}, contract value ${rand(d.contract)}${d.term > 1 ? `, ${d.term} month term` : ", month to month"}.)`;
