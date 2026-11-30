import { useNavigate } from "react-router";
import { Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UseProjectQuery } from "@/hooks/use-project";

type Member = { user?: { _id: string; name?: string }; role?: string };

// High-level Team snapshot for the Overview page — member count + a few names,
// with a "View Team" link into the full team section.
export const TeamSummaryCard = ({
  projectId,
  workspaceId,
}: {
  projectId: string;
  workspaceId: string;
}) => {
  const navigate = useNavigate();
  const { data, isLoading } = UseProjectQuery(projectId);

  const members = ((data?.project?.members as Member[]) ?? []).filter(
    (m) => m?.user
  );
  const names = members
    .map((m) => m.user?.name)
    .filter(Boolean)
    .slice(0, 4)
    .join(", ");

  return (
    <Card className="shadow-md">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <Users className="size-5 text-primary" /> Team
        </CardTitle>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            navigate(`/workspaces/${workspaceId}/projects/${projectId}/team`)
          }
        >
          View Team
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading team…</p>
        ) : members.length === 0 ? (
          <p className="text-base text-muted-foreground italic">
            No team members assigned yet.
          </p>
        ) : (
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <p className="text-base font-semibold text-foreground truncate max-w-full">
              {names}
              {members.length > 4 ? ` +${members.length - 4} more` : ""}
            </p>
            <span className="ml-auto text-base font-semibold text-foreground shrink-0">
              {members.length} member{members.length === 1 ? "" : "s"}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
