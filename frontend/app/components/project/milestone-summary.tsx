import { useNavigate } from "react-router";
import { Target } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useMilestonesQuery } from "@/hooks/use-milestone";

// High-level milestone snapshot for the Overview page — achieved/total + the
// next upcoming target, with a "View Milestones" link into the full section.
export const MilestoneSummaryCard = ({
  projectId,
  workspaceId,
}: {
  projectId: string;
  workspaceId: string;
}) => {
  const navigate = useNavigate();
  const { data, isLoading } = useMilestonesQuery(projectId);

  const milestones = data?.milestones ?? [];
  const done = milestones.filter((m) => m.achieved).length;
  const pct = milestones.length ? Math.round((done / milestones.length) * 100) : 0;

  // Soonest upcoming (pending, future-dated) milestone.
  const next = milestones
    .filter((m) => !m.achieved && m.targetDate)
    .sort(
      (a, b) =>
        new Date(a.targetDate!).getTime() - new Date(b.targetDate!).getTime()
    )[0];
  const nextDate = next?.targetDate
    ? new Date(next.targetDate).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null;

  return (
    <Card className="shadow-md">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <Target className="size-5 text-primary" /> Milestones
        </CardTitle>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            navigate(`/workspaces/${workspaceId}/projects/${projectId}/milestones`)
          }
        >
          View Milestones
        </Button>
      </CardHeader>
      <CardContent className="space-y-2">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading milestones…</p>
        ) : milestones.length === 0 ? (
          <p className="text-base text-muted-foreground italic">
            No milestones defined yet.
          </p>
        ) : (
          <>
            <Progress value={pct} />
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <p className="text-base font-semibold text-foreground">
                {done} of {milestones.length} achieved ({pct}%)
              </p>
              {next && (
                <p className="text-base font-semibold text-foreground">
                  Next: {next.title}
                  {nextDate ? ` · ${nextDate}` : ""}
                </p>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};
