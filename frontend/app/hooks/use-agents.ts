import { deleteData, fetchData, postData, updateData } from "@/lib/fetch-util";
import { toAgent, type Agent, type AgentRecord } from "@/components/tools/intelligent-agents/agents";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export interface AgentFeedbackEntry {
  id: string; agentId: string; path: string; rating: number; comment: string; by: string; at: string; source: "sample" | "live";
}
export interface AgentFeedbackData {
  windowDays: number;
  lowAverage: number;
  minRatings: number;
  /** monthly numbers kept for good (no names, no comments), so improvement can be measured */
  history: { month: string; agentId: string; path: string; count: number; avg: number; dist: number[] }[];
  /** the latest CSV downloads: who, which file, when */
  exports: { id: string; type: "ratings" | "summary" | "changes"; by: string; at: string }[];
  byAgent: { agentId: string; avg: number; count: number }[];
  byPath: { agentId: string; path: string; avg: number; count: number; lastAt: string; flagged: boolean }[];
  entries: AgentFeedbackEntry[];
}

const KEY = ["tools", "agents", "feedback"];
const URL_ = "/tools/agents/feedback";

// Only people with the agents permission (and admins) can read the ratings. Everyone else gets a 403,
// which simply means "do not show the feedback button", so there is no retry.
export const useAgentFeedbackQuery = (enabled = true) =>
  useQuery<AgentFeedbackData>({ queryKey: KEY, queryFn: () => fetchData<AgentFeedbackData>(URL_), enabled, retry: false });

// Any staff member can leave a rating at the end of a conversation.
export const useSendAgentFeedback = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { agentId: string; path: string; rating: number; comment?: string }) => postData(URL_, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
};

/* ---- CSV downloads (ratings and comments, monthly numbers, change log). Checked on the server; each one is recorded. ---- */
export type CsvType = "ratings" | "summary" | "changes";
export const useDownloadAgentCsv = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (type: CsvType) => {
      const csv = await fetchData<string>(`/tools/agents/export?type=${type}`);
      const url = URL.createObjectURL(new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url; a.download = `AI agents - ${type === "ratings" ? "ratings and comments" : type === "summary" ? "monthly summary" : "change log"} - ${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }), // refreshes the download list
  });
};

/* ---- change log: what was changed on an agent and when, with the ratings 30 days before and after ---- */
export type ChangeKind = "wording" | "flow" | "products" | "look" | "other";
export interface AgentChange {
  id: string; agentId: string; path: string; kind: ChangeKind; title: string; details: string; changedAt: string; by: string;
  compare: { days: number; before: { avg: number | null; count: number }; after: { avg: number | null; count: number }; afterIsComplete: boolean };
}
const CHANGES_KEY = ["tools", "agents", "changes"];
const CHANGES = "/tools/agents/changes";

export const useAgentChangesQuery = (enabled = true) =>
  useQuery<{ changes: AgentChange[] }>({ queryKey: CHANGES_KEY, queryFn: () => fetchData<{ changes: AgentChange[] }>(CHANGES), enabled, retry: false });

export const useAddAgentChange = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { agentId: string; path?: string; kind: ChangeKind; title: string; details?: string; changedAt?: string }) => postData(CHANGES, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: CHANGES_KEY }),
  });
};

export const useDeleteAgentChange = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteData(`${CHANGES}/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: CHANGES_KEY }),
  });
};

/* ---- the agents themselves: everyone reads them; AI Agent creators add them and change the ones they created ---- */
const AGENTS_KEY = ["tools", "agents", "catalog"];
export interface AgentInput {
  name: string; role: string; colorId: string; tiles: string[]; trained: string; knowledge: string[]; limitation: string; useWhen: string; hidden: boolean;
}

export const useAgentCatalog = () => {
  const q = useQuery<{ canCreate: boolean; agents: AgentRecord[] }>({ queryKey: AGENTS_KEY, queryFn: () => fetchData("/tools/agents") });
  const agents: Agent[] = (q.data?.agents ?? []).map(toAgent);
  return { agents, canCreate: q.data?.canCreate ?? false, isLoading: q.isLoading, loaded: !!q.data };
};

export const useSaveAgent = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: AgentInput }) => (id ? updateData(`/tools/agents/${id}`, body) : postData("/tools/agents", body)),
    onSuccess: () => qc.invalidateQueries({ queryKey: AGENTS_KEY }),
  });
};
