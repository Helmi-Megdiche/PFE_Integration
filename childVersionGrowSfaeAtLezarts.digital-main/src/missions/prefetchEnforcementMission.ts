import { tokenStorage } from '../auth/tokenStorage';
import { getMissions, type MissionDto } from '../services/missionsApi';
import { scLog, scWarn } from '../utils/screenCaptureLogger';
import {
  clearLastEnforcementMission,
  saveLastEnforcementMission,
  type PresentMissionParams,
} from './lastEnforcementMission';

function missionToPresentParams(mission: MissionDto): PresentMissionParams {
  const metadata = (mission.metadata ?? {}) as Record<string, unknown>;
  return {
    missionId: mission.id,
    title: mission.title,
    description: mission.description,
    points: mission.points,
    missionType: String(metadata.type ?? 'real_world'),
    metadata,
  };
}

/** Load the best pending enforcement mission from PFE and cache it for instant overlays. */
export async function prefetchEnforcementMission(): Promise<PresentMissionParams | null> {
  const childId = await tokenStorage.getChildId();
  if (!childId) {
    return null;
  }

  try {
    const response = await getMissions(childId);
    const riskyPending =
      response.pending.find((m) => m.triggerReason === 'risky_content') ?? response.pending[0];
    if (!riskyPending) {
      await clearLastEnforcementMission();
      scLog('Enforcement mission prefetch — no pending missions, cache cleared');
      return null;
    }
    const params = missionToPresentParams(riskyPending);
    await saveLastEnforcementMission(params);
    scLog('Enforcement mission prefetched', { missionId: params.missionId, title: params.title });
    return params;
  } catch (err) {
    scWarn('Enforcement mission prefetch failed', err);
    return null;
  }
}
