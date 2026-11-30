import { fetchData } from "@/lib/fetch-util";
import { useQuery } from "@tanstack/react-query";

export interface Activity {
  _id: string;
  user?: { _id: string; name: string } | null;
  action: string;
  resourceType: "Task" | "Project" | "Workspace" | "Comment" | "User";
  resourceId: string;
  details?: { description?: string };
  createdAt: string;
}

export const useActivityQuery = (projectId: string) =>
  useQuery<{ activities: Activity[] }>({
    queryKey: ["activity", projectId],
    enabled: Boolean(projectId),
    queryFn: () => fetchData(`/activity/${projectId}`),
  });
