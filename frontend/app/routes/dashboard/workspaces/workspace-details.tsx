import { Loader } from "@/components/loader";
import { CreateProjectDialog } from "@/components/project/create-project";
import { ProjectList } from "@/components/workspace/project-list";
import { ProjectsDashboard } from "@/components/workspace/projects-dashboard";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";

import { useState } from "react";
import { useParams } from "react-router";
import {
  useGetWorkspaceDetailsQuery,
  useGetWorkspaceStatsQuery,
} from "@/hooks/use-workspace";

const WorkspaceDetails = () => {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const [isCreateProject, setIsCreateProject] = useState(false);

  if (!workspaceId) {
    return <div>No workspace selected</div>;
  }

  const { data: workspace, isLoading } = useGetWorkspaceDetailsQuery(workspaceId);
  const { data: stats } = useGetWorkspaceStatsQuery(workspaceId);

  if (isLoading || !workspace) {
    return <Loader />;
  }

  const hasProjects = (workspace.projects?.length ?? 0) > 0;

  return (
    <div className="space-y-6">
      <WorkspaceHeader onCreateProject={() => setIsCreateProject(true)} />

      {hasProjects && stats ? (
        <ProjectsDashboard
          workspaceId={workspaceId}
          portfolioStats={stats.portfolioStats}
          classificationCounts={stats.classificationCounts}
          portfolio={stats.portfolio}
          projectStatusData={stats.projectStatusData}
        />
      ) : (
        <ProjectList
          workspaceId={workspaceId}
          projects={workspace.projects ?? []}
          onCreateProject={() => setIsCreateProject(true)}
        />
      )}

      <CreateProjectDialog
        isOpen={isCreateProject}
        onOpenChange={setIsCreateProject}
        workspaceId={workspaceId}
      />
    </div>
  );
};

export default WorkspaceDetails;
