import { api, fetchData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { MonitorData, SendResult } from "@/lib/billing-monitor";

// The Billing monitor (managers and admins). Notices are sent by the server once a month; an admin can send them by hand.
export const useBillingMonitor = () =>
  useQuery<MonitorData>({ queryKey: ["performance", "billing-monitor"], queryFn: () => fetchData("/performance/billing-monitor"), retry: false, staleTime: 60_000, refetchInterval: 5 * 60_000 });

export const useSendBillingNotices = () => {
  const qc = useQueryClient();
  return useMutation<SendResult>({
    mutationFn: async () => {
      try { return (await api.post("/performance/billing-monitor/send")).data; }
      catch (e: any) { return e?.response?.data ?? { ok: false, message: "The notices could not be sent." }; }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["performance", "billing-monitor"] }),
  });
};
