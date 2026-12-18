import { fetchData } from "@/lib/fetch-util";
import { useQuery } from "@tanstack/react-query";
import type { EnterpriseCelData } from "@/lib/enterprise-cel";

// The Enterprise CEL section. Only asked for on the Enterprise page; people who may not open it get a refusal and simply see no section.
export const useEnterpriseCel = (enabled: boolean) =>
  useQuery<EnterpriseCelData>({ queryKey: ["performance", "enterprise-cel"], queryFn: () => fetchData("/performance/enterprise/cel"), enabled, retry: false, staleTime: 60_000, refetchInterval: 5 * 60_000 });
