import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { ArrowLeft, Construction, FileSpreadsheet, Users } from "lucide-react";
import { toast } from "sonner";
import { Loader } from "@/components/loader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PackClientsPanel } from "@/components/performance/pack-clients-panel";
import { PackImportDialog } from "@/components/performance/pack-import-dialog";
import { ACCENTS, PackDashboard } from "@/components/performance/pack-view";
import { useDeletePack, useDivision, usePack, usePackList } from "@/hooks/use-performance";
import { errorMessage } from "@/hooks/use-vetting";
import { useAuth } from "@/provider/auth-context";
import { cn } from "@/lib/utils";

// A division's page. Sales divisions (Commercial North and South, Enterprise): when the monthly pack has been imported
// (and you may see it) the page is the full performance dashboard, as in SLiM v1. Otherwise it shows the headline
// numbers and one card per sales rep. Either way, a rep's clients open from "View clients" (a slide-over), and that is
// where "Onboard a customer" lives: never on the division page itself.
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
  const { data, isLoading, isError } = useDivision(division);
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const myName = norm((user as any)?.name);
  const [importing, setImporting] = useState(false);
  const [clientsRep, setClientsRep] = useState<string | null>(null);

  const hasPack = !!data?.division.pack;
  const canView = !!data?.pack?.canView;
  const canEdit = !!data?.pack?.canEdit;
  const packList = usePackList(division, hasPack && canView);
  const periodParam = params.get("period") ?? "latest";
  const pack = usePack(division, periodParam, hasPack && canView && (packList.data?.periods.length ?? 0) > 0);
  const del = useDeletePack(division);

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
  const reps = data.reps ?? [];
  const periods = packList.data?.periods ?? [];
  const current = pack.data;
  const isOfficer = data.vettingScope === "all";
  const accent = ACCENTS[division] ?? ACCENTS["commercial-north"];
  const accentStyle = { "--div": accent.div, "--div-dark": accent.dark, "--div-strip": accent.strip } as React.CSSProperties;

  // Onboard a customer is offered inside View clients: for your own clients, or for any rep if you are an admin.
  const onboardUrlFor = (rep: string) =>
    isAdmin || norm(rep) === myName ? `/onboarding/new?${new URLSearchParams({ rep, branch: d.branch }).toString()}` : undefined;
  const panelRep = clientsRep ? reps.find((r) => r.name === clientsRep) : undefined;

  const remove = () => {
    if (!current || !window.confirm(`Remove the ${current.period} pack for ${d.name}? This cannot be undone.`)) return;
    del.mutate(current.id, { onSuccess: () => { toast.success("Pack removed"); setParams({}, { replace: true }); }, onError: (e) => toast.error(errorMessage(e)) });
  };
  const importDialog = hasPack && (
    <PackImportDialog open={importing} onClose={() => setImporting(false)} division={division} repNames={d.packReps ?? []} existing={periods} onSaved={() => setParams({}, { replace: true })} />
  );

  /* The full dashboard */
  if (current) {
    return (
      <div className="space-y-6">
        <div>{back}<h1 className="text-2xl font-bold">{d.name}</h1><p className="text-sm text-muted-foreground">{d.description}</p></div>
        <PackDashboard
          division={d} report={current.report} period={current.period} periods={periods} currentId={current.id}
          onPeriodChange={(id) => setParams({ period: id }, { replace: true })}
          canEdit={canEdit} onImport={() => setImporting(true)} onRemove={remove}
          importedInfo={`Monthly pack for ${current.period}, imported ${new Date(current.importedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })} by ${current.importedByName || "someone"}${current.sourceFile ? ` from ${current.sourceFile}` : ""}.`}
          reps={reps} inVetting={totals.inVetting} isOfficer={isOfficer} onboardUrlFor={onboardUrlFor}
        />
        {importDialog}
      </div>
    );
  }

  /* Headline numbers and the sales rep cards (no pack yet, or no access to it) */
  return (
    <div className="space-y-6">
      <div>{back}<h1 className="text-2xl font-bold">{d.name}</h1><p className="text-sm text-muted-foreground">{d.description}</p></div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tile label="Clients" value={totals.clients} />
        <Tile label="Active" value={totals.active} />
        <Tile label="In vetting" value={totals.inVetting} tone="warn" />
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
              {r.counts.inVetting > 0 && <p className="text-sm font-medium text-amber-600">{r.counts.inVetting} in vetting</p>}
              <Button variant="outline" size="sm" className="mt-3 gap-2 self-start" onClick={() => setClientsRep(r.name)}><Users className="size-4" />View clients</Button>
            </div>
          ))}
        </div>
      </section>

      {panelRep && <PackClientsPanel rep={panelRep} accent={accentStyle} isOfficer={isOfficer} onboardUrl={onboardUrlFor(panelRep.name)} onClose={() => setClientsRep(null)} />}
      {importDialog}
    </div>
  );
}
