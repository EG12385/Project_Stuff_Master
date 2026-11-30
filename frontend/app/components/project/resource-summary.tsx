import { useNavigate } from "react-router";
import { FolderOpen } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useResourcesQuery, type ResourceType } from "@/hooks/use-resource";

const TYPES: { key: ResourceType; cls: string }[] = [
  { key: "Document", cls: "bg-blue-500 text-white" },
  { key: "Image", cls: "bg-pink-500 text-white" },
  { key: "Video", cls: "bg-purple-500 text-white" },
  { key: "Link", cls: "bg-teal-500 text-white" },
  { key: "Other", cls: "bg-slate-500 text-white" },
];

// High-level resource snapshot for the Overview page — counts by type, with a
// "View Resources" link into the full library (details live there, not here).
export const ResourceSummaryCard = ({
  projectId,
  workspaceId,
}: {
  projectId: string;
  workspaceId: string;
}) => {
  const navigate = useNavigate();
  const { data, isLoading } = useResourcesQuery(projectId);

  const resources = data?.resources ?? [];
  const counts: Record<string, number> = {
    Document: 0,
    Image: 0,
    Video: 0,
    Link: 0,
    Other: 0,
  };
  resources.forEach((r) => counts[r.type]++);

  return (
    <Card className="shadow-md">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <FolderOpen className="size-5 text-primary" /> Resources
        </CardTitle>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            navigate(`/workspaces/${workspaceId}/projects/${projectId}/resources`)
          }
        >
          View Resources
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading resources…</p>
        ) : resources.length === 0 ? (
          <p className="text-base text-muted-foreground italic">
            No resources uploaded yet.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            {TYPES.map((t) => (
              <div key={t.key} className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center justify-center min-w-8 h-8 px-2 rounded font-bold tabular-nums ${t.cls}`}
                >
                  {counts[t.key]}
                </span>
                <span className="text-base font-semibold text-foreground">
                  {t.key}
                </span>
              </div>
            ))}
            <span className="ml-auto text-base font-semibold text-foreground">
              {resources.length} total
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
