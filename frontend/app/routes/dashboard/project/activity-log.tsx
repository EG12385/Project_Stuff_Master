import { useParams } from "react-router";
import { History } from "lucide-react";

import { Loader } from "@/components/loader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useActivityQuery, type Activity } from "@/hooks/use-activity";

const ACTION_TEXT: Record<string, string> = {
  created_task: "created a task",
  updated_task: "updated a task",
  completed_task: "completed a task",
  created_subtask: "added a subtask",
  updated_subtask: "updated a subtask",
  created_project: "created the project",
  updated_project: "updated the project",
  completed_project: "completed the project",
  added_comment: "added a comment",
  added_member: "added a member",
  removed_member: "removed a member",
  added_attachment: "added an attachment",
};

// Prefer the specific description the controller logged; fall back to a
// humanized action verb.
const describe = (a: Activity) =>
  a.details?.description || ACTION_TEXT[a.action] || a.action.replace(/_/g, " ");

const initials = (name?: string) =>
  (name || "?")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

const fmt = (iso: string) => {
  try {
    return new Date(iso).toLocaleString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
};

const ActivityLog = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { data, isLoading, isError } = useActivityQuery(projectId!);

  if (isLoading) return <Loader />;
  if (isError)
    return <div className="text-muted-foreground">Unable to load activity</div>;

  const activities = data?.activities ?? [];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold flex items-center gap-2">
        <History className="size-6 text-primary" /> Activity Log
      </h1>

      <Card className="shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-semibold">
            Recent Activity ({activities.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {activities.length === 0 ? (
            <p className="text-base text-muted-foreground italic py-4">
              No activity recorded yet.
            </p>
          ) : (
            <ol className="relative border-l border-border ml-3">
              {activities.map((a) => (
                <li key={a._id} className="mb-5 ml-6 last:mb-0">
                  <span className="absolute -left-3.5 flex size-7 items-center justify-center rounded-full bg-primary/10 text-primary text-[10px] font-bold ring-4 ring-background">
                    {initials(a.user?.name)}
                  </span>
                  <p className="text-[15px] text-foreground">
                    <span className="font-semibold">
                      {a.user?.name || "Someone"}
                    </span>{" "}
                    {describe(a)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {fmt(a.createdAt)}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ActivityLog;
