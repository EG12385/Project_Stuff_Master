import { REQUIREMENTS } from "./vetting-requirements.js";

// Shared by the Vetting and Performance controllers.
export const fullName = (c) => [c.subject?.forename, c.subject?.forename2, c.subject?.surname].filter(Boolean).join(" ");

// Division = the branch the customer belongs to, as named on the Onboarding page.
export const DIVISION = { "ICT North": "ICTGlobe Northern", "ICT South": "ICTGlobe Southern", Enterprise: "ICTGlobe Enterprise" };
export const CUSTOMER_TYPE = { individual: "Individual", business: "Business" };

// The stage the vetting officer sees. Pending = submitted, nobody has touched it; In progress = the officer has started
// (a document reviewed or a check run); Awaiting information = sent back to the rep; Complete = approved or declined.
export const stageOf = (c) => {
  if (c.status === "draft") return "not_submitted";
  if (c.status === "more_info") return "awaiting_info";
  if (c.status === "approved" || c.status === "declined") return "complete";
  if (c.directorApproval?.required) return "director";
  const started = c.checks.length > 0 || c.documents.some((d) => d.review?.state && d.review.state !== "pending");
  return started ? "in_progress" : "pending";
};

// What is still outstanding on a customer on the way in, in plain words (for the Performance pipeline). `onboarded` = an
// approved customer that already has an Onboarding record. Returns a short list; empty means nothing is outstanding.
export const outstandingOf = (c, onboarded = false) => {
  const required = (REQUIREMENTS[c.customerType] || []).filter((r) => r.required);
  const has = (kind) => c.documents.find((d) => d.kind === kind);
  const missing = required.filter((r) => !has(r.kind));
  const flagged = required.filter((r) => has(r.kind)?.review?.state === "issue");
  if (c.status === "draft") {
    return missing.length ? [`${missing.length} of ${required.length} documents still to upload: ${missing.map((r) => r.label.replace(/, signed$/, "")).join(", ")}`] : ["Ready for the sales rep to submit"];
  }
  if (c.status === "more_info") {
    const out = [];
    if (flagged.length) out.push(`Replace: ${flagged.map((r) => r.label.replace(/, signed$/, "")).join(", ")}`);
    if (missing.length) out.push(`Upload: ${missing.map((r) => r.label.replace(/, signed$/, "")).join(", ")}`);
    if (c.decision?.reason) out.push(`Vetting asked: ${c.decision.reason}`);
    return out.length ? out : ["Waiting for the sales rep"];
  }
  if (c.status === "in_vetting" && c.directorApproval?.required) return ["Awaiting director approval"];
  if (c.status === "in_vetting") {
    const unreviewed = required.filter((r) => has(r.kind) && (!has(r.kind).review?.state || has(r.kind).review.state === "pending"));
    const out = [];
    if (unreviewed.length) out.push(`${unreviewed.length} document${unreviewed.length > 1 ? "s" : ""} to review`);
    if (!c.checks.length) out.push("Credit check not run");
    return out.length ? out : ["Waiting for the vetting decision"];
  }
  if (c.status === "approved") return onboarded ? [] : ["Approved. Ready to add to Onboarding"];
  return [];
};

