import { useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, FileSpreadsheet, MinusCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/hooks/use-vetting";
import { useSavePack, type PackPeriod } from "@/hooks/use-performance";
import { parseWorkbook, type PackReport, type ParseSummary } from "@/lib/performance-import";

const MAX_BYTES = 20 * 1024 * 1024;

// Import the monthly workbook: choose the file, check what was found, then save. Nothing is saved until you press Save.
// Importing a period that already exists replaces it.
export function PackImportDialog({ open, onClose, division, repNames, existing, onSaved }: {
  open: boolean; onClose: () => void; division: string; repNames: string[]; existing: PackPeriod[]; onSaved: (period: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const save = useSavePack(division);
  const [fileName, setFileName] = useState("");
  const [parsed, setParsed] = useState<{ report: PackReport; summary: ParseSummary } | null>(null);
  const [period, setPeriod] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const reset = () => { setFileName(""); setParsed(null); setPeriod(""); setError(""); setBusy(false); };
  const close = () => { reset(); onClose(); };

  const pick = async (file?: File) => {
    if (!file) return;
    reset();
    setFileName(file.name);
    if (!/\.xlsx$/i.test(file.name)) { setError("Please choose an Excel workbook (.xlsx)."); return; }
    if (file.size > MAX_BYTES) { setError("That file is larger than 20 MB."); return; }
    setBusy(true);
    try {
      const XLSX = (await import("xlsx")) as any; // loaded only when someone imports, so it does not slow the rest of the app
      const result = parseWorkbook(XLSX, await file.arrayBuffer(), repNames);
      setParsed(result);
      setPeriod(result.report.period);
    } catch (e: any) {
      setError(e?.message || "That file could not be read.");
    } finally { setBusy(false); }
  };

  const replacing = existing.some((p) => p.period.trim().toLowerCase() === period.trim().toLowerCase());
  const submit = () => {
    if (!parsed || !period.trim()) return;
    save.mutate({ report: { ...parsed.report, period: period.trim() }, sourceFile: fileName }, {
      onSuccess: (r) => { toast.success(r.replaced ? `The ${r.period} pack was replaced` : `The ${r.period} pack was imported`); onSaved(r.period); close(); },
      onError: (e: any) => toast.error(e?.response?.data?.errors ? "The server did not accept this file's data. Check that it is the Commercial workbook." : errorMessage(e, "Could not save the pack.")),
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader className="text-left">
          <DialogTitle>Import the monthly pack</DialogTitle>
          <DialogDescription>Choose this division's Excel workbook (for example CRM_KPI_Commercial_North.xlsx). You can check what was found before anything is saved.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <input ref={fileRef} type="file" accept=".xlsx" className="sr-only" aria-label="Choose the Excel workbook" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
            <Button variant={parsed ? "outline" : "default"} className="gap-2" disabled={busy} onClick={() => fileRef.current?.click()}>
              <FileSpreadsheet className="size-4" />{busy ? "Reading..." : parsed ? "Choose another file" : "Choose Excel file"}
            </Button>
            {fileName && <span className="text-sm text-muted-foreground">{fileName}</span>}
          </div>

          {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">{error}</p>}

          {parsed && (
            <>
              <ul className="divide-y rounded-lg border text-sm">
                {parsed.summary.sheets.map((s) => (
                  <li key={s.name} className="flex items-start gap-2 px-3 py-2">
                    {s.found ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" /> : <MinusCircle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
                    <span><span className="font-medium">{s.name}</span><span className="block text-xs text-muted-foreground">{s.note}</span></span>
                  </li>
                ))}
              </ul>

              {parsed.summary.warnings.length > 0 && (
                <div className="space-y-1 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                  {parsed.summary.warnings.map((w) => <p key={w} className="flex gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{w}</p>)}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="pack-period" className="text-sm font-medium">Period this pack is saved under</Label>
                <Input id="pack-period" value={period} maxLength={30} onChange={(e) => setPeriod(e.target.value)} className="max-w-xs" />
                <p className="text-xs text-muted-foreground">
                  Taken from the latest month in the workbook.{replacing ? " A pack for this period already exists and will be replaced." : ""}
                </p>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 border-t pt-3">
            <Button variant="outline" onClick={close}>Cancel</Button>
            <Button disabled={!parsed || !period.trim() || save.isPending} onClick={submit}>{save.isPending ? "Saving..." : replacing ? "Replace pack" : "Save pack"}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
