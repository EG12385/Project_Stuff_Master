// What a customer must supply, by customer type. Only "individual" is built so far; business, reseller (the full
// Reseller Onboarding Checklist, about 40 items) and business partner come later.
// `template` = a blank form the rep can download from the portal (files in backend/data/vetting-templates).
export const TEMPLATES = {
  "status-form": { file: "customer-status-confirmation-form.docx", name: "Customer Status Confirmation Form.docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  "consumer-consent": { file: "consumer-credit-check-consent.pdf", name: "Consumer credit check consent form.pdf", mime: "application/pdf" },
  "reciprocal-nda": { file: "reciprocal-nda.pdf", name: "ICTGlobe Reciprocal NDA.pdf", mime: "application/pdf" },
};

export const REQUIREMENTS = {
  individual: [
    { kind: "status_form", label: "Customer Status Confirmation Form, signed", required: true, template: "status-form", hint: "Mandatory with every sign-up. The customer ticks A (an individual or sole proprietor) and signs." },
    { kind: "credit_consent", label: "Consent to perform credit check, signed", required: true, template: "consumer-consent", hint: "Needed before any credit search is run." },
    { kind: "id_copy", label: "ID or passport copy", required: true },
    { kind: "proof_address", label: "Proof of address", required: true },
    { kind: "nda", label: "Reciprocal NDA, signed", required: false, template: "reciprocal-nda" },
  ],
};

export const DOC_KINDS = Object.values(REQUIREMENTS).flat().map((r) => r.kind);
