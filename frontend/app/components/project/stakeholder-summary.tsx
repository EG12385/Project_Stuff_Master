import { useNavigate } from "react-router";
import { Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useStakeholdersQuery,
  strategyOf,
  type EngagementStrategy,
} from "@/hooks/use-stakeholder";

const STRAT: { key: EngagementStrategy; cls: string }[] = [
  { key: "Key Players", cls: "bg-red-500 text-white" },
  { key: "Keep Satisfied", cls: "bg-amber-400 text-amber-950" },
  { key: "Keep Informed", cls: "bg-emerald-500 text-white" },
  { key: "Monitor", cls: "bg-blue-500 text-white" },
];

// High-level stakeholder snapshot for the Overview page — counts by engagement
// strategy, with a "View Stakeholders" link into the full analysis (details
// live there, not here).
export const StakeholderSummaryCard = ({
  projectId,
  workspaceId,
}: {
  projectId: string;
  workspaceId: string;
}) => {
  const navigate = useNavigate();
  const { data, isLoading } = useStakeholdersQuery(projectId);

  const stakeholders = data?.stakeholders ?? [];
  const counts: Record<string, number> = {
    "Key Players": 0,
    "Keep Satisfied": 0,
    "Keep Informed": 0,
    Monitor: 0,
  };
  stakeholders.forEach((s) => counts[strategyOf(s.influence, s.interest)]++);

  return (
    <Card className="shadow-md">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <Users className="size-5 text-primary" /> Stakeholder Overview
        </CardTitle>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            navigate(
              `/workspaces/${workspaceId}/projects/${projectId}/stakeholders`
            )
          }
        >
          View Stakeholders
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading stakeholders…</p>
        ) : stakeholders.length === 0 ? (
          <p className="text-base text-muted-foreground italic">
            No stakeholders logged yet.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            {STRAT.map((s) => (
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
            <span className="ml-auto text-base font-semibold text-foreground">
              {stakeholders.length} total
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
