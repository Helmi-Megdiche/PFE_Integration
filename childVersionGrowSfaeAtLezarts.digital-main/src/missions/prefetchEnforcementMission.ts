import { tokenStorage } from '../auth/tokenStorage';
import { getMissions, suggestMission, type MissionDto } from '../services/missionsApi';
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

let ensureReadyInFlight: Promise<PresentMissionParams | null> | null = null;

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

/**
 * Ensure a real, interest-based enforcement mission is cached and ready to be shown as
 * an instant overlay. Android freezes JS/network while the child is on a risky app in
 * the background, so the mission cannot be generated at detection time — the overlay
 * would otherwise always fall back to the generic local "Screen Break" block. Calling
 * this while SafeGuard is foregrounded (e.g. when monitoring starts) pre-generates a
 * varied mission (quiz / tic-tac-toe / sudoku / memory / cognitive) so the very first
 * risky detection shows a real mission. The backend cooldown guarantees at most one
 * pending enforcement mission at a time, so this never spams missions.
 */
async function doEnsureEnforcementMissionReady(): Promise<PresentMissionParams | null> {
  const existing = await prefetchEnforcementMission();
  if (existing) {
    return existing;
  }
  try {
    const result = await suggestMission({
      category: 'adult',
      textSnippet: 'monitoring_start',
    });
    if (result?.id) {
      scLog('Enforcement mission seeded for instant overlay', { missionId: result.id });
      return await prefetchEnforcementMission();
    }
  } catch (err) {
    scWarn('Enforcement mission seed failed', err);
  }
  return null;
}

/** Pre-generate and cache a playable enforcement mission (deduped while in flight). */
export async function ensureEnforcementMissionReady(): Promise<PresentMissionParams | null> {
  if (!ensureReadyInFlight) {
    ensureReadyInFlight = doEnsureEnforcementMissionReady().finally(() => {
      ensureReadyInFlight = null;
    });
  }
  return ensureReadyInFlight;
}
