import { useNavigate } from "react-router";
import { Grid2x2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSwotQuery } from "@/hooks/use-swot";

const QUAD = [
  { key: "strengths", label: "Strengths", cls: "bg-emerald-500 text-white" },
  { key: "weaknesses", label: "Weaknesses", cls: "bg-red-500 text-white" },
  { key: "opportunities", label: "Opportunities", cls: "bg-blue-500 text-white" },
  { key: "threats", label: "Threats", cls: "bg-amber-400 text-amber-950" },
] as const;

// High-level SWOT snapshot for the Overview page — item counts per quadrant,
// with a "View SWOT" link into the full analysis.
export const SwotSummaryCard = ({
  projectId,
  workspaceId,
}: {
  projectId: string;
  workspaceId: string;
}) => {
  const navigate = useNavigate();
  const { data, isLoading } = useSwotQuery(projectId);

  const swot = data?.swot;
  const total = swot
    ? swot.strengths.length +
      swot.weaknesses.length +
      swot.opportunities.length +
      swot.threats.length
    : 0;

  return (
    <Card className="shadow-md">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <Grid2x2 className="size-5 text-primary" /> SWOT Analysis
        </CardTitle>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            navigate(`/workspaces/${workspaceId}/projects/${projectId}/swot`)
          }
        >
          View SWOT
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading SWOT…</p>
        ) : total === 0 ? (
          <p className="text-base text-muted-foreground italic">
            No SWOT entries yet.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            {QUAD.map((q) => (
              <div key={q.key} className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center justify-center min-w-8 h-8 px-2 rounded font-bold tabular-nums ${q.cls}`}
                >
                  {swot![q.key].length}
                </span>
                <span className="text-base font-semibold text-foreground">
                  {q.label}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
