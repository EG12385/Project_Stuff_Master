import type { CreateProjectFormData } from "@/components/project/create-project";
import { fetchData, postData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TaskStatus } from "@/types";

/* =========================
   Domain Types (NORMALIZED)
========================= */

export interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  dueDate?: string;
}

export interface Project {
  id: string;
  title: string;
  description?: string;
  members?: unknown[];
}

/* =========================
   API Response (RAW)
========================= */

interface TaskApi {
  _id: string;
  title: string;
  status: TaskStatus;
  dueDate?: string;
}

interface ProjectApi {
  _id: string;
  title: string;
  description?: string;
  members?: unknown[];
  tasks?: TaskApi[];
}

interface ProjectApiResponse {
  project: ProjectApi;
  tasks?: TaskApi[];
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
  dueDate: task.dueDate,
});

const normalizeProject = (project: ProjectApi): Project => ({
  id: project._id,
  title: project.title,
  description: project.description,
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
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ["workspace", data.workspace],
      });
    },
  });
};

/* =========================
   Project Query
========================= */

export const UseProjectQuery = (projectId: string) => {
  return useQuery<{
    project: Project;
    tasks: Task[];
  }>({
    queryKey: ["project", projectId],
    enabled: Boolean(projectId),
    queryFn: async () => {
      const res = await fetchData<ProjectApiResponse>(
        `/projects/${projectId}`
      );

      const project = normalizeProject(res.project);

      const tasks = (res.tasks ?? res.project.tasks ?? []).map(
        normalizeTask
      );

      return { project, tasks };
    },
  });
};
