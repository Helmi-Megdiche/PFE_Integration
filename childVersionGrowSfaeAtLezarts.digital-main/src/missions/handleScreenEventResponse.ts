import { AppState } from 'react-native';
import { isLauncherPackage } from '../utils/appCapturePolicy';
import { APP_OWN_PACKAGE } from '../utils/appSwitchCapture';
import { resolveForegroundApp } from '../native/ForegroundApp';
import { hideMissionOverlay } from '../native/OverlayMission';
import { navigateToMissionScreen } from '../navigation/navigationRef';
import {
  ensureMissionScreenVisible,
  flushPendingMissionNavigation,
} from '../navigation/pendingMissionNavigation';
import { maybePresentCachedEnforcementOverlay } from './maybePresentImmediateEnforcement';
import { presentMissionFromCapture } from './presentMissionFromCapture';
import { getActiveMissionId, isMissionEngaged } from './activeMissionEngagement';
import { saveLastEnforcementMission } from './lastEnforcementMission';
import { wasLocalEnforcementShownRecently } from './localEnforcementTracker';
import type { ScreenEventResponse } from '../services/screenEventsApi';
import { shouldPresentMissionFromCapture } from '../utils/missionPresentationGuard';
import {
  beginMissionCaptureSession,
  isMissionCapturePaused,
} from '../utils/missionCaptureSession';
import { scLog } from '../utils/screenCaptureLogger';

export interface ScreenEventMissionContext {
  payloadAppPackage: string;
  attributionPackage: string;
  finalRiskFlag: boolean;
  combinedRiskScore: number;
}

function shouldSkipMissionPresentation(
  payloadAppPackage: string,
  attributionPackage: string,
): boolean {
  return isLauncherPackage(payloadAppPackage) && isLauncherPackage(attributionPackage);
}

async function isChildInSafeguardApp(): Promise<boolean> {
  if (AppState.currentState !== 'active') {
    return false;
  }
  try {
    const fg = await resolveForegroundApp();
    return fg.packageName === APP_OWN_PACKAGE;
  } catch {
    return true;
  }
}

function shouldSkipDueToActiveMission(missionId: string): boolean {
  if (!isMissionEngaged()) {
    return false;
  }
  if (isMissionEngaged(missionId)) {
    return true;
  }
  // Another mission is already in progress — do not stack a different one on top.
  return true;
}

/**
 * The POST that generates a mission usually completes only after the child leaves
 * the risky app and reopens SafeGuard (JS is frozen in the background). When the
 * risky app is still foreground, show the mission as an overlay instead.
 */
async function shouldOpenMissionInAppNow(attributionPackage: string): Promise<boolean> {
  if (AppState.currentState !== 'active') {
    return false;
  }
  if (isLauncherPackage(attributionPackage) || attributionPackage === APP_OWN_PACKAGE) {
    return false;
  }
  try {
    const fg = await resolveForegroundApp();
    // Risky app still on screen — overlay path handles presentation.
    if (fg.packageName === attributionPackage) {
      return false;
    }
  } catch {
    return false;
  }
  if (!wasLocalEnforcementShownRecently(attributionPackage)) {
    return false;
  }
  try {
    const fg = await resolveForegroundApp();
    return fg.packageName === APP_OWN_PACKAGE || isLauncherPackage(fg.packageName);
  } catch {
    return true;
  }
}

export function handleScreenEventResponse(
  screenEventResponse: ScreenEventResponse,
  context: ScreenEventMissionContext,
): void {
  const { payloadAppPackage, attributionPackage, finalRiskFlag, combinedRiskScore } = context;

  if (screenEventResponse.newMission?.id) {
    const nm = screenEventResponse.newMission;
    const missionParams = {
      missionId: nm.id,
      title: nm.title,
      description: nm.description,
      points: nm.points,
      missionType: String(nm.type ?? nm.metadata?.type ?? 'real_world'),
      metadata: (nm.metadata ?? {}) as Record<string, unknown>,
    };
    void saveLastEnforcementMission(missionParams);

    if (shouldSkipDueToActiveMission(nm.id)) {
      scLog('Mission presentation skipped — mission already in progress', {
        missionId: nm.id,
        activeMissionId: getActiveMissionId(),
      });
      return;
    }

    if (shouldSkipMissionPresentation(payloadAppPackage, attributionPackage)) {
      scLog('Mission presentation skipped — home/launcher foreground', {
        missionId: nm.id,
        package: payloadAppPackage,
      });
      return;
    }

    if (shouldPresentMissionFromCapture(nm.id, { reSurfaced: nm.reSurfaced })) {
      void (async () => {
        if (shouldSkipDueToActiveMission(nm.id)) {
          scLog('Mission presentation skipped — mission already in progress (async)', {
            missionId: nm.id,
          });
          return;
        }

        if (nm.reSurfaced && (await isChildInSafeguardApp())) {
          scLog('Mission presentation skipped — re-surfaced while child in SafeGuard', {
            missionId: nm.id,
          });
          return;
        }

        if (await shouldOpenMissionInAppNow(attributionPackage)) {
          scLog('Mission opened in-app — child back in SafeGuard', {
            missionId: nm.id,
            title: nm.title,
            attributionPackage,
          });
          await hideMissionOverlay();
          beginMissionCaptureSession();
          navigateToMissionScreen(missionParams);
          flushPendingMissionNavigation();
          ensureMissionScreenVisible(missionParams);
          return;
        }

        const shownAsOverlay = await maybePresentCachedEnforcementOverlay(
          attributionPackage,
          { skipDebounce: true, cached: missionParams },
        );
        if (shownAsOverlay) {
          return;
        }

        if (isMissionCapturePaused()) {
          scLog('Mission presentation skipped — capture session active', {
            missionId: nm.id,
          });
          return;
        }

        scLog('New mission from screen event — presenting mission UI', {
          missionId: nm.id,
          title: nm.title,
          reSurfaced: nm.reSurfaced ?? false,
          appPackage: payloadAppPackage,
        });
        await hideMissionOverlay();
        await presentMissionFromCapture(missionParams, { reSurfaced: nm.reSurfaced });
      })();
    } else {
      scLog('Mission presentation skipped — debounce or startup grace', {
        missionId: nm.id,
        reSurfaced: nm.reSurfaced ?? false,
      });
    }
    return;
  }

  if (screenEventResponse.missionGeneration) {
    scLog(
      finalRiskFlag ? 'Risky capture — no mission overlay' : 'No new mission',
      screenEventResponse.missionGeneration,
    );
    return;
  }

  if (finalRiskFlag) {
    scLog('Risky capture — no mission in API response', { combinedRiskScore });
  }
}
