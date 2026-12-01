import { fetchData, postData, updateData, deleteData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export type OnboardingStatus = "New" | "Active" | "Suspended" | "Inactive" | "Vetting" | "Declined";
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
  createdAt: string;
}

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
  useQuery<{ onboardings: Onboarding[]; permissions: { canManage: boolean } }>({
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

export const useDeleteOnboarding = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteData(`/onboardings/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["onboardings"] }),
  });
};
