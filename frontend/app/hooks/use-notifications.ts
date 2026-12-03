import { fetchData, postData } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

// The bell in the top menu: anything addressed to the signed-in person (updates, tasks, reminders, notes).
export interface AppNotification {
  id: string;
  kind: "update" | "task" | "reminder" | "note" | "vetting" | "access";
  title: string;
  body: string;
  link: string;
  fromName: string;
  read: boolean;
  createdAt: string;
}

const KEY = ["notifications"];

export const useNotifications = (enabled = true) =>
  useQuery<{ unread: number; items: AppNotification[] }>({
    queryKey: KEY,
    queryFn: () => fetchData("/notifications"),
    enabled,
    refetchInterval: 60_000, // new items show up within a minute without reloading
    refetchOnWindowFocus: true,
  });

export const useMarkNotificationRead = () => {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => postData(`/notifications/${id}/read`, {}), onSuccess: () => qc.invalidateQueries({ queryKey: KEY }) });
};

export const useMarkAllNotificationsRead = () => {
  const qc = useQueryClient();
  return useMutation({ mutationFn: () => postData("/notifications/read-all", {}), onSuccess: () => qc.invalidateQueries({ queryKey: KEY }) });
};
