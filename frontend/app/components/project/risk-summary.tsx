import { useNavigate } from "react-router";
import { ShieldAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRisksQuery } from "@/hooks/use-risk";

const SEV = [
  { key: "Critical", cls: "bg-red-600 text-white" },
  { key: "High", cls: "bg-orange-500 text-white" },
  { key: "Medium", cls: "bg-amber-400 text-amber-950" },
  { key: "Low", cls: "bg-emerald-500 text-white" },
] as const;

// High-level risk snapshot for the Overview page — open counts by severity,
// with a "View Risks" link into the full register (details live there, not here).
export const RiskSummaryCard = ({
  projectId,
  workspaceId,
}: {
  projectId: string;
  workspaceId: string;
}) => {
  const navigate = useNavigate();
  const { data, isLoading } = useRisksQuery(projectId);

  const risks = data?.risks ?? [];
  const open = risks.filter((r) => r.status !== "Closed");
  const counts: Record<string, number> = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  open.forEach((r) => counts[r.severity]++);

  return (
    <Card className="shadow-md">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <ShieldAlert className="size-5 text-primary" /> Risk Overview
        </CardTitle>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            navigate(`/workspaces/${workspaceId}/projects/${projectId}/risks`)
          }
        >
          View Risks
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading risks…</p>
        ) : risks.length === 0 ? (
          <p className="text-base text-muted-foreground italic">
            No risks logged yet.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            {SEV.map((s) => (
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
              {open.length} open · {risks.length} total
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
