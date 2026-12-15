import { fetchData } from "@/lib/fetch-util";
import { useQuery } from "@tanstack/react-query";
import type { SupportData, SupportStaffData } from "@/lib/support";

// The live Channel Support ("support") and Direct Support ("service-edge") pages. `period` (today, yesterday, 7d, 30d, mtd) changes who closed the most.
export const useSupport = (key: string, period = "7d", enabled = true) =>
  useQuery<SupportData>({
    queryKey: ["performance", "support", key, period],
    queryFn: () => fetchData(`/performance/support/${key}?period=${period}`),
    enabled, retry: false, refetchInterval: 60_000, staleTime: 30_000, placeholderData: (prev) => prev,
  });

// One Support staff member's page. The server only answers for the staff member, the person they report to, and admins.
export const useSupportStaff = (key: string, name: string, period = "7d") =>
  useQuery<SupportStaffData>({
    queryKey: ["performance", "support", key, "staff", name, period],
    queryFn: () => fetchData(`/performance/support/${key}/staff/${encodeURIComponent(name)}?period=${period}`),
    retry: false, refetchInterval: 60_000, staleTime: 30_000, placeholderData: (prev) => prev,
  });
