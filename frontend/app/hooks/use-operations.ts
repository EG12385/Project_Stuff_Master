import { fetchData } from "@/lib/fetch-util";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { CelData, OperationsData } from "@/lib/operations";

// The Operations performance page, on live Metabase data. The server keeps its own copy fresh; this picks up the newest.
export const useOperations = (enabled = true, back = 0) =>
  useQuery<OperationsData>({
    queryKey: ["performance", "operations", "back", back],
    queryFn: () => fetchData(`/performance/operations${back ? `?back=${back}` : ""}`),
    enabled,
    retry: false,
    refetchInterval: 60_000,
    staleTime: 30_000,
    placeholderData: (prev) => prev, // keep showing the last figures while another billing period loads
  });

// One CEL's portfolio page. The server only answers for the CEL, the person they report to, and admins.
export const useCel = (name: string) =>
  useQuery<CelData>({
    queryKey: ["performance", "operations", "cel", name],
    queryFn: () => fetchData(`/performance/operations/cel/${encodeURIComponent(name)}`),
    retry: false,
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

// The written summary: nothing is fetched until the Operations manager clicks "Write AI summary".
export interface OperationsSummary { yesterday: string; attention: string; focus: string; generatedAt: string }
export const useSummary = () => useMutation<OperationsSummary>({ mutationFn: () => fetchData("/performance/operations/summary") });
