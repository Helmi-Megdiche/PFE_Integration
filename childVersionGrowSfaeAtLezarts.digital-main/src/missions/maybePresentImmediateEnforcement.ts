import { AppState } from 'react-native';
import { isLauncherPackage } from '../utils/appCapturePolicy';
import { APP_OWN_PACKAGE } from '../utils/appSwitchCapture';
import { resolveForegroundApp } from '../native/ForegroundApp';
import { hasOverlayPermission } from '../native/overlayPermission';
import { scLog } from '../utils/screenCaptureLogger';
import {
  LOCAL_RISK_BLOCK_MISSION_ID,
  buildLocalRiskBlockMission,
  presentMissionFromCapture,
  type PresentMissionParams,
} from './presentMissionFromCapture';
import { loadLastEnforcementMission } from './lastEnforcementMission';
import { isMissionEngaged } from './activeMissionEngagement';
import { markLocalEnforcementShown } from './localEnforcementTracker';
import { isMissionCapturePaused } from '../utils/missionCaptureSession';

const IMMEDIATE_ENFORCEMENT_MIN_SCORE = 70;
const IMMEDIATE_DEBOUNCE_MS = 45_000;

let lastImmediatePackage: string | null = null;
let lastImmediateAt = 0;

export interface ImmediateEnforcementContext {
  attributionPackage: string;
  combinedRiskScore: number;
  finalRiskFlag: boolean;
}

function shouldShowImmediateForPackage(
  attributionPackage: string,
  skipDebounce = false,
): boolean {
  const now = Date.now();
  if (
    !skipDebounce &&
    lastImmediatePackage === attributionPackage &&
    now - lastImmediateAt < IMMEDIATE_DEBOUNCE_MS
  ) {
    return false;
  }
  lastImmediatePackage = attributionPackage;
  lastImmediateAt = now;
  return true;
}

function isBackgroundAppState(): boolean {
  return AppState.currentState !== 'active';
}

/** True when the child is still on (or backgrounded over) the risky third-party app. */
async function isStillOnRiskyApp(attributionPackage: string): Promise<boolean> {
  if (isLauncherPackage(attributionPackage) || attributionPackage === APP_OWN_PACKAGE) {
    return false;
  }
  if (isBackgroundAppState()) {
    return true;
  }
  try {
    const fg = await resolveForegroundApp();
    return fg.packageName === attributionPackage;
  } catch {
    return isBackgroundAppState();
  }
}

/**
 * Show a cached real mission as an overlay over the risky app. Used when the cache
 * becomes ready after a local Screen Break, or when POST /screen-events completes
 * while the child is still on the risky app.
 */
export async function maybePresentCachedEnforcementOverlay(
  attributionPackage: string,
  options?: { skipDebounce?: boolean; cached?: PresentMissionParams | null },
): Promise<boolean> {
  if (isLauncherPackage(attributionPackage) || attributionPackage === APP_OWN_PACKAGE) {
    return false;
  }
  if (!(await hasOverlayPermission())) {
    return false;
  }
  if (isMissionCapturePaused()) {
    return false;
  }
  if (isMissionEngaged()) {
    return false;
  }
  if (!(await isStillOnRiskyApp(attributionPackage))) {
    return false;
  }
  if (!shouldShowImmediateForPackage(attributionPackage, options?.skipDebounce ?? false)) {
    scLog('Cached enforcement overlay skipped — debounce', { attributionPackage });
    return false;
  }

  const cached =
    options?.cached ??
    (await loadLastEnforcementMission());
  if (!cached?.missionId || cached.missionId === LOCAL_RISK_BLOCK_MISSION_ID) {
    return false;
  }

  scLog('Enforcement overlay — cached mission over risky app', {
    attributionPackage,
    missionId: cached.missionId,
    title: cached.title,
  });
  await presentMissionFromCapture(cached, {
    skipNotification: true,
    forceImmediate: true,
  });
  return true;
}

/**
 * Instant local block on Chrome/Messenger — no API calls (those are too slow in background).
 * Replaced by the real mission when POST /api/screen-events completes.
 */
export async function maybePresentImmediateEnforcement(
  context: ImmediateEnforcementContext,
): Promise<void> {
  const { attributionPackage, combinedRiskScore, finalRiskFlag } = context;

  if (!finalRiskFlag || combinedRiskScore < IMMEDIATE_ENFORCEMENT_MIN_SCORE) {
    return;
  }
  if (!isBackgroundAppState()) {
    return;
  }
  if (isLauncherPackage(attributionPackage)) {
    return;
  }
  if (!(await hasOverlayPermission())) {
    scLog('Immediate enforcement skipped — overlay permission missing');
    return;
  }
  if (!shouldShowImmediateForPackage(attributionPackage)) {
    scLog('Immediate enforcement skipped — debounce', { attributionPackage });
    return;
  }
  if (isMissionCapturePaused()) {
    scLog('Immediate enforcement skipped — mission overlay already active');
    return;
  }
  if (isMissionEngaged()) {
    scLog('Immediate enforcement skipped — mission already in progress');
    return;
  }
  if (!isBackgroundAppState()) {
    scLog('Immediate enforcement skipped — app returned to foreground');
    return;
  }

  markLocalEnforcementShown(attributionPackage);

  // Prefer a real, interest-based mission if one is already cached locally.
  // The cache is a plain AsyncStorage read (safe while JS is frozen in the
  // background); a network fetch here would hang. When nothing is cached yet we
  // fall back to the generic "Screen Break" block so the child is still blocked.
  const cached = await loadLastEnforcementMission();
  const generatedMission =
    cached?.missionId && cached.missionId !== LOCAL_RISK_BLOCK_MISSION_ID ? cached : null;

  if (generatedMission) {
    scLog('Immediate enforcement overlay — generated mission over risky app', {
      attributionPackage,
      combinedRiskScore,
      missionId: generatedMission.missionId,
      title: generatedMission.title,
    });
    await presentMissionFromCapture(generatedMission, {
      skipNotification: true,
      forceImmediate: true,
    });
    return;
  }

  scLog('Immediate enforcement overlay — local block over risky app', {
    attributionPackage,
    combinedRiskScore,
  });

  await presentMissionFromCapture(buildLocalRiskBlockMission(), {
    skipNotification: true,
    forceImmediate: true,
    localOnly: true,
  });
}
