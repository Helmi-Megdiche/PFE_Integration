import { Linking, NativeModules, Platform } from 'react-native';

interface OverlayPermissionNativeModule {
  hasOverlayPermission(): Promise<boolean>;
  requestOverlayPermission(): Promise<boolean>;
  showMissionNotification(
    missionId: string,
    title: string,
    description: string,
    points: number,
    missionType: string,
    metadataJson: string,
  ): Promise<boolean>;
  getPendingNotificationMission(): Promise<PendingNotificationMission | null>;
  clearPendingNotificationMission(): Promise<boolean>;
}

export interface PendingNotificationMission {
  missionId: string;
  title: string;
  description: string;
  points: number;
  missionType: string;
  metadataJson: string;
}

function getModule(): OverlayPermissionNativeModule | null {
  if (Platform.OS !== 'android') {
    return null;
  }
  return (NativeModules.OverlayPermission as OverlayPermissionNativeModule | undefined) ?? null;
}

export async function hasOverlayPermission(): Promise<boolean> {
  const mod = getModule();
  if (!mod) {
    return false;
  }
  try {
    return await mod.hasOverlayPermission();
  } catch {
    return false;
  }
}

export async function requestOverlayPermission(): Promise<void> {
  const mod = getModule();
  if (mod) {
    try {
      await mod.requestOverlayPermission();
      return;
    } catch {
      // fall through
    }
  }
  await Linking.openSettings();
}

export async function showMissionNotification(params: {
  missionId: string;
  title: string;
  description: string;
  points: number;
  missionType: string;
  metadata: Record<string, unknown>;
}): Promise<void> {
  const mod = getModule();
  if (!mod) {
    return;
  }
  await mod.showMissionNotification(
    params.missionId,
    params.title,
    params.description,
    params.points,
    params.missionType,
    JSON.stringify(params.metadata ?? {}),
  );
}

export async function consumePendingNotificationMission(): Promise<PendingNotificationMission | null> {
  const mod = getModule();
  if (!mod) {
    return null;
  }
  try {
    return await mod.getPendingNotificationMission();
  } catch {
    return null;
  }
}

export async function clearPendingNotificationMission(): Promise<void> {
  const mod = getModule();
  if (!mod) {
    return;
  }
  try {
    await mod.clearPendingNotificationMission();
  } catch {
    // ignore
  }
}

/**
 * Overlay permission is requested when a mission needs it.
 * Startup Alert dialogs fail on RN 0.84 ("not attached to an Activity").
 */
export async function promptOverlayPermissionIfNeeded(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }
  await hasOverlayPermission();
}
