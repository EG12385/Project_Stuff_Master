import { Fragment, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import {
  CheckCircle2, ChevronDown, Circle, Download, FolderLock, Eye, FileSpreadsheet, FileText, GraduationCap,
  History, LayoutList, Pencil, Plus, Receipt, RotateCcw, StickyNote, Wallet,
} from "lucide-react";
import { toast } from "sonner";

import { Loader } from "@/components/loader";
import { DocumentsFolder } from "@/components/onboarding/documents-folder";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  useOnboardingsQuery, useOnboardingActivityQuery, useCreateOnboarding,
  useUpdateOnboarding, useConfirmSection, setupDone, SETUP_SECTIONS,
  type Onboarding, type OnboardingInput, type Commission, type SetupSection,
} from "@/hooks/use-onboarding";

const TYPES = ["Reseller", "Business Partner", "Enterprise", "Direct", "Other"];
const BRANCHES = ["ICT North", "ICT South", "Enterprise"];
const BRANCH_LABEL: Record<string, string> = {
  "ICT North": "ICTGlobe Northern",
  "ICT South": "ICTGlobe Southern",
  Enterprise: "ICTGlobe Enterprise",
};
const STATUSES = ["New", "Active", "Suspended", "Inactive"] as const;
const SIGNED = ["Pending", "Yes", "No"];
const SLAS = ["Standard", "Premium", "Enterprise"];
const SALES_REPS = [
  "Chantelle Linford", "Nadine Winterbach", "Carmen Furstenburg", "John Botha",
  "Phil Cronje", "Eugene v d Walt", "Lauren Cornelius", "Jason Myburgh",
  "Wayne Binder", "Abri Marias", "Eugene Strydom", "Joe Joubert",
];
const MONTHS = [
  "2025", "Jan 2026", "Feb 2026", "Mar 2026", "April 2026", "May 2026",
  "Jun 2026", "Jul 2026", "Aug 2026", "Sept 2026", "Oct 2026", "Nov 2026", "Dec 2026",
];
// Higher rank = more recent → latest month sorts to the top.
const monthRank = (m?: string) => MONTHS.indexOf(m ?? "");

const TIERS = [
  { key: "Tier 1", range: "< R25 000" },
  { key: "Tier 2", range: "R26k – 50k" },
  { key: "Tier 3", range: "> R51 000" },
];

const KPIS: { key: string; label: string; dot: string; test: (o: Onboarding) => boolean }[] = [
  { key: "total", label: "Total Pipeline", dot: "bg-blue-600", test: () => true },
  { key: "new", label: "New / Onboarding", dot: "bg-orange-500", test: (o) => o.status === "New" },
  { key: "active", label: "Active Accounts", dot: "bg-emerald-600", test: (o) => o.status === "Active" },
  { key: "inactive", label: "Inactive Accounts", dot: "bg-red-600", test: (o) => o.status === "Inactive" },
];
const STATUS_BADGE: Record<string, string> = {
  New: "bg-orange-100 text-orange-800 dark:bg-orange-950/40 dark:text-orange-300",
  Active: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  Suspended: "bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
  Inactive: "bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300",
};
const ACTION_BADGE: Record<string, string> = {
  Added: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  Updated: "bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300",
  Removed: "bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300",
};

const fmtDate = (iso?: string) => {
  if (!iso) return "—";
  try { return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); }
  catch { return "—"; }
};
const fmtDT = (iso: string) => {
  try { return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); }
  catch { return ""; }
};
const fmtR = (n?: number) => (n ? `R ${n.toLocaleString(undefined, { minimumFractionDigits: 0 })}` : "—");

const ALL = "__all__";
const EMPTY_FILTERS = { branch: ALL, type: ALL, salesRep: ALL, status: ALL, month: ALL };
const csvEsc = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// Jump to a section inside the (scrollable) view/edit dialog.
const scrollToSection = (id: string) =>
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

const SECTION_ITEMS = [
  { id: "ob-overview", label: "Overview", icon: <LayoutList className="size-3.5" /> },
  { id: "ob-commission", label: "Commission Schedule", icon: <Wallet className="size-3.5" /> },
  { id: "ob-rebate", label: "Rebate", icon: <Receipt className="size-3.5" /> },
  { id: "ob-billing", label: "Billing", icon: <Receipt className="size-3.5" /> },
  { id: "ob-notes", label: "Notes", icon: <StickyNote className="size-3.5" /> },
];

const SECTION_LABEL: Record<SetupSection, string> = { commission: "Commission schedule", rebate: "Rebate", billing: "Billing arrangements" };

const OnboardingPage = () => {
  const { data, isLoading, isError } = useOnboardingsQuery();
  const { data: actData } = useOnboardingActivityQuery();
  const [editing, setEditing] = useState<Onboarding | null>(null);
  const [viewing, setViewing] = useState<Onboarding | null>(null);
  const [creating, setCreating] = useState(false);
  const [breakdown, setBreakdown] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  const [filters, setFilters] = useState({ ...EMPTY_FILTERS });
  const setF = (k: keyof typeof filters, v: string) => setFilters((f) => ({ ...f, [k]: v }));
  const dirty = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS);

  const all = data?.onboardings ?? [];
  const canManage = data?.permissions?.canManage ?? false;

  // Arriving from "Move to Onboarding" (or the link on the vetting request): open that customer straight away to complete the set-up.
  const [params, setParams] = useSearchParams();
  const openId = params.get("open");
  useEffect(() => {
    if (!openId || !data) return;
    const o = data.onboardings.find((x) => x._id === openId);
    if (o) { if (data.permissions?.canManage) setEditing(o); else setViewing(o); }
    setParams({}, { replace: true });
  }, [openId, data]);
  const canAdd = data?.permissions?.canAdd ?? false; // only the vetting officer adds customers
  const activities = actData?.activities ?? [];
  const monthLabel = filters.month === ALL ? "All months" : filters.month;

  const rows = useMemo(
    () => all.filter((o) =>
      (filters.branch === ALL || o.branch === filters.branch) &&
      (filters.type === ALL || o.type === filters.type) &&
      (filters.salesRep === ALL || o.salesRep === filters.salesRep) &&
      (filters.status === ALL || o.status === filters.status) &&
      (filters.month === ALL || o.monthTab === filters.month)
    ),
    [all, filters]
  );

  if (isLoading) return <Loader />;
  if (isError) return <div className="text-muted-foreground">Unable to load onboardings</div>;

  const exportCSV = () => {
    const headers = ["Month", "Branch", "Customer", "Account ID", "Type", "Active Date", "Sales Rep", "Customers", "Status", "Total Value"];
    const lines = [headers.join(",")];
    [...rows].sort((a, b) => monthRank(b.monthTab) - monthRank(a.monthTab)).forEach((o) => lines.push([
      o.monthTab, BRANCH_LABEL[o.branch ?? ""] ?? o.branch, o.name, o.accountId, o.type,
      o.activeDate ? new Date(o.activeDate).toLocaleDateString() : "", o.salesRep, o.numClients, o.status, o.totalValue,
    ].map(csvEsc).join(",")));
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = "onboardings.csv"; a.click(); URL.revokeObjectURL(url);
    setExportOpen(false);
  };
  const exportPDF = () => {
    const w = window.open("", "_blank");
    if (!w) return;
    const body = [...rows].sort((a, b) => monthRank(b.monthTab) - monthRank(a.monthTab)).map((o) =>
      `<tr><td>${o.monthTab || ""}</td><td>${BRANCH_LABEL[o.branch ?? ""] || o.branch || ""}</td><td>${o.name}</td><td>${o.accountId || ""}</td><td>${o.type || ""}</td><td>${o.salesRep || ""}</td><td>${o.status}</td><td>${o.totalValue ? "R " + o.totalValue.toLocaleString() : ""}</td></tr>`
    ).join("");
    w.document.write(`<html><head><title>Onboarding Pipeline</title><style>body{font-family:system-ui,sans-serif;padding:24px}h1{font-size:18px}table{border-collapse:collapse;width:100%;font-size:12px}th,td{border:1px solid #ccc;padding:6px 8px;text-align:left}th{background:#0b2147;color:#fff}</style></head><body><h1>SLiM — Onboarding Pipeline</h1><table><thead><tr><th>Month</th><th>Branch</th><th>Customer</th><th>Account ID</th><th>Type</th><th>Sales Rep</th><th>Status</th><th>Total</th></tr></thead><tbody>${body}</tbody></table></body></html>`);
    w.document.close(); w.focus();
    setTimeout(() => w.print(), 300);
    setExportOpen(false);
  };

  const FilterSelect = ({ k, label, options }: { k: keyof typeof filters; label: string; options: string[] }) => (
    <Select value={filters[k]} onValueChange={(v) => setF(k, v)}>
      <SelectTrigger className="w-[150px]"><SelectValue placeholder={label} /></SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>All {label}</SelectItem>
        {options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
      </SelectContent>
    </Select>
  );

  // Breakdown rows for the open branch, grouped by month (latest first).
  const branchRows = breakdown
    ? [...rows.filter((o) => o.branch === breakdown)].sort((a, b) => monthRank(b.monthTab) - monthRank(a.monthTab))
    : [];
  const monthGroups: { month: string; items: Onboarding[] }[] = [];
  branchRows.forEach((o) => {
    const m = o.monthTab || "No month";
    const g = monthGroups.find((x) => x.month === m);
    if (g) g.items.push(o);
    else monthGroups.push({ month: m, items: [o] });
  });
  // Customer + Account ID + Type + Active Date + Sales Rep + Customers + Total + Status = 8, + Actions = 9
  const breakdownCols = 9;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <GraduationCap className="size-6 text-primary" /> Onboarding
          </h1>
          <p className="text-sm text-muted-foreground">SLiM — Activity Tracker · client onboarding pipeline</p>
        </div>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {KPIS.map((k) => (
          <Card key={k.key} className="shadow-md">
            <CardContent className="pt-6">
              <div className="flex items-center gap-2">
                <span className={`size-2.5 rounded-full ${k.dot}`} />
                <p className="text-sm font-medium text-foreground/70">{k.label}</p>
              </div>
              <p className="text-3xl font-bold text-foreground mt-1">{all.filter(k.test).length}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filter toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <FilterSelect k="branch" label="Branches" options={BRANCHES} />
        <FilterSelect k="type" label="Types" options={TYPES} />
        <FilterSelect k="salesRep" label="Sales Reps" options={SALES_REPS} />
        <FilterSelect k="status" label="Statuses" options={[...STATUSES]} />
        <FilterSelect k="month" label="Months" options={MONTHS} />
        {dirty && (
          <Button variant="outline" size="sm" onClick={() => setFilters({ ...EMPTY_FILTERS })}>
            <RotateCcw className="size-4 mr-1.5" /> Reset
          </Button>
        )}
        <span className="text-sm text-muted-foreground ml-auto">{rows.length} of {all.length}</span>
      </div>

      {/* Action buttons — below the filters */}
      <div className="flex flex-wrap items-center gap-3">
        {canAdd && (
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4 mr-2" /> New Onboarding
          </Button>
        )}
        <div className="relative">
          <Button className="bg-slate-800 text-white hover:bg-slate-700" onClick={() => setExportOpen((o) => !o)}>
            <Download className="size-4 mr-2" /> Export <ChevronDown className="size-4 ml-1" />
          </Button>
          {exportOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setExportOpen(false)} />
              <div className="absolute left-0 z-20 mt-1 w-60 rounded-md border bg-card shadow-lg py-1">
                <button onClick={exportCSV} className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-muted">
                  <FileSpreadsheet className="size-4 text-emerald-600" /> Download as Excel (CSV)
                </button>
                <button onClick={exportPDF} className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-muted">
                  <FileText className="size-4 text-red-600" /> Save / Print as PDF
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Branch summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {BRANCHES.map((b) => {
          const list = rows.filter((o) => o.branch === b);
          const pending = list.filter((o) => o.status === "New").length;
          const active = list.filter((o) => o.status === "Active").length;
          const inactive = list.filter((o) => o.status === "Inactive" || o.status === "Suspended").length;
          return (
            <Card key={b} className="shadow-md cursor-pointer transition hover:ring-2 hover:ring-primary/30" onClick={() => setBreakdown(b)}>
              <CardContent className="p-7 space-y-4 min-h-[248px] flex flex-col">
                <div className="flex items-center gap-2">
                  <h2 className="text-2xl font-bold text-foreground">{BRANCH_LABEL[b]}</h2>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300">
                    {list.length} Accounts
                  </span>
                </div>
                <p className="text-sm font-bold uppercase tracking-wide text-foreground">{monthLabel}</p>
                {[
                  { label: "New Accounts Pending", value: pending, color: "text-blue-600 dark:text-blue-400" },
                  { label: "Active Deployments", value: active, color: "text-emerald-600 dark:text-emerald-400" },
                  { label: "Inactive / Suspended", value: inactive, color: "text-red-600 dark:text-red-400" },
                ].map((r) => (
                  <div key={r.label} className="flex items-center justify-between border-b border-dashed border-border pb-2.5 last:border-0">
                    <span className="text-sm text-foreground/70">{r.label}:</span>
                    <span className={`text-lg font-bold ${r.color}`}>{r.value}</span>
                  </div>
                ))}
                <p className="mt-auto text-right text-sm font-semibold text-primary">Tap to view breakdown →</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Recent Activity (change log) — latest at top */}
      <Card className="shadow-md">
        <CardContent className="pt-6 overflow-x-auto">
          <h2 className="text-lg font-bold flex items-center gap-2 mb-3">
            <History className="size-5 text-primary" /> Recent Activity
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-muted text-foreground/70">{activities.length}</span>
          </h2>
          <table className="w-full text-[15px] min-w-[820px]">
            <thead>
              <tr className="text-left bg-[#0b2147] text-white">
                {["Date & Time", "Action", "By", "Subject", "Branch"].map((h) => (
                  <th key={h} className="py-2 px-3 text-sm font-semibold first:rounded-l last:rounded-r">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {activities.length === 0 ? (
                <tr><td colSpan={5} className="py-6 text-center text-muted-foreground">No activity recorded yet.</td></tr>
              ) : (
                activities.map((a) => (
                  <tr key={a._id} className="hover:bg-muted/40">
                    <td className="py-2.5 px-3 text-foreground/80 whitespace-nowrap">{fmtDT(a.createdAt)}</td>
                    <td className="py-2.5 px-3">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded ${ACTION_BADGE[a.details?.action ?? ""] ?? "bg-muted text-foreground/70"}`}>
                        {a.details?.action ?? a.action}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-foreground/80">{a.user?.name ?? "—"}</td>
                    <td className="py-2.5 px-3 font-medium text-foreground">{a.details?.subject ?? "—"}</td>
                    <td className="py-2.5 px-3 text-foreground/70">{a.details?.branch ? (BRANCH_LABEL[a.details.branch] ?? a.details.branch) : "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Branch breakdown — grouped by month, latest first */}
      <Dialog open={!!breakdown} onOpenChange={(o) => !o && setBreakdown(null)}>
        <DialogContent className="sm:max-w-[1080px] max-h-[85vh] overflow-y-auto bg-card">
          <DialogHeader>
            <DialogTitle className="text-2xl">{breakdown ? BRANCH_LABEL[breakdown] : ""} — breakdown</DialogTitle>
          </DialogHeader>
          <div className="overflow-x-auto">
            {monthGroups.length === 0 ? (
              <p className="py-6 text-center text-muted-foreground">No accounts in this branch.</p>
            ) : (
              <table className="w-full text-[15px] min-w-[820px]">
                <thead>
                  <tr className="text-left text-foreground border-b">
                    {["Customer", "Account ID", "Type", "Active Date", "Sales Rep", "Customers", "Total", "Status"].map((h) => (
                      <th key={h} className="py-2 pr-6 text-sm font-semibold">{h}</th>
                    ))}
                    <th className="py-2 text-sm font-semibold text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {monthGroups.map((g) => (
                    <Fragment key={g.month}>
                      <tr className="bg-muted/60">
                        <td colSpan={breakdownCols} className="py-1.5 pr-3 text-sm font-bold text-foreground/80">
                          {g.month} <span className="font-normal text-muted-foreground">({g.items.length})</span>
                        </td>
                      </tr>
                      {g.items.map((o) => (
                        <tr key={o._id} className="hover:bg-muted/40">
                          <td className="py-2.5 pr-6 font-medium text-foreground">{o.name}</td>
                          <td className="py-2.5 pr-6 text-foreground/80">{o.accountId || "—"}</td>
                          <td className="py-2.5 pr-6 text-foreground/80">{o.type || "—"}</td>
                          <td className="py-2.5 pr-6 text-foreground/80">{fmtDate(o.activeDate)}</td>
                          <td className="py-2.5 pr-6 text-foreground/80">{o.salesRep || "—"}</td>
                          <td className="py-2.5 pr-6 text-foreground/80 tabular-nums">{o.numClients ?? "—"}</td>
                          <td className="py-2.5 pr-6 text-foreground/80 tabular-nums">{fmtR(o.totalValue)}</td>
                          <td className="py-2.5 pr-6">
                            <span className={`text-xs font-semibold px-2 py-0.5 rounded ${STATUS_BADGE[o.status]}`}>{o.status}</span>
                            {setupDone(o) < SETUP_SECTIONS.length && (
                              <span className="ml-1.5 text-[11px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300" title="Commission, rebate and billing still to be confirmed">
                                Set-up {setupDone(o)}/{SETUP_SECTIONS.length}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 text-center whitespace-nowrap">
                            <button onClick={() => { setBreakdown(null); setViewing(o); }} title="View" className="text-muted-foreground hover:text-primary p-1 rounded outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                              <Eye className="size-4 inline" />
                            </button>
                            {canManage && (
                              <button onClick={() => { setBreakdown(null); setEditing(o); }} title="Edit" className="text-muted-foreground hover:text-primary p-1 rounded outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                                <Pencil className="size-4 inline" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {(creating || editing) && (
        <OnboardingEditor
          mode={creating ? "create" : "edit"}
          onboarding={editing ? all.find((x) => x._id === editing._id) ?? editing : null}
          canManage={canManage}
          canOpenDocuments={data?.permissions?.canOpenDocuments ?? false}
          onClose={() => { setCreating(false); setEditing(null); }}
        />
      )}
      {viewing && (
        <OnboardingEditor
          mode="view"
          onboarding={all.find((x) => x._id === viewing._id) ?? viewing}
          canManage={canManage}
          canOpenDocuments={data?.permissions?.canOpenDocuments ?? false}
          onEdit={() => { const o = viewing; setViewing(null); setEditing(o); }}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
};

export default OnboardingPage;

/* ------------------------------------------------------------------ */
const toDateInput = (iso?: string) => {
  if (!iso) return "";
  try { return new Date(iso).toISOString().slice(0, 10); } catch { return ""; }
};

type EditorMode = "view" | "edit" | "create";

const OnboardingEditor = ({
  onboarding, mode, canManage, canOpenDocuments, onEdit, onClose,
}: {
  onboarding: Onboarding | null;
  mode: EditorMode;
  canManage: boolean;
  canOpenDocuments: boolean;
  onEdit?: () => void;
  onClose: () => void;
}) => {
  const readOnly = mode === "view";
  const [form, setForm] = useState<OnboardingInput>({
    name: onboarding?.name ?? "",
    accountId: onboarding?.accountId ?? "",
    type: onboarding?.type ?? "",
    activeDate: toDateInput(onboarding?.activeDate),
    salesRep: onboarding?.salesRep ?? "",
    branch: onboarding?.branch ?? "ICT North",
    monthTab: onboarding?.monthTab ?? "",
    status: onboarding?.status ?? "New",
    mra: onboarding?.mra ?? "Pending",
    nrc: onboarding?.nrc ?? "Pending",
    nda: onboarding?.nda ?? "Pending",
    sla: onboarding?.sla ?? "",
    totalValue: onboarding?.totalValue ?? 0,
    numClients: onboarding?.numClients ?? 0,
    notes: onboarding?.notes ?? "",
    commission: onboarding?.commission ?? {},
    rebate: onboarding?.rebate ?? {},
    billing: onboarding?.billing ?? {},
  });
  const confirm = useConfirmSection();
  const create = useCreateOnboarding();
  const update = useUpdateOnboarding();
  const isPending = create.isPending || update.isPending;
  const set = (k: keyof OnboardingInput, v: any) => setForm((f) => ({ ...f, [k]: v }));
  const setComm = (k: keyof Commission, v: any) =>
    setForm((f) => ({ ...f, commission: { ...(f.commission ?? {}), [k]: v } }));
  const setGp = (raw: string) => {
    const amt = Number(raw) || 0;
    const tier = amt < 25000 ? "Tier 1" : amt <= 50000 ? "Tier 2" : "Tier 3";
    setForm((f) => ({ ...f, commission: { ...(f.commission ?? {}), gpAmount: amt, tier } }));
  };
  const comm = form.commission ?? {};
  const setRebate = (k: string, v: any) => setForm((f) => ({ ...f, rebate: { ...(f.rebate ?? {}), [k]: v } }));
  const setBilling = (k: string, v: any) => setForm((f) => ({ ...f, billing: { ...(f.billing ?? {}), [k]: v } }));

  // Confirm / reopen one set-up section. The form is saved first, so what is confirmed is what is on screen.
  const doConfirm = (section: SetupSection, confirmed: boolean) => {
    if (!onboarding) return;
    confirm.mutate({ id: onboarding._id, section, confirmed, data: confirmed ? form : undefined }, {
      onSuccess: () => toast.success(confirmed ? `${SECTION_LABEL[section]} confirmed` : `${SECTION_LABEL[section]} reopened`),
      onError: (e: any) => toast.error(e?.response?.data?.message || "Could not update"),
    });
  };
  // The bar under each section: who confirmed it and when, or the button to confirm it (saved customers only).
  const ConfirmBar = ({ section }: { section: SetupSection }) => {
    if (!onboarding) return <p className="text-xs text-muted-foreground">Save the customer first, then confirm this section.</p>;
    const st = onboarding.setup?.[section];
    return (
      <div className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm ${st?.at ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200" : "border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200"}`}>
        <span className="flex items-center gap-1.5">
          {st?.at ? <CheckCircle2 className="size-4" /> : <Circle className="size-4" />}
          {st?.at ? `Confirmed by ${st.byName || "the vetting officer"} on ${new Date(st.at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}` : "Not confirmed yet"}
        </span>
        {!readOnly && canManage && (
          st?.at
            ? <Button size="sm" variant="outline" disabled={confirm.isPending} onClick={() => doConfirm(section, false)}>Reopen</Button>
            : <Button size="sm" disabled={confirm.isPending} onClick={() => doConfirm(section, true)}>Save and confirm</Button>
        )}
      </div>
    );
  };

  const save = () => {
    if (!form.name?.trim()) { toast.error("Client name is required"); return; }
    const onDone = {
      onSuccess: () => { toast.success(onboarding ? "Onboarding updated" : "Onboarding added"); onClose(); },
      onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to save"),
    };
    if (onboarding) update.mutate({ id: onboarding._id, data: form }, onDone);
    else create.mutate(form, onDone);
  };

  const Sel = ({ k, label, options, placeholder }: { k: keyof OnboardingInput; label: string; options: string[]; placeholder?: string }) => (
    <div className="space-y-1">
      <label className="text-sm font-medium">{label}</label>
      <Select value={(form[k] as string) || ""} onValueChange={(v) => set(k, v)} disabled={readOnly}>
        <SelectTrigger className="w-full" disabled={readOnly}><SelectValue placeholder={placeholder ?? "Select…"} /></SelectTrigger>
        <SelectContent>{options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );

  const PctRow = ({ k, label, tag }: { k: keyof Commission; label: string; tag?: string }) => (
    <div className="flex items-center justify-between gap-2 px-3 py-2 border-b last:border-0">
      <span className="text-sm text-foreground">
        {label}{" "}
        {tag && <span className="text-[11px] font-semibold bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 px-1.5 py-0.5 rounded">{tag}</span>}
      </span>
      <Input className="h-8 w-24" placeholder="%" disabled={readOnly} value={(comm[k] as string) ?? ""} onChange={(e) => setComm(k, e.target.value)} />
    </div>
  );

  // The Documents folder shows only for the people allowed to open it, once there are files in it.
  const showDocs = canOpenDocuments && !!onboarding && (onboarding.documentCount ?? 0) > 0;

  const title = readOnly ? "View Onboarding" : onboarding ? "Edit Onboarding" : "New Onboarding";

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[820px] max-h-[88vh] overflow-y-auto bg-card">
        <DialogHeader>
          <DialogTitle className="text-2xl">{title}{onboarding ? ` — ${onboarding.name}` : ""}</DialogTitle>
        </DialogHeader>

        {/* Section shortcuts — jump to Overview / Commission Schedule / Notes */}
        <div className="sticky top-0 z-10 -mt-1 py-2 bg-card/95 backdrop-blur border-b flex flex-wrap gap-2">
          {[...SECTION_ITEMS, ...(showDocs ? [{ id: "ob-documents", label: "Documents", icon: <FolderLock className="size-3.5" /> }] : [])].map((it) => (
            <button
              key={it.id}
              type="button"
              onClick={() => scrollToSection(it.id)}
              className="text-xs font-semibold px-3 py-1.5 rounded-full border hover:bg-muted flex items-center gap-1.5 text-foreground"
            >
              {it.icon}{it.label}
            </button>
          ))}
        </div>

        {/* Set-up checklist: commission, rebate and billing are confirmed by the vetting officer */}
        {onboarding && (
          <div className="rounded-lg border bg-muted/30 p-3">
            <p className="text-sm font-semibold">Set-up checklist <span className="font-normal text-muted-foreground">({setupDone(onboarding)} of {SETUP_SECTIONS.length} confirmed)</span></p>
            <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1">
              {SETUP_SECTIONS.map((s) => (
                <button key={s} type="button" onClick={() => scrollToSection(s === "commission" ? "ob-commission" : s === "rebate" ? "ob-rebate" : "ob-billing")} className="flex items-center gap-1.5 text-sm hover:underline">
                  {onboarding.setup?.[s]?.at ? <CheckCircle2 className="size-4 text-emerald-600" /> : <Circle className="size-4 text-amber-600" />}
                  {SECTION_LABEL[s]}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Overview */}
        <div id="ob-overview" className="scroll-mt-16">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1 sm:col-span-2">
              <label className="text-sm font-medium">Client / Company Name *</label>
              <Input value={form.name ?? ""} disabled={readOnly} onChange={(e) => set("name", e.target.value)} placeholder="e.g. ABC Connect (Pty) Ltd" />
              {(onboarding?.contact?.cell || onboarding?.contact?.email) && (
                <p className="text-xs text-muted-foreground">Contact from vetting: {[onboarding.contact.cell, onboarding.contact.email].filter(Boolean).join(" · ")}</p>
              )}
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Account ID</label>
              <Input value={form.accountId ?? ""} disabled={readOnly} onChange={(e) => set("accountId", e.target.value)} placeholder="e.g. ABC-00421" />
            </div>
            <Sel k="type" label="Relationship / Type" options={TYPES} />
            <div className="space-y-1">
              <label className="text-sm font-medium">Effective Active Date</label>
              <Input type="date" value={form.activeDate ?? ""} disabled={readOnly} onChange={(e) => set("activeDate", e.target.value)} />
            </div>
            <Sel k="salesRep" label="Sales Rep" options={SALES_REPS} placeholder="Select sales rep…" />
            <Sel k="branch" label="Branch" options={BRANCHES} />
            <Sel k="monthTab" label="Month Tab" options={MONTHS} placeholder="Select month tab…" />
            <Sel k="status" label="Status" options={[...STATUSES]} />
            <Sel k="sla" label="SLA" options={SLAS} placeholder="—" />
            <Sel k="mra" label="Signed MRA" options={SIGNED} />
            <Sel k="nrc" label="Signed NRC" options={SIGNED} />
            <Sel k="nda" label="Signed NDA" options={SIGNED} />
            <div className="space-y-1">
              <label className="text-sm font-medium">Total Value (R)</label>
              <Input type="number" value={form.totalValue ?? 0} disabled={readOnly} onChange={(e) => set("totalValue", Number(e.target.value))} placeholder="0.00" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Customers</label>
              <Input type="number" value={form.numClients ?? 0} disabled={readOnly} onChange={(e) => set("numClients", Number(e.target.value))} placeholder="0" />
              <p className="text-[11px] text-muted-foreground">Client's own onboarded customers — synced from external app (coming soon).</p>
            </div>
          </div>
        </div>

        {/* Commission Schedule (was "Additional Information") */}
        <div id="ob-commission" className="mt-2 space-y-4 scroll-mt-16">
          <p className="text-center text-sm font-bold text-primary uppercase tracking-wide bg-primary/10 py-1.5 rounded">
            Commission Schedule
          </p>

          {/* GP from Equipment Sales + tier */}
          <div className="rounded-lg border p-3 space-y-3">
            <p className="text-center text-sm font-bold">
              GP from Equipment Sales <span className="font-normal text-muted-foreground">(excl. VAT — per sale)</span>
            </p>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">R</span>
              <Input type="number" placeholder="Enter GP amount" disabled={readOnly} value={comm.gpAmount ?? ""} onChange={(e) => setGp(e.target.value)} />
            </div>
            <div className="grid grid-cols-3 gap-2">
              {TIERS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  disabled={readOnly}
                  onClick={() => setComm("tier", t.key)}
                  className={`rounded-lg border p-2 text-center transition ${comm.tier === t.key ? "border-primary bg-primary/10" : "hover:bg-muted"} ${readOnly ? "cursor-default" : ""}`}
                >
                  <span className="block text-sm font-bold">{t.key}</span>
                  <span className="block text-xs text-muted-foreground">{t.range}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Monthly Recurring Charges — MRC */}
          <div className="rounded-lg border overflow-hidden">
            <div className="bg-[#0b2147] text-white text-center text-sm font-bold py-1.5">Monthly Recurring Charges (MRC)</div>
            <div className="grid grid-cols-[1fr_90px_90px] gap-2 items-center px-3 py-2 text-xs font-bold text-primary">
              <span>Recurring Service Charges</span><span className="text-center">1st Term</span><span className="text-center">Renewal</span>
            </div>
            <div className="grid grid-cols-[1fr_90px_90px] gap-2 items-center px-3 py-2 border-t">
              <span className="text-sm">MRC — Recurring Service Charges</span>
              <Input className="h-8" placeholder="%" disabled={readOnly} value={comm.mrc1 ?? ""} onChange={(e) => setComm("mrc1", e.target.value)} />
              <Input className="h-8" placeholder="%" disabled={readOnly} value={comm.mrc2 ?? ""} onChange={(e) => setComm("mrc2", e.target.value)} />
            </div>
          </div>

          {/* GP Commission % — Equipment Sales */}
          <div className="rounded-lg border overflow-hidden">
            <div className="bg-[#0b2147] text-white text-center text-sm font-bold py-1.5">GP Commission % — Equipment Sales</div>
            <PctRow k="eq1" label="Revenue — Tier 1" tag="<R25k" />
            <PctRow k="eq2" label="Revenue — Tier 2" tag="R26k–50k" />
            <PctRow k="eq3" label="Revenue — Tier 3" tag=">R51k" />
          </div>

          {/* Commission % — Fibre Projects */}
          <div className="rounded-lg border overflow-hidden">
            <div className="bg-[#0b2147] text-white text-center text-sm font-bold py-1.5">Commission % — Fibre Projects</div>
            <PctRow k="fttb" label="FTTB" />
            <PctRow k="ftth" label="FTTH" />
            <PctRow k="oocf" label="OOCF" />
            <div className="flex items-center justify-between gap-2 px-3 py-2">
              <span className="text-sm text-foreground">Fixed Monthly</span>
              <Input className="h-8 w-24" placeholder="R" disabled={readOnly} value={comm.fixedMonthly ?? ""} onChange={(e) => setComm("fixedMonthly", e.target.value)} />
            </div>
          </div>
          <ConfirmBar section="commission" />
        </div>

        {/* Rebate */}
        <div id="ob-rebate" className="mt-2 space-y-3 scroll-mt-16">
          <p className="text-center text-sm font-bold text-primary uppercase tracking-wide bg-primary/10 py-1.5 rounded">Rebate</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-sm font-medium">Rebate (%)</label>
              <Input type="number" step="0.01" placeholder="e.g. 5" disabled={readOnly || !!form.rebate?.none} value={form.rebate?.percent ?? ""} onChange={(e) => setRebate("percent", e.target.value === "" ? null : Number(e.target.value))} />
            </div>
            <label className="flex items-center gap-2 text-sm sm:mt-6">
              <Checkbox disabled={readOnly} checked={!!form.rebate?.none} onCheckedChange={(v) => setForm((f) => ({ ...f, rebate: { ...(f.rebate ?? {}), none: v === true, percent: v === true ? null : f.rebate?.percent } }))} />
              No rebate for this customer
            </label>
            <div className="space-y-1 sm:col-span-2">
              <label className="text-sm font-medium">Rebate terms and conditions</label>
              <Textarea rows={2} disabled={readOnly} value={form.rebate?.notes ?? ""} onChange={(e) => setRebate("notes", e.target.value)} placeholder="What the rebate is calculated on, when it is paid, any thresholds…" />
            </div>
          </div>
          <ConfirmBar section="rebate" />
        </div>

        {/* Billing */}
        <div id="ob-billing" className="mt-2 space-y-3 scroll-mt-16">
          <p className="text-center text-sm font-bold text-primary uppercase tracking-wide bg-primary/10 py-1.5 rounded">Billing arrangements</p>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox disabled={readOnly} checked={!!form.billing?.standard} onCheckedChange={(v) => setBilling("standard", v === true)} />
            Standard billing, no special arrangements
          </label>
          <div className="space-y-1">
            <label className="text-sm font-medium">Special billing arrangements</label>
            <Textarea rows={3} disabled={readOnly} value={form.billing?.arrangements ?? ""} onChange={(e) => setBilling("arrangements", e.target.value)} placeholder="Billing date, consolidated invoices, purchase order numbers, payment terms, who receives the invoice…" />
          </div>
          <ConfirmBar section="billing" />
        </div>

        {showDocs && onboarding && (
          <div id="ob-documents" className="mt-2 scroll-mt-16">
            <DocumentsFolder onboardingId={onboarding._id} count={onboarding.documentCount ?? 0} />
          </div>
        )}

        {/* Notes — at the bottom */}
        <div id="ob-notes" className="mt-2 space-y-1 scroll-mt-16">
          <label className="text-sm font-medium flex items-center gap-1.5">
            <StickyNote className="size-4 text-primary" /> Notes / Comments
          </label>
          <Textarea rows={3} value={form.notes ?? ""} disabled={readOnly} onChange={(e) => set("notes", e.target.value)} placeholder="Any additional notes…" />
        </div>

        <DialogFooter>
          {readOnly ? (
            <>
              {canManage && (
                <Button variant="outline" onClick={onEdit}>
                  <Pencil className="size-4 mr-1.5" /> Edit
                </Button>
              )}
              <Button onClick={onClose}>Close</Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button onClick={save} disabled={isPending}>
                {isPending ? "Saving..." : onboarding ? "Save Changes" : "Submit Entry"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
