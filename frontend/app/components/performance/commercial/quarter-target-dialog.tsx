import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/hooks/use-vetting";
import { useSaveQuarterTarget } from "@/hooks/use-performance";
import { QUARTER_RANGE } from "@/lib/fiscal";
import { rand } from "@/lib/operations";

// The four quarterly new MRC targets of a financial year, for the division (set by the division manager or an admin) or for one rep
// (set by the rep's manager). A quarter left empty uses the monthly target times three.
export function QuarterTargetDialog({ division, rep, fy, who, monthlyTarget, current, onClose }: { division: string; rep: string; fy: number; who: string; monthlyTarget: number; current: Record<string, number>; onClose: () => void }) {
  const save = useSaveQuarterTarget(division, rep);
  const [vals, setVals] = useState<string[]>([1, 2, 3, 4].map((q) => (current[`${fy}-${q}`] !== undefined ? String(current[`${fy}-${q}`]) : "")));
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    const parsed = vals.map((v) => (v.trim() === "" ? null : Number(v.replace(/[\s,]/g, ""))));
    if (parsed.some((v) => v !== null && (!isFinite(v) || v < 0))) { toast.error("Enter targets of 0 or more, or leave a quarter empty."); return; }
    setBusy(true);
    try {
      for (let i = 0; i < 4; i++) {
        const before = current[`${fy}-${i + 1}`];
        if ((parsed[i] ?? undefined) === before) continue;
        await save.mutateAsync({ fy, quarter: i + 1, newMrc: parsed[i] });
      }
      toast.success("Quarterly targets saved");
      onClose();
    } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle>Quarterly targets, FY{fy}</DialogTitle>
          <DialogDescription>New MRC target per quarter for {who}. Leave a quarter empty to use the monthly target times three{monthlyTarget > 0 ? ` (${rand(monthlyTarget * 3)})` : ""}.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {[1, 2, 3, 4].map((q) => (
            <div key={q} className="space-y-1.5">
              <Label htmlFor={`q-${q}`}>Q{q} ({QUARTER_RANGE[q]}), R</Label>
              <Input id={`q-${q}`} inputMode="numeric" placeholder={monthlyTarget > 0 ? String(monthlyTarget * 3) : ""} value={vals[q - 1]} onChange={(e) => setVals((v) => v.map((x, i) => (i === q - 1 ? e.target.value : x)))} />
            </div>
          ))}
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={submit} disabled={busy}>{busy ? "Saving..." : "Save targets"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
