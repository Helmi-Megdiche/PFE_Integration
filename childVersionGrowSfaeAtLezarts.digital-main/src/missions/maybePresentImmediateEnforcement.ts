import { AppState } from 'react-native';
import { isLauncherPackage } from '../utils/appCapturePolicy';
import { hasOverlayPermission } from '../native/overlayPermission';
import { scLog } from '../utils/screenCaptureLogger';
import {
  buildLocalRiskBlockMission,
  presentMissionFromCapture,
} from './presentMissionFromCapture';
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

function shouldShowImmediateForPackage(attributionPackage: string): boolean {
  const now = Date.now();
  if (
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
  if (!isBackgroundAppState()) {
    scLog('Immediate enforcement skipped — app returned to foreground');
    return;
  }

  scLog('Immediate enforcement overlay — local block over risky app', {
    attributionPackage,
    combinedRiskScore,
  });

  markLocalEnforcementShown(attributionPackage);

  await presentMissionFromCapture(buildLocalRiskBlockMission(), {
    skipNotification: true,
    forceImmediate: true,
    localOnly: true,
  });
}
