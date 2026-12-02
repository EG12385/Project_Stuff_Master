// The vetting officer's acceptance criteria for a credit check result. A result MEETS the criteria when it shows no
// judgments, no collections, no adverse records, the person is not under debt review, the identity matched, there is no
// fraud alert and there is a credit history to judge. Anything else is a potential risk: it needs Director approval
// (decided in the Experian system itself, so SLiM never holds the detailed report). Only the vetting officer, a vetting
// director and a Super Admin ever see the result; this function only says "meets" or "does not meet".
export const meetsCriteria = (summary) =>
  !!summary
  && summary.judgments === 0 && summary.collections === 0 && summary.adverseRecords === 0
  && summary.debtReview === false && summary.definiteMatch === true && summary.fraudAlert === false
  && summary.score >= 0;
