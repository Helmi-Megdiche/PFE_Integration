/**
 * Tracks the mission the child is actively playing (overlay quiz or in-app game).
 * Prevents screen-event handlers from stacking duplicate overlays / navigations.
 */

let activeMissionId: string | null = null;

export function markMissionEngaged(missionId: string): void {
  activeMissionId = missionId;
}

export function clearMissionEngaged(missionId?: string): void {
  if (!missionId || activeMissionId === missionId) {
    activeMissionId = null;
  }
}

export function getActiveMissionId(): string | null {
  return activeMissionId;
}

export function isMissionEngaged(missionId?: string): boolean {
  if (!activeMissionId) {
    return false;
  }
  if (missionId) {
    return activeMissionId === missionId;
  }
  return true;
}
