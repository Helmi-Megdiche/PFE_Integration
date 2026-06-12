import axios from "axios";
import Constants from "expo-constants";
import { Platform } from "react-native";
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
  if (__DEV__) {
    console.log("[API] request:", config.method?.toUpperCase(), config.baseURL, config.url);
  }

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
  (response) => response,
  (error) => {
    if (
      __DEV__ &&
      !isExpectedNotFound(error?.config?.url, error?.response?.status)
    ) {
      console.error(
        "[API] error:",
        error?.config?.baseURL,
        error?.config?.url,
        error?.message,
        error?.response?.status,
        error?.response?.data,
      );
    }
    return Promise.reject(error);
  },
);

export default axiosInstance;
