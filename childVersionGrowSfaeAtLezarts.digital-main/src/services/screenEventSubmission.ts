import { AppState } from 'react-native';
import { handleScreenEventResponse } from '../missions/handleScreenEventResponse';
import {
  enqueuePendingScreenEvent,
  removePendingScreenEventByPayload,
  type PendingScreenEvent,
} from './pendingScreenEventsQueue';
import { postScreenEvent } from './screenEventsApi';
import type { ScreenEventPayload } from '../types/screenMonitor';
import { scLog, scWarn } from '../utils/screenCaptureLogger';

const FOREGROUND_POST_TIMEOUT_MS = 30_000;

export interface ScreenEventSubmissionContext {
  payload: ScreenEventPayload;
  attributionPackage: string;
  finalRiskFlag: boolean;
  combinedRiskScore: number;
}

const inFlightKeys = new Set<string>();

function eventKey(payload: ScreenEventPayload, combinedRiskScore: number): string {
  return `${payload.timestamp}|${payload.appPackage}|${combinedRiskScore}`;
}

function isBackgroundAppState(): boolean {
  return AppState.currentState !== 'active';
}

async function postWithContext(
  item: ScreenEventSubmissionContext | PendingScreenEvent,
): Promise<boolean> {
  const { payload, attributionPackage, finalRiskFlag, combinedRiskScore } = item;
  const key = eventKey(payload, combinedRiskScore);

  if (inFlightKeys.has(key)) {
    return false;
  }
  inFlightKeys.add(key);

  // Background: no JS timeout — Android freezes timers; let fetch complete in FGS context.
  const timeoutMs = isBackgroundAppState() ? undefined : FOREGROUND_POST_TIMEOUT_MS;

  try {
    const screenEventResponse = await postScreenEvent(payload, timeoutMs);
    await removePendingScreenEventByPayload(payload, combinedRiskScore);
    scLog('POST /api/screen-events OK', {
      appState: AppState.currentState,
      combinedRiskScore,
      appPackage: payload.appPackage,
    });
    handleScreenEventResponse(screenEventResponse, {
      payloadAppPackage: payload.appPackage,
      attributionPackage,
      finalRiskFlag,
      combinedRiskScore,
    });
    return true;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const timedOut = /abort|timeout/i.test(message);
    scWarn('POST /api/screen-events failed', {
      appState: AppState.currentState,
      timedOut,
      message,
      appPackage: payload.appPackage,
    });
    await enqueuePendingScreenEvent({
      payload,
      attributionPackage,
      finalRiskFlag,
      combinedRiskScore,
    });
    return false;
  } finally {
    inFlightKeys.delete(key);
  }
}

/**
 * Submit a screen event. Background captures are queued immediately, then posted.
 * Failed posts stay queued for foreground flush.
 */
export async function submitScreenEvent(context: ScreenEventSubmissionContext): Promise<void> {
  if (isBackgroundAppState()) {
    await enqueuePendingScreenEvent({
      payload: context.payload,
      attributionPackage: context.attributionPackage,
      finalRiskFlag: context.finalRiskFlag,
      combinedRiskScore: context.combinedRiskScore,
    });
    scLog('Screen event queued — app backgrounded', {
      combinedRiskScore: context.combinedRiskScore,
      appPackage: context.payload.appPackage,
    });
  }

  await postWithContext(context);
}

export async function flushQueuedScreenEvents(): Promise<void> {
  const { flushPendingScreenEvents, listPendingScreenEvents } = await import(
    './pendingScreenEventsQueue'
  );
  const pending = await listPendingScreenEvents();
  if (pending.length === 0) {
    return;
  }
  scLog('Flushing queued screen events', { count: pending.length });
  const flushed = await flushPendingScreenEvents(async (item) => postWithContext(item));
  if (flushed > 0) {
    scLog('Queued screen events flushed', { flushed });
  }
}
