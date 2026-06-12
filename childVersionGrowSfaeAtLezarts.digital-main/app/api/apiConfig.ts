import { Platform } from "react-native";
import DeviceInfo from "react-native-device-info";

/** Your PC LAN IP — change if your network changes. */
const API_HOST = "10.184.65.181";
const API_PORT = "5008";

function resolveApiHost(): string {
  if (Platform.OS === "android" && DeviceInfo.isEmulatorSync()) {
    return "10.0.2.2";
  }
  if (Platform.OS === "android") {
    return API_HOST;
  }
  return "localhost";
}

export const API_BASE_URL = `http://${resolveApiHost()}:${API_PORT}`;

if (__DEV__) {
  console.log("[API] API_BASE_URL =", API_BASE_URL);
}

export const defaultHeaders = {
  "Content-Type": "application/json",
};

export const authHeaders = (token: string) => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${token}`,
});
