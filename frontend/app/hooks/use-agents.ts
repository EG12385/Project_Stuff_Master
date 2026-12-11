import { deleteData, fetchData, postData, updateData } from "@/lib/fetch-util";
import { toAgent, type Agent, type AgentConfig, type AgentRecord, type AgentStatus } from "@/components/tools/intelligent-agents/agents";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export interface AgentFeedbackEntry {
  id: string; agentId: string; path: string; rating: number; comment: string; by: string; at: string; source: "sample" | "live";
}
/* ---- asking a live agent a question ---- */
export type AgentOutcome = "answered" | "limited" | "refused" | "handoff" | "blocked" | "unsure" | "error" | "unavailable";
export interface AgentReply { outcome: AgentOutcome; message: string; sources: { id: string; name: string }[]; runId: string | null }
export const useAskAgent = () =>
  useMutation({ mutationFn: ({ agentId, question }: { agentId: string; question: string }) => postData<AgentReply>(`/tools/agents/${agentId}/ask`, { question }) });

/* ---- the audit log of live questions (people who look after the agents only) ---- */
export interface AgentRunEntry {
  id: string; agentId: string; outcome: AgentOutcome; ruleIds: string[]; flags: string[]; question: string; answer: string;
  sources: string[]; model: string; ms: number; by: string; at: string;
}
export interface AgentRunsData { byOutcome: { agentId: string; outcome: AgentOutcome; count: number }[]; runs: AgentRunEntry[] }
export const useAgentRunsQuery = (enabled = true) =>
  useQuery<AgentRunsData>({ queryKey: ["tools", "agents", "runs"], queryFn: () => fetchData<AgentRunsData>("/tools/agents/runs"), enabled, retry: false });

/* ---- the Agent SWOT: lines worked out from the data, plus notes people add ---- */
export type Quadrant = "S" | "W" | "O" | "T";
export interface SwotNote { id: string; quadrant: Quadrant; text: string; by: string; at: string }
export interface SwotBlock { auto: Record<Quadrant, string[]>; notes: SwotNote[] }
export interface AgentSwotStats {
  ratings: { count: number; avg: number };
  flaggedPaths: { path: string; avg: number; count: number }[];
  lowComments: number;
  runs: { total: number; answered: number; limited: number; refused: number; handoff: number; blocked: number; unsure: number; error: number; avgMs: number };
}
export interface AgentSwotData {
  windowDays: number;
  all: SwotBlock;
  agents: (SwotBlock & { id: string; name: string; role: string; live: boolean; stats: AgentSwotStats })[];
}
const SWOT_KEY = ["tools", "agents", "swot"];
export const useAgentSwotQuery = (enabled = true) =>
  useQuery<AgentSwotData>({ queryKey: SWOT_KEY, queryFn: () => fetchData<AgentSwotData>("/tools/agents/swot"), enabled, retry: false });
export const useAddSwotNote = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ agentId, quadrant, text }: { agentId: string; quadrant: Quadrant; text: string }) => postData(`/tools/agents/swot/${agentId}`, { quadrant, text }),
    onSuccess: () => qc.invalidateQueries({ queryKey: SWOT_KEY }),
  });
};
export const useDeleteSwotNote = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ agentId, id }: { agentId: string; id: string }) => deleteData(`/tools/agents/swot/${agentId}/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: SWOT_KEY }),
  });
};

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
    mutationFn: (body: { agentId: string; path: string; rating: number; comment?: string; source?: "sample" | "live" }) => postData(URL_, body),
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
export type ChangeKind = "wording" | "flow" | "products" | "look" | "knowledge" | "other";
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
  name: string; role: string; colorId: string; tiles: string[]; trained: string; knowledge: string[]; limitation: string; useWhen: string; buttonLabel?: string; greeting?: string; checkLine?: string; hidden: boolean;
  // the agent builder (all optional)
  prompt?: AgentConfig["prompt"]; model?: string; tier?: "fast" | "smart"; sensitive?: boolean; webReview?: boolean; published?: boolean;
  status?: AgentStatus; statusNote?: string; retiredReason?: string;
}

/* ---- which models can be chosen: only what is configured on the server (.env keys, Ollama installs) ---- */
export interface ModelProvider { id: string; label: string; local: boolean; status: string; models: string[] }
export interface AvailableModels { cloudAllowed: boolean; providers: ModelProvider[] }
export const useAgentModels = (enabled: boolean) =>
  useQuery<AvailableModels>({ queryKey: ["tools", "agents", "models"], queryFn: () => fetchData<AvailableModels>("/tools/agents/models"), enabled, retry: false, staleTime: 60_000 });

export const useAgentCatalog = () => {
  const q = useQuery<{ canCreate: boolean; isAdmin?: boolean; agents: AgentRecord[] }>({ queryKey: AGENTS_KEY, queryFn: () => fetchData("/tools/agents") });
  const agents: Agent[] = (q.data?.agents ?? []).map(toAgent);
  return { agents, canCreate: q.data?.canCreate ?? false, isAdmin: q.data?.isAdmin ?? false, isLoading: q.isLoading, loaded: !!q.data };
};

export const useSaveAgent = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: AgentInput }) => (id ? updateData(`/tools/agents/${id}`, body) : postData("/tools/agents", body)),
    onSuccess: () => qc.invalidateQueries({ queryKey: AGENTS_KEY }),
  });
};

/* ---- the knowledge base of one agent: Q&A, uploaded sheets and web pages (Agent Creators only) ---- */
export type KnowledgeKind = "qa" | "table" | "link";
export type ColumnRole = "use" | "key" | "title" | "skip" | "has" | "missing" | "suggest" | "why" | "code" | "name";
export interface KnowledgeSource {
  id: string; kind: KnowledgeKind; name: string; status: "draft" | "approved"; fileName: string; clientData: boolean; purpose: "knowledge" | "pairs" | "names";
  columns: { name: string; role: string }[]; rowCount: number; qaCount: number; textChars: number; itemCount: number;
  url: string; fetchedAt: string | null; changedSinceApproved: boolean; flags: { where: string; phrase: string }[];
  approvedBy: string; approvedAt: string | null; createdByName: string; updatedAt: string; createdAt: string;
  preview: { columns?: { name: string; role: string }[]; rows?: string[][]; qa?: { question: string; answer: string; sources: string }[]; text?: string };
}
export interface KnowledgeFull extends KnowledgeSource { columns: { name: string; role: string }[]; rows: string[][]; qa: QaRow[]; text: string }
export interface KnowledgeData {
  agent: { id: string; name: string; sensitive: boolean };
  allowedHosts: string[];
  limits: { rows: number; columns: number; qa: number };
  sources: KnowledgeSource[];
}
export interface QaRow { question: string; answer: string; sources?: string }
export type KnowledgeBody =
  | { kind: "qa"; name: string; qa: QaRow[] }
  | { kind: "table"; name: string; fileName?: string; clientData?: boolean; purpose?: "knowledge" | "pairs" | "names"; headers: string[]; rows: string[][]; mapping: Record<string, ColumnRole> }
  | { kind: "link"; name: string; url: string };

const knowledgeKey = (slug: string) => ["tools", "agents", "knowledge", slug];
export const useKnowledgeQuery = (slug: string | null) =>
  useQuery<KnowledgeData>({ queryKey: knowledgeKey(slug ?? ""), queryFn: () => fetchData<KnowledgeData>(`/tools/agents/${slug}/knowledge`), enabled: !!slug, retry: false });
export const useKnowledgeOneQuery = (slug: string, id: string | null) =>
  useQuery<KnowledgeFull>({ queryKey: [...knowledgeKey(slug), id], queryFn: () => fetchData<KnowledgeFull>(`/tools/agents/${slug}/knowledge/${id}`), enabled: !!id, retry: false, staleTime: 0 });
export const useAddKnowledge = (slug: string) => {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (body: KnowledgeBody) => postData(`/tools/agents/${slug}/knowledge`, body), onSuccess: () => qc.invalidateQueries({ queryKey: knowledgeKey(slug) }) });
};
export const useUpdateKnowledge = (slug: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: { name?: string; status?: "draft" | "approved"; qa?: QaRow[]; rows?: string[][]; text?: string } }) => updateData(`/tools/agents/${slug}/knowledge/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: knowledgeKey(slug) }); qc.invalidateQueries({ queryKey: CHANGES_KEY }); },
  });
};
export const useRefreshKnowledge = (slug: string) => {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => postData<{ changed: boolean }>(`/tools/agents/${slug}/knowledge/${id}/refresh`, {}), onSuccess: () => qc.invalidateQueries({ queryKey: knowledgeKey(slug) }) });
};
export const useDeleteKnowledge = (slug: string) => {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => deleteData(`/tools/agents/${slug}/knowledge/${id}`), onSuccess: () => { qc.invalidateQueries({ queryKey: knowledgeKey(slug) }); qc.invalidateQueries({ queryKey: CHANGES_KEY }); } });
};

/* ---- "Which agent should I ask?": describe the need, get the best one to three agents back ---- */
export interface AgentSuggestion { id: string; name: string; role: string; colorId: string; fit: string; reason: string; matched: string[]; available: boolean; note: string; readsClientData: boolean }
export interface AgentSuggestReply { ok: boolean; blocked?: boolean; none?: boolean; message?: string; picks?: AgentSuggestion[] }
export const useSuggestAgent = () =>
  useMutation({ mutationFn: (need: string) => postData<AgentSuggestReply>("/tools/agents/suggest", { need }) });
