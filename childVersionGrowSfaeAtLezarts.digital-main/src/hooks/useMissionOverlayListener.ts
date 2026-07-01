import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef } from 'react';
import { Alert, AppState, Platform, ToastAndroid } from 'react-native';
import {
  flushPendingOverlayEvents,
  getOverlayMissionEmitter,
  hideMissionOverlay,
  OVERLAY_MISSION_EVENTS,
  showMissionOverlay,
  type OverlayMissionActionEvent,
} from '../native/OverlayMission';
import { executeMissionAction } from '../missions/missionCompletion';
import {
  LOCAL_RISK_BLOCK_MISSION_ID,
} from '../missions/presentMissionFromCapture';
import {
  clearStaleNotificationMissionLaunch,
  tryOpenPendingNotificationMission,
} from '../missions/missionNotificationLaunch';
import { promptOverlayPermissionIfNeeded } from '../native/overlayPermission';
import { dismissOrphanedOverlayOnStartup } from '../missions/dismissOrphanedOverlay';
import { refreshEnforcementCacheAfterMissionEnd } from '../missions/resolveEnforcementMission';
import { ensureEnforcementMissionReady } from '../missions/prefetchEnforcementMission';
import { maybePresentCachedEnforcementOverlay } from '../missions/maybePresentImmediateEnforcement';
import { getLastLocalEnforcementPackage } from '../missions/localEnforcementTracker';
import { clearMissionEngaged } from '../missions/activeMissionEngagement';
import { navigateToMissionScreen, flushPendingMissionNavigation } from '../navigation/navigationRef';
import { ensureMissionScreenVisible, isMissionScreenActive } from '../navigation/pendingMissionNavigation';
import { releaseStuckMissionState } from '../missions/missionFlowRecovery';
import {
  beginMissionCaptureSession,
  forceEndMissionCaptureSession,
} from '../utils/missionCaptureSession';
import { ApiHttpError } from '../services/apiClient';
import { scError, scLog, scWarn } from '../utils/screenCaptureLogger';

function isMissionAlreadyFinishedError(err: unknown): boolean {
  if (err instanceof ApiHttpError && err.status === 409) {
    return true;
  }
  const message = err instanceof Error ? err.message : String(err);
  return /already completed|awaiting approval/i.test(message);
}

function isQuizNotPassedError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return /quiz not passed/i.test(message);
}

function isAbandonNotAllowedError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return /only active pending missions can be abandoned/i.test(message);
}

/** Cooldown re-surface keeps status completed/failed — overlay is enforcement-only. */
function isEnforcementResurface(metadata: Record<string, unknown>): boolean {
  return Number(metadata.resurfaceCount ?? 0) > 0;
}

async function dismissEnforcementOverlay(
  missionId: string,
  message: string,
): Promise<void> {
  clearMissionEngaged(missionId);
  await blockResurfacedMission(missionId);
  clearStaleNotificationMissionLaunch();
  await hideMissionOverlay();
  forceEndMissionCaptureSession();
  showBriefMessage(message);
}

function quizRetryMetadata(metadata: Record<string, unknown>): Record<string, unknown> {
  const { submittedAnswers: _s, answers: _a, ...rest } = metadata;
  return rest;
}

const RESURFACED_BLOCK_PREFIX = 'resurfaced_block_';
const RESURFACED_BLOCK_MS = 2 * 60 * 1000;

async function blockResurfacedMission(missionId: string): Promise<void> {
  const blockUntil = Date.now() + RESURFACED_BLOCK_MS;
  await AsyncStorage.setItem(`${RESURFACED_BLOCK_PREFIX}${missionId}`, String(blockUntil));
}

function showBriefMessage(message: string): void {
  if (Platform.OS === 'android') {
    ToastAndroid.show(message, ToastAndroid.LONG);
  } else {
    Alert.alert('Mission', message);
  }
}

async function handleOverlayAction(event: OverlayMissionActionEvent): Promise<void> {
  let metadata: Record<string, unknown> = {};
  try {
    metadata = JSON.parse(event.metadataJson || '{}') as Record<string, unknown>;
  } catch {
    metadata = {};
  }

  scLog('Overlay mission action', event);

  const isLocalOnly =
    event.missionId === LOCAL_RISK_BLOCK_MISSION_ID || metadata.localOnly === true;

  if (isLocalOnly) {
    clearStaleNotificationMissionLaunch();
    await hideMissionOverlay();
    forceEndMissionCaptureSession();
    if (event.action === 'start') {
      navigateToMissionScreen({
        missionId: event.missionId,
        title: String(metadata.overlayTitle ?? 'Screen Break'),
        description: String(metadata.overlayDescription ?? ''),
        points: Number(metadata.overlayPoints ?? 0),
        missionType: event.missionType,
        metadata,
      });
    } else {
      showBriefMessage('Stay on safe content — screen break acknowledged.');
    }
    // Upgrade to a real playable mission overlay if the child is still on the risky app.
    void (async () => {
      const attributionPackage = getLastLocalEnforcementPackage();
      const ready = await refreshEnforcementCacheAfterMissionEnd();
      if (attributionPackage) {
        await maybePresentCachedEnforcementOverlay(attributionPackage, {
          skipDebounce: true,
          cached: ready,
        });
      }
    })();
    return;
  }

  if (event.action === 'start') {
    clearStaleNotificationMissionLaunch();
    await hideMissionOverlay();
    const missionParams = {
      missionId: event.missionId,
      title: String(metadata.overlayTitle ?? 'Mission'),
      description: String(metadata.overlayDescription ?? ''),
      points: Number(metadata.overlayPoints ?? 0),
      missionType: event.missionType,
      metadata,
    };
    navigateToMissionScreen(missionParams);
    flushPendingMissionNavigation();
    ensureMissionScreenVisible(missionParams);
    // If navigation never opens MissionScreen, release capture so monitoring is not stuck.
    setTimeout(() => {
      if (!isMissionScreenActive(event.missionId)) {
        releaseStuckMissionState(
          event.missionId,
          'overlay Start did not open MissionScreen',
        );
      }
    }, 2_500);
    return;
  }

  if (event.action === 'abandon' && isEnforcementResurface(metadata)) {
    scLog('Enforcement overlay dismissed — mission already finished', {
      missionId: event.missionId,
      resurfaceCount: metadata.resurfaceCount,
    });
    await dismissEnforcementOverlay(
      event.missionId,
      'Overlay dismissed for 2 minutes — stay on safe content.',
    );
    return;
  }

  if (event.action === 'complete' || event.action === 'abandon') {
    // Dismiss immediately — API calls hang when SafeGuard is backgrounded (Messenger/Chrome).
    clearStaleNotificationMissionLaunch();
    await hideMissionOverlay();
    forceEndMissionCaptureSession();

    void (async () => {
      try {
        const result = await executeMissionAction(
          event.missionId,
          event.missionType,
          metadata,
          event.action,
        );
        if (event.action === 'complete') {
          clearMissionEngaged(event.missionId);
          await refreshEnforcementCacheAfterMissionEnd();
        }
        showBriefMessage(result.message);
      } catch (err) {
        if (event.action === 'complete' && isMissionAlreadyFinishedError(err)) {
          scLog('Mission already finished — overlay already dismissed');
          clearMissionEngaged(event.missionId);
          await refreshEnforcementCacheAfterMissionEnd();
          showBriefMessage('Stay on safe content — mission already completed.');
          return;
        }

        if (event.action === 'abandon' && isAbandonNotAllowedError(err)) {
          scLog('Abandon skipped — enforcement overlay only', { missionId: event.missionId });
          await blockResurfacedMission(event.missionId);
          showBriefMessage('Overlay dismissed for 2 minutes — stay on safe content.');
          return;
        }

        if (
          event.action === 'complete' &&
          event.missionType === 'quiz' &&
          isQuizNotPassedError(err)
        ) {
          scLog('Quiz not passed — re-showing overlay for retry');
          showBriefMessage('Need at least 2 of 3 correct. Try again!');
          try {
            beginMissionCaptureSession();
            await showMissionOverlay({
              missionId: event.missionId,
              title: String(metadata.overlayTitle ?? 'Mission'),
              description: String(metadata.overlayDescription ?? ''),
              points: Number(metadata.overlayPoints ?? 0),
              missionType: event.missionType,
              metadata: quizRetryMetadata(metadata),
            });
          } catch (retryErr) {
            scError('Quiz overlay retry failed', retryErr);
            await hideMissionOverlay();
            forceEndMissionCaptureSession();
          }
          return;
        }

        const message = err instanceof Error ? err.message : String(err);
        scWarn('Overlay mission action failed', { action: event.action, message });
        showBriefMessage(`Mission failed: ${message}`);
      }
    })();
    return;
  }

  const message = `Unhandled overlay action: ${event.action}`;
  scWarn(message);
  await hideMissionOverlay();
  forceEndMissionCaptureSession();
}

/**
 * Listens for native overlay button events and notification tap launches.
 */
export function useMissionOverlayListener(): void {
  const handlingRef = useRef(false);

  useEffect(() => {
    if (Platform.OS !== 'android') {
      return;
    }

    const maybePromptOverlay = () => {
      if (AppState.currentState === 'active') {
        void promptOverlayPermissionIfNeeded();
      }
    };

    maybePromptOverlay();

    const openPending = () => {
      void tryOpenPendingNotificationMission();
    };

    void dismissOrphanedOverlayOnStartup().then(() => {
      void ensureEnforcementMissionReady();
      openPending();
    });

    const emitter = getOverlayMissionEmitter();
    const actionSub = emitter?.addListener(
      OVERLAY_MISSION_EVENTS.MISSION_ACTION,
      (event: OverlayMissionActionEvent) => {
        if (handlingRef.current) {
          return;
        }
        handlingRef.current = true;
        void handleOverlayAction(event).finally(() => {
          handlingRef.current = false;
        });
      },
    );

    const notificationSub = emitter?.addListener(
      OVERLAY_MISSION_EVENTS.PENDING_NOTIFICATION,
      () => {
        openPending();
      },
    );

    const appStateSub = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        maybePromptOverlay();
        void flushPendingOverlayEvents();
        openPending();
        void ensureEnforcementMissionReady();
      }
    });

    return () => {
      actionSub?.remove();
      notificationSub?.remove();
      appStateSub.remove();
    };
  }, []);
}
