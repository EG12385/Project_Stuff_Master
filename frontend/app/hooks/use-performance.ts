import { deleteData, fetchData, postData, updateData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PackAccount, PackHighlight, PackMonth, PackReport, PackSof } from "@/lib/performance-import";
import type { VettingStage } from "@/hooks/use-vetting";

export interface DivisionTotals { clients: number; active: number; new: number; inVetting: number; ready: number }
export interface DivisionMeta { key: string; name: string; kind: "sales" | "brief"; branch: string; description: string; totals?: DivisionTotals; pack?: boolean; /** the reps named for this division, used to read the workbook */ packReps?: string[] }

// One row in a sales rep's client list: either an onboarded client or a customer on its way through vetting.
export type ClientRow =
  | { kind: "onboarding"; id: string; name: string; type: string; status: "New" | "Active" | "Suspended" | "Inactive"; accountId: string }
  | { kind: "billing"; id: string; name: string; type: string; status: "Active" | "Stopped"; partner: string; lastOrder: string; stoppedDate: string; services: string[] }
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
  /** the monthly pack: whether this person may view it, and whether they may import it */
  pack?: { canView: boolean; canEdit: boolean } | null;
  /** monthly targets set in SLiM, per rep (only for people who may view the pack) */
  targets?: Record<string, { newMrc: number; nrcGp: number }>;
  /** the cartoon picture each rep has chosen (others get one automatically) */
  avatars?: Record<string, string>;
  photos?: Record<string, string>;
}

// New clients on their way in (the Onboarding pipeline on the landing page).
export interface PipelineItem {
  id: string; name: string; status: "draft" | "in_vetting" | "more_info" | "approved"; stage: VettingStage;
  salesRepName: string; division: string; updatedAt: string; outstanding: string[];
}
export interface Pipeline {
  scope: "all" | "own"; canAddToOnboarding: boolean; items: PipelineItem[];
  totals: { draft: number; inVetting: number; moreInfo: number; approved: number };
}
export const usePipeline = () => useQuery<Pipeline>({ queryKey: ["performance", "pipeline"], queryFn: () => fetchData("/performance/pipeline") });

export const useDivisions =() => useQuery<{ divisions: DivisionMeta[] }>({ queryKey: ["performance", "divisions"], queryFn: () => fetchData("/performance/divisions") });
export const useDivision = (key: string) => useQuery<DivisionDetail>({ queryKey: ["performance", "division", key], queryFn: () => fetchData(`/performance/divisions/${key}`), enabled: !!key, retry: false });

/* ---- the monthly performance pack (imported Excel workbook) ---- */
export interface PackPeriod { id: string; period: string; importedAt: string; importedByName: string; sourceFile: string }
export interface PackList { canView: boolean; canEdit: boolean; periods: PackPeriod[] }
export interface PackData { id: string; period: string; importedAt: string; importedByName: string; sourceFile: string; report: PackReport }

const packKey = (division: string) => ["performance", "pack", division];

export const usePackList = (division: string, enabled = true) =>
  useQuery<PackList>({ queryKey: [...packKey(division), "list"], queryFn: () => fetchData(`/performance/divisions/${division}/reports`), enabled: enabled && !!division });

// id = a report id, or "latest"
export const usePack = (division: string, id: string, enabled = true) =>
  useQuery<PackData>({ queryKey: [...packKey(division), "one", id], queryFn: () => fetchData(`/performance/divisions/${division}/reports/${id}`), enabled: enabled && !!division && !!id, retry: false });

export const useSavePack = (division: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { report: PackReport; sourceFile: string }) => postData<{ id: string; period: string; replaced: boolean }>(`/performance/divisions/${division}/reports`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: packKey(division) });
      qc.invalidateQueries({ queryKey: ["performance", "division", division] });
      qc.invalidateQueries({ queryKey: ["performance", "divisions"] });
    },
  });
};

export const useDeletePack = (division: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteData(`/performance/divisions/${division}/reports/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: packKey(division) });
      qc.invalidateQueries({ queryKey: ["performance", "division", division] });
    },
  });
};

/* ---- a sales rep's own page ---- */
export interface RepTarget { newMrc: number; nrcGp: number; source: "setting" | "pack" | "none"; updatedByName?: string; updatedAt?: string }
export interface RepPage {
  division: DivisionMeta;
  rep: RepSummary;
  isSelf: boolean;
  canEditTarget: boolean;
  avatar: string | null;
  photo: string | null;
  canChangePhoto: boolean;
  pack: { period: string; importedAt: string } | null;
  months: PackMonth[];
  target: RepTarget;
  account: PackAccount | null;
  highlight: PackHighlight | null;
  sofs: PackSof[];
  sofTotal: number;
}

export const useRep = (division: string, rep: string) =>
  useQuery<RepPage>({ queryKey: ["performance", "rep", division, rep], queryFn: () => fetchData(`/performance/divisions/${division}/reps/${encodeURIComponent(rep)}`), enabled: !!division && !!rep, retry: false });

export const useSaveTarget = (division: string, rep: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { newMrc: number; nrcGp: number }) => updateData(`/performance/divisions/${division}/reps/${encodeURIComponent(rep)}/target`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["performance", "rep", division, rep] });
      qc.invalidateQueries({ queryKey: ["performance", "division", division] });
    },
  });
};

// Upload (a small data URL) or remove (null) the rep's real profile picture.
export const useSavePhoto = (division: string, rep: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (photo: string | null) => updateData(`/performance/divisions/${division}/reps/${encodeURIComponent(rep)}/photo`, { photo }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["performance", "rep", division, rep] });
      qc.invalidateQueries({ queryKey: ["performance", "division", division] });
      qc.invalidateQueries({ queryKey: ["users"] });
    },
  });
};

export const useSaveAvatar = (division: string, rep: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (avatar: string) => updateData(`/performance/divisions/${division}/reps/${encodeURIComponent(rep)}/avatar`, { avatar }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["performance", "rep", division, rep] });
      qc.invalidateQueries({ queryKey: ["performance", "division", division] });
    },
  });
};
