import { AppState, type AppStateStatus } from 'react-native';
import { navigationRef } from './navigationRef';
import type { RootStackParamList } from './types';
import { markMissionEngaged } from '../missions/activeMissionEngagement';
import { scLog, scWarn } from '../utils/screenCaptureLogger';

let pendingMission: RootStackParamList['MissionScreen'] | null = null;
let lastNavigatedMissionId: string | null = null;
let lastNavigatedAt = 0;
const NAV_DEDUPE_MS = 1_500;

type MissionScreenParams = RootStackParamList['MissionScreen'];

/** True when MissionScreen is already the top route (optionally for a specific mission). */
export function isMissionScreenActive(missionId?: string): boolean {
  if (!navigationRef.isReady()) {
    return false;
  }
  const route = navigationRef.getCurrentRoute();
  if (route?.name !== 'MissionScreen') {
    return false;
  }
  if (!missionId) {
    return true;
  }
  const params = route.params as MissionScreenParams | undefined;
  return params?.missionId === missionId;
}

function navigateToMission(params: MissionScreenParams): boolean {
  if (!navigationRef.isReady()) {
    return false;
  }
  if (AppState.currentState !== 'active') {
    pendingMission = params;
    return false;
  }
  navigationRef.navigate('MissionScreen', params);
  pendingMission = null;
  lastNavigatedMissionId = params.missionId;
  lastNavigatedAt = Date.now();
  scLog('MissionScreen navigation', { missionId: params.missionId, title: params.title });
  return true;
}

/**
 * Navigate to MissionScreen immediately, or queue until NavigationContainer is ready
 * and the app is in the foreground (capture often runs while child is on Instagram).
 */
export function queueOrNavigateToMissionScreen(params: MissionScreenParams): void {
  if (isMissionScreenActive(params.missionId)) {
    scLog('MissionScreen navigation skipped — already showing', {
      missionId: params.missionId,
    });
    markMissionEngaged(params.missionId);
    return;
  }

  const now = Date.now();
  if (
    lastNavigatedMissionId === params.missionId &&
    now - lastNavigatedAt < NAV_DEDUPE_MS
  ) {
    scLog('MissionScreen navigation skipped — recent duplicate', {
      missionId: params.missionId,
    });
    return;
  }

  markMissionEngaged(params.missionId);
  if (!navigateToMission(params)) {
    pendingMission = params;
  }
}

export function flushPendingMissionNavigation(): void {
  if (!pendingMission || !navigationRef.isReady()) {
    return;
  }
  if (AppState.currentState !== 'active') {
    return;
  }
  if (isMissionScreenActive(pendingMission.missionId)) {
    pendingMission = null;
    return;
  }
  navigationRef.navigate('MissionScreen', pendingMission);
  lastNavigatedMissionId = pendingMission.missionId;
  lastNavigatedAt = Date.now();
  scLog('MissionScreen navigation (flushed pending)', {
    missionId: pendingMission.missionId,
    title: pendingMission.title,
  });
  pendingMission = null;
}

let appStateListenerAttached = false;

export function attachPendingMissionAppStateListener(): void {
  if (appStateListenerAttached) {
    return;
  }
  appStateListenerAttached = true;
  AppState.addEventListener('change', (next: AppStateStatus) => {
    if (next === 'active') {
      flushPendingMissionNavigation();
    }
  });
}

/** Retry navigation after overlay Start if MissionScreen did not appear. */
export function ensureMissionScreenVisible(
  params: MissionScreenParams,
  retryMs = 400,
): void {
  flushPendingMissionNavigation();
  setTimeout(() => {
    if (isMissionScreenActive(params.missionId)) {
      return;
    }
    scWarn('MissionScreen not visible after overlay Start — retrying navigation', {
      missionId: params.missionId,
    });
    pendingMission = params;
    markMissionEngaged(params.missionId);
    flushPendingMissionNavigation();
    if (!isMissionScreenActive(params.missionId)) {
      scWarn('MissionScreen navigation retry failed', { missionId: params.missionId });
    }
  }, retryMs);
}
