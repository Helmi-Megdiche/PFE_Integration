import { useSession } from "@/context/ctx";
import axiosInstance from "@/lib/config";
import { usePathname, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

type AccessStatusResponse = {
  hasAccess: boolean;
  reason:
    | "FREE_TRIAL_ACTIVE"
    | "SUBSCRIPTION_ACTIVE"
    | "ACCESS_EXPIRED"
    | "PARENT_NOT_FOUND"
    | "SERVER_ERROR"
    | string;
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

let accessCache: {
  parentId: number;
  value: AccessStatusResponse;
  ts: number;
} | null = null;

let inflightPromise: Promise<AccessStatusResponse> | null = null;

const CACHE_TTL_MS = 30_000;
const ACTIVE_REFRESH_THROTTLE_MS = 10_000;

// Clear old cache
export const resetAccessCache = () => {
  accessCache = null;
  inflightPromise = null;
};

// ADDED: fill cache before navigation after login/payment
export const primeAccessCache = (
  parentId: string | number,
  value: AccessStatusResponse,
) => {
  accessCache = {
    parentId: Number(parentId),
    value,
    ts: Date.now(),
  };

  inflightPromise = null;
};

export function useTrialGuard() {
  const { session, isLoading } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  const [accessStatus, setAccessStatus] =
    useState<AccessStatusResponse | null>(null);

  const [loadingAccess, setLoadingAccess] = useState(true);

  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRefreshRef = useRef<number>(0);

  const parentId = session?.parent?.idp || session?.parent?.id;

  const isInSubscriptionPage =
    pathname?.includes("SubscriptionProtected") ||
    pathname?.includes("(subscription)");

  // allow success/onboarding page without subscription check
  const isBypassPage =
    pathname?.includes("/screen/Succes") ||
    pathname?.includes("screen/Succes");

  const redirectToSubscription = useCallback(() => {
    if (!isInSubscriptionPage && !isBypassPage) {
      router.replace("/(subscription)/SubscriptionProtected");
    }
  }, [isInSubscriptionPage, isBypassPage, router]);

  const checkAccess = useCallback(
    async (opts?: { force?: boolean }) => {
      if (isLoading) return;

      if (!parentId) {
        setLoadingAccess(false);
        setAccessStatus(null);
        return;
      }

      if (isBypassPage) {
        setLoadingAccess(false);
        return;
      }

      const now = Date.now();
      const force = !!opts?.force;

      if (!force && now - lastRefreshRef.current < ACTIVE_REFRESH_THROTTLE_MS) {
        setLoadingAccess(false);
        return;
      }

      if (
        !force &&
        accessCache &&
        accessCache.parentId === Number(parentId) &&
        now - accessCache.ts < CACHE_TTL_MS
      ) {
        setAccessStatus(accessCache.value);
        lastRefreshRef.current = now;
        setLoadingAccess(false);

        if (!accessCache.value.hasAccess) {
          redirectToSubscription();
        }

        return;
      }

      if (!force && inflightPromise) {
        try {
          const data = await inflightPromise;

          setAccessStatus(data);
          lastRefreshRef.current = now;

          if (!data.hasAccess) {
            redirectToSubscription();
          }
        } catch (error: any) {
          console.log(
            "Erreur checking access:",
            error?.response?.data || error?.message,
          );
        } finally {
          setLoadingAccess(false);
        }

        return;
      }

      setLoadingAccess(true);

      inflightPromise = (async () => {
        const res = await axiosInstance.get(
          `/parents/${parentId}/access-status`,
        );

        return res.data;
      })();

      try {
        const data = await inflightPromise;

        accessCache = {
          parentId: Number(parentId),
          value: data,
          ts: Date.now(),
        };

        setAccessStatus(data);
        lastRefreshRef.current = now;

        if (!data.hasAccess) {
          redirectToSubscription();
        }
      } catch (error: any) {
        console.log(
          "Erreur checking access:",
          error?.response?.data || error?.message,
        );

        setAccessStatus({
          hasAccess: false,
          reason: "SERVER_ERROR",
          message: "Erreur lors de la vérification d'accès",
        });

        redirectToSubscription();
      } finally {
        inflightPromise = null;
        setLoadingAccess(false);
      }
    },
    [parentId, isLoading, isBypassPage, redirectToSubscription],
  );

  useEffect(() => {
    if (isLoading) return;

    if (!parentId) {
      setLoadingAccess(false);
      return;
    }

    if (isBypassPage) {
      setLoadingAccess(false);
      return;
    }

    checkAccess({ force: true });
  }, [parentId, isLoading, isBypassPage, checkAccess]);

  useEffect(() => {
    if (!parentId || !accessStatus || isBypassPage) return;

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    const trialEnd = accessStatus?.trial?.trialEndsAt
      ? new Date(accessStatus.trial.trialEndsAt).getTime()
      : null;

    const subscriptionEnd = accessStatus?.subscription?.endDate
      ? new Date(accessStatus.subscription.endDate).getTime()
      : null;

    const now = Date.now();

    const futureDates = [trialEnd, subscriptionEnd].filter(
      (date): date is number => !!date && date > now,
    );

    if (futureDates.length === 0) return;

    const nextCheckAt = Math.min(...futureDates);
    const msLeft = nextCheckAt - now;

    timeoutRef.current = setTimeout(() => {
      checkAccess({ force: true });
    }, Math.max(msLeft, 0));

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [parentId, accessStatus, isBypassPage, checkAccess]);

  useEffect(() => {
    if (!parentId || isBypassPage) return;

    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        checkAccess();
      }
    });

    return () => {
      sub.remove();
    };
  }, [parentId, isBypassPage, checkAccess]);

  useEffect(() => {
    if (!parentId || isBypassPage) return;

    checkAccess();
  }, [pathname, parentId, isBypassPage, checkAccess]);

  return {
    loadingAccess,
    accessStatus,
    hasAccess: isBypassPage ? true : accessStatus?.hasAccess === true,
    refreshAccess: () => checkAccess({ force: true }),
  };
}