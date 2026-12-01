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
  const started = c.checks.length > 0 || c.documents.some((d) => d.review?.state && d.review.state !== "pending");
  return started ? "in_progress" : "pending";
};

