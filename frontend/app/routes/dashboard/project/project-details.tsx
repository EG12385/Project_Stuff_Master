import { useEffect, useState } from "react";
import { useParams, useLocation } from "react-router";
import { Pencil } from "lucide-react";
import { toast } from "sonner";

import { Loader } from "@/components/loader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PhaseProgressionMatrix } from "@/components/project/phase-matrix";
import { RiskSummaryCard } from "@/components/project/risk-summary";
import { StakeholderSummaryCard } from "@/components/project/stakeholder-summary";
import { ResourceSummaryCard } from "@/components/project/resource-summary";
import { MilestoneSummaryCard } from "@/components/project/milestone-summary";
import { GanttSummaryCard } from "@/components/project/gantt-summary";
import { ChatSummaryCard } from "@/components/project/chat-summary";
import { SwotSummaryCard } from "@/components/project/swot-summary";
import { TeamSummaryCard } from "@/components/project/team-summary";
import { ActivitySummaryCard } from "@/components/project/activity-summary";

import { UseProjectQuery, UseUpdateObjectives } from "@/hooks/use-project";
import { getProjectProgress, getTaskStatusColor } from "@/lib";
import type { Task } from "@/hooks/use-project";
import type { ProjectStatus } from "@/types";

const CARD_SHADOW = "shadow-md";

const ProjectDetails = () => {
  const { projectId, workspaceId } = useParams<{
    projectId: string;
    workspaceId: string;
  }>();

  const { data, isLoading, isError } = UseProjectQuery(projectId!);
  const [editingObjectives, setEditingObjectives] = useState(false);
  const location = useLocation();

  // Sidebar items deep-link to a section's high-level card via #hash; scroll it
  // into view once the page has data. No hash → jump to the top of the overview.
  useEffect(() => {
    if (isLoading) return;
    const id = location.hash.replace("#", "");
    const el = id ? document.getElementById(id) : document.getElementById("overview-top");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [location.hash, location.key, isLoading]);

  if (isLoading) return <Loader />;
  if (isError || !data) {
    return (
      <div className="text-muted-foreground">Unable to load project details</div>
    );
  }

  const { project, tasks, permissions } = data;
  const safeTasks: Task[] = tasks ?? [];
  const projectProgress = getProjectProgress(safeTasks);
  const completedCount = safeTasks.filter((t) => t.status === "Complete").length;

  const identity: { label: string; value?: string }[] = [
    { label: "Classification", value: project.classification },
    { label: "Sponsor", value: project.sponsor },
    { label: "Project Manager", value: project.projectManager },
    { label: "Team Lead", value: project.teamLead },
  ];

  return (
    <div className="space-y-6">
      {/* Identity block */}
      <div id="overview-top" className="space-y-3 scroll-mt-20">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-foreground">{project.title}</h1>
          <Badge className={getTaskStatusColor(project.status as ProjectStatus)}>
            {project.status}
          </Badge>
        </div>
        <div className="flex flex-wrap gap-x-8 gap-y-2">
          {identity.map(({ label, value }) => (
            <div key={label}>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {label}
              </p>
              <p className="text-base font-semibold text-foreground">
                {value || "—"}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Project Objectives */}
      <Card className={CARD_SHADOW}>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg font-semibold">Project Objectives</CardTitle>
          {permissions.canManage && (
            <Button variant="outline" size="sm" onClick={() => setEditingObjectives(true)}>
              <Pencil className="size-4 mr-2" /> Edit
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {project.objective ? (
            <p className="text-base text-foreground whitespace-pre-wrap leading-relaxed">
              {project.objective}
            </p>
          ) : (
            <p className="text-base text-muted-foreground italic">
              No objective set yet.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Overall progress */}
      <Card className={CARD_SHADOW}>
        <CardHeader>
          <CardTitle className="text-lg font-semibold">Overall Progress</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Progress value={projectProgress} />
          <p className="text-base text-foreground/80">
            {completedCount} of {safeTasks.length} task
            {safeTasks.length === 1 ? "" : "s"} complete ({projectProgress}%)
          </p>
        </CardContent>
      </Card>

      {/* Each section below is a high-level card the sidebar deep-links to;
          its "View" button opens the full section. Anchor ids match the
          sidebar hrefs (#phase, #gantt, …). */}

      {/* Phase / Tasks progression */}
      <div id="phase" className="scroll-mt-20">
        <PhaseProgressionMatrix
          tasks={safeTasks}
          workspaceId={workspaceId!}
          projectId={projectId!}
        />
      </div>

      <div id="gantt" className="scroll-mt-20">
        <GanttSummaryCard projectId={projectId!} workspaceId={workspaceId!} />
      </div>

      <div id="risk" className="scroll-mt-20">
        <RiskSummaryCard projectId={projectId!} workspaceId={workspaceId!} />
      </div>

      <div id="stakeholders" className="scroll-mt-20">
        <StakeholderSummaryCard projectId={projectId!} workspaceId={workspaceId!} />
      </div>

      <div id="resources" className="scroll-mt-20">
        <ResourceSummaryCard projectId={projectId!} workspaceId={workspaceId!} />
      </div>

      <div id="milestones" className="scroll-mt-20">
        <MilestoneSummaryCard projectId={projectId!} workspaceId={workspaceId!} />
      </div>

      <div id="swot" className="scroll-mt-20">
        <SwotSummaryCard projectId={projectId!} workspaceId={workspaceId!} />
      </div>

      <div id="chat" className="scroll-mt-20">
        <ChatSummaryCard projectId={projectId!} workspaceId={workspaceId!} />
      </div>

      <div id="team" className="scroll-mt-20">
        <TeamSummaryCard projectId={projectId!} workspaceId={workspaceId!} />
      </div>

      <div id="activity" className="scroll-mt-20">
        <ActivitySummaryCard projectId={projectId!} workspaceId={workspaceId!} />
      </div>

      {editingObjectives && (
        <ObjectivesEditor
          projectId={projectId!}
          initialObjective={project.objective ?? ""}
          onClose={() => setEditingObjectives(false)}
        />
      )}
    </div>
  );
};

export default ProjectDetails;

/* ------------------------------------------------------------------ */
const ObjectivesEditor = ({
  projectId,
  initialObjective,
  onClose,
}: {
  projectId: string;
  initialObjective: string;
  onClose: () => void;
}) => {
  const [objective, setObjective] = useState(initialObjective);
  const { mutate, isPending } = UseUpdateObjectives(projectId);

  const save = () => {
    mutate(
      { objective: objective.trim() },
      {
        onSuccess: () => {
          toast.success("Objective updated");
          onClose();
        },
        onError: (e: any) =>
          toast.error(e?.response?.data?.message || "Failed to update objective"),
      }
    );
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[560px] max-h-[85vh] overflow-y-auto bg-card">
        <DialogHeader>
          <DialogTitle className="text-2xl">Edit Project Objective</DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          <label className="text-sm font-medium">Objective</label>
          <Textarea
            rows={5}
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
            placeholder="What is this project setting out to achieve?"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={isPending}>
            {isPending ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
