import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
  Archive, BarChart3, CalendarDays, CalendarIcon, CircleCheck, ClipboardList,
  Clock, FolderOpen, Gauge, History, Landmark, ListChecks, MessagesSquare,
  Network, Pencil, Plus, RotateCcw, Trash2, Users,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from "recharts";
import { format } from "date-fns";
import { lighten, usePkTheme } from "@/components/performance/theme";
import { toast } from "sonner";

import { Loader } from "@/components/loader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  useExcoQuery, useCreateExcoEntry, useArchiveExcoEntry, useCreateExcoDate,
  useUpdateExcoDate, useDeleteExcoDate, useSetExcoAssignment,
  useExcoTasksQuery, useUpdateExcoTask, useExcoActivityQuery,
  type ExcoEntry, type ExcoDate, type ExcoTask, type ExcoAssignment,
} from "@/hooks/use-exco";
import { useGetUsersQuery } from "@/hooks/use-user";
import { useKpisQuery, attainment } from "@/hooks/use-kpi";
import { DIVISION_VINTAGE } from "@/lib/divisions";
import { useAuth } from "@/provider/auth-context";
import { ExcoTaskBoard } from "@/components/exco/task-board";
import { ExcoTeamChat } from "@/components/exco/team-chat";
import { SlideOver } from "@/components/exco/slide-over";
import { RichText, RichTextEditor } from "@/components/exco/rich-text";

type SectionCfg = { key: string; title: string; sessionLabel?: string };

const AGENDA: SectionCfg = { key: "upcoming_agenda", title: "Upcoming EXCO Agenda", sessionLabel: "Next Session" };
const RECAP: SectionCfg = { key: "exco_recap", title: "Previous EXCO Recap Summary", sessionLabel: "Session" };

// Unified 9-division taxonomy — shared by division cards, Action Items and KPIs.
// `color` is the agreed per-division hex, applied to card titles + graph bars
// (and reused for the same divisions elsewhere in the app).
const DIVISIONS_9 = [
  { key: "executive", label: "Executive", color: "#D46D25" },
  { key: "finance", label: "Finance", color: "#92003A" },
  { key: "operations", label: "Operations", color: "#91008D" },
  { key: "commercial_north", label: "Commercial [North]", color: "#266210" },
  { key: "commercial_south", label: "Commercial [South]", color: "#266210" },
  { key: "enterprise", label: "Enterprise", color: "#499A13" },
  { key: "support_resellers", label: "Channel Support", color: "#0137FB" },
  { key: "support_service_edge", label: "Direct Support", color: "#0137FB" },
  { key: "projects", label: "Projects", color: "#C13383" },
];
const divLabel = (key?: string) => DIVISIONS_9.find((d) => d.key === key)?.label ?? key ?? "—";

// Short axis labels for the KPI mini bar chart.
const KPI_SHORT: Record<string, string> = {
  executive: "Exec", finance: "Fin", operations: "Ops",
  commercial_north: "C-N", commercial_south: "C-S", enterprise: "Ent",
  support_resellers: "CS", support_service_edge: "DS", projects: "Proj",
};

const SECTION_TITLE: Record<string, string> = {
  upcoming_agenda: "Upcoming EXCO Agenda",
  exco_recap: "Previous EXCO Recap",
  ...Object.fromEntries(DIVISIONS_9.map((d) => [d.key, d.label])),
};

const fmtDT = (iso: string) => {
  try { return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); }
  catch { return ""; }
};
const fmtDate = (iso?: string) => {
  if (!iso) return "—";
  try { return new Date(iso).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" }); }
  catch { return "—"; }
};
const fmtDateShort = (iso?: string) => {
  if (!iso) return "—";
  try { return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); }
  catch { return "—"; }
};
const parseMaybeDate = (s?: string) => {
  if (!s) return undefined;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? undefined : d;
};

// Shared calendar pop-up field for all EXCO date selections.
const CalendarField = ({ date, onSelect, placeholder }: { date?: Date; onSelect: (d?: Date) => void; placeholder?: string }) => (
  <Popover modal>
    <PopoverTrigger asChild>
      <Button type="button" variant="outline" className="w-full justify-start font-normal">
        <CalendarIcon className="size-4 mr-2" />
        {date ? format(date, "d MMM yyyy") : <span className="text-muted-foreground">{placeholder ?? "Select date"}</span>}
      </Button>
    </PopoverTrigger>
    <PopoverContent className="w-auto p-0" align="start">
      <Calendar mode="single" selected={date} onSelect={onSelect} />
    </PopoverContent>
  </Popover>
);

// Placeholder bar list (skeleton graph) — real Recharts graphs land in a later phase.
const MiniBars = ({ data }: { data: { label: string; count: number; color: string }[] }) => {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <div className="space-y-1.5">
      {data.map((d) => (
        <div key={d.label} className="flex items-center gap-2">
          <span className="w-36 shrink-0 truncate text-sm font-medium text-foreground">{d.label}</span>
          <div className="flex-1 h-2.5 rounded bg-muted overflow-hidden">
            <div className="h-full rounded" style={{ width: `${(d.count / max) * 100}%`, backgroundColor: d.color }} />
          </div>
          <span className="w-5 text-right text-sm font-semibold tabular-nums text-foreground">{d.count}</span>
        </div>
      ))}
    </div>
  );
};

const Exco = () => {
  const { theme: pkTheme } = usePkTheme();
  const { data, isLoading, isError } = useExcoQuery();
  const { data: taskData } = useExcoTasksQuery();
  const { data: activityData } = useExcoActivityQuery();
  const updateTask = useUpdateExcoTask();
  const archiveEntry = useArchiveExcoEntry();

  const [updating, setUpdating] = useState<SectionCfg | null>(null);
  const [history, setHistory] = useState<{ title: string; entries: ExcoEntry[] } | null>(null);
  const [divisionPanel, setDivisionPanel] = useState<SectionCfg | null>(null);
  const [showActionItems, setShowActionItems] = useState(false);
  const [showMeetingHistory, setShowMeetingHistory] = useState(false);
  const [recapTab, setRecapTab] = useState(0);
  const [dateEditing, setDateEditing] = useState<ExcoDate | null>(null);
  const [dateCreating, setDateCreating] = useState(false);
  const [dateDeleting, setDateDeleting] = useState<ExcoDate | null>(null);
  const [stub, setStub] = useState<string | null>(null);
  const delDate = useDeleteExcoDate();

  const { user, isSuperAdmin } = useAuth();
  const navigate = useNavigate();
  const [manageMembers, setManageMembers] = useState(false);

  // KPI mini-chart (headline attainment per division) → links to Reporting.
  const { data: kpiData } = useKpisQuery();
  const [chartMounted, setChartMounted] = useState(false);
  useEffect(() => setChartMounted(true), []);
  const kpiChartData = DIVISIONS_9.map((d) => {
    const list = kpiData?.kpis ?? [];
    const h = list.find((k) => k.division === d.key && k.headline) ?? list.find((k) => k.division === d.key);
    return { key: d.key, name: KPI_SHORT[d.key] ?? d.label, attain: h ? attainment(h) : 0, color: DIVISION_VINTAGE[d.key] ?? "#8a6d3b" };
  });

  const entries = data?.entries ?? [];
  const dates = data?.dates ?? [];
  const assignments = data?.assignments ?? [];
  const canManage = data?.permissions?.canManage ?? false;

  // A division can be updated by an admin or by a member assigned to it.
  const membersOf = (key: string) =>
    assignments.find((a) => a.division === key)?.members ?? [];
  const canEditDivision = (key: string) =>
    canManage || membersOf(key).some((m) => m._id === user?._id);

  const bySection = useMemo(() => {
    const m: Record<string, ExcoEntry[]> = {};
    entries.forEach((e) => { (m[e.section] = m[e.section] || []).push(e); });
    return m; // API already sorts newest-first
  }, [entries]);
  const latestOf = (key: string) => (bySection[key] ?? [])[0];

  const allTasks = taskData?.tasks ?? [];
  const activeTasks = allTasks.filter((t) => t.status !== "Done");
  const divCounts = DIVISIONS_9.map((d) => ({
    label: d.label, color: d.color,
    count: activeTasks.filter((t) => t.division === (d.key as any)).length,
  }));

  const doneTasks = useMemo(() => {
    const stamp = (t: ExcoTask) => new Date(t.completedAt ?? t.updatedAt ?? t.createdAt).getTime();
    return allTasks.filter((t) => t.status === "Done").sort((a, b) => stamp(b) - stamp(a));
  }, [allTasks]);

  // Meeting Archive is driven by the recap ledger — each recap is a dated entry.
  // Order + label by the MEETING date (calendar-selected session date), falling
  // back to the saved date only when no meeting date was captured.
  const recapDate = (e: ExcoEntry) => parseMaybeDate(e.sessionDate) ?? new Date(e.createdAt);
  const recaps = [...(bySection[RECAP.key] ?? [])].sort(
    (a, b) => recapDate(b).getTime() - recapDate(a).getTime()
  );
  const selectedRecap = recaps[Math.min(recapTab, Math.max(0, recaps.length - 1))];
  // The Recap card shows only the current (non-archived) recap.
  const currentRecap = recaps.find((e) => !e.archived);

  const archiveRecap = () => {
    if (!currentRecap) return;
    archiveEntry.mutate(currentRecap._id, {
      onSuccess: () => toast.success("Recap archived to Meeting History"),
      onError: () => toast.error("Failed to archive"),
    });
  };

  const reopenTask = (t: ExcoTask) =>
    updateTask.mutate(
      { id: t._id, data: { status: "Open" } },
      { onSuccess: () => toast.success("Action reopened"), onError: () => toast.error("Failed to reopen") }
    );

  if (isLoading) return <Loader />;
  if (isError) return <div className="text-muted-foreground">Unable to load EXCO</div>;

  const openUpdate = (cfg: SectionCfg) => setUpdating(cfg);
  const openHistory = (key: string, title: string) => setHistory({ title, entries: bySection[key] ?? [] });

  const LedgerBody = ({ cfg }: { cfg: SectionCfg }) => {
    const latest = (bySection[cfg.key] ?? [])[0];
    return latest ? (
      <>
        <RichText html={latest.content} className="max-h-40 overflow-hidden" />
        <div className="flex items-center justify-between gap-2 pt-1 border-t">
          <span className="text-xs text-foreground/60 truncate">
            {latest.createdBy?.name ?? "—"} · {fmtDT(latest.createdAt)}
          </span>
          <button onClick={() => openHistory(cfg.key, cfg.title)} className="text-sm font-semibold text-primary hover:underline whitespace-nowrap">
            Read full updates →
          </button>
        </div>
      </>
    ) : (
      <p className="text-base text-foreground/60 italic">No updates yet.</p>
    );
  };

  const LedgerCard = ({ cfg, Icon, iconColor }: { cfg: SectionCfg; Icon: typeof CalendarDays; iconColor: string }) => {
    const latest = latestOf(cfg.key);
    return (
      <Card className="shadow-md">
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <CardTitle className="text-lg font-semibold flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="flex items-center gap-2"><Icon className={`size-5 ${iconColor}`} /> {cfg.title}</span>
            {cfg.sessionLabel && latest?.sessionDate && (
              <span className="text-xs font-normal text-foreground/60 flex items-center gap-1">
                <Clock className="size-3" /> {cfg.sessionLabel}: {latest.sessionDate}
              </span>
            )}
          </CardTitle>
          {canManage && (
            <Button variant="outline" size="sm" onClick={() => openUpdate(cfg)}>
              <Pencil className="size-4 mr-1.5" /> Update
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-3"><LedgerBody cfg={cfg} /></CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="t-h1">EXCO Management</h1>
        <p className="text-sm text-foreground/70">Divisional alignments, operational histories, and upcoming business milestones.</p>
      </div>

      {/* ============ SECTION 1 — Critical Dates · Action Items · KPIs ============ */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
        {/* 1.1 Critical Dates & Notes */}
        <Card className="shadow-md flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-lg font-semibold flex items-center gap-2">
              <CalendarDays className="size-5 text-orange-500" /> Critical Dates &amp; Notes
            </CardTitle>
            {canManage && (
              <Button variant="outline" size="sm" onClick={() => setDateCreating(true)}>
                <Plus className="size-4 mr-1.5" /> Add
              </Button>
            )}
          </CardHeader>
          <CardContent className="flex-1">
            {dates.length === 0 ? (
              <p className="text-base text-foreground/60 italic">No dates set.</p>
            ) : (
              <ul className="divide-y max-h-64 overflow-y-auto pr-1">
                {dates.map((d) => (
                  <li key={d._id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                    <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded bg-primary/10 text-primary">
                      <CalendarDays className="size-4" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-base font-semibold text-foreground">{d.label}</p>
                      <p className="text-sm text-foreground/70">{fmtDate(d.date)}</p>
                      {d.note && <p className="text-sm text-foreground/70 mt-0.5">{d.note}</p>}
                    </div>
                    {canManage && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button onClick={() => setDateEditing(d)} title="Edit" className="text-foreground/60 hover:text-primary p-1"><Pencil className="size-4" /></button>
                        <button onClick={() => setDateDeleting(d)} title="Delete" className="text-foreground/60 hover:text-destructive p-1"><Trash2 className="size-4" /></button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* 1.2 EXCO Action Items */}
        <Card className="shadow-md flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-lg font-semibold flex items-center gap-2">
              <ListChecks className="size-5 text-blue-600" /> EXCO Action Items
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300">
                {activeTasks.length} open
              </span>
            </CardTitle>
            {canManage && (
              <Button variant="outline" size="sm" onClick={() => setShowActionItems(true)}>
                <Plus className="size-4 mr-1" /> Add
              </Button>
            )}
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-foreground/90 uppercase tracking-wide mb-2">Open tasks by division</p>
              <MiniBars data={divCounts} />
            </div>
            <Button variant="outline" size="sm" className="w-full" onClick={() => setShowActionItems(true)}>
              View All Tasks →
            </Button>
          </CardContent>
        </Card>

        {/* 1.3 Key Performance Indicators (KPIs) — vertical bars, → Reporting */}
        <Card className="shadow-md flex flex-col">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-semibold flex items-center gap-2">
              <Gauge className="size-5 text-emerald-600" /> Key Performance Indicators (KPIs)
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-foreground/70 uppercase tracking-wide mb-1">Target attainment by division</p>
              {chartMounted ? (
                <ResponsiveContainer width="100%" height={150}>
                  <BarChart data={kpiChartData} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                    <XAxis dataKey="name" tick={{ fontSize: 9, fill: "currentColor" }} className="text-foreground/60" interval={0} />
                    <YAxis tick={{ fontSize: 9, fill: "currentColor" }} className="text-foreground/60" width={26} />
                    <Tooltip formatter={(v: any) => [`${v}%`, "Attainment"]} contentStyle={{ borderRadius: 8, fontSize: 11, background: "var(--card)", color: "var(--foreground)", border: "1px solid var(--border)" }} cursor={{ fill: "rgba(138,109,59,0.08)" }} />
                    <ReferenceLine y={100} stroke="#8a6d3b" strokeDasharray="3 3" />
                    <Bar dataKey="attain" radius={[3, 3, 0, 0]} maxBarSize={26}>
                      {kpiChartData.map((c) => <Cell key={c.key} fill={c.color} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ height: 150 }} />
              )}
            </div>
            <Button variant="outline" size="sm" className="w-full" onClick={() => navigate("/global?view=division")}>
              View KPIs →
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* ============ SECTION 2 — Agenda · Recap ============ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <LedgerCard cfg={AGENDA} Icon={CalendarDays} iconColor="text-blue-600 dark:text-blue-400" />

        {/* Recap — holds the current recap; Update files the previous & lets you
            enter the next, Archive just files it into Meeting History. */}
        <Card className="shadow-md">
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <CardTitle className="text-lg font-semibold flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="flex items-center gap-2">
                <ClipboardList className="size-5 text-blue-600 dark:text-blue-400" /> {RECAP.title}
              </span>
              {currentRecap?.sessionDate && (
                <span className="text-xs font-normal text-foreground/60 flex items-center gap-1">
                  <Clock className="size-3" /> Session: {currentRecap.sessionDate}
                </span>
              )}
            </CardTitle>
            {canManage && (
              <div className="flex items-center gap-2 shrink-0">
                <Button variant="outline" size="sm" onClick={() => openUpdate(RECAP)}>
                  <Pencil className="size-4 mr-1.5" /> Update
                </Button>
                {currentRecap && (
                  <Button variant="outline" size="sm" onClick={archiveRecap} disabled={archiveEntry.isPending}>
                    <Archive className="size-4 mr-1.5" /> Archive
                  </Button>
                )}
              </div>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {currentRecap ? (
              <>
                <RichText html={currentRecap.content} className="max-h-40 overflow-hidden" />
                <div className="flex items-center justify-between gap-2 pt-1 border-t">
                  <span className="text-xs text-foreground/60 truncate">
                    {currentRecap.createdBy?.name ?? "—"} · {fmtDT(currentRecap.createdAt)}
                  </span>
                  {recaps.length > 0 && (
                    <button onClick={() => setShowMeetingHistory(true)} className="text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap">
                      Meeting history →
                    </button>
                  )}
                </div>
              </>
            ) : (
              <p className="text-base text-foreground/60 italic">
                No current recap — post one with Update{recaps.length > 0 ? ", or view past recaps in Meeting History" : ""}.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ============ SECTION 3 — Divisional Updates (3×3) ============ */}
      <Card className="shadow-md">
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <Network className="size-5 text-orange-500" /> Divisional Updates
          </CardTitle>
          {isSuperAdmin && (
            <Button variant="outline" size="sm" onClick={() => setManageMembers(true)}>
              <Users className="size-4 mr-1.5" /> Manage Members
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {DIVISIONS_9.map((d) => {
              const cfg = { key: d.key, title: `${d.label} Update` };
              const latest = latestOf(d.key);
              const owners = membersOf(d.key);
              return (
                <div key={d.key} className="rounded-lg border-2 border-slate-300 dark:border-slate-600 hover:border-slate-500 dark:hover:border-slate-400 p-3 flex flex-col gap-2 transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-lg font-extrabold" style={{ color: pkTheme === "dark" ? lighten(d.color, 0.5) : d.color }}>{d.label}</span>
                    {canEditDivision(d.key) && (
                      <Button variant="outline" size="sm" className="h-7 px-2.5" onClick={() => openUpdate(cfg)}>
                        <Pencil className="size-3.5 mr-1" /> Update
                      </Button>
                    )}
                  </div>
                  {owners.length > 0 && (
                    <p className="text-[11px] text-foreground/60 truncate">
                      Owners: {owners.map((m) => m.name).join(", ")}
                    </p>
                  )}
                  {latest ? (
                    <RichText html={latest.content} className="text-sm max-h-24 overflow-hidden" />
                  ) : (
                    <p className="text-sm text-foreground/60 italic">No updates yet.</p>
                  )}
                  <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-foreground/60 truncate">
                      {latest ? `${latest.createdBy?.name ?? "—"} · ${fmtDateShort(latest.createdAt)}` : ""}
                    </span>
                    <button onClick={() => setDivisionPanel(cfg)} className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap">
                      View →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* ============ SECTION 4 — Team Resources · Meeting Archive ============ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 4.1 EXCO Team Resources — placeholder */}
        <Card className="shadow-md flex flex-col">
          <CardHeader>
            <CardTitle className="text-lg font-semibold flex items-center gap-2">
              <FolderOpen className="size-5 text-violet-500" /> EXCO Team Resources
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-muted text-foreground/70">Coming soon</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-between gap-3">
            <div className="flex-1 grid place-items-center rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-600 py-6 text-center">
              <div>
                <BarChart3 className="mx-auto size-8 text-muted-foreground/50" />
                <p className="text-xs text-foreground/70 mt-1">Counts by type — PDF · MP4 · Excel · Links · Templates</p>
              </div>
            </div>
            <Button variant="outline" size="sm" className="w-full" onClick={() => setStub("EXCO Team Resources")}>
              View Resources →
            </Button>
          </CardContent>
        </Card>

        {/* 4.2 Meeting Archive & History — date tabs at top, scroll below */}
        <Card className="shadow-md flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-lg font-semibold flex items-center gap-2">
              <History className="size-5 text-purple-500" /> Meeting Archive &amp; History
            </CardTitle>
            {recaps.length > 0 && (
              <Button variant="outline" size="sm" onClick={() => setShowMeetingHistory(true)}>
                View Meeting History
              </Button>
            )}
          </CardHeader>
          <CardContent className="flex-1">
            {recaps.length === 0 ? (
              <p className="text-base text-foreground/60 italic">No archived meetings yet.</p>
            ) : (
              <>
                <div className="flex gap-1 overflow-x-auto border-b -mx-1 px-1">
                  {recaps.map((e, i) => (
                    <button
                      key={e._id}
                      onClick={() => setRecapTab(i)}
                      className={`px-3 py-2 text-sm font-semibold whitespace-nowrap border-b-2 -mb-px transition-colors ${
                        i === recapTab
                          ? "border-primary text-primary"
                          : "border-transparent text-foreground/60 hover:text-foreground"
                      }`}
                    >
                      {e.sessionDate?.trim() || fmtDateShort(e.createdAt)}
                    </button>
                  ))}
                </div>
                {selectedRecap && (
                  <div className="pt-3 max-h-[260px] overflow-y-auto">
                    <p className="text-sm font-semibold text-foreground">
                      Meeting date: {selectedRecap.sessionDate?.trim() || fmtDateShort(selectedRecap.createdAt)}
                    </p>
                    <p className="text-xs text-foreground/60 mb-2">
                      {selectedRecap.createdBy?.name ?? "—"} · Saved {fmtDateShort(selectedRecap.createdAt)}
                      {selectedRecap.archived && " · archived"}
                    </p>
                    <RichText html={selectedRecap.content} />
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ============ SECTION 5 — EXCO Message Board ============ */}
      <ExcoTeamChat />

      {/* ============ SECTION 6 — Activity Log ============ */}
      <Card className="shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <History className="size-5 text-primary" /> Activity Log
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="completed">
            <TabsList className="h-auto max-w-full flex-wrap justify-start">
              <TabsTrigger value="completed">
                Completed Items
                <span className="ml-1.5 text-[11px] font-semibold px-1.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                  {doneTasks.length}
                </span>
              </TabsTrigger>
              <TabsTrigger value="register">Activity Register</TabsTrigger>
            </TabsList>

            <TabsContent value="completed" className="pt-3">
              {doneTasks.length === 0 ? (
                <p className="text-base text-foreground/60 italic">No completed actions yet.</p>
              ) : (
                <ul className="divide-y">
                  {doneTasks.map((t) => (
                    <li key={t._id} className="flex items-start gap-2 py-2.5 first:pt-0 last:pb-0">
                      <CircleCheck className="size-4 text-emerald-600 mt-0.5 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground">{t.title}</p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[11px] text-foreground/60">
                          {t.division && <span className="text-foreground/70 font-medium">{divLabel(t.division)}</span>}
                          {t.assignee && <span>· {t.assignee.name}</span>}
                          <span>· Completed {fmtDate(t.completedAt ?? t.updatedAt)}</span>
                        </div>
                      </div>
                      {canManage && (
                        <button
                          onClick={() => reopenTask(t)}
                          title="Reopen action"
                          className="text-foreground/60 hover:text-primary p-1 shrink-0 rounded outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          <RotateCcw className="size-4" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>

            <TabsContent value="register" className="pt-3">
              {(activityData?.activity ?? []).length === 0 ? (
                <p className="text-base text-foreground/60 italic py-4 text-center">No EXCO activity recorded yet.</p>
              ) : (
                <ul className="divide-y">
                  {(activityData?.activity ?? []).map((a) => (
                    <li key={a._id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                      <History className="size-4 text-primary mt-0.5 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-foreground">
                          <span className="font-semibold">{a.action}</span>
                          {a.detail && <span className="text-foreground/70"> · {a.detail}</span>}
                        </p>
                        <p className="text-[11px] text-foreground/60 mt-0.5">
                          {a.user?.name ?? "—"} · {fmtDT(a.createdAt)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Floating chat access — scrolls to the EXCO Message Board */}
      <button
        onClick={() => document.getElementById("exco-chat")?.scrollIntoView({ behavior: "smooth", block: "start" })}
        title="EXCO Message Board"
        aria-label="Jump to EXCO Message Board"
        className="fixed bottom-6 right-6 z-50 flex size-14 items-center justify-center rounded-full bg-violet-600 text-white shadow-lg hover:bg-violet-700 active:scale-95 transition"
      >
        <MessagesSquare className="size-6" />
      </button>

      {/* Action Items — right slide-out with the full board */}
      <SlideOver open={showActionItems} onClose={() => setShowActionItems(false)} title="EXCO Action Items">
        <ExcoTaskBoard />
      </SlideOver>

      {/* Division detail — right slide-out: current update + previous updates */}
      <SlideOver
        open={!!divisionPanel}
        onClose={() => setDivisionPanel(null)}
        title={divisionPanel?.title ?? ""}
        headerRight={divisionPanel && canEditDivision(divisionPanel.key) ? (
          <Button variant="outline" size="sm" onClick={() => { const c = divisionPanel; setDivisionPanel(null); openUpdate(c); }}>
            <Pencil className="size-4 mr-1.5" /> Update
          </Button>
        ) : undefined}
      >
        {divisionPanel && (() => {
          const list = bySection[divisionPanel.key] ?? [];
          if (list.length === 0) return <p className="text-foreground/60 italic">No updates yet.</p>;
          const [latest, ...prev] = list;
          return (
            <div className="space-y-6">
              <div>
                <p className="text-xs text-foreground/60 mb-1">
                  Latest · {latest.createdBy?.name ?? "—"} · {fmtDT(latest.createdAt)}
                </p>
                <RichText html={latest.content} />
              </div>
              {prev.length > 0 && (
                <div>
                  <p className="text-sm font-semibold text-foreground/80 border-b pb-1 mb-3">Previous updates</p>
                  <ol className="relative border-l border-border ml-2 space-y-4">
                    {prev.map((e) => (
                      <li key={e._id} className="ml-4">
                        <span className="absolute -left-1.5 mt-1.5 size-3 rounded-full bg-primary/60 ring-4 ring-background" />
                        <p className="text-xs text-foreground/60">{e.createdBy?.name ?? "—"} · {fmtDT(e.createdAt)}</p>
                        <RichText html={e.content} className="text-sm mt-0.5" />
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          );
        })()}
      </SlideOver>

      {/* Meeting History — right slide-out with every archived recap */}
      <SlideOver open={showMeetingHistory} onClose={() => setShowMeetingHistory(false)} title="Meeting Archive & History">
        {recaps.length === 0 ? (
          <p className="text-foreground/60 italic">No archived meetings yet.</p>
        ) : (
          <ol className="relative border-l border-border ml-2 space-y-6">
            {recaps.map((e) => (
              <li key={e._id} className="ml-4">
                <span className="absolute -left-1.5 mt-1.5 size-3 rounded-full bg-primary ring-4 ring-background" />
                <p className="text-sm font-semibold text-foreground">{e.sessionDate?.trim() || fmtDateShort(e.createdAt)}</p>
                <p className="text-xs text-foreground/60">{e.createdBy?.name ?? "—"} · Saved {fmtDateShort(e.createdAt)}</p>
                <RichText html={e.content} className="mt-1" />
              </li>
            ))}
          </ol>
        )}
      </SlideOver>

      {updating && (
        <UpdateDialog
          cfg={updating}
          initialSession={updating.sessionLabel ? latestOf(updating.key)?.sessionDate ?? "" : ""}
          onClose={() => setUpdating(null)}
        />
      )}

      {/* Read full updates (history) — for Agenda / Recap cards */}
      <Dialog open={!!history} onOpenChange={(o) => !o && setHistory(null)}>
        <DialogContent className="sm:max-w-[640px] max-h-[85vh] overflow-y-auto bg-card">
          <DialogHeader><DialogTitle className="text-2xl">{history?.title} — history</DialogTitle></DialogHeader>
          {history && history.entries.length > 0 ? (
            <ol className="relative border-l border-border ml-3 space-y-5">
              {history.entries.map((e) => (
                <li key={e._id} className="ml-5">
                  <span className="absolute -left-1.5 mt-1.5 size-3 rounded-full bg-primary ring-4 ring-background" />
                  <p className="text-xs text-foreground/60">{e.createdBy?.name ?? "—"} · {fmtDT(e.createdAt)}</p>
                  <RichText html={e.content} className="mt-0.5" />
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-foreground/60 italic">No updates yet.</p>
          )}
        </DialogContent>
      </Dialog>

      {manageMembers && (
        <ManageMembersDialog assignments={assignments} onClose={() => setManageMembers(false)} />
      )}

      {(dateCreating || dateEditing) && (
        <DateEditor date={dateEditing} onClose={() => { setDateCreating(false); setDateEditing(null); }} />
      )}

      <Dialog open={!!dateDeleting} onOpenChange={(o) => !o && setDateDeleting(null)}>
        <DialogContent className="sm:max-w-[420px] bg-card">
          <DialogHeader><DialogTitle className="text-2xl">Delete date?</DialogTitle></DialogHeader>
          <p className="text-sm text-foreground/80">This removes <strong>{dateDeleting?.label}</strong>.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDateDeleting(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() =>
              dateDeleting && delDate.mutate(dateDeleting._id, {
                onSuccess: () => { toast.success("Date deleted"); setDateDeleting(null); },
                onError: () => toast.error("Failed to delete"),
              })
            }>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Placeholder for views that become right slide-outs in a later phase */}
      <Dialog open={!!stub} onOpenChange={(o) => !o && setStub(null)}>
        <DialogContent className="sm:max-w-[520px] bg-card">
          <DialogHeader><DialogTitle className="text-2xl">{stub}</DialogTitle></DialogHeader>
          <p className="text-sm text-foreground/70">
            This detailed view opens as a right slide-out panel in a later build phase. The layout is reserved here so the section is ready to wire up.
          </p>
          <DialogFooter><Button onClick={() => setStub(null)}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Exco;

/* ------------------------------------------------------------------ */
const UpdateDialog = ({ cfg, initialSession, onClose }: { cfg: SectionCfg; initialSession: string; onClose: () => void }) => {
  const [content, setContent] = useState("");
  const [sessionDate, setSessionDate] = useState<Date | undefined>(parseMaybeDate(initialSession));
  const create = useCreateExcoEntry();
  const save = () => {
    if (!content.trim()) { toast.error("Enter an update"); return; }
    create.mutate(
      {
        section: cfg.key,
        content: content.trim(),
        sessionDate: cfg.sessionLabel && sessionDate ? format(sessionDate, "d MMM yyyy") : undefined,
      },
      {
        onSuccess: () => { toast.success("Update posted"); onClose(); },
        onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to post"),
      }
    );
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[560px] bg-card">
        <DialogHeader><DialogTitle className="text-2xl">Update — {cfg.title}</DialogTitle></DialogHeader>
        <p className="text-sm text-foreground/70">Posts a new update; previous updates are kept in the history.</p>
        {cfg.sessionLabel && (
          <div className="space-y-1">
            <label className="text-sm font-medium text-foreground">{cfg.sessionLabel} date</label>
            <CalendarField date={sessionDate} onSelect={setSessionDate} placeholder={`Select ${cfg.sessionLabel.toLowerCase()} date`} />
          </div>
        )}
        <RichTextEditor value={content} onChange={setContent} placeholder="Write the update… use the toolbar for bold, bullet or numbered lists." />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={create.isPending}>{create.isPending ? "Posting..." : "Post Update"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const ManageMembersDialog = ({ assignments, onClose }: { assignments: ExcoAssignment[]; onClose: () => void }) => {
  const { data: users } = useGetUsersQuery();
  const setAssignment = useSetExcoAssignment();
  const [division, setDivision] = useState(DIVISIONS_9[0].key);
  const initial = assignments.find((a) => a.division === division)?.members.map((m) => m._id) ?? [];
  const [selected, setSelected] = useState<string[]>(initial);

  // Re-seed the selection when switching divisions.
  const switchDivision = (key: string) => {
    setDivision(key);
    setSelected(assignments.find((a) => a.division === key)?.members.map((m) => m._id) ?? []);
  };
  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const save = () => {
    setAssignment.mutate(
      { division, members: selected },
      {
        onSuccess: () => toast.success("Members updated"),
        onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to save"),
      }
    );
  };

  const label = DIVISIONS_9.find((d) => d.key === division)?.label ?? division;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[560px] max-h-[85vh] overflow-y-auto bg-card">
        <DialogHeader><DialogTitle className="text-2xl">Manage Division Members</DialogTitle></DialogHeader>
        <p className="text-sm text-foreground/70">Assigned members (plus admins) can post updates for a division.</p>

        <div className="space-y-1">
          <label className="text-sm font-medium text-foreground">Division</label>
          <Select value={division} onValueChange={switchDivision}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {DIVISIONS_9.map((d) => <SelectItem key={d.key} value={d.key}>{d.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-foreground">Members for {label}</label>
          <div className="max-h-64 overflow-y-auto rounded-md border divide-y">
            {(users ?? []).length === 0 ? (
              <p className="p-3 text-sm text-foreground/60">No users found.</p>
            ) : (
              (users ?? []).map((u: any) => (
                <label key={u._id} className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-muted/50">
                  <input type="checkbox" className="accent-primary size-4" checked={selected.includes(u._id)} onChange={() => toggle(u._id)} />
                  <span className="text-sm text-foreground">{u.name}</span>
                  <span className="text-xs text-foreground/50 ml-auto">{u.email}</span>
                </label>
              ))
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button onClick={save} disabled={setAssignment.isPending}>{setAssignment.isPending ? "Saving..." : "Save Members"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const DateEditor = ({ date, onClose }: { date: ExcoDate | null; onClose: () => void }) => {
  const [form, setForm] = useState<{ label: string; date?: Date; note: string }>({
    label: date?.label ?? "",
    date: date?.date ? new Date(date.date) : undefined,
    note: date?.note ?? "",
  });
  const create = useCreateExcoDate();
  const update = useUpdateExcoDate();
  const isPending = create.isPending || update.isPending;
  const save = () => {
    if (!form.label.trim()) { toast.error("Label is required"); return; }
    const payload = {
      label: form.label,
      date: form.date ? format(form.date, "yyyy-MM-dd") : "",
      note: form.note,
    };
    const onDone = {
      onSuccess: () => { toast.success(date ? "Date updated" : "Date added"); onClose(); },
      onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to save"),
    };
    if (date) update.mutate({ id: date._id, data: payload }, onDone);
    else create.mutate(payload, onDone);
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[480px] bg-card">
        <DialogHeader><DialogTitle className="text-2xl">{date ? "Edit Date" : "Add Critical Date"}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-sm font-medium text-foreground">Label</label>
            <Input value={form.label} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} placeholder="e.g. Next EXCO Alignment Session" />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium text-foreground">Date</label>
            <CalendarField date={form.date} onSelect={(d) => setForm((f) => ({ ...f, date: d }))} />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium text-foreground">Note</label>
            <Input value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} placeholder="Optional (e.g. 09:00 AM)" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={isPending}>{isPending ? "Saving..." : date ? "Save" : "Add"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
