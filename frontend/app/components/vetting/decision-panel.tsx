import { useEffect, useState } from "react";
import { CheckCircle2, Circle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage, useDecide, type VettingCase } from "@/hooks/use-vetting";

const Step = ({ ok, children }: { ok: boolean; children: React.ReactNode }) => (
  <li className="flex items-center gap-2 text-sm">
    {ok ? <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" /> : <Circle className="size-4 text-muted-foreground" aria-hidden="true" />}
    <span className={ok ? "" : "text-muted-foreground"}>{children}</span>
  </li>
);

// The officer's decision. Approve needs every required document accepted and at least one credit check; declining or
// asking for more information needs a reason (the sales rep is told and sees it).
export function DecisionPanel({ c }: { c: VettingCase }) {
  const decide = useDecide();
  const [reason, setReason] = useState("");
  const required = c.requirements.filter((r) => r.required);
  const docsOk = required.every((r) => r.document?.review.state === "ok");
  const ran = (c.checks ?? []).length > 0;
  const [notRequired, setNotRequired] = useState(false);
  const checked = ran || notRequired;
  // Approving without a credit check needs a reason, kept in the history.
  const canApprove = docsOk && checked && (ran || !!reason.trim());
  const flagged = c.requirements.filter((r) => r.document?.review.state === "issue");

  // When documents are flagged, start the note for the sales rep from what was flagged (the officer can edit it).
  useEffect(() => {
    if (flagged.length && !reason.trim()) {
      setReason(`Please upload a corrected copy of: ${flagged.map((r) => `${r.label}${r.document?.review.note ? ` (${r.document.review.note})` : ""}`).join("; ")}.`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flagged.map((r) => r.kind).join(",")]);

  const go = (outcome: "approved" | "declined" | "more_info") => {
    const label = outcome === "approved" ? "Approve" : outcome === "declined" ? "Decline" : "Ask for more information on";
    if (!window.confirm(`${label} ${c.name}? The sales rep will be told by email and in their notifications.`)) return;
    decide.mutate({ id: c.id, outcome, reason: reason.trim(), creditCheckNotRequired: outcome === "approved" && !ran && notRequired }, {
      onSuccess: () => { toast.success("Decision recorded and the sales rep has been told."); setReason(""); },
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
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4" checked={notRequired} onChange={(e) => setNotRequired(e.target.checked)} />
          Credit check not required for this client
        </label>
      )}
      <div className="space-y-1.5">
        <label htmlFor="decision-reason" className="text-sm font-medium">Reason or note <span className="font-normal text-muted-foreground">(required to decline or ask for more information). The sales rep sees this note, so do not put credit check details in it.</span></label>
        <Textarea id="decision-reason" rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Please upload a readable proof of address" />
      </div>
      {flagged.length > 0 && <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{flagged.length === 1 ? "A document is flagged." : `${flagged.length} documents are flagged.`} Send the request back so the sales rep can upload a corrected copy. They are told by email and in their bell, and can replace only the flagged or missing documents.</p>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={!canApprove || decide.isPending} className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => go("approved")}>Approve</Button>
        <Button variant={flagged.length ? "default" : "outline"} disabled={!reason.trim() || decide.isPending} onClick={() => go("more_info")}>Request more information</Button>
        <Button variant="outline" disabled={!reason.trim() || decide.isPending} className="border-red-300 text-red-700 hover:bg-red-50" onClick={() => go("declined")}>Decline</Button>
      </div>
      {!canApprove && <p className="text-xs text-muted-foreground">Approve unlocks once the documents are accepted and a credit check has been run (or ticked as not required, with a note). Request more information and Decline are available at any time once you have written a note.</p>}
    </div>
  );
}
