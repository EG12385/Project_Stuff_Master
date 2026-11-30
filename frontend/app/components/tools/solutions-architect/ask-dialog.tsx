import { useState } from "react";
import { Check, Download, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/provider/auth-context";
import { useLogRequest } from "@/hooks/use-solutions-architect";
import { downloadScenarioPdf, type ProductLookup } from "@/lib/scenario-pdf";
import { STATUS_LABEL, type Scenario } from "./types";
import type { WheelContact } from "../product-wheel/types";

/**
 * "Ask a Solutions Architect": the person writes their question, we download the scenario
 * they are viewing as a PDF and open a DRAFT email. They attach the PDF, check the email and
 * send it themselves, so a human at ICTGlobe confirms the solution before anything is quoted.
 */
export function AskDialog({
  scenario, products, contact, open, onOpenChange,
}: {
  scenario: Scenario; products: ProductLookup; contact: WheelContact | null; open: boolean; onOpenChange: (o: boolean) => void;
}) {
  const { user } = useAuth();
  const log = useLogRequest();
  const me = user?.name ?? "";
  const [question, setQuestion] = useState("");
  const [customer, setCustomer] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);

  const to = contact?.crm.sendTo || contact?.crm.email || "";
  const mailto = () => {
    const body = [
      "Good day,", "",
      "I have a question about the following customer scenario viewed on SLiM:", "",
      `Scenario: ${scenario.title} (${STATUS_LABEL[scenario.status]})`,
      ...(customer.trim() ? [`Customer: ${customer.trim()}`] : []),
      ...(me ? [`Asked by: ${me}`] : []),
      "", "Please assist me with my query:", question.trim(), "",
      "I have attached the scenario I am evaluating (PDF).", "",
      "Thank you for your assistance, your valued feedback is appreciated.", "",
      "Kind regards",
      ...(me ? [me] : []),
    ].join("\n");
    // The subject starts with "SLiM" so the source of the email is clear.
    return `mailto:${to}?subject=${encodeURIComponent(`SLiM Solutions Architect question: ${scenario.title}`)}&body=${encodeURIComponent(body)}`;
  };

  const create = async () => {
    if (!question.trim()) { setError("Type your question first."); return; }
    setError(""); setBusy(true);
    try {
      setFileName(await downloadScenarioPdf(scenario, products, me));
      log.mutate({ scenarioId: scenario.id, type: "ask", question: question.trim() }); // a failed log entry must not block the email
      window.location.href = mailto();
    } catch {
      setError("Could not create the PDF. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const close = (o: boolean) => {
    onOpenChange(o);
    if (!o) { setFileName(null); setError(""); }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[88vh] overflow-y-auto bg-card sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle className="text-2xl">Ask a Solutions Architect</DialogTitle>
          <DialogDescription>
            About: <span className="font-medium text-foreground">{scenario.title}</span>
          </DialogDescription>
        </DialogHeader>

        {fileName === null ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">Your question</Label>
              <Textarea rows={4} value={question} maxLength={1500} autoFocus
                placeholder="e.g. The customer has 40 staff and one fibre line. Does this still fit?"
                onChange={(e) => { setQuestion(e.target.value); setError(""); }} />
              {error && <p className="text-[13px] text-red-600">{error}</p>}
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">Customer (optional)</Label>
              <Input value={customer} maxLength={120} onChange={(e) => setCustomer(e.target.value)} />
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              Download the current view and attach it to your email, so the Solutions Architect can see the solution you are evaluating.
              We download it for you when you create the draft. Nothing is sent until you check the email and press Send. Your question and the download are logged for the team that looks after the scenarios, and deleted after 12 months.
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => close(false)}>Cancel</Button>
              <Button onClick={create} disabled={busy} className="gap-1.5"><Mail className="size-4" />{busy ? "Preparing…" : "Create draft email"}</Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
              <Check className="mt-0.5 size-4 shrink-0" />
              <div className="space-y-1">
                <p className="font-medium">Your email draft is ready and the PDF was downloaded.</p>
                <p>Attach <span className="font-medium">{fileName}</span> (it is in your Downloads folder) to the email, check it, and press Send.</p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              If the email did not open, use the button below. Your recipient is {to || "not set yet"}; nothing has been sent.
            </p>
            <DialogFooter className="sm:justify-between">
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" className="gap-1.5" onClick={async () => { await downloadScenarioPdf(scenario, products, me); log.mutate({ scenarioId: scenario.id, type: "download" }); }}><Download className="size-4" />Download PDF again</Button>
                <Button variant="outline" className="gap-1.5" onClick={() => { window.location.href = mailto(); }}><Mail className="size-4" />Open email draft again</Button>
              </div>
              <Button onClick={() => close(false)}>Done</Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
