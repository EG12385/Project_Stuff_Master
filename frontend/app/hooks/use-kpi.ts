import { fetchData, updateData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export interface Kpi {
  _id: string;
  division: string;
  label: string;
  value: number;
  target: number;
  unit: string;
  period: string;
  headline?: boolean;
  updatedBy?: { _id: string; name: string } | null;
  updatedAt?: string;
}

export const useKpisQuery = () =>
  useQuery<{ kpis: Kpi[]; permissions: { canManage: boolean } }>({
    queryKey: ["kpis"],
    queryFn: () => fetchData("/kpis"),
  });

export const useUpdateKpi = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Kpi> }) =>
      updateData(`/kpis/${id}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["kpis"] }),
  });
};

// attainment % = value / target (guarded), for the summary bar chart.
export const attainment = (k: { value: number; target: number }) =>
  k.target > 0 ? Math.round((k.value / k.target) * 100) : 0;
