import type { WorkspaceForm } from "@/components/workspace/create-workspace";
import { fetchData, postData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  StatsCardProps,
  TaskTrendsData,
  ProjectStatusData,
  TaskPriorityData,
  WorkspaceProductivityData,
  Task,
  Project,
  Workspace,
} from "@/types";

// -----------------------
// SAFE DEFAULTS
// -----------------------
const DEFAULT_STATS: StatsCardProps = {
  totalProjects: 0,
  totalTasks: 0,
  totalProjectInProgress: 0,
  totalTaskCompleted: 0,
  totalTaskToDo: 0,
  totalTaskInProgress: 0,
  totalOverdueTasks: 0,
};
interface GetWorkspacesResponse {
  success: boolean;
  data: {
    workspaces: any[];
  };
}

// -----------------------
// CREATE WORKSPACE
// -----------------------
export const useCreateWorkspace = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: WorkspaceForm) =>
      postData("/workspaces", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
    },
  });
};


// -----------------------
// GET ALL WORKSPACES
// -----------------------


export const useGetWorkspacesQuery = (options?: { enabled?: boolean }) => {
  return useQuery<Workspace[]>({
    queryKey: ["workspaces"],
    enabled: options?.enabled ?? true,
    queryFn: async () => {
      const res = await fetchData<any>("/workspaces");

      // Normalize ALL backend shapes
      if (Array.isArray(res)) return res;
      if (Array.isArray(res?.workspaces)) return res.workspaces;
      if (Array.isArray(res?.data)) return res.data;
      if (Array.isArray(res?.data?.workspaces)) return res.data.workspaces;

      return [];
    },
  });
};


// -----------------------
// GET SINGLE WORKSPACE
// -----------------------
export const useGetWorkspaceQuery = (workspaceId?: string) => {
  return useQuery<Workspace, unknown>({
    queryKey: ["workspace", workspaceId ?? "none"],
    enabled: !!workspaceId, // only fetch if workspaceId exists
    queryFn: async () => {
      if (!workspaceId) throw new Error("Workspace ID is required");
      return fetchData<Workspace>(`/workspaces/${workspaceId}`);
    },
  });
};

// -----------------------
// GET WORKSPACE DETAILS
// -----------------------
export const useGetWorkspaceDetailsQuery = (workspaceId?: string) => {
  return useQuery<Workspace, unknown>({
    queryKey: ["workspace", workspaceId ?? "none", "details"],
    enabled: !!workspaceId,
    queryFn: async () => fetchData<Workspace>(`/workspaces/${workspaceId}`),
  });
};


// -----------------------
// GET WORKSPACE STATS
// -----------------------
export const useGetWorkspaceStatsQuery = (
  workspaceId?: string,
  options?: { enabled?: boolean }
) => {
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

  type StatsResponse = {
    stats: StatsCardProps;
    portfolioStats: PortfolioStats;
    classificationCounts: ClassificationCounts;
    portfolio: PortfolioProject[];
    taskTrendsData: TaskTrendsData[];
    projectStatusData: ProjectStatusData[];
    taskPriorityData: TaskPriorityData[];
    workspaceProductivityData: WorkspaceProductivityData[];
    upcomingTasks: Task[];
    recentProjects: Project[];
  };

  const DEFAULT_PORTFOLIO_STATS: PortfolioStats = {
    totalProjects: 0,
    inProgress: 0,
    activeHypercare: 0,
    signedOff: 0,
  };

  const DEFAULT_CLASSIFICATION_COUNTS: ClassificationCounts = {
    Internal: 0,
    Enterprise: 0,
    Special: 0,
    "Client Project": 0,
  };

  return useQuery<StatsResponse, unknown>({
    queryKey: ["workspace", workspaceId ?? "none", "stats"],
    enabled: options?.enabled ?? !!workspaceId,
    queryFn: async (): Promise<StatsResponse> => {
      if (!workspaceId) {
        return {
          stats: DEFAULT_STATS,
          portfolioStats: DEFAULT_PORTFOLIO_STATS,
          classificationCounts: DEFAULT_CLASSIFICATION_COUNTS,
          portfolio: [],
          taskTrendsData: [],
          projectStatusData: [],
          taskPriorityData: [],
          workspaceProductivityData: [],
          upcomingTasks: [],
          recentProjects: [],
        };
      }

      const res = await fetchData<any>(`/workspaces/${workspaceId}/stats`);

      return {
        stats: res?.stats ?? DEFAULT_STATS,
        portfolioStats: res?.portfolioStats ?? DEFAULT_PORTFOLIO_STATS,
        classificationCounts:
          res?.classificationCounts ?? DEFAULT_CLASSIFICATION_COUNTS,
        portfolio: res?.portfolio ?? [],
        taskTrendsData: res?.taskTrendsData ?? [],
        projectStatusData: res?.projectStatusData ?? [],
        taskPriorityData: res?.taskPriorityData ?? [],
        workspaceProductivityData: res?.workspaceProductivityData ?? [],
        upcomingTasks: res?.upcomingTasks ?? [],
        recentProjects: res?.recentProjects ?? [],
      };
    },
    initialData: {
      stats: DEFAULT_STATS,
      portfolioStats: DEFAULT_PORTFOLIO_STATS,
      classificationCounts: DEFAULT_CLASSIFICATION_COUNTS,
      portfolio: [],
      taskTrendsData: [],
      projectStatusData: [],
      taskPriorityData: [],
      workspaceProductivityData: [],
      upcomingTasks: [],
      recentProjects: [],
    },
  });
};

// -----------------------
// INVITE MEMBER
// -----------------------
export const useInviteMemberMutation = () => {
  return useMutation<unknown, unknown, { email: string; role: string; workspaceId: string }>({
    mutationFn: (data) =>
      postData(`/workspaces/${data.workspaceId}/invite-member`, data),
  });
};

// -----------------------
// ACCEPT INVITE BY TOKEN
// -----------------------
export const useAcceptInviteByTokenMutation = () => {
  return useMutation<unknown, unknown, string>({
    mutationFn: (token) => postData(`/workspaces/accept-invite-token`, { token }),
  });
};

// -----------------------
// GENERATE ACCEPT LINK
// -----------------------
export const useAcceptGenerateInviteMutation = () => {
  return useMutation<unknown, unknown, string>({
    mutationFn: (workspaceId) =>
      postData(`/workspaces/${workspaceId}/accept-generate-invite`, {}),
  });
};

