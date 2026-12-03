import { api, fetchData, postData, updateData, patchData, deleteData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export type VettingStatus = "draft" | "in_vetting" | "more_info" | "approved" | "declined" | "cancelled";
export type ReviewState = "pending" | "ok" | "issue";

export interface VettingSubject {
  forename: string; forename2: string; surname: string; idType: "id" | "passport"; idNumber: string; gender: "M" | "F" | "";
  dateOfBirth: string; address1: string; address2: string; address3: string; postalCode: string; cell: string; homeTel: string; email: string;
}
export interface VettingDocument {
  id: string; fileName: string; size: number; mime: string; uploadedByName: string; uploadedAt: string;
  review: { state: ReviewState; note: string; byName: string; at?: string };
}
export interface VettingRequirement {
  kind: string; label: string; required: boolean; template?: string; hint?: string; document: VettingDocument | null;
}
export interface CheckSummary {
  definiteMatch: boolean; fraudAlert: boolean; score: number; riskType: string; judgments: number; collections: number;
  adverseRecords: number; debtReview: boolean; disputes: number; previousEnquiries: number; openAccounts: number;
}
export interface VettingCheck {
  id: string; mode: "example" | "uat" | "live"; scenario: string; enquiryId: string; clientRef: string; requestXml: string;
  summary: CheckSummary; runByName: string; at: string;
}
export type VettingStage = "not_submitted" | "pending" | "in_progress" | "director" | "awaiting_info" | "complete";

export interface VettingCase {
  id: string; customerType: "individual"; status: VettingStatus; stage: VettingStage; division: string; name: string; subject: VettingSubject; branch: string; salesRepName: string;
  submittedAt?: string; createdAt: string; updatedAt: string; isOwner: boolean; isOfficer: boolean; /** Approved and added to Onboarding by the vetting officer: Active. */ onboarded?: boolean; /** the Onboarding record this customer was moved to */ onboardingId?: string; /** the documents were moved to the client's Documents folder in Onboarding; nobody reads them on the request again */ documentsClosed?: { at: string; count: number }; /** officer and admins: how many of commission, rebate and billing are confirmed */ onboardingSetup?: { id: string; confirmed: number; total: number }; /** vetting officer, director or Super Admin: may see the credit check results */ canViewChecks?: boolean;
  docs: { required: number; uploaded: number; approved: number };
  requirements: VettingRequirement[];
  /** Sent for director approval and not yet decided. Everyone sees only that it is waiting, never why. */ directorPending?: boolean;
  /** Against the vetting officer's criteria (credit check viewers only; null = no check run). */ assessment?: { meets: boolean; limited: boolean } | null;
  /** Admins and division managers: only the Internal History and the outcome, none of the customer's details. */ viewerOnly?: boolean;
  /** Process log for everyone who can open the request: no credit result, no internal notes. */ timeline?: { at: string; byName: string; action: string; note: string }[];
  decision: { outcome: "approved" | "declined" | "more_info"; reason: string; byName: string; at: string } | null;
  // Officers only:
  experianMode?: "example" | "uat" | "live"; scenarios?: Record<string, string>;
  checks?: VettingCheck[]; history?: { at: string; byName: string; action: string; note: string }[];
}
export interface VettingListItem {
  id: string; name: string; customerType: string; customerTypeLabel: string; status: VettingStatus; stage: VettingStage; outcome: "approved" | "declined" | "";
  salesRepName: string; branch: string; division: string;
  submittedAt?: string; updatedAt: string; docs: { required: number; uploaded: number; approved: number }; checks: number;
}
export type VettingSubjectInput = Omit<VettingSubject, "gender"> & { gender: "M" | "F"; branch: string; /** admins only: onboard on behalf of this sales rep */ salesRepName?: string };

export const errorMessage = (e: any, fallback = "Something went wrong. Try again.") => e?.response?.data?.message || fallback;
export const fieldErrors = (e: any): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const x of e?.response?.data?.errors ?? []) out[x.field] = x.message;
  return out;
};

const LIST = ["vetting", "cases"];
const COUNT = ["vetting", "count"];
const one = (id: string) => ["vetting", "case", id];

export const useVettingList = () => useQuery<{ isOfficer: boolean; cases: VettingListItem[] }>({ queryKey: LIST, queryFn: () => fetchData("/vetting/cases") });
export const useVettingCase = (id: string) => useQuery<VettingCase>({ queryKey: one(id), queryFn: () => fetchData(`/vetting/cases/${id}`), enabled: !!id, retry: false });

// The numbers behind the badges. Officers: how many requests wait. Refreshed every minute.
export const useVettingCount = (enabled = true) =>
  useQuery<{ isOfficer: boolean; inVetting: number; needsAction: number }>({ queryKey: COUNT, queryFn: () => fetchData("/vetting/count"), enabled, refetchInterval: 60_000, refetchOnWindowFocus: true, retry: false });

const useCaseMutation = <V,>(fn: (v: V) => Promise<VettingCase>, id?: (v: V) => string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (c, v) => {
      qc.setQueryData(one(id ? id(v) : c.id), c);
      qc.invalidateQueries({ queryKey: LIST });
      qc.invalidateQueries({ queryKey: COUNT });
    },
  });
};

// Cancel a request that is still open, or move it to another rep / division. Both refresh the Performance pages too.
const usePerformanceMutation = <V,>(fn: (v: V) => Promise<unknown>) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: LIST });
      qc.invalidateQueries({ queryKey: COUNT });
      qc.invalidateQueries({ queryKey: ["performance"] });
    },
  });
};
export const useCancelCase = () => usePerformanceMutation(({ id, reason }: { id: string; reason?: string }) => postData(`/vetting/cases/${id}/cancel`, reason ? { reason } : {}));
export const useTransferCase = () => usePerformanceMutation(({ id, salesRepName, branch, note }: { id: string; salesRepName: string; branch: string; note?: string }) => postData(`/vetting/cases/${id}/transfer`, { salesRepName, branch, ...(note ? { note } : {}) }));

export const useCreateCase = () => useCaseMutation((body: VettingSubjectInput) => postData<VettingCase>("/vetting/cases", body));
export const useUpdateCase = () => useCaseMutation(({ id, body }: { id: string; body: VettingSubjectInput }) => updateData<VettingCase>(`/vetting/cases/${id}`, body), (v) => v.id);
export const useAddToOnboarding = () => useCaseMutation((id: string) => postData<VettingCase>(`/vetting/cases/${id}/onboard`, {}), (id) => id);
export const useSubmitCase = () => useCaseMutation((id: string) => postData<VettingCase>(`/vetting/cases/${id}/submit`, {}), (id) => id);
export const useRunCheck = () => useCaseMutation(({ id, scenario }: { id: string; scenario?: string }) => postData<VettingCase>(`/vetting/cases/${id}/check`, scenario ? { scenario } : {}), (v) => v.id);
export const useDecide = () => useCaseMutation(({ id, outcome, reason, creditCheckNotRequired, directorName, directorFeedback }: { id: string; outcome: "approved" | "declined" | "more_info" | "director"; reason?: string; creditCheckNotRequired?: boolean; directorName?: string; directorFeedback?: string }) => postData<VettingCase>(`/vetting/cases/${id}/decision`, { outcome, reason, creditCheckNotRequired, directorName, directorFeedback }), (v) => v.id);
export const useReviewDocument = () =>
  useCaseMutation(({ id, docId, state, note }: { id: string; docId: string; state: ReviewState; note?: string }) => patchData<VettingCase>(`/vetting/cases/${id}/documents/${docId}/review`, { state, note }), (v) => v.id);
export const useDeleteDocument = () => useCaseMutation(({ id, docId }: { id: string; docId: string }) => deleteData<VettingCase>(`/vetting/cases/${id}/documents/${docId}`), (v) => v.id);

// The file goes up as the raw body (PDF, JPG or PNG). The server checks what it really is.
export const useUploadDocument = () =>
  useCaseMutation(
    async ({ id, kind, file }: { id: string; kind: string; file: File }) => {
      const r = await api.post<VettingCase>(`/vetting/cases/${id}/documents?kind=${kind}&name=${encodeURIComponent(file.name)}`, file, { headers: { "Content-Type": "application/octet-stream" } });
      return r.data;
    },
    (v) => v.id
  );

/* Opening files: the browser can't attach the sign-in token to a plain link, so fetch the file and open it from memory. */
const openBlob = (blob: Blob, download?: string) => {
  const url = URL.createObjectURL(blob);
  if (download) {
    const a = document.createElement("a"); a.href = url; a.download = download; document.body.appendChild(a); a.click(); a.remove();
  } else window.open(url, "_blank", "noopener");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};
export const openDocument = async (caseId: string, docId: string) => {
  const r = await api.get(`/vetting/cases/${caseId}/documents/${docId}/file`, { responseType: "blob" });
  openBlob(r.data);
};
export const downloadTemplate = async (key: string, fileName: string) => {
  const r = await api.get(`/vetting/templates/${key}`, { responseType: "blob" });
  openBlob(r.data, fileName);
};
