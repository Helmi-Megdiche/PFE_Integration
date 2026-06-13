import AsyncStorage from '@react-native-async-storage/async-storage';
import pfeAxios from './pfeConfig';

const MAPPING_CACHE_KEY = 'pfeChildIdMap';

type ChildIdMap = Record<string, string>;

async function readMap(): Promise<ChildIdMap> {
  const cached = await AsyncStorage.getItem(MAPPING_CACHE_KEY);
  if (!cached) {
    return {};
  }
  try {
    return JSON.parse(cached) as ChildIdMap;
  } catch {
    return {};
  }
}

async function writeMap(map: ChildIdMap): Promise<void> {
  await AsyncStorage.setItem(MAPPING_CACHE_KEY, JSON.stringify(map));
}

export async function getPfeChildId(idenf: number): Promise<string | null> {
  const key = String(idenf);
  const map = await readMap();
  if (map[key]) {
    return map[key];
  }

  try {
    const res = await pfeAxios.post<{ pfeChildId: string; displayName?: string }>(
      '/bridge/link-child',
      { growsafeChildIdenf: idenf },
    );
    const pfeChildId = res.data.pfeChildId;
    if (!pfeChildId) {
      return null;
    }
    map[key] = pfeChildId;
    await writeMap(map);
    return pfeChildId;
  } catch (err) {
    if (__DEV__) {
      console.warn(`[bridge] Failed to map idenf ${idenf}`, err);
    }
    return null;
  }
}

export async function clearChildIdMap(): Promise<void> {
  await AsyncStorage.removeItem(MAPPING_CACHE_KEY);
}
