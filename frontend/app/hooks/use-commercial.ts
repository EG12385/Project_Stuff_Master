import { fetchData, updateData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CommercialData, CommercialRepData } from "@/lib/commercial";

// The live Commercial pages. The server keeps its own copy of the Metabase answers fresh; this picks up the newest.
// `back` = how many months back to show (0 = this month, up to 3); the page keeps showing the last figures while the new month loads.
export const useCommercial = (key: string, enabled = true, back = 0) =>
  useQuery<CommercialData>({
    queryKey: ["performance", "commercial", key, "back", back],
    queryFn: () => fetchData(`/performance/commercial/${key}${back ? `?back=${back}` : ""}`),
    enabled, retry: false, refetchInterval: 60_000, staleTime: 30_000, placeholderData: (prev) => prev,
  });

// One sales rep's page. The server only answers for the rep, the person they report to, and admins.
export const useCommercialRep = (key: string, rep: string) =>
  useQuery<CommercialRepData>({
    queryKey: ["performance", "commercial", key, "rep", rep],
    queryFn: () => fetchData(`/performance/commercial/${key}/rep/${encodeURIComponent(rep)}`),
    retry: false, refetchInterval: 60_000, staleTime: 30_000,
  });

// One client account of a Commercial division. The server only answers for admins, division managers and the CRM the account is linked to.
export const useClient = (key: string, account: string) =>
  useQuery<import("@/lib/client").ClientData>({
    queryKey: ["performance", "commercial", key, "client", account],
    queryFn: () => fetchData(`/performance/commercial/${key}/client/${encodeURIComponent(account)}`),
    enabled: !!key && !!account, retry: false, staleTime: 60_000,
  });

// The Aluxium support tickets of one client account (its own and its customers'), the last 400 days. Same access rule as the client page.
export const useClientSupport = (key: string, account: string) =>
  useQuery<import("@/lib/client-support").ClientSupportData>({
    queryKey: ["performance", "commercial", key, "client", account, "support"],
    queryFn: () => fetchData(`/performance/commercial/${key}/client/${encodeURIComponent(account)}/support`),
    enabled: !!key && !!account, retry: false, staleTime: 5 * 60_000,
  });

// Link a billing account to its Ninja account (voice billing), by name search.
export const useNinjaSearch = (key: string, account: string, q: string) =>
  useQuery<{ matches: { account: string | null; company: string; voiceMonths: number; customersBilled: number }[] }>({
    queryKey: ["performance", "commercial", key, "client", account, "ninja", q],
    queryFn: () => fetchData(`/performance/commercial/${key}/client/${encodeURIComponent(account)}/ninja-search?q=${encodeURIComponent(q)}`),
    enabled: q.trim().length >= 2, retry: false, staleTime: 60_000,
  });
export const useSaveVoiceLink = (key: string, account: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { ninjaAccount: string; ninjaName?: string }) => updateData(`/performance/commercial/${key}/client/${encodeURIComponent(account)}/voice-link`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["performance", "commercial", key, "client", account] }),
  });
};
// The billing accounts that match a client name (for a client whose name has no account number).
export const lookupClient = (key: string, name: string) =>
  fetchData(`/performance/commercial/${key}/client-lookup?name=${encodeURIComponent(name)}`) as Promise<{ matches: { account: string; company: string; type: string; crm: string }[] }>;
