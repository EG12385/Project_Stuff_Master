import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAccessRequests, useDecideAccess, type AccessRequest } from "@/hooks/use-access";
import { KeyRound, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const when = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");

// Super Admin only: people asking for access. Approve switches it on for them. Decline needs a reason.
export const AccessRequestsPanel = () => {
  const { data } = useAccessRequests(true);
  const decide = useDecideAccess();
  const [declining, setDeclining] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");

  if (!data) return null;
  const { pending, recent, declineReasons } = data;
  if (pending.length === 0 && recent.length === 0) return null;

  const approve = (r: AccessRequest) =>
    decide.mutate({ id: r.id, decision: "approved" }, {
      onSuccess: () => toast.success(`${r.userName} now has ${r.label}`),
      onError: (e: any) => toast.error(e?.response?.data?.message || "Could not approve"),
    });
  const decline = (r: AccessRequest) =>
    decide.mutate({ id: r.id, decision: "declined", declineCode: code, note: note.trim() || undefined }, {
      onSuccess: () => { toast.success("Request declined. The member has been told why."); setDeclining(null); setCode(""); setNote(""); },
      onError: (e: any) => toast.error(e?.response?.data?.message || "Could not decline"),
    });

  return (
    <Card id="access-requests" className="border-amber-300 shadow-md">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-lg"><KeyRound className="size-5 text-primary" />Access requests {pending.length > 0 && <span className="rounded-full bg-amber-500 px-2 py-0.5 text-xs font-bold text-white">{pending.length}</span>}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {pending.length === 0 && <p className="text-sm text-muted-foreground">No requests waiting.</p>}
        {pending.map((r) => (
          <div key={r.id} className="space-y-2 rounded-md border p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold">{r.userName} asks for {r.label}</p>
                <p className="text-xs text-muted-foreground">Asked on {when(r.createdAt)}</p>
                <p className="mt-1 text-sm">{r.reason ? <>Reason: {r.reason}</> : <span className="text-muted-foreground">No reason given.</span>}</p>
              </div>
              {declining !== r.id && (
                <div className="flex gap-2">
                  <Button size="sm" disabled={decide.isPending} onClick={() => approve(r)}>Approve</Button>
                  <Button size="sm" variant="outline" onClick={() => { setDeclining(r.id); setCode(""); setNote(""); }}>Decline</Button>
                </div>
              )}
            </div>
            {declining === r.id && (
              <div className="grid gap-2 sm:max-w-md">
                <Select value={code} onValueChange={setCode}>
                  <SelectTrigger><SelectValue placeholder="Choose a reason…" /></SelectTrigger>
                  <SelectContent>{Object.entries(declineReasons).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
                </Select>
                <Textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={code === "other" ? "Write a short note (required)" : "Add a note (optional)"} />
                <div className="flex gap-2">
                  <Button size="sm" variant="destructive" disabled={!code || (code === "other" && !note.trim()) || decide.isPending} onClick={() => decline(r)}>
                    {decide.isPending && <Loader2 className="mr-2 size-3.5 animate-spin" />}Decline and tell {r.userName.split(" ")[0] || "them"}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setDeclining(null)}>Cancel</Button>
                </div>
              </div>
            )}
          </div>
        ))}
        {recent.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer font-medium text-muted-foreground">Recent decisions ({recent.length})</summary>
            <ul className="mt-2 space-y-1">
              {recent.map((r) => (
                <li key={r.id} className="text-xs text-muted-foreground">
                  {when(r.decidedAt)}: {r.userName}, {r.label}: <b className={r.status === "approved" ? "text-emerald-700" : "text-red-700"}>{r.status === "approved" ? "approved" : "declined"}</b>
                  {r.status === "declined" && ` (${r.declineLabel}${r.declineNote ? `. ${r.declineNote}` : ""})`} by {r.decidedByName}
                </li>
              ))}
            </ul>
          </details>
        )}
      </CardContent>
    </Card>
  );
};
