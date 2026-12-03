import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, postData } from "@/lib/fetch-util";
import { clearStepUp, setStepUp, stepUpHeaders, stepUpValid } from "@/lib/step-up";
import { FileText, FolderLock, Loader2, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";

type Doc = { id: string; kind: string; label?: string; fileName: string; mime: string; size: number; uploadedByName?: string; uploadedAt?: string; reviewState?: string; reviewedByName?: string };
type Folder = { name: string; movedAt: string | null; documents: Doc[]; log: { at: string; byName: string; action: string; fileName: string }[] };

const dt = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");
const kb = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const msg = (e: any) => e?.response?.data?.message || "Something went wrong. Please try again.";

// The client's Documents folder. Only the Super Admin, the vetting director and the vetting officer ever get here. Every opening
// needs a fresh code from the authenticator app and is written to the access log.
export const DocumentsFolder = ({ onboardingId, count }: { onboardingId: string; count: number }) => {
  const [unlocked, setUnlocked] = useState(stepUpValid());
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [folder, setFolder] = useState<Folder | null>(null);
  const [error, setError] = useState("");
  const [noTwoFactor, setNoTwoFactor] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api.get<Folder>(`/onboardings/${onboardingId}/documents`, { headers: stepUpHeaders() });
      setFolder(r.data); setError("");
    } catch (e: any) {
      if (e?.response?.data?.code === "STEP_UP_REQUIRED") { clearStepUp(); setUnlocked(false); } else setError(msg(e));
    }
  }, [onboardingId]);

  useEffect(() => { if (unlocked) load(); }, [unlocked, load]);

  const unlock = async () => {
    setBusy(true); setError(""); setNoTwoFactor(false);
    try {
      const r = await postData<{ stepUpToken: string; expiresInMinutes: number }>("/auth/2fa/step-up", { code: code.trim() });
      setStepUp(r.stepUpToken, r.expiresInMinutes); setCode(""); setUnlocked(true);
    } catch (e: any) {
      if (e?.response?.data?.code === "2FA_SETUP_REQUIRED") setNoTwoFactor(true); else setError(msg(e));
    } finally { setBusy(false); }
  };

  const open = async (d: Doc) => {
    try {
      const r = await api.get(`/onboardings/${onboardingId}/documents/${d.id}/file`, { headers: stepUpHeaders(), responseType: "blob" });
      const url = URL.createObjectURL(new Blob([r.data], { type: d.mime || "application/octet-stream" }));
      window.open(url, "_blank", "noopener");
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      load();
    } catch (e: any) {
      toast.error(e?.response?.status === 403 ? "Enter a fresh code to continue." : "Could not open the document.");
      if (e?.response?.status === 403) { clearStepUp(); setUnlocked(false); }
    }
  };

  return (
    <div className="space-y-3 rounded-lg border p-3">
      <p className="flex items-center gap-2 text-sm font-semibold"><FolderLock className="size-4 text-primary" />Documents folder <span className="font-normal text-muted-foreground">({count} file{count === 1 ? "" : "s"}, moved here from the vetting request)</span></p>

      {!unlocked && (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">These documents hold personal information. Enter the 6-digit code from your authenticator app to open them. Every opening is recorded.</p>
          {noTwoFactor ? (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">Turn on two-factor authentication first. <Link to="/user/profile#two-factor" className="font-semibold underline">Set it up on your profile</Link>.</p>
          ) : (
            <div className="flex max-w-xs gap-2">
              <Input inputMode="numeric" autoComplete="one-time-code" maxLength={11} placeholder="123456" value={code} onChange={(e) => setCode(e.target.value.replace(/[^0-9a-fA-F-]/g, ""))} onKeyDown={(e) => { if (e.key === "Enter" && code.length >= 6) unlock(); }} />
              <Button type="button" disabled={code.length < 6 || busy} onClick={unlock}>{busy ? <Loader2 className="size-4 animate-spin" /> : "Open"}</Button>
            </div>
          )}
          {error && <p className="text-sm text-red-700">{error}</p>}
        </div>
      )}

      {unlocked && folder && (
        <div className="space-y-3">
          <p className="flex items-center gap-1.5 text-xs text-emerald-700"><ShieldCheck className="size-3.5" />Unlocked for 10 minutes. Moved on {dt(folder.movedAt)}.</p>
          <ul className="divide-y rounded-md border">
            {folder.documents.length === 0 && <li className="p-3 text-sm text-muted-foreground">There are no documents in this folder.</li>}
            {folder.documents.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 p-2.5">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-medium"><FileText className="size-4 shrink-0 text-muted-foreground" />{d.label || d.kind}</p>
                  <p className="truncate text-xs text-muted-foreground">{d.fileName} · {kb(d.size)} · uploaded {dt(d.uploadedAt)}{d.uploadedByName ? ` by ${d.uploadedByName}` : ""}{d.reviewState === "ok" ? ` · accepted${d.reviewedByName ? ` by ${d.reviewedByName}` : ""}` : ""}</p>
                </div>
                <Button type="button" size="sm" variant="outline" onClick={() => open(d)}>Open</Button>
              </li>
            ))}
          </ul>
          <details className="text-sm">
            <summary className="cursor-pointer font-medium text-muted-foreground">Access log ({folder.log.length})</summary>
            <ul className="mt-1 space-y-0.5">
              {folder.log.map((l, i) => <li key={i} className="text-xs text-muted-foreground">{dt(l.at)}: {l.byName}, {l.action}{l.fileName ? ` (${l.fileName})` : ""}</li>)}
            </ul>
          </details>
        </div>
      )}
      {unlocked && !folder && !error && <Loader2 className="size-4 animate-spin" />}
      {unlocked && error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
};
