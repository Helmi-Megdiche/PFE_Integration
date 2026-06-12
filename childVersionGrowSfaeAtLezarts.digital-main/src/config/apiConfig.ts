import { Platform } from 'react-native';
import DeviceInfo from 'react-native-device-info';

/** PC LAN IP — update if your network changes (ipconfig on Windows). */
export const DEV_LAN_HOST = '10.184.65.181';

const PFE_PORT = 3000;
const GROWSAFE_PORT = 5008;

function resolveHost(): string {
  if (Platform.OS === 'android' && DeviceInfo.isEmulatorSync()) {
    return '10.0.2.2';
  }
  return DEV_LAN_HOST;
}

/** GrowSafe backend (auth, tasks, gifts) — mirrors app/api/apiConfig.ts. */
export const GROWSAFE_API = `http://${resolveHost()}:${GROWSAFE_PORT}`;

/** PFE AI backend + bridge. */
export const PFE_API = `http://${resolveHost()}:${PFE_PORT}`;

/** Base URL for PFE apiClient (screen-events, missions, scores). */
export function getApiBaseUrl(): string {
  if (!__DEV__) {
    return 'https://your-production-pfe-api.example.com';
  }
  return PFE_API;
}

if (__DEV__) {
  console.log('[API] GROWSAFE_API =', GROWSAFE_API);
  console.log('[API] PFE_API =', PFE_API);
}
