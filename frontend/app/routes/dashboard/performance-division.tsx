import { useMemo } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { ArrowLeft, Construction, UserPlus } from "lucide-react";
import { Loader } from "@/components/loader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Chip, StageChip } from "@/components/vetting/stage-chip";
import { useDivision, type ClientRow, type RepSummary } from "@/hooks/use-performance";
import { useAuth } from "@/provider/auth-context";
import { cn } from "@/lib/utils";

// A division's overview. Sales divisions (Commercial North and South, Enterprise): headline numbers, one card per sales
// rep, and the selected rep's client list. The client list mixes onboarded clients with customers still in vetting.
// The monthly performance pack (MRC, gross profit, targets per rep, as in SLiM v1) is added later.
const norm = (s?: string) => String(s || "").trim().toLowerCase();

const ONBOARD_STYLE: Record<string, string> = {
  New: "bg-orange-100 text-orange-800 dark:bg-orange-950/40 dark:text-orange-300",
  Active: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  Suspended: "bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
  Inactive: "bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300",
};

const TABS = [
  { key: "all", label: "All", test: () => true },
  { key: "vetting", label: "Vetting", test: (c: ClientRow) => c.kind === "vetting" },
  { key: "onboarded", label: "Onboarded", test: (c: ClientRow) => c.kind === "onboarding" && (c.status === "New" || c.status === "Active") },
  { key: "stopped", label: "Stopped", test: (c: ClientRow) => c.kind === "onboarding" && (c.status === "Suspended" || c.status === "Inactive") },
];

const Tile = ({ label, value, tone }: { label: string; value: number; tone?: "warn" }) => (
  <Card className={cn("shadow-sm", tone === "warn" && value > 0 && "border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/20")}>
    <CardContent className="pt-5">
      <p className="text-sm font-medium text-foreground/70">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums">{value}</p>
    </CardContent>
  </Card>
);

function ClientAction({ c, isOfficer }: { c: Extract<ClientRow, { kind: "vetting" }>; isOfficer: boolean }) {
  if (c.outcome === "approved") return <span className="text-xs text-muted-foreground">Ready to onboard</span>;
  const label = isOfficer && (c.stage === "pending" || c.stage === "in_progress") ? "Review" : c.stage === "not_submitted" ? "Add documents" : c.stage === "awaiting_info" ? "Upload missing" : "View";
  return <Button asChild size="sm" variant="outline"><Link to={`/vetting/${c.id}`}>{label}</Link></Button>;
}

export default function PerformanceDivision() {
  const { division = "" } = useParams();
  const { data, isLoading, isError } = useDivision(division);
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const myName = norm((user as any)?.name);

  const reps = data?.reps ?? [];
  const repParam = params.get("rep");
  const tab = params.get("tab") ?? "all";
  const selected: RepSummary | undefined = useMemo(
    () => reps.find((r) => norm(r.name) === norm(repParam ?? "")) ?? reps.find((r) => norm(r.name) === myName),
    [reps, repParam, myName]
  );
  const setRep = (name: string) => setParams({ rep: name }, { replace: true });
  const setTab = (t: string) => setParams({ ...(selected ? { rep: selected.name } : {}), tab: t }, { replace: true });

  if (isLoading) return <Loader />;
  if (isError || !data) {
    return (
      <div className="space-y-3 py-10 text-center">
        <p className="text-lg font-semibold">We could not find that division</p>
        <Button variant="outline" onClick={() => navigate("/performance")}>Back to Performance</Button>
      </div>
    );
  }

  const d = data.division;
  const back = (
    <Link to="/performance" className="mb-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />Performance</Link>
  );

  if (d.kind === "brief") {
    return (
      <div className="space-y-6">
        <div>{back}<h1 className="text-2xl font-bold">{d.name}</h1><p className="text-sm text-muted-foreground">{d.description}</p></div>
        <Card className="shadow-sm">
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <Construction className="size-8 text-muted-foreground" aria-hidden="true" />
            <p className="font-medium">The {d.name} performance pack is coming</p>
            <p className="max-w-md text-sm text-muted-foreground">This page will show the division's monthly numbers, in the same way as the sales divisions. It is a placeholder for now.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const totals = data.totals!;
  const canOnboard = !!selected && (isAdmin || norm(selected.name) === myName);
  const tabDef = TABS.find((t) => t.key === tab) ?? TABS[0];
  const rows = selected ? selected.clients.filter(tabDef.test) : [];
  const onboardUrl = selected ? `/onboarding/new?${new URLSearchParams({ rep: selected.name, branch: d.branch }).toString()}` : "/onboarding/new";

  return (
    <div className="space-y-6">
      <div>{back}<h1 className="text-2xl font-bold">{d.name}</h1><p className="text-sm text-muted-foreground">{d.description}</p></div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tile label="Clients" value={totals.clients} />
        <Tile label="Active" value={totals.active} />
        <Tile label="In vetting" value={totals.inVetting} tone="warn" />
        <Tile label="Approved, ready to onboard" value={totals.ready} />
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Sales reps</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {reps.map((r) => {
            const isMe = norm(r.name) === myName;
            const isSel = selected?.name === r.name;
            return (
              <button
                key={r.name} type="button" onClick={() => setRep(r.name)} aria-pressed={isSel}
                className={cn("rounded-xl border bg-card p-4 text-left shadow-sm transition-colors hover:bg-muted/40", isSel && "border-2 border-primary")}
              >
                <p className="font-semibold">{r.name}{isMe && <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary">You</span>}</p>
                <p className="mt-1 text-sm text-muted-foreground">{r.total} client{r.total === 1 ? "" : "s"} · {r.counts.active} active</p>
                {r.counts.inVetting > 0 && <p className="text-sm font-medium text-amber-600">{r.counts.inVetting} in vetting</p>}
                <span className="mt-3 inline-block text-xs font-medium text-primary">View clients</span>
              </button>
            );
          })}
        </div>
      </section>

      <Card className="shadow-md">
        <CardContent className="space-y-4 pt-6">
          {!selected ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Choose a sales rep above to see their clients.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold">Client portfolio: {selected.name}</h2>
                {canOnboard && <Button asChild className="gap-2"><Link to={onboardUrl}><UserPlus className="size-4" />Onboard a customer</Link></Button>}
              </div>
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter clients">
                {TABS.map((t) => (
                  <button key={t.key} role="tab" aria-selected={tabDef.key === t.key} onClick={() => setTab(t.key)}
                    className={cn("rounded-md border px-3 py-1.5 text-sm transition-colors", tabDef.key === t.key ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>
                    {t.label} <span className={cn("ml-1 text-xs", tabDef.key === t.key ? "opacity-90" : "text-muted-foreground")}>{selected.clients.filter(t.test).length}</span>
                  </button>
                ))}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-[15px]">
                  <thead><tr className="border-b text-left"><th className="py-2 pr-3 text-sm font-semibold">Status</th><th className="py-2 pr-3 text-sm font-semibold">Customer type</th><th className="py-2 pr-3 text-sm font-semibold">Client</th><th /></tr></thead>
                  <tbody>
                    {rows.length === 0 ? (
                      <tr><td colSpan={4} className="py-8 text-center text-muted-foreground">No clients here yet.</td></tr>
                    ) : rows.map((c) => (
                      <tr key={`${c.kind}${c.id}`} className="border-b last:border-b-0">
                        <td className="py-3 pr-3">
                          {c.kind === "onboarding" ? <Chip className={ONBOARD_STYLE[c.status]}>{c.status}</Chip>
                            : c.outcome === "declined" ? <Chip className="bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300">Declined</Chip>
                            : c.outcome === "approved" ? <Chip className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">Approved</Chip>
                            : <StageChip stage={c.stage} />}
                        </td>
                        <td className="py-3 pr-3">{c.type}</td>
                        <td className="py-3 pr-3 font-medium">{c.name}</td>
                        <td className="py-3 text-right">{c.kind === "vetting" && <ClientAction c={c} isOfficer={data.vettingScope === "all"} />}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-muted-foreground">
                Onboarded clients come from the Onboarding section. Customers in vetting come from the Vetting section{data.vettingScope === "own" ? ", and you see only the ones you put forward" : ""}.
              </p>
            </>
          )}
        </CardContent>
      </Card>

      <Card className="border-dashed shadow-none">
        <CardContent className="flex items-start gap-3 py-5 text-sm text-muted-foreground">
          <Construction className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <p>The monthly performance pack for {d.name} (MRC, gross profit, targets per sales rep, SOFs and the PDF report, as in SLiM v1) will be added here next.</p>
        </CardContent>
      </Card>
    </div>
  );
}
