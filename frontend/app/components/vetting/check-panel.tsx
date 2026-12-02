import { useState } from "react";
import { CheckCircle2, FlaskConical, Play, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { errorMessage, useRunCheck, type CheckSummary, type VettingCase, type VettingCheck } from "@/hooks/use-vetting";
import { cn } from "@/lib/utils";

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const Tile = ({ label, value, bad }: { label: string; value: string | number; bad?: boolean }) => (
  <div className={cn("rounded-md border px-3 py-2", bad ? "border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30" : "bg-muted/40")}>
    <p className="text-[11px] text-muted-foreground">{label}</p>
    <p className={cn("text-base font-semibold", bad && "text-red-700 dark:text-red-300")}>{value}</p>
  </div>
);

function Summary({ s }: { s: CheckSummary }) {
  const yn = (b: boolean) => (b ? "Yes" : "No");
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <Tile label="Credit score" value={s.score < 0 ? "Thin file" : s.score} bad={s.score >= 0 && s.score < 600} />
      <Tile label="Risk type" value={s.riskType} bad={/high/i.test(s.riskType) && !/low/i.test(s.riskType)} />
      <Tile label="Identity matched" value={yn(s.definiteMatch)} bad={!s.definiteMatch} />
      <Tile label="Fraud alert" value={yn(s.fraudAlert)} bad={s.fraudAlert} />
      <Tile label="Judgments" value={s.judgments} bad={s.judgments > 0} />
      <Tile label="Collections" value={s.collections} bad={s.collections > 0} />
      <Tile label="Adverse records" value={s.adverseRecords} bad={s.adverseRecords > 0} />
      <Tile label="Under debt review" value={yn(s.debtReview)} bad={s.debtReview} />
      <Tile label="Disputes" value={s.disputes} bad={s.disputes > 0} />
      <Tile label="Previous enquiries" value={s.previousEnquiries} />
      <Tile label="Open accounts" value={s.openAccounts} />
    </div>
  );
}

function Result({ k }: { k: VettingCheck }) {
  const example = k.mode === "example";
  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className={cn("rounded px-2 py-0.5 font-semibold", example ? "bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300" : "bg-emerald-100 text-emerald-800")}>{example ? "EXAMPLE, not a real search" : k.mode === "uat" ? "Experian test server" : "Live search"}</span>
        <span>{k.enquiryId}</span><span>·</span><span>Run by {k.runByName} on {when(k.at)}</span>
      </div>
      <Summary s={k.summary} />
      <details className="text-xs">
        <summary className="cursor-pointer text-primary">Show the request that {example ? "would be" : "was"} sent to Experian</summary>
        <pre className="mt-2 max-h-72 overflow-auto rounded-md bg-muted p-3 text-[11px] leading-relaxed">{`<pTransaction><![CDATA[\n${k.requestXml}\n]]></pTransaction>`}</pre>
        <p className="mt-1 text-muted-foreground">Built from the Experian Normal Search V2 guide: consent flag set, enquiry purpose 12 (Credit Assessment), client reference {k.clientRef}.</p>
      </details>
    </div>
  );
}

export function CheckPanel({ c }: { c: VettingCase }) {
  const run = useRunCheck();
  const [scenario, setScenario] = useState("clean");
  const consent = c.requirements.find((r) => r.kind === "credit_consent")?.document;
  const example = c.experianMode === "example";
  const open = c.status === "in_vetting" || c.status === "more_info";
  const blocker = !consent ? "The signed credit check consent has not been uploaded yet." : consent.review.state === "issue" ? "The consent was flagged. Send the request back with Request more information (Decision, above). Run the check once the corrected copy is accepted." : null;

  return (
    <div className="space-y-4">
      {example && (
        <div role="note" className="flex gap-3 rounded-lg border-2 border-amber-400 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-200">
          <FlaskConical className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <p><span className="font-semibold">EXAMPLE MODE.</span> Nothing is sent to Experian. The request is built exactly as the Experian guide describes, but the answer is made up so you can see how vetting will work. It costs nothing and uses no real credit data. The live search is switched on once Experian's test credentials are in place.</p>
        </div>
      )}

      <div className="flex items-center gap-2 text-sm">
        {consent && !blocker ? <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" /> : <TriangleAlert className="size-4 text-amber-600" aria-hidden="true" />}
        {blocker ?? "Signed credit check consent is on file."}
      </div>

      {open && c.isOfficer && (
        <div className="flex flex-wrap items-end gap-3">
          {example && c.scenarios && (
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Example outcome to show</p>
              <Select value={scenario} onValueChange={setScenario}>
                <SelectTrigger className="w-72"><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(c.scenarios).map(([k, label]) => <SelectItem key={k} value={k}>{label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
          <Button className="gap-2" disabled={!!blocker || run.isPending} onClick={() => run.mutate({ id: c.id, scenario: example ? scenario : undefined }, { onSuccess: () => toast.success(example ? "Example check added" : "Check added"), onError: (e) => toast.error(errorMessage(e)) })}>
            <Play className="size-4" />{run.isPending ? "Running..." : example ? "Run example check" : "Run credit check"}
          </Button>
        </div>
      )}

      {(c.checks ?? []).length === 0
        ? <p className="text-sm text-muted-foreground">No credit check has been run yet.</p>
        : <div className="space-y-3">{c.checks!.map((k) => <Result key={k.id} k={k} />)}</div>}
    </div>
  );
}
