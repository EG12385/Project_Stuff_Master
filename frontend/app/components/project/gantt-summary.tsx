import { useNavigate } from "react-router";
import { GanttChartSquare } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UseProjectQuery, type Task } from "@/hooks/use-project";

const fmt = (t: number) =>
  new Date(t).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const STAT = [
  { key: "Scheduled", cls: "bg-blue-500 text-white" },
  { key: "Overdue", cls: "bg-red-500 text-white" },
  { key: "Unscheduled", cls: "bg-slate-500 text-white" },
] as const;

// High-level Gantt snapshot for the Overview page — the timeline span + a few
// scheduling counts, with a "View Gantt" link into the full chart.
export const GanttSummaryCard = ({
  projectId,
  workspaceId,
}: {
  projectId: string;
  workspaceId: string;
}) => {
  const navigate = useNavigate();
  const { data, isLoading } = UseProjectQuery(projectId);

  const tasks: Task[] = data?.tasks ?? [];
  const scheduled = tasks.filter((t) => t.startDate && t.dueDate);
  const unscheduled = tasks.length - scheduled.length;
  const now = Date.now();
  const overdue = scheduled.filter(
    (t) =>
      new Date(t.dueDate!).getTime() < now &&
      t.status !== "Complete" &&
      t.status !== "Cancelled"
  ).length;

  const counts: Record<string, number> = {
    Scheduled: scheduled.length,
    Overdue: overdue,
    Unscheduled: unscheduled,
  };

  let span: string | null = null;
  if (scheduled.length) {
    const start = Math.min(...scheduled.map((t) => new Date(t.startDate!).getTime()));
    const end = Math.max(...scheduled.map((t) => new Date(t.dueDate!).getTime()));
    span = `${fmt(start)} – ${fmt(end)}`;
  }

  return (
    <Card className="shadow-md">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <GanttChartSquare className="size-5 text-primary" /> Gantt
        </CardTitle>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            navigate(`/workspaces/${workspaceId}/projects/${projectId}/gantt`)
          }
        >
          View Gantt
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading timeline…</p>
        ) : scheduled.length === 0 ? (
          <p className="text-base text-muted-foreground italic">
            No scheduled tasks yet — add start &amp; due dates to see the timeline.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            {STAT.map((s) => (
              <div key={s.key} className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center justify-center min-w-8 h-8 px-2 rounded font-bold tabular-nums ${s.cls}`}
                >
                  {counts[s.key]}
                </span>
                <span className="text-base font-semibold text-foreground">
                  {s.key}
                </span>
              </div>
            ))}
            {span && (
              <span className="ml-auto text-base font-semibold text-foreground">
                {span}
              </span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
