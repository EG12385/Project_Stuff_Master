import { useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Circle, Download, ExternalLink, FileText, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  downloadTemplate, errorMessage, openDocument, useDeleteDocument, useReviewDocument, useUploadDocument,
  type VettingCase, type VettingRequirement,
} from "@/hooks/use-vetting";
import { cn } from "@/lib/utils";

const TEMPLATE_NAME: Record<string, string> = {
  "status-form": "Customer Status Confirmation Form.docx",
  "consumer-consent": "Consumer credit check consent form.pdf",
  "reciprocal-nda": "ICTGlobe Reciprocal NDA.pdf",
};
const MAX_BYTES = 10 * 1024 * 1024;
const size = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

function Row({ c, r, canEdit, canReview }: { c: VettingCase; r: VettingRequirement; canEdit: boolean; canReview: boolean }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const upload = useUploadDocument();
  const remove = useDeleteDocument();
  const review = useReviewDocument();
  const [flagging, setFlagging] = useState(false);
  const [note, setNote] = useState("");
  const d = r.document;
  const state = d?.review.state;

  const pick = (file?: File) => {
    if (!file) return;
    if (file.size > MAX_BYTES) { toast.error("That file is larger than 10 MB."); return; }
    if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) { toast.error("Please use a PDF, JPG or PNG file."); return; }
    upload.mutate({ id: c.id, kind: r.kind, file }, { onSuccess: () => toast.success("Uploaded"), onError: (e) => toast.error(errorMessage(e, "Could not upload the file.")) });
  };
  const setReview = (s: "ok" | "issue" | "pending", n?: string) =>
    review.mutate({ id: c.id, docId: d!.id, state: s, note: n }, { onSuccess: () => { setFlagging(false); setNote(""); }, onError: (e) => toast.error(errorMessage(e)) });
  const open = () => openDocument(c.id, d!.id).catch((e) => toast.error(errorMessage(e, "Could not open the file.")));

  const Icon = !d ? Circle : state === "ok" ? CheckCircle2 : state === "issue" ? AlertTriangle : FileText;
  const tone = !d ? "text-muted-foreground" : state === "ok" ? "text-emerald-600" : state === "issue" ? "text-red-600" : "text-amber-600";

  return (
    <li className="space-y-2 border-b py-4 last:border-b-0">
      <div className="flex flex-wrap items-start gap-3">
        <Icon className={cn("mt-0.5 size-5 shrink-0", tone)} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">
            {r.label}
            <span className={cn("ml-2 rounded px-1.5 py-0.5 text-[11px] font-medium", r.required ? "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300" : "bg-muted text-muted-foreground")}>{r.required ? "Required" : "Optional"}</span>
          </p>
          {r.hint && <p className="text-xs text-muted-foreground">{r.hint}</p>}
          {r.template && (
            <button type="button" className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline" onClick={() => downloadTemplate(r.template!, TEMPLATE_NAME[r.template!] ?? "form").catch(() => toast.error("Could not download the form."))}>
              <Download className="size-3" />Download the blank form
            </button>
          )}
          {d && (
            <p className="mt-1 text-xs text-muted-foreground">
              {d.fileName} · {size(d.size)} · uploaded {when(d.uploadedAt)}{d.uploadedByName ? ` by ${d.uploadedByName}` : ""}
            </p>
          )}
          {d && state === "ok" && <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">Accepted by {d.review.byName}</p>}
          {d && state === "issue" && <p className="mt-1 rounded border border-red-200 bg-red-50 px-2 py-1 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">Flagged by {d.review.byName}: {d.review.note}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {d && <Button size="sm" variant="outline" className="gap-1.5" onClick={open}><ExternalLink className="size-3.5" />Open</Button>}
          {canEdit && state !== "ok" && (
            <>
              <input ref={fileRef} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className="sr-only" aria-label={`Choose a file for ${r.label}`} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
              <Button size="sm" variant={d ? "outline" : "default"} className="gap-1.5" disabled={upload.isPending} onClick={() => fileRef.current?.click()}>
                <Upload className="size-3.5" />{upload.isPending ? "Uploading..." : d ? "Replace" : "Upload"}
              </Button>
              {d && <Button size="sm" variant="ghost" className="gap-1.5 text-red-600 hover:text-red-700" disabled={remove.isPending} onClick={() => remove.mutate({ id: c.id, docId: d.id })}><Trash2 className="size-3.5" />Remove</Button>}
            </>
          )}
          {canReview && d && (
            <>
              <Button size="sm" variant={state === "ok" ? "default" : "outline"} className="gap-1.5" disabled={review.isPending} onClick={() => setReview(state === "ok" ? "pending" : "ok")}><CheckCircle2 className="size-3.5" />{state === "ok" ? "Accepted" : "Accept"}</Button>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setFlagging((v) => !v)}><AlertTriangle className="size-3.5" />Flag a problem</Button>
            </>
          )}
        </div>
      </div>
      {flagging && (
        <div className="ml-8 space-y-2">
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="What is wrong, so the sales rep can fix it" aria-label="What is wrong with this document" />
          <div className="flex gap-2">
            <Button size="sm" disabled={!note.trim() || review.isPending} onClick={() => setReview("issue", note)}>Flag document</Button>
            <Button size="sm" variant="ghost" onClick={() => setFlagging(false)}>Cancel</Button>
          </div>
        </div>
      )}
    </li>
  );
}

export function DocumentsPanel({ c }: { c: VettingCase }) {
  const editable = c.isOwner && (c.status === "draft" || c.status === "more_info");
  const reviewable = c.isOfficer && (c.status === "in_vetting" || c.status === "more_info");
  return (
    <ul>
      {c.requirements.map((r) => <Row key={r.kind} c={c} r={r} canEdit={editable} canReview={reviewable} />)}
    </ul>
  );
}
