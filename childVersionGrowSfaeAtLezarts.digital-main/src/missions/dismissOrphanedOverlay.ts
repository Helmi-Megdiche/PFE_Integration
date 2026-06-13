import { hideMissionOverlay } from '../native/OverlayMission';
import { clearStaleNotificationMissionLaunch } from './missionNotificationLaunch';
import {
  forceEndMissionCaptureSession,
  resetMissionCaptureSession,
} from '../utils/missionCaptureSession';
import { scLog } from '../utils/screenCaptureLogger';

/**
 * Clears overlay UI left over from a previous session (Metro reload, crash, or completed mission).
 */
export async function dismissOrphanedOverlayOnStartup(): Promise<void> {
  try {
    await hideMissionOverlay();
    resetMissionCaptureSession();
    forceEndMissionCaptureSession();
    clearStaleNotificationMissionLaunch();
    scLog('Startup overlay cleanup — dismissed orphaned overlay if any');
  } catch {
    // hideMissionOverlay already swallows errors
  }
}
