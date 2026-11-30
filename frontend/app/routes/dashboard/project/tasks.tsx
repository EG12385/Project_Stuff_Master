import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { format } from "date-fns";
import { CalendarClock, CalendarDays, Eye, Pencil } from "lucide-react";

import { Loader } from "@/components/loader";
import { CreateTaskDialog } from "@/components/task/create-task-dialog";
import { PhaseStepper, ALL_TASKS, phaseOf, PHASES } from "@/components/project/phase-matrix";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { UseProjectQuery } from "@/hooks/use-project";
import { useAuth } from "@/provider/auth-context";
import { getTaskStatusStyle } from "@/lib";
import { TaskStatus } from "@/types";
import type { Task } from "@/hooks/use-project";

const STATUS_FILTERS: (TaskStatus | "All")[] = [
  "All",
  TaskStatus.NEW,
  TaskStatus.IN_PROGRESS,
  TaskStatus.UNDER_REVIEW,
  TaskStatus.COMPLETE,
  TaskStatus.CANCELLED,
];

const shortPhase = (full?: string) =>
  PHASES.find((p) => p.full === full)?.short ?? "Initiation";
const fmt = (d?: string) => (d ? format(new Date(d), "MMM d, yyyy") : "—");

const ProjectTasks = () => {
  const { projectId, workspaceId } = useParams<{
    projectId: string;
    workspaceId: string;
  }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();

  const [isCreateTask, setIsCreateTask] = useState(false);
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "All">("All");
  // Phase filter driven by the stepper; initialised from the ?phase= deep-link.
  const [phaseFilter, setPhaseFilter] = useState<string>(
    searchParams.get("phase") || ALL_TASKS
  );

  const { data, isLoading, isError } = UseProjectQuery(projectId!);

  if (isLoading) return <Loader />;
  if (isError || !data) {
    return <div className="text-muted-foreground">Unable to load project tasks</div>;
  }

  const { project, tasks, permissions } = data;
  const allTasks: Task[] = tasks ?? [];

  const phaseScoped =
    phaseFilter === ALL_TASKS
      ? allTasks
      : allTasks.filter((t) => phaseOf(t) === phaseFilter);

  const counts: Record<string, number> = { All: phaseScoped.length };
  for (const s of STATUS_FILTERS) {
    if (s !== "All") counts[s] = phaseScoped.filter((t) => t.status === s).length;
  }

  const visibleTasks =
    statusFilter === "All"
      ? phaseScoped
      : phaseScoped.filter((t) => t.status === statusFilter);

  const canModifyTask = (task: Task) =>
    permissions.canManage ||
    (task.assignees ?? []).some((a) => a._id === user?._id);

  const openTask = (taskId: string) =>
    navigate(`/workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}`);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center gap-4">
        <h1 className="text-2xl font-bold">{project.title} — Tasks</h1>
        {permissions.canManage && (
          <Button onClick={() => setIsCreateTask(true)}>Add Task</Button>
        )}
      </div>

      {/* Phase stepper — indicates + selects the viewed phase */}
      <Card className="shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-semibold">Project Phases</CardTitle>
        </CardHeader>
        <CardContent>
          <PhaseStepper
            tasks={allTasks}
            active={phaseFilter}
            onSelect={setPhaseFilter}
          />
        </CardContent>
      </Card>

      {/* Status filter pills — outlined in each status' colour */}
      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((s) => {
          const active = statusFilter === s;
          const style = s === "All" ? null : getTaskStatusStyle(s);
          return (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`text-sm px-3 py-1.5 rounded-full border-2 font-medium transition-colors ${
                active
                  ? "bg-primary text-primary-foreground border-primary"
                  : style
                  ? `bg-card ${style.outline}`
                  : "bg-card border-slate-400 text-foreground/80"
              }`}
            >
              {s}
              <span className="ml-1.5 tabular-nums">({counts[s] ?? 0})</span>
            </button>
          );
        })}
      </div>

      <TaskGrid
        tasks={visibleTasks}
        onOpen={openTask}
        canModifyTask={canModifyTask}
      />

      <CreateTaskDialog
        open={isCreateTask}
        onOpenChange={setIsCreateTask}
        projectId={project.id}
        projectMembers={project.members as any}
      />
    </div>
  );
};

export default ProjectTasks;

// Card accent + status badge follow the STATUS; the small priority dot uses
// Low = blue, Medium = orange, High = red.
const STATUS_BORDER: Record<string, string> = {
  New: "border-l-slate-400",
  "In Progress": "border-l-blue-500",
  "Under Review": "border-l-amber-500",
  Complete: "border-l-emerald-500",
  Cancelled: "border-l-red-500",
};
const PRIORITY_DOT: Record<string, string> = {
  Low: "bg-blue-500",
  Medium: "bg-orange-500",
  High: "bg-red-500",
};

const TaskGrid = ({
  tasks,
  onOpen,
  canModifyTask,
}: {
  tasks: Task[];
  onOpen: (id: string) => void;
  canModifyTask: (t: Task) => boolean;
}) => {
  if (!tasks || tasks.length === 0) {
    return <div className="text-foreground/70 py-8 text-center">No tasks found</div>;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {tasks.map((task) => {
        const s = getTaskStatusStyle(task.status);
        const priority = task.priority ?? "Medium";
        const done = (task.subtasks ?? []).filter((x) => x.completed).length;
        const total = (task.subtasks ?? []).length;
        return (
          <Card
            key={task.id}
            className={`border-l-8 ${STATUS_BORDER[task.status] ?? "border-l-slate-400"} shadow-sm hover:shadow-md transition-shadow`}
          >
            {/* Title (+ priority dot) and actions */}
            <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
              <div className="flex items-center gap-2 min-w-0">
                <h4 className="text-lg font-semibold text-foreground truncate">
                  {task.title}
                </h4>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => onOpen(task.id)}
                  title="View task"
                  className="text-foreground/60 hover:text-foreground p-1"
                >
                  <Eye className="size-4" />
                </button>
                {canModifyTask(task) && (
                  <button
                    onClick={() => onOpen(task.id)}
                    title="Update task"
                    className="text-foreground/60 hover:text-primary p-1"
                  >
                    <Pencil className="size-4" />
                  </button>
                )}
              </div>
            </CardHeader>

            <CardContent className="space-y-3">
              {/* Created + Status at the top, above the dates */}
              <div className="space-y-1.5">
                <p className="text-sm text-foreground/70">
                  Created:{" "}
                  <span className="text-foreground font-medium">{fmt(task.createdAt)}</span>
                </p>
                <Badge className={s.badge}>{task.status}</Badge>
              </div>

              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
                <span className="flex items-center gap-1.5 text-foreground/70">
                  <CalendarDays className="size-4" />
                  Start Date:{" "}
                  <span className="text-foreground font-medium">{fmt(task.startDate)}</span>
                </span>
                <span className="flex items-center gap-1.5 text-foreground/70">
                  <CalendarClock className="size-4" />
                  Due Date:{" "}
                  <span className="text-foreground font-medium">{fmt(task.dueDate)}</span>
                </span>
                <span className="col-span-2 text-foreground/70">
                  Phase:{" "}
                  <span className="text-foreground font-medium">{shortPhase(task.phase)}</span>
                </span>
                <span className="col-span-2 flex items-center gap-1.5 text-foreground/70">
                  Task Priority:{" "}
                  <span
                    className={`size-3 rounded-full shrink-0 ${PRIORITY_DOT[priority]}`}
                  />
                  <span className="text-foreground font-medium">{priority}</span>
                </span>
              </div>

              {total > 0 && (
                <div className="space-y-1 pt-1 border-t">
                  <p className="text-sm font-semibold text-foreground tabular-nums">
                    Sub Tasks ({done}/{total})
                  </p>
                  <ul className="space-y-1">
                    {(task.subtasks ?? []).map((st) => (
                      <li key={st._id} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={st.completed}
                          readOnly
                          className="accent-primary size-4 pointer-events-none"
                        />
                        <span
                          className={
                            st.completed
                              ? "line-through text-foreground/50"
                              : "text-foreground"
                          }
                        >
                          {st.title}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};
