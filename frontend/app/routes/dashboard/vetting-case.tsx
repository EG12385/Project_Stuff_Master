import { useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft, Pencil, Send } from "lucide-react";
import { toast } from "sonner";
import { Loader } from "@/components/loader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CheckPanel } from "@/components/vetting/check-panel";
import { DecisionPanel } from "@/components/vetting/decision-panel";
import { DocumentsPanel } from "@/components/vetting/documents-panel";
import { BRANCHES, IndividualForm } from "@/components/vetting/individual-form";
import { StatusChip } from "@/components/vetting/status-chip";
import { Chip, STAGE_STYLE } from "@/components/vetting/stage-chip";
import { TimelinePanel } from "@/components/vetting/timeline-panel";
import { useAuth } from "@/provider/auth-context";
import { errorMessage, fieldErrors, useAddToOnboarding, useSubmitCase, useUpdateCase, useVettingCase, type VettingCase, type VettingSubjectInput } from "@/hooks/use-vetting";

const dt = (iso?: string) => (iso ? new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");

const Panel = ({ title, hint, action, children }: { title: string; hint?: string; action?: ReactNode; children: ReactNode }) => (
  <Card className="shadow-sm">
    <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
      <div>
        <CardTitle className="text-base">{title}</CardTitle>
        {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      </div>
      {action}
    </CardHeader>
    <CardContent>{children}</CardContent>
  </Card>
);

const Item = ({ label, value }: { label: string; value?: string }) => (
  <div><dt className="text-xs text-muted-foreground">{label}</dt><dd className="text-sm">{value || "Not given"}</dd></div>
);

function Details({ c }: { c: VettingCase }) {
  const s = c.subject;
  const [editing, setEditing] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const update = useUpdateCase();
  const canEdit = c.isOwner && (c.status === "draft" || c.status === "more_info");
  const save = (body: VettingSubjectInput) => {
    setErrors({});
    update.mutate({ id: c.id, body }, {
      onSuccess: () => { toast.success("Details saved"); setEditing(false); },
      onError: (e) => { setErrors(fieldErrors(e)); toast.error(errorMessage(e)); },
    });
  };
  return (
    <Panel title="Customer details" action={canEdit ? <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setEditing(true)}><Pencil className="size-3.5" />Edit details</Button> : undefined}>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Item label="Name" value={[s.forename, s.forename2, s.surname].filter(Boolean).join(" ")} />
        <Item label={s.idType === "passport" ? "Passport number" : "ID number"} value={s.idNumber} />
        <Item label="Date of birth" value={s.dateOfBirth} />
        <Item label="Gender" value={s.gender === "M" ? "Male" : s.gender === "F" ? "Female" : ""} />
        <Item label="Email" value={s.email} />
        <Item label="Cell" value={s.cell} />
        <Item label="Address" value={[s.address1, s.address2, s.address3, s.postalCode].filter(Boolean).join(", ")} />
        <Item label="Branch" value={BRANCHES.find((b) => b.value === c.branch)?.label ?? c.branch} />
        <Item label="Sales rep" value={c.salesRepName} />
      </dl>
      <Dialog open={editing} onOpenChange={(o) => !o && setEditing(false)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader><DialogTitle>Edit customer details</DialogTitle></DialogHeader>
          <IndividualForm branchLocked initial={{ ...s, gender: (s.gender || "M") as "M" | "F", branch: c.branch }} submitLabel="Save changes" busy={update.isPending} errors={errors} onSubmit={save} onCancel={() => setEditing(false)} />
        </DialogContent>
      </Dialog>
    </Panel>
  );
}

function SubmitBar({ c }: { c: VettingCase }) {
  const submit = useSubmitCase();
  const required = c.requirements.filter((r) => r.required);
  const missing = required.filter((r) => !r.document);
  const flagged = c.requirements.filter((r) => r.document?.review.state === "issue");
  const reason = missing.length ? `${missing.length} required document${missing.length > 1 ? "s" : ""} still to upload.` : flagged.length ? "Replace the flagged documents first." : "";
  return (
    <Card className="border-primary/40 bg-primary/5 shadow-sm">
      <CardContent className="flex flex-wrap items-center gap-3 pt-6">
        <div className="flex-1">
          <p className="text-sm font-medium">{c.status === "more_info" ? "Ready to send it back to vetting?" : "Ready to submit for vetting?"}<span className="font-normal text-muted-foreground"> You can leave and come back. This stays a draft here until you submit.</span></p>
          <p className="text-xs text-muted-foreground">{reason || "All required documents are uploaded. The vetting team will be told straight away."}</p>
        </div>
        <Button className="gap-2" disabled={!!reason || submit.isPending} onClick={() => submit.mutate(c.id, { onSuccess: () => toast.success("Submitted. The vetting team has been told."), onError: (e) => toast.error(errorMessage(e)) })}>
          <Send className="size-4" />{submit.isPending ? "Submitting..." : c.status === "more_info" ? "Resubmit for vetting" : "Submit for vetting"}
        </Button>
      </CardContent>
    </Card>
  );
}

export default function VettingCasePage() {
  const { caseId = "" } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const addOnb = useAddToOnboarding();
  const { data: c, isLoading, isError } = useVettingCase(caseId);

  if (isLoading) return <Loader />;
  if (isError || !c) {
    return (
      <div className="space-y-3 py-10 text-center">
        <p className="text-lg font-semibold">We could not find that customer</p>
        <p className="text-sm text-muted-foreground">It may not exist, or it belongs to another sales rep.</p>
        <Button variant="outline" onClick={() => navigate("/vetting")}>Back to Vetting</Button>
      </div>
    );
  }

  const open = c.status === "in_vetting" || c.status === "more_info";
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <Link to="/vetting" className="mb-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />Vetting</Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">{c.name}</h1>
          {c.directorPending ? <Chip className={STAGE_STYLE.director}>Awaiting director approval</Chip> : c.onboarded ? <Chip className="bg-emerald-600 text-white">Active</Chip> : <StatusChip status={c.status} />}
        </div>
        <p className="text-sm text-muted-foreground">Individual · {c.salesRepName ? `Sales rep ${c.salesRepName}` : ""}{c.submittedAt ? ` · submitted ${dt(c.submittedAt)}` : " · draft, not submitted yet"}</p>
      </div>

      {c.decision && (
        <div role="status" className={`rounded-lg border-2 p-4 text-sm ${c.decision.outcome === "approved" ? "border-emerald-400 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200" : c.decision.outcome === "declined" ? "border-red-400 bg-red-50 text-red-900 dark:bg-red-950/30 dark:text-red-200" : "border-orange-400 bg-orange-50 text-orange-900 dark:bg-orange-950/30 dark:text-orange-200"}`}>
          <p className="font-semibold">{c.decision.outcome === "approved" ? (c.onboarded ? "Active" : "Approved") : c.decision.outcome === "declined" ? "Declined" : "More information needed"} by {c.decision.byName}, {dt(c.decision.at)}</p>
          {c.decision.reason && <p className="mt-1">{c.decision.reason}</p>}
          {c.decision.outcome === "approved" && (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <p>{c.onboarded ? "Moved to Onboarding. This customer is now Active." : c.isOfficer ? "Vetting is complete. Move the client to Onboarding to make them Active. You then confirm the commission, rebate and billing." : "Vetting is complete. The vetting officer will move the client to Onboarding."}</p>
              {c.onboardingSetup && <Link to={`/onboarding?open=${c.onboardingSetup.id}`} className="rounded-full bg-white/80 px-3 py-1 text-xs font-bold text-emerald-950 underline">{c.onboardingSetup.confirmed === c.onboardingSetup.total ? "Onboarding set-up complete" : `Onboarding set-up: ${c.onboardingSetup.confirmed} of ${c.onboardingSetup.total} confirmed. Open`}</Link>}
              {c.isOfficer && !c.onboarded && <Button size="sm" disabled={addOnb.isPending} className="bg-emerald-300 font-bold text-emerald-950 hover:bg-emerald-200" onClick={() => { if (window.confirm(`Move ${c.name} to Onboarding? The customer will be Active and the sales rep will be told. You then complete the commission, rebate and billing.`)) addOnb.mutate(c.id, { onSuccess: (r) => { toast.success("Moved to Onboarding. Now complete the set-up."); if (r.onboardingId) navigate(`/onboarding?open=${r.onboardingId}`); }, onError: (e) => toast.error(errorMessage(e)) }); }}>Move to Onboarding</Button>}
            </div>
          )}
          {c.decision.outcome === "more_info" && c.isOwner && <p className="mt-1">Fix the items below, then resubmit.</p>}
        </div>
      )}
      {c.status === "cancelled" && <p role="status" className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">This request was cancelled. It is no longer in vetting or on the division's onboarding list.</p>}
      {c.isOwner && c.status === "in_vetting" && c.directorPending && <p className="rounded-lg border border-violet-200 bg-violet-50 p-3 text-sm text-violet-900">Awaiting director approval. You will get a notification and an email when there is a decision.</p>}
      {c.isOwner && c.status === "in_vetting" && !c.directorPending && <p className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">Vetting in progress, with the vetting team. You will get a notification and an email when there is a decision or if they need something more.</p>}

      {!c.viewerOnly && <Details c={c} />}

      {!c.viewerOnly && (<>
      {c.status === "in_vetting" && c.requirements.some((r) => r.document?.review.state === "issue") && (
        c.isOfficer
          ? <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">A document is flagged. To let the sales rep upload a corrected copy, choose <b>Request more information</b> in the Decision section below. They are then notified and can replace only the flagged or missing documents.</p>
          : c.isOwner && <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">Vetting flagged a document. When vetting sends the request back to you, you will be notified and can upload a corrected copy. Accepted documents cannot be changed.</p>
      )}
      {c.documentsClosed ? (
        <Panel title="Documents">
          <p className="text-sm text-muted-foreground">
            Closed. The {c.documentsClosed.count} document{c.documentsClosed.count === 1 ? " was" : "s were"} moved to the client's Documents folder in Onboarding on {dt(c.documentsClosed.at)}, and cannot be read here.
            {c.canViewChecks && c.onboardingId && <> <Link to={`/onboarding?open=${c.onboardingId}`} className="font-semibold text-primary underline">Open the Documents folder</Link> (needs your authenticator code).</>}
          </p>
        </Panel>
      ) : (
      <Panel title="Documents" hint={c.isOwner && (c.status === "draft" || c.status === "more_info") ? "Download the blank forms, get them signed by the customer, then upload a PDF, JPG or PNG of each (up to 10 MB)." : undefined}>
        <DocumentsPanel c={c} />
      </Panel>
      )}

      {c.isOwner && (c.status === "draft" || c.status === "more_info") && <SubmitBar c={c} />}

      {c.canViewChecks && (
        <>
          {c.isOfficer && c.status === "in_vetting" && <Panel title="Decision"><DecisionPanel c={c} /></Panel>}
          <Panel title="Credit check" hint="Experian Normal Search V2, run on the customer's ID details.">
            <CheckPanel c={c} />
          </Panel>
          {c.isOfficer && open && c.status === "more_info" && <p className="text-sm text-muted-foreground">Waiting for the sales rep to send the missing items.</p>}
        </>
      )}
      </>)}

      <details className="rounded-lg border bg-card">
        <summary className="cursor-pointer px-4 py-3 text-sm font-medium">Internal History ({c.timeline?.length ?? 0})</summary>
        <div className="border-t p-4"><TimelinePanel c={c} /></div>
      </details>
    </div>
  );
}
