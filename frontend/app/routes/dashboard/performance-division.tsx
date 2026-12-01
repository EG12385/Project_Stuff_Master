import { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { ArrowLeft, Construction, FileSpreadsheet, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Loader } from "@/components/loader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PackImportDialog } from "@/components/performance/pack-import-dialog";
import { PackKpis, PackView } from "@/components/performance/pack-view";
import { Chip, StageChip } from "@/components/vetting/stage-chip";
import { useDeletePack, useDivision, usePack, usePackList, type ClientRow, type RepSummary } from "@/hooks/use-performance";
import { errorMessage } from "@/hooks/use-vetting";
import { useAuth } from "@/provider/auth-context";
import { cn } from "@/lib/utils";

// A division's overview. Sales divisions (Commercial North and South, Enterprise): headline numbers, one card per sales
// rep, and the selected rep's client list. The client list mixes billing clients (from the monthly pack), onboarded
// clients and customers still in vetting. Commercial North and South also show the monthly performance pack, imported
// from the division's Excel workbook (as in SLiM v1).
const norm = (s?: string) => String(s || "").trim().toLowerCase();
const PAGE = 100;

const CLIENT_STYLE: Record<string, string> = {
  New: "bg-orange-100 text-orange-800 dark:bg-orange-950/40 dark:text-orange-300",
  Active: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  Suspended: "bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
  Inactive: "bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300",
  Stopped: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
};

const isActive = (c: ClientRow) => (c.kind === "onboarding" || c.kind === "billing") && c.status === "Active";
const isStopped = (c: ClientRow) => (c.kind === "onboarding" && (c.status === "Suspended" || c.status === "Inactive")) || (c.kind === "billing" && c.status === "Stopped");
const TABS = [
  { key: "all", label: "All", test: () => true },
  { key: "vetting", label: "Vetting", test: (c: ClientRow) => c.kind === "vetting" },
  { key: "new", label: "New", test: (c: ClientRow) => c.kind === "onboarding" && c.status === "New" },
  { key: "active", label: "Active", test: isActive },
  { key: "stopped", label: "Stopped", test: isStopped },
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
  const [importing, setImporting] = useState(false);
  const [limit, setLimit] = useState(PAGE);

  const hasPack = !!data?.division.pack;
  const canView = !!data?.pack?.canView;
  const canEdit = !!data?.pack?.canEdit;
  const packList = usePackList(division, hasPack && canView);
  const periodParam = params.get("period") ?? "latest";
  const pack = usePack(division, periodParam, hasPack && canView && (packList.data?.periods.length ?? 0) > 0);
  const del = useDeletePack(division);

  const reps = data?.reps ?? [];
  const repParam = params.get("rep");
  const tab = params.get("tab") ?? "all";
  const selected: RepSummary | undefined = useMemo(
    () => reps.find((r) => norm(r.name) === norm(repParam ?? "")) ?? reps.find((r) => norm(r.name) === myName),
    [reps, repParam, myName]
  );
  const update = (next: Record<string, string>) => {
    const merged: Record<string, string> = { ...(selected ? { rep: selected.name } : {}), ...(params.get("period") ? { period: params.get("period")! } : {}), ...(params.get("tab") ? { tab: params.get("tab")! } : {}), ...next };
    setParams(merged, { replace: true });
    setLimit(PAGE);
  };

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
  const periods = packList.data?.periods ?? [];
  const current = pack.data;
  const canOnboard = !!selected && (isAdmin || norm(selected.name) === myName);
  const tabDef = TABS.find((t) => t.key === tab) ?? TABS[0];
  const allRows = selected ? selected.clients.filter(tabDef.test) : [];
  const rows = allRows.slice(0, limit);
  const onboardUrl = selected ? `/onboarding/new?${new URLSearchParams({ rep: selected.name, branch: d.branch }).toString()}` : "/onboarding/new";

  const remove = () => {
    if (!current || !window.confirm(`Remove the ${current.period} pack for ${d.name}? This cannot be undone.`)) return;
    del.mutate(current.id, { onSuccess: () => { toast.success("Pack removed"); update({ period: "latest" }); }, onError: (e) => toast.error(errorMessage(e)) });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>{back}<h1 className="text-2xl font-bold">{d.name}</h1><p className="text-sm text-muted-foreground">{d.description}</p></div>
        {hasPack && canView && (
          <div className="flex flex-wrap items-center gap-2">
            {periods.length > 0 && (
              <label className="flex items-center gap-2 text-sm">
                <span className="text-muted-foreground">Period</span>
                <select
                  className="h-9 rounded-md border bg-background px-2 text-sm" value={current?.id ?? ""} aria-label="Choose the period"
                  onChange={(e) => update({ period: e.target.value })}
                >
                  {periods.map((p) => <option key={p.id} value={p.id}>{p.period}</option>)}
                </select>
              </label>
            )}
            {canEdit && <Button variant="outline" className="gap-2" onClick={() => setImporting(true)}><FileSpreadsheet className="size-4" />Import Excel</Button>}
            {canEdit && current && <Button variant="ghost" size="icon" title="Remove this period's pack" aria-label="Remove this period's pack" disabled={del.isPending} onClick={remove}><Trash2 className="size-4 text-red-600" /></Button>}
          </div>
        )}
      </div>

      {current ? (
        <>
          <PackKpis report={current.report} inVetting={totals.inVetting} />
          <p className="-mt-3 text-xs text-muted-foreground">Monthly pack for {current.period}, imported {new Date(current.importedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })} by {current.importedByName || "someone"}{current.sourceFile ? ` from ${current.sourceFile}` : ""}.</p>
        </>
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Tile label="Clients" value={totals.clients} />
          <Tile label="Active" value={totals.active} />
          <Tile label="In vetting" value={totals.inVetting} tone="warn" />
          <Tile label="Approved, ready to onboard" value={totals.ready} />
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Sales reps</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {reps.map((r) => {
            const isMe = norm(r.name) === myName;
            const isSel = selected?.name === r.name;
            return (
              <button
                key={r.name} type="button" onClick={() => update({ rep: r.name })} aria-pressed={isSel}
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
                  <button key={t.key} role="tab" aria-selected={tabDef.key === t.key} onClick={() => update({ tab: t.key })}
                    className={cn("rounded-md border px-3 py-1.5 text-sm transition-colors", tabDef.key === t.key ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>
                    {t.label} <span className={cn("ml-1 text-xs", tabDef.key === t.key ? "opacity-90" : "text-muted-foreground")}>{selected.clients.filter(t.test).length}</span>
                  </button>
                ))}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-[15px]">
                  <thead><tr className="border-b text-left">{["Status", "Customer type", "Client", "Partner", ""].map((h, i) => <th key={i} className="py-2 pr-3 text-sm font-semibold">{h}</th>)}</tr></thead>
                  <tbody>
                    {rows.length === 0 ? (
                      <tr><td colSpan={5} className="py-8 text-center text-muted-foreground">No clients here yet.</td></tr>
                    ) : rows.map((c) => (
                      <tr key={`${c.kind}${c.id}`} className="border-b last:border-b-0">
                        <td className="py-3 pr-3">
                          {c.kind === "vetting"
                            ? c.outcome === "declined" ? <Chip className="bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300">Declined</Chip>
                              : c.outcome === "approved" ? <Chip className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">Approved</Chip>
                              : <StageChip stage={c.stage} />
                            : <Chip className={CLIENT_STYLE[c.status]}>{c.status}</Chip>}
                        </td>
                        <td className="py-3 pr-3">{c.type}</td>
                        <td className="py-3 pr-3 font-medium">
                          {c.name}
                          {c.kind === "billing" && c.services.length > 0 && <span className="block text-xs font-normal text-muted-foreground">{c.services.join(" · ")}</span>}
                        </td>
                        <td className="py-3 pr-3 text-sm text-muted-foreground">{c.kind === "billing" && c.partner ? c.partner : ""}</td>
                        <td className="py-3 text-right">{c.kind === "vetting" && <ClientAction c={c} isOfficer={data.vettingScope === "all"} />}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {allRows.length > rows.length && (
                <div className="text-center"><Button variant="outline" size="sm" onClick={() => setLimit((n) => n + PAGE)}>Show more ({allRows.length - rows.length} left)</Button></div>
              )}
              <p className="text-xs text-muted-foreground">
                Billing clients come from the monthly pack, onboarded clients from the Onboarding section, and customers in vetting from the Vetting section{data.vettingScope === "own" ? ", where you see only the ones you put forward" : ""}.
              </p>
            </>
          )}
        </CardContent>
      </Card>

      {current ? (
        <PackView report={current.report} />
      ) : hasPack && (
        <Card className="border-dashed shadow-none">
          <CardContent className="flex flex-wrap items-center gap-3 py-5 text-sm text-muted-foreground">
            <Construction className="size-5 shrink-0" aria-hidden="true" />
            <p className="flex-1">
              {!canView ? `The monthly pack for ${d.name} is shared with managers.`
                : packList.isLoading || pack.isLoading ? "Loading the monthly pack..."
                : `No monthly pack has been imported for ${d.name} yet.${canEdit ? " Import the division's Excel workbook to see the numbers." : ""}`}
            </p>
            {canView && canEdit && !packList.isLoading && <Button className="gap-2" onClick={() => setImporting(true)}><FileSpreadsheet className="size-4" />Import Excel</Button>}
          </CardContent>
        </Card>
      )}

      {hasPack && (
        <PackImportDialog
          open={importing} onClose={() => setImporting(false)} division={division} repNames={d.packReps ?? []} existing={periods}
          onSaved={() => update({ period: "latest" })}
        />
      )}
    </div>
  );
}
