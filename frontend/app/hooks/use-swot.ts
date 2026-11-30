import { fetchData, updateData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export interface Swot {
  strengths: string[];
  weaknesses: string[];
  opportunities: string[];
  threats: string[];
}

export const useSwotQuery = (projectId: string) =>
  useQuery<{ swot: Swot; permissions: { canManage: boolean } }>({
    queryKey: ["swot", projectId],
    enabled: Boolean(projectId),
    queryFn: () => fetchData(`/swot/${projectId}`),
  });

export const useUpdateSwot = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Swot) => updateData(`/swot/${projectId}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["swot", projectId] }),
  });
};
