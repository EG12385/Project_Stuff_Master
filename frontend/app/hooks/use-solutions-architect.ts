import { deleteData, fetchData, postData, updateData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Scenario, ScenarioData, ScenarioInput } from "@/components/tools/solutions-architect/types";

const KEY = ["tools", "solutions-architect"];
const BASE = "/tools/solutions-architect/scenarios";

export const useScenariosQuery = (enabled = true) =>
  useQuery<ScenarioData>({ queryKey: KEY, queryFn: () => fetchData<ScenarioData>(BASE), enabled });

export const useCreateScenario = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ScenarioInput) => postData<Scenario>(BASE, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
};

export const useUpdateScenario = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: ScenarioInput & { id: string }) => updateData<Scenario>(`${BASE}/${id}`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
};

export const useDeleteScenario = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteData(`${BASE}/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
};
