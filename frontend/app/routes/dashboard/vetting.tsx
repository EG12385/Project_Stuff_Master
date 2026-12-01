import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ShieldCheck, UserPlus } from "lucide-react";
import { Loader } from "@/components/loader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { StatusChip } from "@/components/vetting/status-chip";
import { useVettingList, type VettingListItem, type VettingStatus } from "@/hooks/use-vetting";
import { cn } from "@/lib/utils";

// Vetting: officers see every submitted customer and work through the queue; sales reps see their own submissions.
const FILTERS: { key: string; label: string; test: (s: VettingStatus) => boolean }[] = [
  { key: "in_vetting", label: "In vetting", test: (s) => s === "in_vetting" },
  { key: "waiting", label: "Waiting on the rep", test: (s) => s === "draft" || s === "more_info" },
  { key: "approved", label: "Approved", test: (s) => s === "approved" },
  { key: "declined", label: "Declined", test: (s) => s === "declined" },
  { key: "all", label: "All", test: () => true },
];

const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "Not submitted");

export default function Vetting() {
  const { data, isLoading } = useVettingList();
  const navigate = useNavigate();
  const [filter, setFilter] = useState("in_vetting");
  const cases = data?.cases ?? [];
  const f = FILTERS.find((x) => x.key === filter) ?? FILTERS[0];
  const shown = useMemo(() => cases.filter((c) => f.test(c.status)), [cases, f]);
  const count = (key: string) => cases.filter((c) => FILTERS.find((x) => x.key === key)!.test(c.status)).length;
  const officer = data?.isOfficer ?? false;

  if (isLoading) return <Loader />;

  const open = (c: VettingListItem) => navigate(`/vetting/${c.id}`);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold"><ShieldCheck className="size-6 text-primary" />Vetting</h1>
          <p className="text-sm text-muted-foreground">
            {officer ? "Review the documents, run the credit check and decide on each new customer." : "Your customer submissions and where each one is in vetting."}
          </p>
        </div>
        <Button asChild className="gap-2"><Link to="/onboarding/new"><UserPlus className="size-4" />Onboard a customer</Link></Button>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter by status">
        {FILTERS.map((x) => (
          <button
            key={x.key} role="tab" aria-selected={filter === x.key} onClick={() => setFilter(x.key)}
            className={cn("rounded-md border px-3 py-1.5 text-sm transition-colors", filter === x.key ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}
          >
            {x.label} <span className={cn("ml-1 text-xs", filter === x.key ? "opacity-90" : "text-muted-foreground")}>{count(x.key)}</span>
          </button>
        ))}
      </div>

      <Card className="shadow-sm">
        <CardContent className="p-0">
          {shown.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-muted-foreground">
              {cases.length === 0 ? (officer ? "No customers have been submitted for vetting yet." : "You have not onboarded a customer yet. Use Onboard a customer to start.") : "Nothing here."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="px-4 py-3 font-medium">Customer</th>
                    <th className="px-4 py-3 font-medium">Sales rep</th>
                    <th className="px-4 py-3 font-medium">Documents</th>
                    <th className="px-4 py-3 font-medium">Submitted</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((c) => (
                    <tr key={c.id} tabIndex={0} role="link" onClick={() => open(c)} onKeyDown={(e) => e.key === "Enter" && open(c)} className="cursor-pointer border-b last:border-b-0 hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none">
                      <td className="px-4 py-3"><span className="font-medium">{c.name}</span><span className="block text-xs text-muted-foreground">Individual</span></td>
                      <td className="px-4 py-3">{c.salesRepName || "Not set"}</td>
                      <td className="px-4 py-3">
                        {c.docs.uploaded} of {c.docs.required} uploaded
                        {officer && c.status !== "draft" && <span className="block text-xs text-muted-foreground">{c.docs.approved} accepted</span>}
                      </td>
                      <td className="px-4 py-3">{day(c.submittedAt)}</td>
                      <td className="px-4 py-3"><StatusChip status={c.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
