import { fetchData, postData, deleteData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export type ChatCategory = "General" | "Task Suggestion" | "Risk Awareness";

export interface ChatMessage {
  _id: string;
  project: string;
  sender?: { _id: string; name: string } | null;
  text: string;
  category: ChatCategory;
  createdAt: string;
}

export const useMessagesQuery = (projectId: string) =>
  useQuery<{ messages: ChatMessage[]; permissions: { canManage: boolean } }>({
    queryKey: ["chat", projectId],
    enabled: Boolean(projectId),
    queryFn: () => fetchData(`/chat/${projectId}`),
    refetchInterval: 8000, // light polling for near-real-time updates
  });

export const useSendMessage = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { text: string; category: ChatCategory }) =>
      postData(`/chat/${projectId}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["chat", projectId] }),
  });
};

export const useDeleteMessage = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (messageId: string) => deleteData(`/chat/${messageId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["chat", projectId] }),
  });
};
