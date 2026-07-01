import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, Platform } from 'react-native';
import { navigateToMissionScreen } from '../navigation/navigationRef';
import { showMissionOverlay, isOverlayMissionAvailable } from '../native/OverlayMission';
import {
  hasOverlayPermission,
  requestOverlayPermission,
  showMissionNotification,
} from '../native/overlayPermission';
import { clearStaleNotificationMissionLaunch } from '../missions/missionNotificationLaunch';
import {
  beginMissionCaptureSession,
  forceEndMissionCaptureSession,
} from '../utils/missionCaptureSession';
import { hideMissionOverlay } from '../native/OverlayMission';
import { scLog, scWarn } from '../utils/screenCaptureLogger';
import { markMissionPresented } from '../utils/missionPresentationGuard';

const RESURFACED_BLOCK_PREFIX = 'resurfaced_block_';
const RESURFACED_BLOCK_MS = 2 * 60 * 1000;

async function isResurfacedOverlayBlocked(missionId: string): Promise<boolean> {
  const raw = await AsyncStorage.getItem(`${RESURFACED_BLOCK_PREFIX}${missionId}`);
  const blockUntil = raw ? Number.parseInt(raw, 10) : 0;
  return Number.isFinite(blockUntil) && Date.now() < blockUntil;
}

export interface PresentMissionParams {
  missionId: string;
  title: string;
  description: string;
  points: number;
  missionType: string;
  metadata: Record<string, unknown>;
}

/** Client-side blocking overlay when no pending mission exists yet (API still in flight). */
export const LOCAL_RISK_BLOCK_MISSION_ID = 'local-risk-block';

export function buildLocalRiskBlockMission(): PresentMissionParams {
  return {
    missionId: LOCAL_RISK_BLOCK_MISSION_ID,
    title: 'Screen Break',
    description: 'Risky content was detected. Take a break from this screen.',
    points: 20,
    missionType: 'real_world',
    metadata: { localOnly: true, action: 'digital_detox', minutes: 15 },
  };
}

/** Set when presentation was blocked upstream (debounce); avoids duplicate notifications. */
export type PresentMissionOptions = {
  skipNotification?: boolean;
  /** Backend re-presented an existing pending mission during cooldown. */
  reSurfaced?: boolean;
  /** Bypass startup grace for instant enforcement on risky third-party apps. */
  forceImmediate?: boolean;
  /** Overlay only — no API complete/abandon (used before POST returns). */
  localOnly?: boolean;
};

/**
 * Shows a blocking mission UI after risky capture: overlay (preferred), else notification + in-app screen.
 */
function metadataForOverlay(params: PresentMissionParams): Record<string, unknown> {
  return {
    ...params.metadata,
    overlayTitle: params.title,
    overlayDescription: params.description,
    overlayPoints: params.points,
    ...(params.metadata.localOnly ? { localOnly: true } : {}),
  };
}

export async function presentMissionFromCapture(
  params: PresentMissionParams,
  options?: PresentMissionOptions,
): Promise<void> {
  if (
    options?.reSurfaced &&
    !options.forceImmediate &&
    (await isResurfacedOverlayBlocked(params.missionId))
  ) {
    scLog('Skipping re-surfaced overlay — recent Later dismissal', {
      missionId: params.missionId,
    });
    return;
  }

  const overlayMetadata = metadataForOverlay(params);

  if (Platform.OS !== 'android' || !isOverlayMissionAvailable()) {
    beginMissionCaptureSession();
    navigateToMissionScreen({
      missionId: params.missionId,
      title: params.title,
      description: params.description,
      points: params.points,
      missionType: params.missionType,
      metadata: params.metadata,
    });
    return;
  }

  const canOverlay = await hasOverlayPermission();
  if (!canOverlay) {
    scWarn('Overlay permission not granted — notification + in-app fallback');
    beginMissionCaptureSession();
    await showMissionNotification(params);
    navigateToMissionScreen({
      missionId: params.missionId,
      title: params.title,
      description: params.description,
      points: params.points,
      missionType: params.missionType,
      metadata: params.metadata,
    });
    return;
  }

  try {
    if (!options?.localOnly) {
      await hideMissionOverlay();
      forceEndMissionCaptureSession();
    }
    await showMissionOverlay({ ...params, metadata: overlayMetadata });
    beginMissionCaptureSession();
    markMissionPresented(params.missionId);
    clearStaleNotificationMissionLaunch();
    scLog('Mission overlay shown', {
      missionId: params.missionId,
      immediate: options?.forceImmediate ?? false,
      localOnly: options?.localOnly ?? false,
    });
    if (!options?.skipNotification) {
      void showMissionNotification(params);
    }
  } catch (err) {
    scWarn('showMissionOverlay failed', err);
    beginMissionCaptureSession();
    await showMissionNotification(params);
    navigateToMissionScreen({
      missionId: params.missionId,
      title: params.title,
      description: params.description,
      points: params.points,
      missionType: params.missionType,
      metadata: params.metadata,
    });
  }
}

/** Call when overlay permission is missing but user should enable it for auto-block. */
export function promptEnableOverlayForMissions(): void {
  Alert.alert(
    'Enable display over other apps',
    'Allow this permission so missions appear on top of Instagram and other apps without opening SafeGuard first.',
    [
      { text: 'Later', style: 'cancel' },
      { text: 'Open settings', onPress: () => void requestOverlayPermission() },
    ],
  );
}
