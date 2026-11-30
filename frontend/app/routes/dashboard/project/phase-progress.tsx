import { useParams } from "react-router";

import { Loader } from "@/components/loader";
import { PhaseProgressionMatrix } from "@/components/project/phase-matrix";
import { UseProjectQuery } from "@/hooks/use-project";

const PhaseProgress = () => {
  const { projectId, workspaceId } = useParams<{
    projectId: string;
    workspaceId: string;
  }>();

  const { data, isLoading, isError } = UseProjectQuery(projectId!);

  if (isLoading) return <Loader />;
  if (isError || !data) {
    return <div className="text-muted-foreground">Unable to load phases</div>;
  }

  return (
    <PhaseProgressionMatrix
      tasks={data.tasks ?? []}
      workspaceId={workspaceId!}
      projectId={projectId!}
    />
  );
};

export default PhaseProgress;
