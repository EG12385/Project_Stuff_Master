import { fetchData, postData, updateData, deleteData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export type Influence = "Low" | "High";
export type Interest = "Low" | "Medium" | "High";
export type EngagementStrategy =
  | "Keep Satisfied"
  | "Key Players"
  | "Monitor"
  | "Keep Informed";

export interface Stakeholder {
  _id: string;
  project: string;
  name: string;
  role?: string;
  organization?: string;
  influence: Influence;
  interest: Interest;
  notes?: string;
  createdAt: string;
}

export interface StakeholderInput {
  name?: string;
  role?: string;
  organization?: string;
  influence?: Influence;
  interest?: Interest;
  notes?: string;
}

// Engagement strategy derived from the Power/Interest grid — Medium interest
// counts as the "engaged" side (mirrors the backend deriveStrategy + v1).
export const strategyOf = (
  influence: Influence,
  interest: Interest
): EngagementStrategy => {
  const engaged = interest !== "Low";
  if (influence === "High") return engaged ? "Key Players" : "Keep Satisfied";
  return engaged ? "Keep Informed" : "Monitor";
};

export const useStakeholdersQuery = (projectId: string) =>
  useQuery<{ stakeholders: Stakeholder[]; permissions: { canManage: boolean } }>({
    queryKey: ["stakeholders", projectId],
    enabled: Boolean(projectId),
    queryFn: () => fetchData(`/stakeholders/${projectId}`),
  });

export const useCreateStakeholder = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: StakeholderInput) =>
      postData(`/stakeholders/${projectId}`, data),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["stakeholders", projectId] }),
  });
};

export const useUpdateStakeholder = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      stakeholderId,
      data,
    }: {
      stakeholderId: string;
      data: StakeholderInput;
    }) => updateData(`/stakeholders/${stakeholderId}/update`, data),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["stakeholders", projectId] }),
  });
};

export const useDeleteStakeholder = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (stakeholderId: string) =>
      deleteData(`/stakeholders/${stakeholderId}`),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["stakeholders", projectId] }),
  });
};
