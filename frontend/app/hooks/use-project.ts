import type { CreateProjectFormData } from "@/components/project/create-project";
import { fetchData, postData, updateData, deleteData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ProjectStatus, TaskStatus } from "@/types";

/* =========================
   Domain Types (NORMALIZED)
========================= */

export interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  startDate?: string;
  dueDate?: string;
  createdAt?: string;
  phase?: string;
  priority?: string;
  dependencies?: string[];
  assignees?: { _id: string; name: string; profilePicture?: string }[];
  subtasks?: { _id: string; title: string; completed: boolean }[];
}

export interface Project {
  id: string;
  title: string;
  description?: string;
  status: ProjectStatus;
  classification?: string;
  sponsor?: string;
  projectManager?: string;
  teamLead?: string;
  objective?: string;
  goals?: string[];
  members?: unknown[];
}

/* =========================
   API Response (RAW)
========================= */

interface TaskApi {
  _id: string;
  title: string;
  status: TaskStatus;
  startDate?: string;
  dueDate?: string;
  createdAt?: string;
  phase?: string;
  priority?: string;
  dependencies?: string[];
  assignees?: { _id: string; name: string; profilePicture?: string }[];
  subtasks?: { _id: string; title: string; completed: boolean }[];
}

interface ProjectApi {
  _id: string;
  title: string;
  description?: string;
  status: ProjectStatus;
  classification?: string;
  sponsor?: string;
  projectManager?: string;
  teamLead?: string;
  objective?: string;
  goals?: string[];
  members?: unknown[];
  tasks?: TaskApi[];
}

interface ProjectApiResponse {
  project: ProjectApi;
  tasks?: TaskApi[];
  permissions?: {
    canManage: boolean;
    isMember: boolean;
    isClient: boolean;
  };
}

interface CreateProjectResponse {
  workspace: string;
  projectId: string;
}

/* =========================
   Normalizers
========================= */

const normalizeTask = (task: TaskApi): Task => ({
  id: task._id,
  title: task.title,
  status: task.status,
  startDate: task.startDate,
  dueDate: task.dueDate,
  createdAt: task.createdAt,
  phase: task.phase,
  priority: task.priority,
  dependencies: task.dependencies,
  assignees: task.assignees,
  subtasks: task.subtasks,
});

const normalizeProject = (project: ProjectApi): Project => ({
  id: project._id,
  title: project.title,
  description: project.description,
  status: project.status,
  classification: project.classification,
  sponsor: project.sponsor,
  projectManager: project.projectManager,
  teamLead: project.teamLead,
  objective: project.objective,
  goals: project.goals,
  members: project.members,
});

/* =========================
   Create Project
========================= */

export const UseCreateProject = () => {
  const queryClient = useQueryClient();

  return useMutation<
    CreateProjectResponse,
    Error,
    {
      projectData: CreateProjectFormData;
      workspaceId: string;
    }
  >({
    mutationFn: ({ projectData, workspaceId }) =>
      postData(`/projects/${workspaceId}/create-project`, projectData),
    onSuccess: (_data, { workspaceId }) => {
      // Refresh both the workspace detail and its stats (registry/dashboard).
      queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] });
      queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "stats"] });
    },
  });
};

export const UseUpdateProject = (workspaceId: string) => {
  const queryClient = useQueryClient();

  return useMutation<
    unknown,
    Error,
    { projectId: string; projectData: Partial<CreateProjectFormData> }
  >({
    mutationFn: ({ projectId, projectData }) =>
      updateData(`/projects/${projectId}`, projectData),
    onSuccess: (_data, { projectId }) => {
      queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] });
      queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "stats"] });
      queryClient.invalidateQueries({ queryKey: ["project", projectId] });
    },
  });
};

export const UseDeleteProject = (workspaceId: string) => {
  const queryClient = useQueryClient();

  return useMutation<unknown, Error, { projectId: string }>({
    mutationFn: ({ projectId }) => deleteData(`/projects/${projectId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] });
      queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "stats"] });
    },
  });
};

/* =========================
   Project Query
========================= */

export interface ProjectPermissions {
  canManage: boolean;
  isMember: boolean;
  isClient: boolean;
}

export const UseProjectQuery = (projectId: string) => {
  return useQuery<{
    project: Project;
    tasks: Task[];
    permissions: ProjectPermissions;
  }>({
    queryKey: ["project", projectId],
    enabled: Boolean(projectId),
    queryFn: async () => {
      // /projects/:projectId (getProjectDetails) returns the raw project,
      // not {project, tasks} — /projects/:projectId/tasks (getProjectTasks)
      // is the endpoint that actually matches this shape.
      const res = await fetchData<ProjectApiResponse>(
        `/projects/${projectId}/tasks`
      );

      const project = normalizeProject(res.project);

      const tasks = (res.tasks ?? res.project.tasks ?? []).map(
        normalizeTask
      );

      const permissions = res.permissions ?? {
        canManage: false,
        isMember: true,
        isClient: false,
      };

      return { project, tasks, permissions };
    },
  });
};

export const UseUpdateObjectives = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation<
    unknown,
    Error,
    { objective?: string; goals?: string[] }
  >({
    mutationFn: (data) => updateData(`/projects/${projectId}/objectives`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project", projectId] });
    },
  });
};
