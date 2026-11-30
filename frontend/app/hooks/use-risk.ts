import { fetchData, postData, updateData, deleteData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export type RiskStrategy =
  | "Avoidance"
  | "Mitigation"
  | "Transference"
  | "Acceptance"
  | "Contingency";

export interface Risk {
  _id: string;
  project: string;
  description: string;
  likelihood: "Low" | "Medium" | "High";
  impact: "Low" | "Medium" | "High";
  severity: "Low" | "Medium" | "High" | "Critical";
  strategy: RiskStrategy;
  phase: string;
  owner?: { _id: string; name: string } | null;
  mitigatingAction?: string;
  notes?: string;
  status: "Open" | "In Progress" | "Mitigated" | "Closed";
  createdAt: string;
}

// Sent to the API — owner is a user id string here.
export interface RiskInput {
  description?: string;
  likelihood?: "Low" | "Medium" | "High";
  impact?: "Low" | "Medium" | "High";
  strategy?: RiskStrategy;
  phase?: string;
  owner?: string;
  mitigatingAction?: string;
  notes?: string;
  status?: "Open" | "In Progress" | "Mitigated" | "Closed";
}

export const useRisksQuery = (projectId: string) =>
  useQuery<{ risks: Risk[]; permissions: { canManage: boolean } }>({
    queryKey: ["risks", projectId],
    enabled: Boolean(projectId),
    queryFn: () => fetchData(`/risks/${projectId}`),
  });

export const useCreateRisk = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: RiskInput) => postData(`/risks/${projectId}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["risks", projectId] }),
  });
};

export const useUpdateRisk = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ riskId, data }: { riskId: string; data: RiskInput }) =>
      updateData(`/risks/${riskId}/update`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["risks", projectId] }),
  });
};

export const useDeleteRisk = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (riskId: string) => deleteData(`/risks/${riskId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["risks", projectId] }),
  });
};
