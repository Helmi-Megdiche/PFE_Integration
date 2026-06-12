import axiosInstance from "@/lib/config";
import { getUserId } from "@/lib/TokenManager";

export type AccessReason =
  | "FREE_TRIAL_ACTIVE"
  | "SUBSCRIPTION_ACTIVE"
  | "ACCESS_EXPIRED"
  | "PARENT_NOT_FOUND"
  | "NO_USER_ID"
  | "SERVER_ERROR";

export type AccessStatusType = {
  hasAccess: boolean;
  reason: AccessReason;
  parent?: any;
  trial?: {
    trialDays: number;
    trialStartAt: string;
    trialEndsAt: string;
    trialRemainingDays: number;
    isTrialActive: boolean;
  };
  subscription?: any;
  message?: string;
};

export const getParentAccessStatusApi = async (
  parentId: string | number,
): Promise<AccessStatusType> => {
  const res = await axiosInstance.get(`/parents/${parentId}/access-status`);
  return res.data;
};

export const getCurrentParentAccessStatus =
  async (): Promise<AccessStatusType> => {
    const userId = await getUserId();

    if (!userId) {
      return {
        hasAccess: false,
        reason: "NO_USER_ID",
        message: "User ID introuvable",
      };
    }

    return await getParentAccessStatusApi(userId);
  };
