import { useNavigate } from "react-router";
import { History } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useActivityQuery, type Activity } from "@/hooks/use-activity";

const ACTION_TEXT: Record<string, string> = {
  created_task: "created a task",
  updated_task: "updated a task",
  completed_task: "completed a task",
  created_project: "created the project",
  updated_project: "updated the project",
  added_comment: "added a comment",
};

const describe = (a: Activity) =>
  a.details?.description || ACTION_TEXT[a.action] || a.action.replace(/_/g, " ");

// High-level Activity snapshot for the Overview page — latest event + count,
// with a "View Activity Log" link into the full timeline.
export const ActivitySummaryCard = ({
  projectId,
  workspaceId,
}: {
  projectId: string;
  workspaceId: string;
}) => {
  const navigate = useNavigate();
  const { data, isLoading } = useActivityQuery(projectId);

  const activities = data?.activities ?? [];
  const latest = activities[0];

  return (
    <Card className="shadow-md">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <History className="size-5 text-primary" /> Activity Log
        </CardTitle>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            navigate(
              `/workspaces/${workspaceId}/projects/${projectId}/activity-log`
            )
          }
        >
          View Activity Log
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading activity…</p>
        ) : activities.length === 0 ? (
          <p className="text-base text-muted-foreground italic">
            No activity recorded yet.
          </p>
        ) : (
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <p className="text-base font-semibold text-foreground truncate max-w-full">
              <span className="text-primary">{latest?.user?.name || "Someone"}</span>{" "}
              {describe(latest)}
            </p>
            <span className="ml-auto text-base font-semibold text-foreground shrink-0">
              {activities.length} event{activities.length === 1 ? "" : "s"}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
