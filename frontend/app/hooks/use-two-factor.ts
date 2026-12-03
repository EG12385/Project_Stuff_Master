import { fetchData, postData } from "@/lib/fetch-util";
import type { User } from "@/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export interface TwoFactorStatus {
  enabled: boolean;
  enabledAt: string | null;
  recoveryLeft: number;
  required: boolean;
  policy: "off" | "admins" | "all" | string;
}

export const useTwoFactorStatus = () =>
  useQuery({ queryKey: ["two-factor"], queryFn: () => fetchData<TwoFactorStatus>("/auth/2fa/status") });

const useRefresh = () => {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["two-factor"] });
};

export const useTwoFactorSetup = () =>
  useMutation({ mutationFn: () => postData<{ secret: string; uri: string; qr: string }>("/auth/2fa/setup", {}) });

export const useTwoFactorEnable = () => {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (code: string) => postData<{ enabled: boolean; recoveryCodes: string[] }>("/auth/2fa/enable", { code }),
    onSuccess: refresh,
  });
};

export const useTwoFactorDisable = () => {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (d: { code: string; password: string }) => postData<{ enabled: boolean }>("/auth/2fa/disable", d),
    onSuccess: refresh,
  });
};

export const useTwoFactorRecovery = () => {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (code: string) => postData<{ recoveryCodes: string[] }>("/auth/2fa/recovery-codes", { code }),
    onSuccess: refresh,
  });
};

// Second step of signing in: the code from the authenticator app (or a recovery code).
export const useTwoFactorVerify = () =>
  useMutation({
    mutationFn: (d: { challengeToken: string; code: string }) =>
      postData<{ token: string; user: User; usedRecoveryCode?: boolean; recoveryLeft?: number }>("/auth/2fa/verify", d),
  });

// Super Admin: switch 2FA off for someone who lost their phone and recovery codes.
export const useTwoFactorReset = () =>
  useMutation({ mutationFn: (userId: string) => postData<{ enabled: boolean }>(`/users/${userId}/2fa-reset`, {}) });
