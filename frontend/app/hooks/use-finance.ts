import { fetchData } from "@/lib/fetch-util";
import { useQuery } from "@tanstack/react-query";
import type { FinanceData, FinanceStaffData } from "@/lib/finance";

// The live Finance pages. The server keeps its own copy of the Metabase answers fresh; this picks up the newest.
// `period` is one of today, yesterday, 7d, 30d, mtd: it changes the new / closed figures and who closed the most.
export const useFinance = (period = "7d", enabled = true) =>
  useQuery<FinanceData>({
    queryKey: ["performance", "finance", period],
    queryFn: () => fetchData(`/performance/finance?period=${period}`),
    enabled, retry: false, refetchInterval: 60_000, staleTime: 30_000, placeholderData: (prev) => prev,
  });

// One Finance staff member's page. The server only answers for the staff member, the person they report to, and admins.
export const useFinanceStaff = (name: string, period = "7d") =>
  useQuery<FinanceStaffData>({
    queryKey: ["performance", "finance", "staff", name, period],
    queryFn: () => fetchData(`/performance/finance/staff/${encodeURIComponent(name)}?period=${period}`),
    retry: false, refetchInterval: 60_000, staleTime: 30_000, placeholderData: (prev) => prev,
  });
