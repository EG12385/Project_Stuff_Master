import { Link, useNavigate } from "react-router";
import { Building2, FolderKanban, Headset, LayoutGrid, Settings2, TrendingUp, UserPlus, Wallet, Waypoints, type LucideIcon } from "lucide-react";
import { Loader } from "@/components/loader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { StatusChip } from "@/components/vetting/status-chip";
import { useDivisions, usePipeline, type DivisionMeta } from "@/hooks/use-performance";
import { C } from "@/lib/palette";

// Performance: one card per division (v1's eight, in v1's order). The sales divisions show their client numbers;
// the others are short pages for now.
const LOOK: Record<string, { icon: LucideIcon; color: string }> = {
  finance: { icon: Wallet, color: C.violet },
  "commercial-north": { icon: TrendingUp, color: C.blue },
  "commercial-south": { icon: TrendingUp, color: C.sky },
  enterprise: { icon: Building2, color: C.teal },
  operations: { icon: Settings2, color: C.orange },
  support: { icon: Headset, color: C.green },
  "service-edge": { icon: Waypoints, color: C.pink },
  "project-management": { icon: FolderKanban, color: C.yellow },
};

const Stat = ({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) => (
  <div>
    <p className={`text-xl font-bold tabular-nums ${highlight && value > 0 ? "text-amber-600" : ""}`}>{value}</p>
    <p className="text-xs text-muted-foreground">{label}</p>
  </div>
);

function DivisionCard({ d }: { d: DivisionMeta }) {
  const look = LOOK[d.key] ?? { icon: LayoutGrid, color: C.slate };
  const Icon = look.icon;
  return (
    <Link
      to={`/performance/${d.key}`}
      className="group flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="h-1.5" style={{ background: look.color }} aria-hidden="true" />
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-lg" style={{ background: `${look.color}33` }}>
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-semibold leading-tight">{d.name}</h2>
            <p className="text-xs text-muted-foreground">{d.description}</p>
          </div>
        </div>
        {d.totals ? (
          <div className="grid grid-cols-3 gap-2 border-t pt-3">
            <Stat label="Clients" value={d.totals.clients} />
            <Stat label="Active" value={d.totals.active} />
            <Stat label="In vetting" value={d.totals.inVetting} highlight />
          </div>
        ) : (
          <p className="border-t pt-3 text-xs text-muted-foreground">Monthly performance pack coming.</p>
        )}
      </div>
    </Link>
  );
}

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

// New clients on their way in: filled in as a draft, in vetting, sent back to the rep, or approved and waiting to be added
// to Onboarding. Same visibility as the Vetting section (vetting team and admins see all, a rep sees their own).
function OnboardingPipeline() {
  const { data, isLoading } = usePipeline();
  const navigate = useNavigate();
  if (isLoading || !data) return null;
  const t = data.totals;
  const CHIPS = [
    { label: "Drafts", value: t.draft, dot: "bg-slate-400" },
    { label: "Vetting in progress", value: t.inVetting, dot: "bg-blue-500" },
    { label: "Needs information", value: t.moreInfo, dot: "bg-orange-500" },
    { label: "Ready for Onboarding", value: t.approved, dot: "bg-emerald-600" },
  ];
  return (
    <Card className="shadow-md">
      <CardContent className="space-y-4 pt-6">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold"><UserPlus className="size-5 text-primary" aria-hidden="true" />Onboarding pipeline</h2>
          <p className="text-sm text-muted-foreground">
            New clients on their way in, from the first draft to being added to Onboarding. {data.scope === "all" ? "Everything the vetting team can see." : "The clients you have put forward."}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {CHIPS.map((c) => (
            <div key={c.label} className="flex items-center justify-between rounded-lg border bg-card p-3">
              <span className="flex items-center gap-2 text-sm font-medium"><span className={`size-2.5 rounded-full ${c.dot}`} aria-hidden="true" />{c.label}</span>
              <span className="text-2xl font-bold tabular-nums">{c.value}</span>
            </div>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-[15px]">
            <thead>
              <tr className="border-b text-left">
                {["Client", "Vetting status", "Sales rep", "Last updated", "What is outstanding"].map((h) => <th key={h} className="py-2 pr-3 text-sm font-semibold">{h}</th>)}
                <th className="w-px" />
              </tr>
            </thead>
            <tbody>
              {data.items.length === 0 ? (
                <tr><td colSpan={6} className="py-8 text-center text-muted-foreground">No new clients on their way in right now. Start one from a sales rep's page with New client.</td></tr>
              ) : data.items.map((i) => (
                <tr key={i.id} tabIndex={0} role="link" onClick={() => navigate(`/vetting/${i.id}`)} onKeyDown={(e) => e.key === "Enter" && navigate(`/vetting/${i.id}`)} className="cursor-pointer border-b align-top last:border-b-0 hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none">
                  <td className="py-3 pr-3 font-medium">{i.name}</td>
                  <td className="py-3 pr-3"><StatusChip status={i.status} /></td>
                  <td className="whitespace-nowrap py-3 pr-3">{i.salesRepName || "Not set"}</td>
                  <td className="whitespace-nowrap py-3 pr-3 text-sm text-muted-foreground">{when(i.updatedAt)}</td>
                  <td className="py-3 pr-3 text-sm">{i.outstanding.length ? <ul className="space-y-0.5">{i.outstanding.map((o) => <li key={o}>{o}</li>)}</ul> : <span className="text-muted-foreground">Nothing outstanding</span>}</td>
                  <td className="py-3 text-right">
                    {i.status === "approved" && data.canAddToOnboarding && (
                      <Button asChild size="sm" className="bg-emerald-300 font-bold text-emerald-950 hover:bg-emerald-200" onClick={(e) => e.stopPropagation()}><Link to="/onboarding">Add to Onboarding</Link></Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Performance() {
  const { data, isLoading } = useDivisions();
  if (isLoading) return <Loader />;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold"><TrendingUp className="size-6 text-primary" />Performance</h1>
        <p className="text-sm text-muted-foreground">How each division is doing. Open a division to see its overview and, for sales divisions, each sales rep's clients.</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {(data?.divisions ?? []).map((d) => <DivisionCard key={d.key} d={d} />)}
      </div>
      <OnboardingPipeline />
    </div>
  );
}
