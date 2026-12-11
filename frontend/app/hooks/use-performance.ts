import { deleteData, fetchData, postData, updateData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PackAccount, PackHighlight, PackMonth, PackReport, PackSof } from "@/lib/performance-import";
import type { VettingStage } from "@/hooks/use-vetting";

// New clients on their way in, division-wide: the same people the Onboarding section lists as Draft, Vetting in progress,
// Needs information and Approved (not yet in Onboarding). Everyone sees the same number, whatever they may open.
export interface NewClients { total: number; draft: number; vetting: number; info: number; approved: number }
export const newClientsSplit = (n: NewClients) =>
  [[n.draft, "draft", "drafts"], [n.vetting, "in vetting", "in vetting"], [n.info, "need info", "need info"], [n.approved, "approved", "approved"]]
    .filter(([c]) => (c as number) > 0).map(([c, one, many]) => `${c} ${c === 1 ? one : many}`).join(" · ");

export interface DivisionTotals { clients: number; active: number; new: number; inVetting: number; ready: number; newClients: NewClients }
export interface DivisionMeta { key: string; name: string; kind: "sales" | "brief"; branch: string; description: string; /** false = this person may not open the division (their profile does not include it) */ canOpen?: boolean; totals?: DivisionTotals; /** headline counts for a division without client totals (Operations) */ headline?: { label: string; value: number; highlight?: boolean }[] | null; pack?: boolean; /** the reps named for this division, used to read the workbook */ packReps?: string[]; /** the sales reps named for a sales division (the choices when transferring a client) */ repNames?: string[] }

// One row in a sales rep's client list: either an onboarded client or a customer on its way through vetting.
export type ClientRow =
  | { kind: "onboarding"; id: string; name: string; type: string; status: "New" | "Active" | "Suspended" | "Inactive"; accountId: string }
  | { kind: "billing"; id: string; name: string; type: string; status: "Active" | "Stopped"; partner: string; lastOrder: string; stoppedDate: string; services: string[] }
  | { kind: "vetting"; id: string; name: string; type: string; stage: VettingStage; outcome: "approved" | "declined" | ""; status: string; /** set on a rep's own page only */ canCancel?: boolean; canTransfer?: boolean };

export interface RepSummary {
  name: string;
  total: number;
  counts: { active: number; new: number; inactive: number; inVetting: number; ready: number; notSubmitted: number; /** division-wide, not limited by what the viewer may open */ newClients: number };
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

// The Onboarding section on a division page: every new client of the division and where it is. Read-only.
export type OnboardingStage = "draft" | "vetting" | "info" | "approved" | "onboarding" | "active";
export interface OnboardingItem {
  key: string; kind: "vetting" | "onboarding"; name: string; stage: OnboardingStage; salesRepName: string; updatedAt: string;
  outstanding: string[];
  /** the sales rep's page, when the viewer may open it (the rep, their manager, admins): that is where a client is worked on */
  repLink: string | null;
}
export interface DivisionOnboarding { items: OnboardingItem[]; totals: Record<OnboardingStage, number>; activeDays: number }
export const useDivisionOnboarding = (division: string) =>
  useQuery<DivisionOnboarding>({ queryKey: ["performance", "onboarding", division], queryFn: () => fetchData(`/performance/divisions/${division}/onboarding`), enabled: !!division, retry: false });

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
      qc.invalidateQueries({ queryKey: ["performance", "commercial"] }); // the live Commercial pages show the new target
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
  pack: { period: string; importedAt: string } | null;
  months: PackMonth[];
  target: RepTarget;
  account: PackAccount | null;
  highlight: PackHighlight | null;
  sofs: PackSof[];
  sofTotal: number;
  /** the SOF list is live from billing (not the Excel pack) */
  sofsLive?: boolean;
}

export const useRep = (division: string, rep: string) =>
  useQuery<RepPage>({ queryKey: ["performance", "rep", division, rep], queryFn: () => fetchData(`/performance/divisions/${division}/reps/${encodeURIComponent(rep)}`), enabled: !!division && !!rep, retry: false });

// A quarterly new MRC target of a Commercial division (rep empty) or of one rep; newMrc null goes back to the monthly target x 3.
export const useSaveQuarterTarget = (division: string, rep = "") => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { fy: number; quarter: number; newMrc: number | null }) => updateData(`/performance/commercial/${division}/quarter-target`, { ...body, ...(rep ? { rep } : {}) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["performance", "commercial"] }),
  });
};

export const useSaveTarget = (division: string, rep: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { newMrc: number; nrcGp?: number }) => updateData(`/performance/divisions/${division}/reps/${encodeURIComponent(rep)}/target`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["performance", "rep", division, rep] });
      qc.invalidateQueries({ queryKey: ["performance", "division", division] });
    },
  });
};

// The signed-in person's own character picture (chosen on the Profile page).
export const useMyAvatar = (enabled = true) => useQuery<{ avatar: string | null }>({ queryKey: ["performance", "my-avatar"], queryFn: () => fetchData("/performance/me/avatar"), enabled });

export const useSaveMyAvatar = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (avatar: string) => updateData("/performance/me/avatar", { avatar }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["performance"] }),
  });
};
