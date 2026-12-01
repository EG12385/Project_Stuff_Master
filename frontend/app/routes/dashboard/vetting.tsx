import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { ShieldCheck } from "lucide-react";
import { Loader } from "@/components/loader";
import { Card, CardContent } from "@/components/ui/card";
import { useVettingList, type VettingListItem, type VettingStage } from "@/hooks/use-vetting";
import { cn } from "@/lib/utils";

// Vetting: the vetting officer sees every submitted customer and works through the list; a sales rep sees only their own.
// Customers are put forward by the sales rep from their client list (Performance section), not from this page.
const STAGES: { key: "pending" | "in_progress" | "complete"; label: string; dot: string }[] = [
  { key: "pending", label: "Pending", dot: "bg-amber-500" },
  { key: "in_progress", label: "In Progress", dot: "bg-blue-500" },
  { key: "complete", label: "Complete", dot: "bg-emerald-600" },
];

const STAGE_LABEL: Record<VettingStage, string> = {
  not_submitted: "Not submitted",
  pending: "Pending",
  in_progress: "In progress",
  awaiting_info: "Awaiting information",
  complete: "Complete",
};
const STAGE_STYLE: Record<VettingStage, string> = {
  not_submitted: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  pending: "bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
  in_progress: "bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300",
  awaiting_info: "bg-orange-100 text-orange-800 dark:bg-orange-950/40 dark:text-orange-300",
  complete: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
};

const Chip = ({ className, children }: { className: string; children: React.ReactNode }) => (
  <span className={cn("inline-block whitespace-nowrap rounded px-2 py-0.5 text-xs font-semibold", className)}>{children}</span>
);

const COLUMNS = ["Division", "Sales Rep", "Customer Type", "Client Name", "Vetting Status", "Outcome"];

export default function Vetting() {
  const { data, isLoading } = useVettingList();
  const navigate = useNavigate();
  const [stage, setStage] = useState<string | null>(null); // clicking a count filters the list; click again to clear
  const cases = data?.cases ?? [];
  const officer = data?.isOfficer ?? false;
  const count = (k: string) => cases.filter((c) => c.stage === k).length;
  const shown = useMemo(() => cases.filter((c) => !stage || c.stage === stage), [cases, stage]);

  if (isLoading) return <Loader />;
  const open = (c: VettingListItem) => navigate(`/vetting/${c.id}`);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold"><ShieldCheck className="size-6 text-primary" />Vetting</h1>
        <p className="text-sm text-muted-foreground">
          {officer ? "Review the documents, run the credit check and decide on each new customer." : "Where each of your customers is in vetting. Customers are put forward from your client list."}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {STAGES.map((s) => (
          <button
            key={s.key} type="button" aria-pressed={stage === s.key} onClick={() => setStage(stage === s.key ? null : s.key)}
            className={cn("flex items-center justify-between rounded-lg border bg-card p-4 text-left transition-colors hover:bg-muted/50", stage === s.key && "border-primary ring-1 ring-primary")}
          >
            <span className="flex items-center gap-2 text-sm font-medium"><span className={`size-2.5 rounded-full ${s.dot}`} />{s.label}</span>
            <span className="text-2xl font-bold tabular-nums">{count(s.key)}</span>
          </button>
        ))}
      </div>

      <Card className="shadow-md">
        <CardContent className="pt-6">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-[15px]">
              <thead>
                <tr className="border-b text-left">
                  {COLUMNS.map((h) => <th key={h} className="py-2 pr-3 text-sm font-semibold">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {shown.length === 0 ? (
                  <tr><td colSpan={COLUMNS.length} className="py-8 text-center text-muted-foreground">
                    {cases.length === 0 ? (officer ? "No customers have been submitted for vetting yet." : "None of your customers are in vetting yet.") : "Nothing in this stage."}
                  </td></tr>
                ) : shown.map((c) => (
                  <tr key={c.id} tabIndex={0} role="link" onClick={() => open(c)} onKeyDown={(e) => e.key === "Enter" && open(c)} className="cursor-pointer border-b last:border-b-0 hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none">
                    <td className="py-3 pr-3">{c.division || "Not set"}</td>
                    <td className="py-3 pr-3">{c.salesRepName || "Not set"}</td>
                    <td className="py-3 pr-3">{c.customerTypeLabel}</td>
                    <td className="py-3 pr-3 font-medium">{c.name}</td>
                    <td className="py-3 pr-3"><Chip className={STAGE_STYLE[c.stage]}>{STAGE_LABEL[c.stage]}</Chip></td>
                    <td className="py-3 pr-3">
                      {c.outcome === "approved" ? <Chip className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">Approved</Chip>
                        : c.outcome === "declined" ? <Chip className="bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300">Declined</Chip>
                        : <span className="text-muted-foreground">Not decided</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
