import { NativeModules, Platform } from 'react-native';
import DeviceInfo from 'react-native-device-info';

const INVALID_IPS = new Set(['', '0.0.0.0', '127.0.0.1', 'localhost', 'unknown', '::1']);

type LoaderNativeModule = {
  ensureChildLocalServers?: () => void;
  getDeviceLanIp?: () => Promise<string>;
};

function isUsableLanIp(value: string | null | undefined): boolean {
  const ip = String(value ?? '').trim().toLowerCase();
  if (!ip || INVALID_IPS.has(ip)) {
    return false;
  }
  return /^(\d{1,3}\.){3}\d{1,3}$/.test(ip);
}

async function getNativeLanIp(): Promise<string | null> {
  if (Platform.OS !== 'android') {
    return null;
  }
  const loader = NativeModules.LoaderModule as LoaderNativeModule | undefined;
  if (!loader?.getDeviceLanIp) {
    return null;
  }
  try {
    const ip = await loader.getDeviceLanIp();
    return isUsableLanIp(ip) ? ip.trim() : null;
  } catch {
    return null;
  }
}

/** Best-effort LAN IPv4 for GrowSafe child registration (Wi-Fi required). */
export async function resolveDeviceLanIp(): Promise<string> {
  const nativeIp = await getNativeLanIp();
  if (nativeIp) {
    return nativeIp;
  }

  try {
    const deviceInfoIp = await DeviceInfo.getIpAddress();
    if (isUsableLanIp(deviceInfoIp)) {
      return deviceInfoIp.trim();
    }
  } catch {
    // fall through
  }

  return '';
}

export function ensureChildLocalServers(): void {
  if (Platform.OS !== 'android') {
    return;
  }
  const loader = NativeModules.LoaderModule as LoaderNativeModule | undefined;
  loader?.ensureChildLocalServers?.();
}

export { isUsableLanIp };
