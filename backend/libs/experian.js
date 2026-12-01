import crypto from "node:crypto";

// Experian "Normal Search V2" (consumer credit check), per "Experian Normal Search V2 SOAP Interface" v2.17 and the
// "NSV2 XML Layout" v3.15. This file has TWO jobs:
//   1. validateSubject / buildEnquiryXml: build the request exactly as the guide describes (field sizes, required
//      fields, CDATA wrapper), so what we would send is visible and checked.
//   2. runExample: an EXAMPLE answer made up locally. It makes NO network call, costs nothing and uses no real data.
//      It exists so the whole vetting flow can be shown and tested before Experian test credentials are available.
//
// EXPERIAN_MODE (backend .env): "example" (default) or, later, "uat" / "live". The uat/live calls are NOT built yet:
// they need the credentials Experian issues (pUsrnme / pPasswrd, and the origin name). Every live search is billable.

export const EXPERIAN_MODE = (process.env.EXPERIAN_MODE || "example").toLowerCase();
export const ENQ_PURPOSE = 12; // 12 = Credit Assessment (see section 7.3 of the guide)

const clean = (v) => String(v ?? "").trim();
const xml = (v) => clean(v).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));

/* ---------- South African ID number: 13 digits, valid date of birth, Luhn check digit ---------- */
export const checkSaId = (id) => {
  if (!/^\d{13}$/.test(id)) return "An ID number has 13 digits";
  const yy = +id.slice(0, 2), mm = +id.slice(2, 4), dd = +id.slice(4, 6);
  const d = new Date(Date.UTC(2000 + yy, mm - 1, dd));
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31 || d.getUTCMonth() !== mm - 1) return "The first six digits are not a valid date of birth";
  let sum = 0;
  for (let i = 0; i < 13; i++) {
    let n = +id[12 - i];
    if (i % 2 === 1) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
  }
  return sum % 10 === 0 ? null : "The ID number's check digit does not match. Please re-check the number";
};

/* ---------- The person being checked, as captured on the onboarding form ---------- */
// Returns a list of { field, message }. Empty list = valid. Sizes follow the guide (names 35; address lines 40 since v0.7).
export const validateSubject = (s) => {
  const errs = [];
  const need = (field, label, max) => {
    const v = clean(s[field]);
    if (!v) errs.push({ field, message: `${label} is required` });
    else if (max && v.length > max) errs.push({ field, message: `${label} can be at most ${max} characters` });
  };
  need("forename", "First name", 35);
  need("surname", "Surname", 35);
  if (clean(s.forename2).length > 35) errs.push({ field: "forename2", message: "Second name can be at most 35 characters" });
  if (s.idType === "passport") {
    if (!/^[A-Za-z0-9]{6,13}$/.test(clean(s.idNumber))) errs.push({ field: "idNumber", message: "A passport number is 6 to 13 letters or digits" });
  } else {
    const bad = checkSaId(clean(s.idNumber));
    if (bad) errs.push({ field: "idNumber", message: bad });
  }
  if (!["M", "F"].includes(s.gender)) errs.push({ field: "gender", message: "Choose Male or Female" });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean(s.dateOfBirth)) || isNaN(Date.parse(s.dateOfBirth))) errs.push({ field: "dateOfBirth", message: "Enter the date of birth" });
  else if (new Date(s.dateOfBirth).getUTCFullYear() >= new Date().getUTCFullYear()) errs.push({ field: "dateOfBirth", message: "The date of birth must be before this year" });
  else if (s.idType !== "passport" && !checkSaId(clean(s.idNumber)) && clean(s.idNumber).slice(0, 6) !== clean(s.dateOfBirth).slice(2).replace(/-/g, "")) {
    errs.push({ field: "dateOfBirth", message: "The date of birth does not match the ID number" });
  }
  need("address1", "Address line 1", 40);
  need("address2", "Address line 2 (suburb or town)", 40);
  if (clean(s.address3).length > 40) errs.push({ field: "address3", message: "Address line 3 can be at most 40 characters" });
  if (!/^\d{4,5}$/.test(clean(s.postalCode))) errs.push({ field: "postalCode", message: "A postal code has 4 or 5 digits" });
  if (clean(s.cell) && !/^[0-9 +()-]{7,13}$/.test(clean(s.cell))) errs.push({ field: "cell", message: "Cell number: 7 to 13 digits" });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean(s.email))) errs.push({ field: "email", message: "Enter a valid email address" });
  return errs;
};

/* ---------- The request, as the guide describes it (section 7.1) ---------- */
export const buildEnquiryXml = (s, { clientRef, enquirer }) => {
  const ref = clean(clientRef).slice(0, 20);
  return `<Transactions>
  <Search_Criteria>
    <CS_Data>Y</CS_Data>
    <CPA_Plus_NLR_Data>Y</CPA_Plus_NLR_Data>
    <Deeds_Data>N</Deeds_Data>
    <Directors_Data>N</Directors_Data>
    <Identity_number>${xml(s.idNumber)}</Identity_number>
    <Surname>${xml(s.surname)}</Surname>
    <Forename>${xml(s.forename)}</Forename>
    <Forename2>${xml(s.forename2)}</Forename2>
    <Gender>${xml(s.gender)}</Gender>
    <Passport_flag>${s.idType === "passport" ? "Y" : "N"}</Passport_flag>
    <DateOfBirth>${xml(s.dateOfBirth).replace(/-/g, "")}</DateOfBirth>
    <Address1>${xml(s.address1)}</Address1>
    <Address2>${xml(s.address2)}</Address2>
    <Address3>${xml(s.address3)}</Address3>
    <PostalCode>${xml(s.postalCode)}</PostalCode>
    <CellTelNo>${xml(s.cell)}</CellTelNo>
    <ResultType>XPDF2</ResultType>
    <RunCodix>N</RunCodix>
    <Adrs_Mandatory>Y</Adrs_Mandatory>
    <Enq_Purpose>${ENQ_PURPOSE}</Enq_Purpose>
    <Run_CompuScore>Y</Run_CompuScore>
    <ClientConsent>Y</ClientConsent>
    <ClientRef>${xml(ref)}</ClientRef>
    <Enquirer>
      <EnquirerName>${xml(enquirer.name).slice(0, 50)}</EnquirerName>
      <EnquirerContact>${xml(enquirer.contact).slice(0, 35)}</EnquirerContact>
      <EnquirerTel>${xml(enquirer.tel).slice(0, 20)}</EnquirerTel>
    </Enquirer>
  </Search_Criteria>
</Transactions>`;
};

/* ---------- The EXAMPLE answer ---------- */
export const SCENARIOS = {
  clean: "Clean: no adverse information",
  adverse: "Adverse: a judgment and a collection",
  thin: "Thin file: little credit history",
};

// Illustrative bands only. The guide names the six risk types but not their score cut-offs.
const riskType = (score) =>
  score < 0 ? "Thin file" : score < 560 ? "Very high risk" : score < 600 ? "High risk" : score < 640 ? "Average risk" : score < 670 ? "Low risk" : score < 690 ? "Minimum risk" : "Very low risk";

export const runExample = (subject, { scenario = "clean", clientRef }) => {
  const sc = SCENARIOS[scenario] ? scenario : "clean";
  const h = crypto.createHash("sha256").update(`${subject.idNumber}|${sc}`).digest();
  const pick = (lo, hi, i) => lo + (h[i] % (hi - lo + 1)); // deterministic, so the same person gives the same example
  const score = sc === "clean" ? pick(660, 710, 0) : sc === "adverse" ? pick(500, 585, 0) : -1;
  const summary = {
    definiteMatch: true, // EnqCC_DMATCHES
    fraudAlert: false, // EnqCC_FRAUD
    score, // EnqCC_CompuSCORE: 480 to 710 for credit-active consumers; -1 = thin file
    riskType: riskType(score),
    judgments: sc === "adverse" ? 1 : 0, // EnqCC_JUDGEMENTS
    collections: sc === "adverse" ? 1 : 0, // EnqCC_COLLECTIONS
    adverseRecords: sc === "adverse" ? 1 : 0, // EnqCC_ADVERSE
    debtReview: false, // EnqCC_DEBT_RESTRUCT
    disputes: 0, // EnqCC_DISPUTE
    previousEnquiries: sc === "adverse" ? pick(5, 9, 1) : sc === "thin" ? 0 : pick(1, 3, 1), // EnqCC_PREVENQ
    openAccounts: sc === "thin" ? 0 : pick(2, 6, 2), // EnqCC_CPA_ACCOUNTS / NLR
  };
  return {
    example: true,
    scenario: sc,
    transactionCompleted: true,
    enquiryId: `EXAMPLE-${h.subarray(4, 8).toString("hex").toUpperCase()}`,
    clientRef: clean(clientRef).slice(0, 20),
    purpose: ENQ_PURPOSE,
    summary,
  };
};

// The call to Experian itself (SOAP: DoNormalEnquiry) is not built yet. It needs the Experian test (UAT) credentials.
export const runLive = async () => {
  const err = new Error("The live Experian search is not switched on yet. It needs the Experian test credentials.");
  err.status = 501;
  throw err;
};
