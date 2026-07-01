/**
 * Release a stuck mission flow when navigation failed or the child left mid-mission.
 * Resumes screen capture so monitoring keeps working.
 */
import { clearMissionEngaged } from '../missions/activeMissionEngagement';
import { forceEndMissionCaptureSession } from '../utils/missionCaptureSession';
import { scLog } from '../utils/screenCaptureLogger';

export function releaseStuckMissionState(missionId?: string, reason?: string): void {
  if (reason) {
    scLog('Releasing stuck mission state', { missionId, reason });
  }
  clearMissionEngaged(missionId);
  forceEndMissionCaptureSession();
}
