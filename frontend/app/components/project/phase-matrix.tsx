import { useState } from "react";
import { useNavigate } from "react-router";
import { ListChecks } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { Task } from "@/hooks/use-project";

export const PHASES = [
  { full: "Phase 1: Initiation", short: "Initiation" },
  { full: "Phase 2: Planning", short: "Planning" },
  { full: "Phase 3: Execution", short: "Execution" },
  { full: "Phase 4: Monitoring & Onboarding", short: "Monitoring" },
  { full: "Phase 5: Project Closure", short: "Closure" },
];

export const ALL_TASKS = "__ALL__";

// Tasks with no phase set fall under Phase 1 (matches the create default intent).
export const phaseOf = (task: Task) => task.phase || PHASES[0].full;

/* Reusable stepper: an "All Tasks" node (optional) + the 5 phase nodes, with a
   dark connector line + dark circle outlines so it reads on any resolution. */
export const PhaseStepper = ({
  tasks,
  active,
  onSelect,
  includeAll = true,
}: {
  tasks: Task[];
  active: string;
  onSelect: (key: string) => void;
  includeAll?: boolean;
}) => {
  const nodes = [
    ...(includeAll
      ? [{ key: ALL_TASKS, label: "All Tasks", num: "All", count: tasks.length }]
      : []),
    ...PHASES.map((p, i) => ({
      key: p.full,
      label: p.short,
      num: String(i + 1),
      count: tasks.filter((t) => phaseOf(t) === p.full).length,
    })),
  ];

  return (
    <div className="overflow-x-auto">
      <div className="flex items-start justify-between min-w-[700px] relative pt-2">
        {/* connector line */}
        <div className="absolute top-8 left-[8%] right-[8%] h-0.5 bg-slate-500/70" />
        {nodes.map((n) => {
          const isActive = n.key === active;
          return (
            <button
              key={n.key}
              onClick={() => onSelect(n.key)}
              className="relative z-10 flex flex-col items-center gap-2 flex-1"
            >
              <span
                className={`flex items-center justify-center size-11 rounded-full border-2 font-bold text-sm transition-colors ${
                  isActive
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-card text-foreground border-slate-500"
                }`}
              >
                {n.num}
              </span>
              <span
                className={`text-xs font-semibold ${
                  isActive ? "text-foreground" : "text-foreground/70"
                }`}
              >
                {n.label}
              </span>
              <span className="text-[11px] font-semibold rounded-full bg-muted border border-slate-400 px-2 py-0.5 text-foreground/80 tabular-nums">
                {n.count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* Full matrix section: stepper + selected-scope progress + task list + a
   "View Tasks" deep-link. Used on the Overview and Phase Progress pages. */
export const PhaseProgressionMatrix = ({
  tasks,
  workspaceId,
  projectId,
}: {
  tasks: Task[];
  workspaceId: string;
  projectId: string;
}) => {
  const navigate = useNavigate();
  const [active, setActive] = useState<string>(ALL_TASKS);

  const scoped =
    active === ALL_TASKS ? tasks : tasks.filter((t) => phaseOf(t) === active);
  const complete = scoped.filter((t) => t.status === "Complete").length;
  const pct = scoped.length ? Math.round((complete / scoped.length) * 100) : 0;
  const label =
    active === ALL_TASKS
      ? "All Tasks"
      : PHASES.find((p) => p.full === active)?.short ?? "";

  const viewHref =
    active === ALL_TASKS
      ? `/workspaces/${workspaceId}/projects/${projectId}/tasks`
      : `/workspaces/${workspaceId}/projects/${projectId}/tasks?phase=${encodeURIComponent(
          active
        )}`;

  return (
    <Card className="shadow-md">
      <CardHeader>
        <CardTitle className="text-lg font-semibold">
          Project Phase Progression Matrix
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <PhaseStepper tasks={tasks} active={active} onSelect={setActive} />

        <div className="flex items-center justify-between gap-4">
          <p className="font-semibold text-foreground">{label} — Task Progress</p>
          <Button size="sm" onClick={() => navigate(viewHref)}>
            <ListChecks className="size-4 mr-2" /> View Tasks
          </Button>
        </div>

        <div className="space-y-2">
          <Progress value={pct} />
          <p className="text-sm text-foreground/70">
            {complete} of {scoped.length} task{scoped.length === 1 ? "" : "s"}{" "}
            complete ({pct}%)
          </p>
        </div>
      </CardContent>
    </Card>
  );
};
