import { fetchData, postData, updateData, deleteData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export type OnboardingStatus = "New" | "Active" | "Suspended" | "Inactive";
export type SignedDoc = "Pending" | "Yes" | "No";

// The v1 "Additional Information" / Commission Schedule panel (admin-editable).
export interface Commission {
  gpAmount?: number;
  tier?: string;
  mrc1?: string;
  mrc2?: string;
  eq1?: string;
  eq2?: string;
  eq3?: string;
  fttb?: string;
  ftth?: string;
  oocf?: string;
  fixedMonthly?: string;
}

export interface Rebate { percent?: number | null; none?: boolean; notes?: string }
export interface Billing { standard?: boolean; arrangements?: string }
export type SetupSection = "commission" | "rebate" | "billing";
export type SetupStamp = { byName?: string; at?: string };

export interface Onboarding {
  _id: string;
  name: string;
  accountId?: string;
  type?: string;
  activeDate?: string;
  salesRep?: string;
  branch?: string;
  monthTab?: string;
  status: OnboardingStatus;
  mra: SignedDoc;
  nrc: SignedDoc;
  nda: SignedDoc;
  sla?: string;
  totalValue?: number;
  numClients?: number;
  notes?: string;
  commission?: Commission;
  contact?: { cell?: string; email?: string };
  rebate?: Rebate;
  billing?: Billing;
  /** who confirmed each section, and when */
  setup?: Partial<Record<SetupSection, SetupStamp>>;
  vettingCaseId?: string;
  /** how many files are in the client's Documents folder (the files themselves are never in the list) */
  documentCount?: number;
  createdAt: string;
}

export const SETUP_SECTIONS: SetupSection[] = ["commission", "rebate", "billing"];
export const setupDone = (o?: Pick<Onboarding, "setup"> | null) => SETUP_SECTIONS.filter((s) => o?.setup?.[s]?.at).length;

export interface OnboardingInput {
  name?: string;
  accountId?: string;
  type?: string;
  activeDate?: string;
  salesRep?: string;
  branch?: string;
  monthTab?: string;
  status?: OnboardingStatus;
  mra?: SignedDoc;
  nrc?: SignedDoc;
  nda?: SignedDoc;
  sla?: string;
  totalValue?: number;
  numClients?: number;
  notes?: string;
  commission?: Commission;
  contact?: { cell?: string; email?: string };
  rebate?: Rebate;
  billing?: Billing;
}

export interface OnboardingActivity {
  _id: string;
  user?: { _id: string; name: string } | null;
  action: string;
  details?: {
    action?: string;
    subject?: string;
    branch?: string;
    description?: string;
  };
  createdAt: string;
}

export const useOnboardingsQuery = () =>
  useQuery<{ onboardings: Onboarding[]; permissions: { canManage: boolean; canAdd?: boolean; canOpenDocuments?: boolean } }>({
    queryKey: ["onboardings"],
    queryFn: () => fetchData("/onboardings"),
  });

export const useOnboardingActivityQuery = () =>
  useQuery<{ activities: OnboardingActivity[] }>({
    queryKey: ["onboardings", "activity"],
    queryFn: () => fetchData("/onboardings/activity"),
  });

export const useCreateOnboarding = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: OnboardingInput) => postData("/onboardings", data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["onboardings"] }),
  });
};

export const useUpdateOnboarding = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: OnboardingInput }) =>
      updateData(`/onboardings/${id}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["onboardings"] }),
  });
};

// Confirms (or reopens) the commission, rebate or billing section. The current form is saved first so what is confirmed is what is on screen.
export const useConfirmSection = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, section, confirmed = true, data }: { id: string; section: SetupSection; confirmed?: boolean; data?: OnboardingInput }) => {
      if (data) await updateData(`/onboardings/${id}`, data);
      return postData(`/onboardings/${id}/confirm`, { section, confirmed });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["onboardings"] }); qc.invalidateQueries({ queryKey: ["vetting"] }); },
  });
};

export const useDeleteOnboarding = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteData(`/onboardings/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["onboardings"] }),
  });
};
