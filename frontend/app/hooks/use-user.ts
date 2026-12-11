import { fetchData, updateData, patchData, postData } from "@/lib/fetch-util";
import type {
  ChangePasswordFormData,
  ProfileFormData,
} from "@/routes/user/profile";
import type { User } from "@/types";
import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";

const queryKey: QueryKey = ["user"];

export const useUserProfileQuery = () => {
  return useQuery({
    queryKey,
    queryFn: () => fetchData("/users/profile"),
  });
};

// All users, for PM / Team Lead / Members dropdowns (admin-tier only route).
export const useGetUsersQuery = (options?: { enabled?: boolean }) => {
  return useQuery<User[]>({
    queryKey: ["users"],
    enabled: options?.enabled ?? true,
    queryFn: () => fetchData<User[]>("/users"),
  });
};

export interface MemberSettings {
  name?: string;
  profilePicture?: string;
  role?: string;
  status?: string;
  regions?: string[];
  departments?: string[];
  title?: string;
  modules?: Record<string, boolean>;
  specialPermissions?: Record<string, boolean>;
  authorizedProjects?: string[];
  reportsTo?: string | null;
}

// SuperAdmin: update another user's settings (role, attributes, picture…).
export const useAdminUpdateUser = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: MemberSettings }) =>
      patchData(`/users/${id}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["users"] }),
  });
};

// SuperAdmin: invite a new member. Returns the created user + a set-password link.
export const useInviteUser = () => {
  const qc = useQueryClient();
  return useMutation<{ user: any; inviteLink: string }, any, MemberSettings & { email: string; name: string }>({
    mutationFn: (data) => postData("/users/invite", data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["users"] }),
  });
};

export const useResendInvite = () => {
  const qc = useQueryClient();
  return useMutation<{ inviteLink: string; emailed: boolean }, any, string>({
    mutationFn: (id) => postData(`/users/${id}/resend-invite`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["users"] }),
  });
};

export const useChangePassword = () => {
  return useMutation({
    mutationFn: (data: ChangePasswordFormData) =>
      updateData("/users/change-password", data),
  });
};

export const useUpdateUserProfile = () => {
  return useMutation({
    mutationFn: (data: ProfileFormData) => updateData("/users/profile", data),
  });
};