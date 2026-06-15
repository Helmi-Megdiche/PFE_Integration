import { AppState, type AppStateStatus } from 'react-native';
import { updateEnfantApi } from '../../app/api/enfantApi';
import { ensureChildLocalServers, resolveDeviceLanIp } from '../utils/deviceIp';

let appStateSubscription: { remove: () => void } | null = null;

export async function bootstrapChildDeviceServices(): Promise<string> {
  ensureChildLocalServers();
  return resolveDeviceLanIp();
}

export async function syncChildIpWithBackend(
  idenf: number,
  token: string,
  currentIp?: string,
): Promise<string> {
  ensureChildLocalServers();
  const ip = await resolveDeviceLanIp();
  if (!ip || ip === currentIp) {
    return ip || currentIp || '';
  }

  try {
    await updateEnfantApi(idenf, { ip }, token);
    if (__DEV__) {
      console.log('[device] child IP synced with GrowSafe', { idenf, ip });
    }
  } catch (error) {
    if (__DEV__) {
      console.warn('[device] failed to sync child IP', { idenf, ip, error });
    }
  }

  return ip;
}

export function attachChildIpSync(
  getSession: () => { idenf: number; token: string; ip?: string } | null,
  onIpUpdated: (ip: string) => void,
): void {
  if (appStateSubscription) {
    appStateSubscription.remove();
    appStateSubscription = null;
  }

  const syncIfActive = () => {
    const session = getSession();
    if (!session?.idenf || !session.token) {
      return;
    }
    void syncChildIpWithBackend(session.idenf, session.token, session.ip).then((ip) => {
      if (ip) {
        onIpUpdated(ip);
      }
    });
  };

  appStateSubscription = AppState.addEventListener('change', (state: AppStateStatus) => {
    if (state === 'active') {
      syncIfActive();
    }
  });
}

export function detachChildIpSync(): void {
  if (appStateSubscription) {
    appStateSubscription.remove();
    appStateSubscription = null;
  }
}
