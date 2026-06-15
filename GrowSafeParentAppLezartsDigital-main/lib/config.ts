import axios from "axios";
import Constants from "expo-constants";
import { Platform } from "react-native";
import {
  childProxyDebugHint,
  classifyGrowSafeRoute,
  debugLog,
} from "./debugLog";
import { getToken } from "./TokenManager";

const API_HOST = process.env.EXPO_PUBLIC_API_HOST || "10.184.65.181";
const API_PORT = process.env.EXPO_PUBLIC_API_PORT || "5008";

function resolveApiHost(): string {
  const isAndroidEmulator =
    Platform.OS === "android" &&
    Constants.platform?.android?.isEmulator === true;

  if (isAndroidEmulator) {
    return "10.0.2.2";
  }

  return API_HOST;
}

export const baseURL = `http://${resolveApiHost()}:${API_PORT}/`;

if (__DEV__) {
  console.log("[API] baseURL =", baseURL);
}

const axiosInstance = axios.create({
  baseURL,
  timeout: 30000,
  headers: { "Content-Type": "application/json" },
});

const isPublicEndpoint = (url?: string, method?: string) => {
  if (!url) return false;

  const cleanUrl = url.startsWith("/") ? url : `/${url}`;
  const cleanMethod = method?.toLowerCase();

  if (cleanMethod === "post" && cleanUrl === "/parents/login") {
    return true;
  }

  if (cleanMethod === "post" && cleanUrl === "/parents") {
    return true;
  }

  if (cleanMethod === "post" && cleanUrl.startsWith("/parents/link")) {
    return true;
  }

  return false;
};

axiosInstance.interceptors.request.use(async (config) => {
  const routeKind = classifyGrowSafeRoute(config.url);
  config.metadata = { ...(config.metadata ?? {}), startedAt: Date.now(), routeKind };

  debugLog.api("request", {
    method: config.method?.toUpperCase(),
    url: `${config.baseURL ?? ""}${config.url ?? ""}`,
    routeKind,
    childProxy: routeKind.startsWith("child-proxy"),
  });

  const isPublic = isPublicEndpoint(config.url, config.method);

  if (!isPublic) {
    const token = await getToken();

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }

  return config;
});

const isExpectedNotFound = (url?: string, status?: number) => {
  if (status !== 404 || !url) return false;

  return (
    url.includes("/payments/parent/") &&
    (url.includes("/active-offre") || url.includes("/latest-offre"))
  );
};

axiosInstance.interceptors.response.use(
  (response) => {
    const startedAt = response.config.metadata?.startedAt as number | undefined;
    const routeKind =
      (response.config.metadata?.routeKind as string | undefined) ??
      classifyGrowSafeRoute(response.config.url);
    const ms = startedAt ? Date.now() - startedAt : undefined;

    debugLog.api("response ok", {
      method: response.config.method?.toUpperCase(),
      url: response.config.url,
      status: response.status,
      routeKind,
      ms,
    });

    return response;
  },
  (error) => {
    const startedAt = error?.config?.metadata?.startedAt as number | undefined;
    const routeKind =
      (error?.config?.metadata?.routeKind as string | undefined) ??
      classifyGrowSafeRoute(error?.config?.url);
    const ms = startedAt ? Date.now() - startedAt : undefined;
    const status = error?.response?.status;
    const details = error?.response?.data;
    const hint = childProxyDebugHint(routeKind, status, details);

    if (!isExpectedNotFound(error?.config?.url, status)) {
      debugLog.apiError("request failed", {
        method: error?.config?.method?.toUpperCase(),
        url: `${error?.config?.baseURL ?? ""}${error?.config?.url ?? ""}`,
        status,
        routeKind,
        ms,
        message: error?.message,
        details,
        hint,
      });
    }

    return Promise.reject(error);
  },
);

export default axiosInstance;
