import { useState } from "react";
import { BACK_CLASS, DESC_CLASS, TITLE_STYLE } from "@/components/performance/page-head";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { ArrowLeft, Construction, FileSpreadsheet, Users } from "lucide-react";
import { Loader } from "@/components/loader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PackImportDialog } from "@/components/performance/pack-import-dialog";
import { PackDashboard } from "@/components/performance/pack-view";
import { DivisionOnboarding } from "@/components/performance/division-onboarding";
import { OperationsPage } from "@/components/performance/operations/operations-page";
import { CommercialPage } from "@/components/performance/commercial/commercial-page";
import { FinancePage } from "@/components/performance/finance/finance-page";
import { SupportPage } from "@/components/performance/support/support-page";
import { usePkTheme } from "@/components/performance/theme";
import { useDivision, usePack, usePackList } from "@/hooks/use-performance";
import { useAuth } from "@/provider/auth-context";
import { isAdminTier, isDivisionManager } from "@/lib/access";
import { cn } from "@/lib/utils";

// A division's page. Sales divisions (Commercial North and South, Enterprise): when the monthly pack has been imported
// (and you may see it) the page is the full performance dashboard, as in SLiM v1. Otherwise it shows the headline
// numbers and one card per sales rep. Either way, "View clients" opens the sales rep's own page, and "Onboard a customer"
// lives there (in the customer list): never on the division page itself.
const norm = (s?: string) => String(s || "").trim().toLowerCase();

const Tile = ({ label, value, tone }: { label: string; value: number; tone?: "warn" }) => (
  <Card className={cn("shadow-sm", tone === "warn" && value > 0 && "border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/20")}>
    <CardContent className="pt-5">
      <p className="text-sm font-medium text-foreground/70">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums">{value}</p>
    </CardContent>
  </Card>
);

export default function PerformanceDivision() {
  const { division = "" } = useParams();
  const { data, isLoading, isError, error } = useDivision(division);
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const myName = norm((user as any)?.name);
  const [importing, setImporting] = useState(false);
  const { theme } = usePkTheme();

  const hasPack = !!data?.division.pack;
  const canView = !!data?.pack?.canView;
  const canEdit = !!data?.pack?.canEdit;
  const packList = usePackList(division, hasPack && canView);
  const periodParam = params.get("period") ?? "latest";
  const pack = usePack(division, periodParam, hasPack && canView && (packList.data?.periods.length ?? 0) > 0);

  if (isLoading) return <Loader />;
  if (isError || !data) {
    const forbidden = (error as any)?.response?.status === 403;
    return (
      <div className="space-y-3 py-10 text-center">
        <p className="text-lg font-semibold">{forbidden ? "You are not assigned or authorized to view this division. If you think you require access to this data, please speak to your manager." : "We could not find that division"}</p>
        <Button variant="outline" onClick={() => navigate("/performance")}>Back to Performance</Button>
      </div>
    );
  }

  const d = data.division;
  const back = (
    <Link to="/performance" className={BACK_CLASS}><ArrowLeft className="size-4" />Performance</Link>
  );

  if (d.key === "operations") {
    return (
      <div className="space-y-4">
        <div>{back}<h1 className="text-2xl font-bold" style={TITLE_STYLE}>{d.name}</h1><p className={DESC_CLASS}>{d.description}</p></div>
        <OperationsPage />
      </div>
    );
  }

  if (d.key === "finance") {
    return (
      <div className="space-y-4">
        <div>{back}<h1 className="text-2xl font-bold" style={TITLE_STYLE}>{d.name}</h1><p className={DESC_CLASS}>{d.description}</p></div>
        <FinancePage />
      </div>
    );
  }

  if (d.key === "support" || d.key === "service-edge") {
    return (
      <div className="space-y-4">
        <div>{back}<h1 className="text-2xl font-bold" style={TITLE_STYLE}>{d.name}</h1><p className={DESC_CLASS}>{d.description}</p></div>
        <SupportPage divisionKey={d.key} />
      </div>
    );
  }

  // Sales divisions run on live data in the standard division layout (no more monthly imports).
  if (d.kind === "sales") {
    return (
      <div className="space-y-4">
        <div>{back}<h1 className="text-2xl font-bold" style={TITLE_STYLE}>{d.name}</h1><p className={DESC_CLASS}>{d.description}</p></div>
        {d.key.startsWith("commercial") && (isAdminTier(user) || isDivisionManager(user)) ? <Link to="/performance/billing-monitor" className="inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-semibold hover:bg-muted">📉 Billing monitor: how each CRM is trending</Link> : null}
        <CommercialPage divisionKey={d.key} />
      </div>
    );
  }

  if (d.kind === "brief") {
    return (
      <div className="space-y-6">
        <div>{back}<h1 className="text-2xl font-bold" style={TITLE_STYLE}>{d.name}</h1><p className={DESC_CLASS}>{d.description}</p></div>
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
  const reps = data.reps ?? [];
  const periods = packList.data?.periods ?? [];
  const current = pack.data;
  const importDialog = hasPack && (
    <PackImportDialog open={importing} onClose={() => setImporting(false)} division={division} repNames={d.packReps ?? []} existing={periods} onSaved={() => setParams({}, { replace: true })} />
  );

  /* The full dashboard */
  if (current) {
    return (
      <div className="space-y-6">
        <div>{back}<h1 className="text-2xl font-bold" style={TITLE_STYLE}>{d.name}</h1><p className={DESC_CLASS}>{d.description}</p></div>
        <PackDashboard
          division={d} report={current.report} targets={data.targets}
          canEdit={canEdit} onImport={() => setImporting(true)}
          importedInfo={`Monthly pack for ${current.period}, imported ${new Date(current.importedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })} by ${current.importedByName || "someone"}${current.sourceFile ? ` from ${current.sourceFile}` : ""}.`}
          reps={reps} newClients={totals.newClients} avatars={data.avatars} photos={data.photos}
        />
        {importDialog}
      </div>
    );
  }

  /* Headline numbers and the sales rep cards (no pack yet, or no access to it) */
  return (
    <div className="space-y-6">
      <div>{back}<h1 className="text-2xl font-bold" style={TITLE_STYLE}>{d.name}</h1><p className={DESC_CLASS}>{d.description}</p></div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tile label="Clients" value={totals.clients} />
        <Tile label="Active" value={totals.active} />
        <Tile label="New clients" value={totals.newClients.total} tone="warn" />
        <Tile label="Approved, ready to onboard" value={totals.ready} />
      </div>

      {hasPack && (
        <Card className="border-dashed shadow-none">
          <CardContent className="flex flex-wrap items-center gap-3 py-5 text-sm text-muted-foreground">
            <Construction className="size-5 shrink-0" aria-hidden="true" />
            <p className="flex-1">
              {!canView ? `The monthly pack for ${d.name} is shared with managers.`
                : packList.isLoading || pack.isLoading ? "Loading the monthly pack..."
                : `No monthly pack has been imported for ${d.name} yet.${canEdit ? " Import the division's Excel workbook to see the full performance dashboard." : ""}`}
            </p>
            {canView && canEdit && !packList.isLoading && <Button className="gap-2" onClick={() => setImporting(true)}><FileSpreadsheet className="size-4" />Import Excel</Button>}
          </CardContent>
        </Card>
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Sales reps</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {reps.map((r) => (
            <div key={r.name} className="flex flex-col rounded-xl border bg-card p-4 shadow-sm">
              <p className="font-semibold">{r.name}{norm(r.name) === myName && <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary">You</span>}</p>
              <p className="mt-1 text-sm text-muted-foreground">{r.total} client{r.total === 1 ? "" : "s"} · {r.counts.active} active</p>
              {r.counts.newClients > 0 && <p className="text-sm font-medium text-amber-600">{r.counts.newClients} new</p>}
              <Button asChild variant="outline" size="sm" className="mt-3 gap-2 self-start"><Link to={`/performance/${division}/rep/${encodeURIComponent(r.name)}`}><Users className="size-4" />View clients</Link></Button>
            </div>
          ))}
        </div>
      </section>

      <div className="pk" data-pk-theme={theme}><DivisionOnboarding division={division} /></div>

      {importDialog}
    </div>
  );
}
