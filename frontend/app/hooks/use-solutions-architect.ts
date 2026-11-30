import { deleteData, fetchData, postData, updateData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { RequestsData, Scenario, ScenarioData, ScenarioInput } from "@/components/tools/solutions-architect/types";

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

const LOG_KEY = ["tools", "solutions-architect", "requests"];
const LOG = "/tools/solutions-architect/requests";

// Only people who look after the scenarios (and admins) may read the log.
export const useRequestsQuery = (enabled = true) =>
  useQuery<RequestsData>({ queryKey: LOG_KEY, queryFn: () => fetchData<RequestsData>(LOG), enabled });

// Any staff member's question / PDF download is written to the log.
export const useLogRequest = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { scenarioId: string; type: "ask" | "download"; question?: string }) => postData(LOG, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: LOG_KEY }),
  });
};
