import { fetchData } from "@/lib/fetch-util";
import { useQuery } from "@tanstack/react-query";
import type { VettingStage } from "@/hooks/use-vetting";

export interface DivisionTotals { clients: number; active: number; new: number; inVetting: number; ready: number }
export interface DivisionMeta { key: string; name: string; kind: "sales" | "brief"; branch: string; description: string; totals?: DivisionTotals }

// One row in a sales rep's client list: either an onboarded client or a customer on its way through vetting.
export type ClientRow =
  | { kind: "onboarding"; id: string; name: string; type: string; status: "New" | "Active" | "Suspended" | "Inactive"; accountId: string }
  | { kind: "vetting"; id: string; name: string; type: string; stage: VettingStage; outcome: "approved" | "declined" | ""; status: string };

export interface RepSummary {
  name: string;
  total: number;
  counts: { active: number; new: number; inactive: number; inVetting: number; ready: number; notSubmitted: number };
  clients: ClientRow[];
}

export interface DivisionDetail {
  division: DivisionMeta;
  totals?: DivisionTotals;
  reps?: RepSummary[];
  /** "all" = this person sees every vetting row (vetting officer or admin); "own" = only the customers they put forward */
  vettingScope?: "all" | "own";
}

export const useDivisions = () => useQuery<{ divisions: DivisionMeta[] }>({ queryKey: ["performance", "divisions"], queryFn: () => fetchData("/performance/divisions") });
export const useDivision = (key: string) => useQuery<DivisionDetail>({ queryKey: ["performance", "division", key], queryFn: () => fetchData(`/performance/divisions/${key}`), enabled: !!key, retry: false });
