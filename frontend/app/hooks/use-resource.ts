import { fetchData, postData, deleteData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export type ResourceType = "Document" | "Image" | "Video" | "Link" | "Other";

export interface Resource {
  _id: string;
  project: string;
  title: string;
  description?: string;
  type: ResourceType;
  url?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  uploadedBy?: { _id: string; name: string } | null;
  createdAt: string;
}

export interface ResourceInput {
  title?: string;
  description?: string;
  type?: ResourceType;
  url?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  fileData?: string; // base64 payload for device uploads
}

// Fetch an uploaded file's bytes (base64) on demand — used to download/preview.
export const fetchResourceFile = (resourceId: string) =>
  fetchData<{ fileName: string; fileType: string; fileData: string }>(
    `/resources/${resourceId}/file`
  );

export const useResourcesQuery = (projectId: string) =>
  useQuery<{ resources: Resource[]; permissions: { canManage: boolean } }>({
    queryKey: ["resources", projectId],
    enabled: Boolean(projectId),
    queryFn: () => fetchData(`/resources/${projectId}`),
  });

export const useCreateResource = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: ResourceInput) => postData(`/resources/${projectId}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["resources", projectId] }),
  });
};

export const useDeleteResource = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (resourceId: string) => deleteData(`/resources/${resourceId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["resources", projectId] }),
  });
};
