import { useEffect, useState } from "react";
import { CheckCircle2, Circle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage, useDecide, type VettingCase } from "@/hooks/use-vetting";

const Step = ({ ok, children }: { ok: boolean; children: React.ReactNode }) => (
  <li className="flex items-center gap-2 t-small">
    {ok ? <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" /> : <Circle className="size-4 text-muted-foreground" aria-hidden="true" />}
    <span className={ok ? "" : "text-muted-foreground"}>{children}</span>
  </li>
);

// The officer's decision. Approve needs every required document accepted and at least one credit check; declining or
// asking for more information needs a reason (the sales rep is told and sees it).
export function DecisionPanel({ c }: { c: VettingCase }) {
  return c.directorPending ? <DirectorDecision c={c} /> : <OfficerDecision c={c} />;
}

// After the case is sent for director approval: the director decides in Experian and the officer records it here. The
// feedback is mandatory, kept in the process history, and never shown to the sales rep.
function DirectorDecision({ c }: { c: VettingCase }) {
  const decide = useDecide();
  const [feedback, setFeedback] = useState("");
  const [name, setName] = useState("");
  const [repMsg, setRepMsg] = useState("");
  const required = c.requirements.filter((r) => r.required);
  const docsOk = required.every((r) => r.document?.review.state === "ok");
  const base = !!feedback.trim() && !!name.trim() && !decide.isPending;

  const go = (outcome: "approved" | "declined" | "more_info") => {
    const label = outcome === "approved" ? "Approve" : outcome === "declined" ? "Decline" : "Ask for more information on";
    if (!window.confirm(`${label} ${c.name}? The sales rep will be told by email and in their notifications. They will not see the director's feedback.`)) return;
    decide.mutate({ id: c.id, outcome, reason: repMsg.trim(), directorName: name.trim(), directorFeedback: feedback.trim() }, {
      onSuccess: () => { toast.success("Director decision recorded and the sales rep has been told."); setFeedback(""); setName(""); setRepMsg(""); },
      onError: (e) => toast.error(errorMessage(e)),
    });
  };

  return (
    <div className="space-y-4">
      <p className="rounded-md border border-violet-200 bg-violet-50 px-3 py-2 t-small text-violet-900">Awaiting director approval. The director decides in Experian. Once they have, record their decision here.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="dir-feedback" className="t-small font-medium">Director's feedback or decision <span className="text-red-600">*</span> <span className="font-normal text-muted-foreground">(kept in the process history. The sales rep does not see it.)</span></label>
          <Textarea id="dir-feedback" rows={3} maxLength={2000} value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="e.g. Approved by the director with a lower credit limit, after reviewing the Experian report" />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="dir-name" className="t-small font-medium">Director who decided <span className="text-red-600">*</span></label>
          <Input id="dir-name" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="Name of the director" />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="dir-rep" className="t-small font-medium">Message to the sales rep <span className="font-normal text-muted-foreground">(required to ask for more information, optional for a decline. Do not include credit details.)</span></label>
          <Textarea id="dir-rep" rows={2} maxLength={1000} value={repMsg} onChange={(e) => setRepMsg(e.target.value)} placeholder="e.g. Please send a recent payslip" />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button disabled={!base || !docsOk} className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => go("approved")}>Approve</Button>
        <Button variant="outline" disabled={!base || !repMsg.trim()} onClick={() => go("more_info")}>Require more information</Button>
        <Button variant="outline" disabled={!base} className="border-red-300 text-red-700 hover:bg-red-50" onClick={() => go("declined")}>Decline</Button>
      </div>
      {!(feedback.trim() && name.trim()) && <p className="t-small text-muted-foreground">Fill in the director's feedback and name to unlock the buttons. Requiring more information also needs the message to the sales rep.</p>}
      {!docsOk && <p className="t-small text-amber-800">Approve needs every required document accepted first.</p>}
    </div>
  );
}

function OfficerDecision({ c }: { c: VettingCase }) {
  const decide = useDecide();
  const [reason, setReason] = useState("");
  const required = c.requirements.filter((r) => r.required);
  const docsOk = required.every((r) => r.document?.review.state === "ok");
  const ran = (c.checks ?? []).length > 0;
  const [notRequired, setNotRequired] = useState(false);
  const checked = ran || notRequired;
  // Approving without a credit check needs a reason, kept in the history.
  const meets = c.assessment?.meets === true;
  // A result that does not meet the criteria cannot be approved until the director has decided (in Experian).
  const needsDirector = ran && !meets;
  // A result that does not meet the criteria cannot be approved here: it goes to the director first.
  const canApprove = docsOk && checked && (ran || !!reason.trim()) && !needsDirector;
  const flagged = c.requirements.filter((r) => r.document?.review.state === "issue");

  // When documents are flagged, start the note for the sales rep from what was flagged (the officer can edit it).
  useEffect(() => {
    if (flagged.length && !reason.trim()) {
      setReason(`Please upload a corrected copy of: ${flagged.map((r) => `${r.label}${r.document?.review.note ? ` (${r.document.review.note})` : ""}`).join("; ")}.`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flagged.map((r) => r.kind).join(",")]);

  const go = (outcome: "approved" | "declined" | "more_info" | "director") => {
    const label = outcome === "approved" ? "Approve" : outcome === "declined" ? "Decline" : outcome === "director" ? "Send for director approval:" : "Ask for more information on";
    const tell = outcome === "director" ? "The sales rep will only be told that it is awaiting director approval." : "The sales rep will be told by email and in their notifications.";
    if (!window.confirm(`${label} ${c.name}? ${tell}`)) return;
    decide.mutate({ id: c.id, outcome, reason: reason.trim(), creditCheckNotRequired: outcome === "approved" && !ran && notRequired, }, {
      onSuccess: () => { toast.success(outcome === "director" ? "Sent for director approval. The sales rep has been told it is awaiting approval." : "Decision recorded and the sales rep has been told."); setReason(""); },
      onError: (e) => toast.error(errorMessage(e)),
    });
  };

  return (
    <div className="space-y-4">
      <ul className="space-y-1.5">
        <Step ok={docsOk}>Every required document accepted ({required.filter((r) => r.document?.review.state === "ok").length} of {required.length})</Step>
        <Step ok={checked}>{ran ? "Credit check run" : notRequired ? "Credit check not required (say why in the note below)" : "Credit check run"}</Step>
      </ul>
      {!ran && (
        <label className="flex items-center gap-2 t-small">
          <input type="checkbox" className="size-4" checked={notRequired} onChange={(e) => setNotRequired(e.target.checked)} />
          Credit check not required for this client
        </label>
      )}
      {ran && meets && <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 t-small text-emerald-900">Meets the criteria, can be approved.</p>}
      {ran && !meets && (
        <p className="rounded-md border border-violet-200 bg-violet-50 px-3 py-2 t-small text-violet-900">
          Director approval required{c.assessment?.limited ? " (limited credit information available)" : ""}. The director decides in Experian; then come back here and record who decided. The sales rep is only told that it is awaiting director approval.
        </p>
      )}
      <div className="space-y-1.5">
        <label htmlFor="decision-reason" className="t-small font-medium">Reason or note <span className="font-normal text-muted-foreground">(required to decline or ask for more information). The sales rep sees this note, so do not put credit check details in it.</span></label>
        <Textarea id="decision-reason" rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Please upload a readable proof of address" />
      </div>
      {flagged.length > 0 && <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 t-small text-amber-900">{flagged.length === 1 ? "A document is flagged." : `${flagged.length} documents are flagged.`} Send the request back so the sales rep can upload a corrected copy. They are told by email and in their bell, and can replace only the flagged or missing documents.</p>}
      <div className="flex flex-wrap gap-2">
        {needsDirector && <Button disabled={decide.isPending} className="bg-violet-600 text-white hover:bg-violet-700" onClick={() => go("director")}>Send for director approval</Button>}
        <Button disabled={!canApprove || decide.isPending} className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => go("approved")}>Approve</Button>
        <Button variant={flagged.length ? "default" : "outline"} disabled={!reason.trim() || decide.isPending} onClick={() => go("more_info")}>Request more information</Button>
        <Button variant="outline" disabled={!reason.trim() || decide.isPending} className="border-red-300 text-red-700 hover:bg-red-50" onClick={() => go("declined")}>Decline</Button>
      </div>
      {!canApprove && needsDirector && <p className="t-small text-muted-foreground">This result needs the director. Send it for director approval, then record the director's decision here.</p>}
      {!canApprove && !needsDirector && <p className="t-small text-muted-foreground">Approve unlocks once the documents are accepted and a credit check has been run (or ticked as not required, with a note). Request more information and Decline are available at any time once you have written a note.</p>}
    </div>
  );
}
