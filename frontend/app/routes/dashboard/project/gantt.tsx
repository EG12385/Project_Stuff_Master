import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { AlertTriangle, GanttChartSquare, Link2, Pencil } from "lucide-react";
import { toast } from "sonner";

import { Loader } from "@/components/loader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PHASES, phaseOf } from "@/components/project/phase-matrix";
import { UseProjectQuery } from "@/hooks/use-project";
import { useUpdateTaskDependenciesMutation } from "@/hooks/use-task";
import type { Task } from "@/hooks/use-project";

const DAY = 86400000;

const STATUS_BAR: Record<string, string> = {
  New: "bg-blue-600",
  "In Progress": "bg-amber-500",
  "Under Review": "bg-orange-500",
  Complete: "bg-emerald-600",
  Cancelled: "bg-slate-400",
};

const fmt = (d: Date) =>
  d.toLocaleDateString(undefined, { day: "numeric", month: "short" });

const startOf = (d: Date) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

const Gantt = () => {
  const { projectId, workspaceId } = useParams<{
    projectId: string;
    workspaceId: string;
  }>();
  const navigate = useNavigate();
  const { data, isLoading, isError } = UseProjectQuery(projectId!);
  const [hovered, setHovered] = useState<string | null>(null);
  const [editing, setEditing] = useState<Task | null>(null);

  const tasks: Task[] = data?.tasks ?? [];
  const canManage = data?.permissions?.canManage ?? false;

  const byId = useMemo(() => {
    const m = new Map<string, Task>();
    tasks.forEach((t) => m.set(t.id, t));
    return m;
  }, [tasks]);

  // A task is on the chart only if it has BOTH a start and a due date — no
  // fabricating a start from createdAt (v1's quirk). The rest are "unscheduled".
  const scheduled = tasks.filter((t) => t.startDate && t.dueDate);
  const unscheduled = tasks.filter((t) => !t.startDate || !t.dueDate);

  const range = useMemo(() => {
    if (!scheduled.length) return null;
    let min = Infinity;
    let max = -Infinity;
    scheduled.forEach((t) => {
      min = Math.min(min, new Date(t.startDate!).getTime());
      max = Math.max(max, new Date(t.dueDate!).getTime());
    });
    const minD = startOf(new Date(min - 2 * DAY));
    const maxD = startOf(new Date(max + 2 * DAY));
    return { minD, maxD, total: maxD.getTime() - minD.getTime() || DAY };
  }, [scheduled]);

  if (isLoading) return <Loader />;
  if (isError) return <div className="text-muted-foreground">Unable to load Gantt</div>;

  const pct = (t: number) =>
    range ? Math.max(0, Math.min(100, ((t - range.minD.getTime()) / range.total) * 100)) : 0;

  const today = startOf(new Date());
  const todayPct = range ? pct(today.getTime()) : -1;

  // Month header cells.
  const months: { label: string; left: number; width: number }[] = [];
  if (range) {
    let cur = new Date(range.minD.getFullYear(), range.minD.getMonth(), 1);
    while (cur <= range.maxD) {
      const next = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
      const left = pct(cur.getTime());
      months.push({
        label: cur.toLocaleDateString(undefined, { month: "short", year: "2-digit" }),
        left,
        width: pct(next.getTime()) - left,
      });
      cur = next;
    }
  }

  const depNames = (t: Task) =>
    (t.dependencies ?? [])
      .map((id) => byId.get(id)?.title)
      .filter(Boolean) as string[];

  // Conflict: task starts before the latest due date of its dependencies.
  const conflict = (t: Task) => {
    const deps = (t.dependencies ?? [])
      .map((id) => byId.get(id))
      .filter((d): d is Task => !!d && !!d.dueDate);
    if (!deps.length || !t.startDate) return false;
    const latest = Math.max(...deps.map((d) => new Date(d.dueDate!).getTime()));
    return new Date(t.startDate).getTime() < latest;
  };

  // Highlight the hovered bar + its dependencies; dim the rest.
  const related = (t: Task) => {
    if (!hovered) return true;
    if (t.id === hovered) return true;
    const h = byId.get(hovered);
    return !!h?.dependencies?.includes(t.id);
  };

  const TodayLine = () =>
    todayPct >= 0 && todayPct <= 100 ? (
      <div
        className="absolute top-0 bottom-0 w-0.5 bg-red-500/60 z-10 pointer-events-none"
        style={{ left: `${todayPct}%` }}
      />
    ) : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <GanttChartSquare className="size-6 text-primary" /> Gantt Chart
        </h1>
        <div className="flex flex-wrap gap-3 text-xs">
          {(["New", "In Progress", "Under Review", "Complete", "Cancelled"] as const).map(
            (s) => (
              <span key={s} className="flex items-center gap-1.5">
                <span className={`size-3 rounded ${STATUS_BAR[s]}`} /> {s}
              </span>
            )
          )}
        </div>
      </div>

      <Card className="shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-semibold">
            Timeline ({scheduled.length} scheduled)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!range ? (
            <p className="text-muted-foreground italic py-6 text-center">
              No tasks with both a start and due date yet. Set dates on tasks to
              see them here.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <div className="min-w-[720px]">
                {/* Month header */}
                <div className="flex border-b">
                  <div className="w-60 shrink-0" />
                  <div className="flex-1 relative h-6">
                    {months.map((m, i) => (
                      <div
                        key={i}
                        className="absolute top-0 h-full px-1 text-[11px] font-semibold uppercase text-muted-foreground border-l border-border overflow-hidden whitespace-nowrap"
                        style={{ left: `${m.left}%`, width: `${m.width}%` }}
                      >
                        {m.label}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Phase groups */}
                {PHASES.map((phase) => {
                  const rows = scheduled.filter((t) => phaseOf(t) === phase.full);
                  if (!rows.length) return null;
                  return (
                    <div key={phase.full}>
                      <div className="flex bg-muted/50 border-b">
                        <div className="w-60 shrink-0 px-2 py-1 text-xs font-bold uppercase tracking-wide text-foreground/70">
                          {phase.short}
                        </div>
                        <div className="flex-1 relative">
                          <TodayLine />
                        </div>
                      </div>

                      {rows.map((t) => {
                        const s = new Date(t.startDate!).getTime();
                        const e = new Date(t.dueDate!).getTime();
                        const left = pct(s);
                        const width = Math.max(0.8, pct(e) - left);
                        const overdue =
                          e < today.getTime() &&
                          t.status !== "Complete" &&
                          t.status !== "Cancelled";
                        const deps = depNames(t);
                        const hasConflict = conflict(t);
                        const dim = !related(t);
                        return (
                          <div
                            key={t.id}
                            className={`flex items-stretch border-b last:border-b-0 transition-opacity ${
                              dim ? "opacity-40" : ""
                            }`}
                            onMouseEnter={() => setHovered(t.id)}
                            onMouseLeave={() => setHovered(null)}
                          >
                            <div className="w-60 shrink-0 px-2 py-2 border-r flex items-start justify-between gap-1">
                              <div className="min-w-0">
                                <button
                                  onClick={() =>
                                    navigate(
                                      `/workspaces/${workspaceId}/projects/${projectId}/tasks/${t.id}`
                                    )
                                  }
                                  className="text-sm font-medium text-foreground hover:text-primary truncate block max-w-full text-left"
                                  title={t.title}
                                >
                                  {t.title}
                                </button>
                                {deps.length > 0 && (
                                  <span
                                    className={`text-[11px] flex items-center gap-1 mt-0.5 ${
                                      hasConflict
                                        ? "text-red-600 dark:text-red-400"
                                        : "text-muted-foreground"
                                    }`}
                                    title={
                                      hasConflict
                                        ? "Starts before a dependency finishes"
                                        : "Depends on"
                                    }
                                  >
                                    {hasConflict ? (
                                      <AlertTriangle className="size-3 shrink-0" />
                                    ) : (
                                      <Link2 className="size-3 shrink-0" />
                                    )}
                                    <span className="truncate">
                                      after: {deps.join(", ")}
                                    </span>
                                  </span>
                                )}
                              </div>
                              {canManage && (
                                <button
                                  onClick={() => setEditing(t)}
                                  title="Edit dependencies"
                                  className="text-muted-foreground hover:text-primary p-0.5 shrink-0"
                                >
                                  <Pencil className="size-3.5" />
                                </button>
                              )}
                            </div>

                            <div className="flex-1 relative py-2 min-h-[40px]">
                              <TodayLine />
                              <div
                                className={`absolute top-1/2 -translate-y-1/2 h-5 rounded ${
                                  STATUS_BAR[t.status] ?? "bg-slate-400"
                                } ${overdue ? "ring-2 ring-red-500" : ""}`}
                                style={{ left: `${left}%`, width: `${width}%` }}
                                title={`${t.title}  ·  ${t.status}  ·  ${fmt(
                                  new Date(s)
                                )} → ${fmt(new Date(e))}`}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Unscheduled tasks */}
      {unscheduled.length > 0 && (
        <Card className="shadow-md">
          <CardHeader>
            <CardTitle className="text-lg font-semibold">
              Unscheduled ({unscheduled.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-muted-foreground">
              These tasks are missing a start and/or due date, so they don't
              appear on the timeline.
            </p>
            <ul className="divide-y">
              {unscheduled.map((t) => (
                <li
                  key={t.id}
                  className="py-2 flex items-center justify-between gap-3"
                >
                  <button
                    onClick={() =>
                      navigate(
                        `/workspaces/${workspaceId}/projects/${projectId}/tasks/${t.id}`
                      )
                    }
                    className="text-sm font-medium text-foreground hover:text-primary text-left"
                  >
                    {t.title}
                  </button>
                  <span className="text-xs text-muted-foreground">
                    {!t.startDate && !t.dueDate
                      ? "no dates"
                      : !t.startDate
                      ? "no start date"
                      : "no due date"}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {editing && (
        <DependencyEditor
          task={editing}
          allTasks={tasks}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
};

export default Gantt;

/* ------------------------------------------------------------------ */
const DependencyEditor = ({
  task,
  allTasks,
  onClose,
}: {
  task: Task;
  allTasks: Task[];
  onClose: () => void;
}) => {
  const [selected, setSelected] = useState<string[]>(task.dependencies ?? []);
  const { mutate, isPending } = useUpdateTaskDependenciesMutation();
  const options = allTasks.filter((t) => t.id !== task.id);

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const save = () => {
    mutate(
      { taskId: task.id, dependencies: selected },
      {
        onSuccess: () => {
          toast.success("Dependencies updated");
          onClose();
        },
        onError: (e: any) =>
          toast.error(
            e?.response?.data?.message || "Failed to update dependencies"
          ),
      }
    );
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[520px] max-h-[85vh] overflow-y-auto bg-card">
        <DialogHeader>
          <DialogTitle className="text-xl">
            Dependencies — {task.title}
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Select the tasks that must finish before this one starts.
        </p>
        <div className="space-y-1 max-h-[50vh] overflow-y-auto">
          {options.length === 0 ? (
            <p className="text-sm text-muted-foreground italic">
              No other tasks to depend on.
            </p>
          ) : (
            options.map((t) => (
              <label
                key={t.id}
                className="flex items-center gap-2 py-1.5 px-2 rounded hover:bg-muted cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={selected.includes(t.id)}
                  onChange={() => toggle(t.id)}
                  className="size-4"
                />
                <span className="text-sm text-foreground">{t.title}</span>
              </label>
            ))
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={isPending}>
            {isPending ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
