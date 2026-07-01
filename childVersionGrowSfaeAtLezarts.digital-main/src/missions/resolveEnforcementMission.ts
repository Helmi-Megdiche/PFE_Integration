import { getMissionById } from '../services/missionsApi';
import { scLog } from '../utils/screenCaptureLogger';
import {
  clearLastEnforcementMission,
  loadLastEnforcementMission,
  saveLastEnforcementMission,
  type PresentMissionParams,
} from './lastEnforcementMission';
import {
  ensureEnforcementMissionReady,
  prefetchEnforcementMission,
} from './prefetchEnforcementMission';
import {
  LOCAL_RISK_BLOCK_MISSION_ID,
  buildLocalRiskBlockMission,
} from './presentMissionFromCapture';

function missionDtoToParams(mission: {
  id: string;
  title: string;
  description: string;
  points: number;
  metadata: Record<string, unknown> | null;
}): PresentMissionParams {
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

/** Returns a pending enforcement mission or a local-only fallback block. */
export async function resolveEnforcementMissionForOverlay(): Promise<PresentMissionParams> {
  const cached = await loadLastEnforcementMission();
  if (cached?.missionId && cached.missionId !== LOCAL_RISK_BLOCK_MISSION_ID) {
    try {
      const mission = await getMissionById(cached.missionId);
      if (mission.status === 'pending') {
        const fresh = missionDtoToParams(mission);
        await saveLastEnforcementMission(fresh);
        return fresh;
      }
      scLog('Enforcement cache stale — mission not pending', {
        missionId: cached.missionId,
        status: mission.status,
      });
      await clearLastEnforcementMission();
    } catch {
      await clearLastEnforcementMission();
    }
  }

  const prefetched = await prefetchEnforcementMission();
  if (prefetched) {
    return prefetched;
  }

  return buildLocalRiskBlockMission();
}

export async function refreshEnforcementCacheAfterMissionEnd(): Promise<PresentMissionParams | null> {
  await clearLastEnforcementMission();
  // Re-arm a fresh, varied mission for the next risky detection instead of only
  // reading existing pending missions (which are usually empty right after completion).
  return ensureEnforcementMissionReady();
}
