import { AppState } from 'react-native';
import { isLauncherPackage } from '../utils/appCapturePolicy';
import { APP_OWN_PACKAGE } from '../utils/appSwitchCapture';
import { resolveForegroundApp } from '../native/ForegroundApp';
import { hideMissionOverlay } from '../native/OverlayMission';
import { showMissionNotification } from '../native/overlayPermission';
import { presentMissionFromCapture } from './presentMissionFromCapture';
import { saveLastEnforcementMission } from './lastEnforcementMission';
import { wasLocalEnforcementShownRecently } from './localEnforcementTracker';
import type { ScreenEventResponse } from '../services/screenEventsApi';
import { shouldPresentMissionFromCapture } from '../utils/missionPresentationGuard';
import {
  forceEndMissionCaptureSession,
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

/** POST often completes only after the child opens SafeGuard; skip overlay if local block already ran on the risky app. */
async function shouldDeferMissionOverlayToNotification(
  attributionPackage: string,
): Promise<boolean> {
  if (AppState.currentState !== 'active') {
    return false;
  }
  if (!wasLocalEnforcementShownRecently(attributionPackage)) {
    return false;
  }
  if (isLauncherPackage(attributionPackage) || attributionPackage === APP_OWN_PACKAGE) {
    return false;
  }
  try {
    const fg = await resolveForegroundApp();
    return (
      fg.packageName === APP_OWN_PACKAGE || isLauncherPackage(fg.packageName)
    );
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

    if (shouldSkipMissionPresentation(payloadAppPackage, attributionPackage)) {
      scLog('Mission presentation skipped — home/launcher foreground', {
        missionId: nm.id,
        package: payloadAppPackage,
      });
      return;
    }

    if (shouldPresentMissionFromCapture(nm.id, { reSurfaced: nm.reSurfaced })) {
      void (async () => {
        if (await shouldDeferMissionOverlayToNotification(attributionPackage)) {
          scLog('Mission overlay deferred — local block already shown on risky app', {
            missionId: nm.id,
            title: nm.title,
            attributionPackage,
          });
          await showMissionNotification(missionParams);
          return;
        }

        scLog('New mission from screen event — presenting mission UI', {
          missionId: nm.id,
          title: nm.title,
          reSurfaced: nm.reSurfaced ?? false,
          appPackage: payloadAppPackage,
        });
        await hideMissionOverlay();
        forceEndMissionCaptureSession();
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
