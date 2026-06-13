import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PresentMissionParams } from './presentMissionFromCapture';

const STORAGE_KEY = 'last_enforcement_mission_v1';

export type { PresentMissionParams };

export async function saveLastEnforcementMission(params: PresentMissionParams): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(params));
}

export async function loadLastEnforcementMission(): Promise<PresentMissionParams | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as PresentMissionParams;
  } catch {
    return null;
  }
}

export async function clearLastEnforcementMission(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY);
}
