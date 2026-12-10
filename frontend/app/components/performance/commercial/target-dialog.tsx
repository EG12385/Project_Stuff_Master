import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/hooks/use-vetting";
import { useSaveTarget } from "@/hooks/use-performance";

// The monthly new MRC target of a CRM. Set in SLiM by the CRM's manager (the person they report to in Members) or an admin; it replaces the
// target Metabase holds for that CRM, and the percentages, pace and branch target are worked out again from it. A quarter is three months.
export function TargetDialog({ division, rep, current, note, onClose }: { division: string; rep: string; current: number; note?: string; onClose: () => void }) {
  const save = useSaveTarget(division, rep);
  const [mrc, setMrc] = useState(current ? String(current) : "");
  const submit = () => {
    const a = Number(mrc.replace(/[\s,]/g, ""));
    if (!isFinite(a) || a < 0) { toast.error("Enter a target of 0 or more."); return; }
    save.mutate({ newMrc: a }, { onSuccess: () => { toast.success("Target saved"); onClose(); }, onError: (e) => toast.error(errorMessage(e)) });
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle>Monthly target for {rep}</DialogTitle>
          <DialogDescription>Set in SLiM by the CRM&apos;s manager or an admin. A quarter&apos;s target is three months of this.{note ? ` ${note}` : ""}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5"><Label htmlFor="t-mrc">New MRC target per month (R)</Label><Input id="t-mrc" inputMode="numeric" value={mrc} onChange={(e) => setMrc(e.target.value)} /></div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={submit} disabled={save.isPending}>{save.isPending ? "Saving..." : "Save target"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
