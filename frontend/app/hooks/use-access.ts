import { fetchData, postData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export interface AccessRequest {
  id: string; userId: string; userName: string; key: string; label: string; kind: "module" | "special"; reason: string;
  status: "pending" | "approved" | "declined"; createdAt: string; decidedByName?: string; decidedAt?: string;
  declineCode?: string; declineLabel?: string; declineNote?: string;
}
export interface AccessItem {
  key: string; kind?: "module" | "special"; group: string; label: string; what: string;
  requestable?: boolean; note?: string; request?: AccessRequest | null;
}
export type DeclineReasons = Record<string, string>;

export const useMyAccess = () =>
  useQuery<{ allowed: AccessItem[]; notAllowed: AccessItem[]; declineReasons: DeclineReasons }>({ queryKey: ["access", "mine"], queryFn: () => fetchData("/access/mine") });

export const useRequestAccess = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: { key: string; reason?: string }) => postData<AccessRequest>("/access/requests", d),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["access"] }),
  });
};

// Super Admin only.
export const useAccessRequests = (enabled: boolean) =>
  useQuery<{ pending: AccessRequest[]; recent: AccessRequest[]; declineReasons: DeclineReasons }>({
    queryKey: ["access", "requests"], queryFn: () => fetchData("/access/requests"), enabled, refetchInterval: 60000,
  });

export const useDecideAccess = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; decision: "approved" | "declined"; declineCode?: string; note?: string }) => postData<AccessRequest>(`/access/requests/${id}/decide`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["access"] }); qc.invalidateQueries({ queryKey: ["users"] }); },
  });
};
