import { fetchData, postData, updateData, deleteData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export interface ExcoEntry {
  _id: string;
  section: string;
  content: string;
  sessionDate?: string;
  archived?: boolean;
  createdBy?: { _id: string; name: string } | null;
  createdAt: string;
}

export interface ExcoDate {
  _id: string;
  label: string;
  date?: string;
  note?: string;
  createdAt: string;
}

export type ExcoDivision =
  | "Support" | "Finance" | "Commercial" | "Operations"
  | "Procurement" | "Connectivity" | "Projects";
export type ExcoTaskStatus = "Open" | "In Progress" | "Done";

export interface ExcoTask {
  _id: string;
  title: string;
  division?: ExcoDivision;
  assignee?: { _id: string; name: string } | null;
  dueDate?: string;
  status: ExcoTaskStatus;
  completedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ExcoTaskInput {
  title?: string;
  division?: string;
  assignee?: string;
  dueDate?: string;
  status?: ExcoTaskStatus;
}

export const useExcoTasksQuery = () =>
  useQuery<{ tasks: ExcoTask[]; permissions: { canManage: boolean } }>({
    queryKey: ["exco", "tasks"],
    queryFn: () => fetchData("/exco/tasks"),
  });

export const useCreateExcoTask = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: ExcoTaskInput) => postData("/exco/tasks", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["exco", "tasks"] });
      qc.invalidateQueries({ queryKey: ["exco", "activity"] });
    },
  });
};

export const useUpdateExcoTask = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ExcoTaskInput }) =>
      updateData(`/exco/tasks/${id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["exco", "tasks"] });
      qc.invalidateQueries({ queryKey: ["exco", "activity"] });
    },
  });
};

export const useDeleteExcoTask = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteData(`/exco/tasks/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["exco", "tasks"] }),
  });
};

export interface ExcoActivity {
  _id: string;
  user?: { _id: string; name: string } | null;
  action: string;
  detail?: string;
  createdAt: string;
}

export const useExcoActivityQuery = () =>
  useQuery<{ activity: ExcoActivity[] }>({
    queryKey: ["exco", "activity"],
    queryFn: () => fetchData("/exco/activity"),
  });

export interface ExcoMessage {
  _id: string;
  sender?: { _id: string; name: string } | null;
  text: string;
  tag?: string;
  createdAt: string;
}

export const useExcoMessagesQuery = () =>
  useQuery<{ messages: ExcoMessage[]; permissions: { canManage: boolean } }>({
    queryKey: ["exco", "chat"],
    queryFn: () => fetchData("/exco/chat"),
    refetchInterval: 8000,
  });

export const useSendExcoMessage = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { text: string; tag?: string }) => postData("/exco/chat", data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["exco", "chat"] }),
  });
};

export const useDeleteExcoMessage = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteData(`/exco/chat/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["exco", "chat"] }),
  });
};

export interface ExcoAssignment {
  _id: string;
  division: string;
  members: { _id: string; name: string }[];
}

export const useExcoQuery = () =>
  useQuery<{
    entries: ExcoEntry[];
    dates: ExcoDate[];
    assignments: ExcoAssignment[];
    permissions: { canManage: boolean };
  }>({
    queryKey: ["exco"],
    queryFn: () => fetchData("/exco"),
  });

export const useSetExcoAssignment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ division, members }: { division: string; members: string[] }) =>
      updateData(`/exco/assignments/${division}`, { members }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["exco"] }),
  });
};

export const useCreateExcoEntry = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { section: string; content: string; sessionDate?: string }) =>
      postData("/exco/entry", data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["exco"] }),
  });
};

export const useArchiveExcoEntry = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => postData(`/exco/entry/${id}/archive`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["exco"] }),
  });
};

export const useCreateExcoDate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { label: string; date?: string; note?: string }) =>
      postData("/exco/dates", data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["exco"] }),
  });
};

export const useUpdateExcoDate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { label?: string; date?: string; note?: string } }) =>
      updateData(`/exco/dates/${id}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["exco"] }),
  });
};

export const useDeleteExcoDate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteData(`/exco/dates/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["exco"] }),
  });
};
