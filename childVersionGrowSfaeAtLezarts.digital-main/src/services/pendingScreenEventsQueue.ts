import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ScreenEventPayload } from '../types/screenMonitor';

const QUEUE_KEY = 'pending_screen_events_v1';
const MAX_QUEUE_SIZE = 30;

export interface PendingScreenEvent {
  id: string;
  enqueuedAt: number;
  payload: ScreenEventPayload;
  attributionPackage: string;
  finalRiskFlag: boolean;
  combinedRiskScore: number;
}

export type PendingScreenEventInput = Omit<PendingScreenEvent, 'id' | 'enqueuedAt'>;

async function readQueue(): Promise<PendingScreenEvent[]> {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw) as PendingScreenEvent[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeQueue(items: PendingScreenEvent[]): Promise<void> {
  if (items.length === 0) {
    await AsyncStorage.removeItem(QUEUE_KEY);
    return;
  }
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(items.slice(-MAX_QUEUE_SIZE)));
}

function queueItemKey(item: PendingScreenEventInput): string {
  return `${item.payload.timestamp}|${item.payload.appPackage}|${item.combinedRiskScore}`;
}

/** Persist a screen event when the app is backgrounded or POST failed. */
export async function enqueuePendingScreenEvent(item: PendingScreenEventInput): Promise<void> {
  const queue = await readQueue();
  const key = queueItemKey(item);
  if (queue.some((existing) => queueItemKey(existing) === key)) {
    return;
  }
  queue.push({
    ...item,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    enqueuedAt: Date.now(),
  });
  await writeQueue(queue);
}

export async function removePendingScreenEvent(id: string): Promise<void> {
  const queue = await readQueue();
  await writeQueue(queue.filter((item) => item.id !== id));
}

export async function removePendingScreenEventByPayload(
  payload: ScreenEventPayload,
  combinedRiskScore: number,
): Promise<void> {
  const key = `${payload.timestamp}|${payload.appPackage}|${combinedRiskScore}`;
  const queue = await readQueue();
  await writeQueue(
    queue.filter(
      (item) => `${item.payload.timestamp}|${item.payload.appPackage}|${item.combinedRiskScore}` !== key,
    ),
  );
}

export async function listPendingScreenEvents(): Promise<PendingScreenEvent[]> {
  return readQueue();
}

export async function flushPendingScreenEvents(
  submit: (item: PendingScreenEvent) => Promise<boolean>,
): Promise<number> {
  const queue = await readQueue();
  if (queue.length === 0) {
    return 0;
  }

  let flushed = 0;
  for (const item of queue) {
    const ok = await submit(item);
    if (ok) {
      await removePendingScreenEvent(item.id);
      flushed += 1;
    }
  }
  return flushed;
}
