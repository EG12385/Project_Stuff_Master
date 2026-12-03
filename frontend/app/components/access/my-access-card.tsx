import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useMyAccess, useRequestAccess, type AccessItem } from "@/hooks/use-access";
import { CheckCircle2, Clock, Loader2, Lock, XCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const when = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");
const GROUPS = ["Sections", "Editing rights"];

// Staff only (clients never see this). Says what the person can open and do, what they cannot, and lets them ask for more.
export const MyAccessCard = () => {
  const { data, isLoading } = useMyAccess();
  const ask = useRequestAccess();
  const [open, setOpen] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  const send = (key: string) =>
    ask.mutate({ key, reason: reason.trim() || undefined }, {
      onSuccess: () => { toast.success("Request sent to the Super Admin"); setOpen(null); setReason(""); },
      onError: (e: any) => toast.error(e?.response?.data?.message || "Could not send the request"),
    });

  const RequestState = ({ it }: { it: AccessItem }) => {
    const r = it.request;
    if (!it.requestable) return <span className="text-xs text-muted-foreground">{it.note}</span>;
    if (r?.status === "pending") {
      return <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900 dark:bg-amber-950/40 dark:text-amber-300"><Clock className="size-3.5" />Requested on {when(r.createdAt)}. Waiting for the Super Admin.</span>;
    }
    return (
      <div className="space-y-2">
        {r?.status === "declined" && (
          <p className="flex items-start gap-1.5 rounded-md border border-red-200 bg-red-50 p-2 text-xs text-red-900 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-200">
            <XCircle className="mt-0.5 size-3.5 shrink-0" />
            <span>Declined on {when(r.decidedAt)}{r.decidedByName ? ` by ${r.decidedByName}` : ""}: {r.declineLabel}.{r.declineNote ? ` ${r.declineNote}` : ""}</span>
          </p>
        )}
        {open === it.key ? (
          <div className="space-y-2">
            <Textarea rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why do you need this? (optional, but it helps the decision)" />
            <div className="flex gap-2">
              <Button size="sm" disabled={ask.isPending} onClick={() => send(it.key)}>{ask.isPending && <Loader2 className="mr-2 size-3.5 animate-spin" />}Send request</Button>
              <Button size="sm" variant="outline" onClick={() => { setOpen(null); setReason(""); }}>Cancel</Button>
            </div>
          </div>
        ) : (
          <Button size="sm" variant="outline" onClick={() => { setOpen(it.key); setReason(""); }}>{r?.status === "declined" ? "Request again" : "Request access"}</Button>
        )}
      </div>
    );
  };

  const section = (items: AccessItem[], kind: "yes" | "no") =>
    GROUPS.map((g) => {
      const list = items.filter((i) => i.group === g);
      if (!list.length) return null;
      return (
        <div key={g} className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g}</p>
          <ul className="space-y-2">
            {list.map((it) => (
              <li key={it.key} className="rounded-md border p-3">
                <div className="flex items-start gap-2">
                  {kind === "yes" ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" /> : <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="text-sm font-semibold">{it.label}</p>
                    <p className="text-xs text-muted-foreground">{it.what}</p>
                    {kind === "no" && <RequestState it={it} />}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      );
    });

  return (
    <Card id="access">
      <CardHeader>
        <CardTitle>My access</CardTitle>
        <CardDescription>What you can open and do in SLiM, and what is closed to you. If you need something that is closed, ask for it and the Super Admin will decide.</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading && <Loader2 className="size-4 animate-spin" />}
        {data && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">You can access</p>
              {section(data.allowed, "yes")}
            </div>
            <div className="space-y-4">
              <p className="text-sm font-semibold text-muted-foreground">You cannot access</p>
              {data.notAllowed.length === 0 ? <p className="text-sm text-muted-foreground">Nothing is closed to you.</p> : section(data.notAllowed, "no")}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
