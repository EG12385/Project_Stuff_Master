import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Bar, BarChart, Cell, Pie, PieChart, Tooltip, XAxis, YAxis } from "recharts";
import {
  Boxes,
  Building2,
  CheckCircle2,
  Handshake,
  Hourglass,
  Network,
  RefreshCw,
  Settings,
  Star,
  Trash2,
  XCircle,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer } from "@/components/ui/chart";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EditProjectDialog } from "@/components/project/create-project";
import { getTaskStatusColor } from "@/lib";
import { UseDeleteProject } from "@/hooks/use-project";
import { useAuth } from "@/provider/auth-context";
import { toast } from "sonner";
import type { ProjectStatus, ProjectStatusData } from "@/types";
import { C } from "@/lib/palette";

type PortfolioProject = {
  _id: string;
  title: string;
  status: string;
  classification?: string;
  sponsor?: string;
  teamLead?: string;
  projectManager?: string;
  progress: number;
};

type PortfolioStats = {
  totalProjects: number;
  inProgress: number;
  activeHypercare: number;
  signedOff: number;
};

type ClassificationCounts = {
  Internal: number;
  Enterprise: number;
  Special: number;
  "Client Project": number;
};

interface ProjectsDashboardProps {
  workspaceId: string;
  portfolioStats: PortfolioStats;
  classificationCounts: ClassificationCounts;
  portfolio: PortfolioProject[];
  projectStatusData: ProjectStatusData[];
}

const STATUS_FILTERS = [
  "All",
  "New",
  "Planning",
  "Execution",
  "High Risk",
  "Stabilization",
  "Signed-Off",
] as const;

const CLASSIFICATIONS = [
  { key: "Internal", label: "Internal Projects", icon: Network, color: C.blue },
  { key: "Enterprise", label: "Enterprise Projects", icon: Building2, color: C.sky },
  { key: "Special", label: "Special Projects", icon: Star, color: C.yellow },
  { key: "Client Project", label: "Client Projects", icon: Handshake, color: C.green },
] as const;

// Small shadow lift for every sectional card on this page, on top of the
// base Card component's shadow-sm — the flat theme background makes the
// default too faint to read as "raised".
const CARD_SHADOW = "shadow-md";

export const ProjectsDashboard = ({
  workspaceId,
  portfolioStats,
  classificationCounts,
  portfolio,
  projectStatusData,
}: ProjectsDashboardProps) => {
  const { role, isAdmin, isSuperAdmin } = useAuth();
  const isClient = role === "client";

  const [statusFilter, setStatusFilter] =
    useState<(typeof STATUS_FILTERS)[number]>("All");
  const [classificationFilter, setClassificationFilter] = useState<
    (typeof CLASSIFICATIONS)[number]["key"] | null
  >(null);

  // Edit (gear) + Delete (trash) — admin tier only.
  const [editing, setEditing] = useState<PortfolioProject | null>(null);
  const [deleting, setDeleting] = useState<PortfolioProject | null>(null);
  const { mutate: deleteProject, isPending: isDeleting } =
    UseDeleteProject(workspaceId);

  const filteredPortfolio = useMemo(() => {
    return portfolio.filter((project) => {
      const matchesStatus =
        statusFilter === "All" || project.status === statusFilter;
      const matchesClassification =
        !classificationFilter || project.classification === classificationFilter;
      return matchesStatus && matchesClassification;
    });
  }, [portfolio, statusFilter, classificationFilter]);

  const executionData = portfolio.map((project) => ({
    name: project.title,
    progress: project.progress,
    // Bars render off this floored value so a 0% project still shows a
    // visible sliver — the real % (above) is what the tooltip displays.
    displayProgress: Math.max(project.progress, 3),
  }));

  return (
    <div className="space-y-6">
      {/* KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Total Projects"
          value={portfolioStats.totalProjects}
          max={portfolioStats.totalProjects || 1}
          icon={Boxes}
          color={C.blue}
        />
        <KpiCard
          title="In Progress"
          value={portfolioStats.inProgress}
          max={portfolioStats.totalProjects || 1}
          icon={RefreshCw}
          color={C.sky}
        />
        <KpiCard
          title="Active Hypercare"
          value={portfolioStats.activeHypercare}
          max={portfolioStats.totalProjects || 1}
          icon={Hourglass}
          color={C.yellow}
        />
        <KpiCard
          title="Signed-Off"
          value={portfolioStats.signedOff}
          max={portfolioStats.totalProjects || 1}
          icon={CheckCircle2}
          color={C.green}
        />
      </div>

      {/* Execution progress matrix — right under the KPI cards */}
      <Card className={CARD_SHADOW}>
        <CardHeader>
          <CardTitle className="text-lg font-semibold">
            Project Execution Progress Matrix
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Real-time dynamic lifecycle completions tracker
          </p>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <div style={{ minWidth: Math.max(640, executionData.length * 70) }}>
            <ChartContainer
              className="w-full h-[320px]"
              config={{ progress: { color: C.blue } }}
            >
              <BarChart data={executionData} margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
                <YAxis type="number" domain={[0, 100]} hide />
                <XAxis
                  dataKey="name"
                  interval={0}
                  tick={isClient ? false : { fontSize: 10 }}
                  tickFormatter={(name: string) =>
                    name.length > 12 ? `${name.slice(0, 12)}…` : name
                  }
                  height={50}
                  angle={-35}
                  textAnchor="end"
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const point = payload[0].payload as { name: string; progress: number };
                    return (
                      <div className="rounded-md border bg-background px-3 py-1.5 text-xs shadow-md">
                        {!isClient && <span className="font-medium">{point.name}: </span>}
                        {point.progress}%
                      </div>
                    );
                  }}
                />
                <Bar dataKey="displayProgress" fill={C.blue} radius={[4, 4, 0, 0]} barSize={32} />
              </BarChart>
            </ChartContainer>
          </div>
        </CardContent>
      </Card>

      {/* Classification filter + Phase breakout — equal height, sits right above the registry */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className={`${CARD_SHADOW} h-full`}>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg font-semibold">
              Filter Registry by Classification
            </CardTitle>
            <button
              onClick={() => setClassificationFilter(null)}
              disabled={!classificationFilter}
              className="flex items-center gap-1 text-xs font-medium text-primary hover:underline disabled:opacity-40 disabled:hover:no-underline"
            >
              <XCircle className="size-3.5" />
              Clear Filter (Back to All Projects)
            </button>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              {CLASSIFICATIONS.map(({ key, label, icon: Icon, color }) => (
                <div
                  key={key}
                  onClick={() =>
                    setClassificationFilter((current) => (current === key ? null : key))
                  }
                  className={`rounded-lg border-2 p-4 cursor-pointer transition-all duration-150 hover:-translate-y-0.5 hover:shadow-lg ${
                    classificationFilter === key
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-primary/60"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-[15px] font-medium text-foreground/90">{label}</p>
                      <p className="text-3xl font-bold text-foreground">
                        {classificationCounts[key] ?? 0}
                      </p>
                    </div>
                    <span
                      className="flex items-center justify-center size-9 rounded-full shrink-0"
                      style={{ backgroundColor: `${color}1a`, color }}
                    >
                      <Icon className="size-5" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className={`${CARD_SHADOW} h-full`}>
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Phase Breakout</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row items-center gap-6">
            <ChartContainer
              className="h-[240px] w-full max-w-[240px] sm:w-[240px] shrink-0 aspect-square"
              config={{
                New: { color: C.slate },
                Planning: { color: C.sky },
                Execution: { color: C.blue },
                "High Risk": { color: C.red },
                Stabilization: { color: C.yellow },
                "Signed-Off": { color: C.green },
              }}
            >
              <PieChart>
                <Pie
                  data={projectStatusData}
                  cx="50%"
                  cy="50%"
                  dataKey="value"
                  nameKey="name"
                  innerRadius={0}
                  outerRadius={110}
                  isAnimationActive={false}
                >
                  {projectStatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ChartContainer>
            <div className="flex flex-col gap-2.5">
              {projectStatusData.map((entry) => (
                <span
                  key={entry.name}
                  className="flex items-center gap-2 text-sm font-medium text-foreground/80"
                >
                  <span
                    className="size-3 rounded-full shrink-0"
                    style={{ backgroundColor: entry.color }}
                  />
                  {entry.name}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Registry table */}
      <Card className={CARD_SHADOW}>
        <CardHeader className="flex flex-col gap-3">
          <CardTitle className="text-lg font-semibold">
            Project Portfolio Registry
          </CardTitle>
          <div className="flex flex-wrap gap-2">
            {STATUS_FILTERS.map((status) => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                  statusFilter === status
                    ? "bg-primary text-primary-foreground border-primary"
                    : "text-muted-foreground hover:bg-muted"
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-[15px] min-w-[760px]">
            <thead>
              <tr className="text-left text-foreground border-b">
                <th className="py-2 text-base font-semibold">Project Title</th>
                <th className="py-2 text-base font-semibold">Sponsor</th>
                <th className="py-2 text-base font-semibold">Leadership</th>
                <th className="py-2 text-base font-semibold">Classification</th>
                <th className="py-2 text-base font-semibold">Overall Progress</th>
                <th className="py-2 text-base font-semibold">Status</th>
                <th className="py-2 text-base font-semibold">Workspace</th>
                {isAdmin && <th className="py-2 text-base font-semibold text-center">Update</th>}
                {isSuperAdmin && <th className="py-2 text-base font-semibold text-center">Delete</th>}
              </tr>
            </thead>
            <tbody className="divide-y">
              {filteredPortfolio.length === 0 && (
                <tr>
                  <td
                    colSpan={7 + (isAdmin ? 1 : 0) + (isSuperAdmin ? 1 : 0)}
                    className="py-6 text-center text-muted-foreground"
                  >
                    No projects match this filter
                  </td>
                </tr>
              )}
              {filteredPortfolio.map((project) => {
                const leadership =
                  [project.projectManager, project.teamLead]
                    .filter(Boolean)
                    .join(" · ") || "—";
                return (
                  <tr key={project._id} className="hover:bg-muted/50">
                    <td className="py-3 font-medium">{project.title}</td>
                    <td className="py-3 text-foreground/80">
                      {project.sponsor || "—"}
                    </td>
                    <td className="py-3 text-foreground/80">{leadership}</td>
                    <td className="py-3 text-foreground/80">
                      {project.classification || "—"}
                    </td>
                    <td className="py-3 w-40">
                      <div className="flex items-center gap-2">
                        <Progress value={project.progress} className="h-2" />
                        <span className="text-xs text-muted-foreground w-8 tabular-nums">
                          {project.progress}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3">
                      <Badge
                        className={getTaskStatusColor(
                          project.status as ProjectStatus
                        )}
                      >
                        {project.status}
                      </Badge>
                    </td>
                    <td className="py-3">
                      <Link
                        to={`/workspaces/${workspaceId}/projects/${project._id}`}
                        className="text-primary hover:underline"
                      >
                        Open
                      </Link>
                    </td>
                    {isAdmin && (
                      <td className="py-3 text-center">
                        <button
                          onClick={() => setEditing(project)}
                          title="Update project"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <Settings className="size-4 inline" />
                        </button>
                      </td>
                    )}
                    {isSuperAdmin && (
                      <td className="py-3 text-center">
                        <button
                          onClick={() => setDeleting(project)}
                          title="Delete project"
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-4 inline" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Edit (gear) */}
      {editing && (
        <EditProjectDialog
          isOpen={!!editing}
          onOpenChange={(open) => !open && setEditing(null)}
          workspaceId={workspaceId}
          project={editing}
        />
      )}

      {/* Delete (trash) confirmation */}
      <Dialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <DialogContent className="sm:max-w-[440px] bg-card">
          <DialogHeader>
            <DialogTitle>Delete project?</DialogTitle>
            <DialogDescription>
              This permanently deletes <strong>{deleting?.title}</strong> and all
              of its tasks. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={isDeleting}
              onClick={() => {
                if (!deleting) return;
                deleteProject(
                  { projectId: deleting._id },
                  {
                    onSuccess: () => {
                      toast.success("Project deleted");
                      setDeleting(null);
                    },
                    onError: (error: any) => {
                      toast.error(
                        error?.response?.data?.message ||
                          "Failed to delete project"
                      );
                    },
                  }
                );
              }}
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const KpiCard = ({
  title,
  value,
  max,
  icon: Icon,
  color,
}: {
  title: string;
  value: number;
  max: number;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}) => (
  <Card className={CARD_SHADOW}>
    <CardContent className="pt-6 space-y-3">
      <div className="flex items-start justify-between">
        <p className="text-[15px] font-medium text-foreground/90">{title}</p>
        <span
          className="flex items-center justify-center size-9 rounded-full shrink-0"
          style={{ backgroundColor: `${color}1a`, color }}
        >
          <Icon className="size-5" />
        </span>
      </div>
      <p className="text-3xl font-bold text-foreground">{value}</p>
      <Progress
        value={(value / max) * 100}
        className="h-1.5"
        indicatorColor={color}
      />
    </CardContent>
  </Card>
);
