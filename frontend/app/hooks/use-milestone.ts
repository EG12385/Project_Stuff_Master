import { fetchData, postData, updateData, deleteData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export interface Milestone {
  _id: string;
  project: string;
  title: string;
  description?: string;
  targetDate?: string;
  achieved: boolean;
  achievedAt?: string;
  createdAt: string;
}

export interface MilestoneInput {
  title?: string;
  description?: string;
  targetDate?: string;
  achieved?: boolean;
}

export const useMilestonesQuery = (projectId: string) =>
  useQuery<{ milestones: Milestone[]; permissions: { canManage: boolean } }>({
    queryKey: ["milestones", projectId],
    enabled: Boolean(projectId),
    queryFn: () => fetchData(`/milestones/${projectId}`),
  });

export const useCreateMilestone = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: MilestoneInput) => postData(`/milestones/${projectId}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["milestones", projectId] }),
  });
};

export const useUpdateMilestone = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      milestoneId,
      data,
    }: {
      milestoneId: string;
      data: MilestoneInput;
    }) => updateData(`/milestones/${milestoneId}/update`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["milestones", projectId] }),
  });
};

export const useDeleteMilestone = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (milestoneId: string) => deleteData(`/milestones/${milestoneId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["milestones", projectId] }),
  });
};
