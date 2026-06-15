import AsyncStorage from '@react-native-async-storage/async-storage';
import { debugLog } from './debugLog';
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

export async function getPfeChildId(
  idenf: number,
  growsafeToken?: string,
): Promise<string | null> {
  const key = String(idenf);
  const map = await readMap();
  const cached = map[key];

  debugLog.bridge(cached ? 'child map cache hit — refreshing link' : 'child map cache miss — linking via PFE', {
    idenf,
    pfeChildId: cached,
  });

  try {
    const res = await pfeAxios.post<{ pfeChildId: string; displayName?: string }>(
      '/bridge/link-child',
      {
        growsafeChildIdenf: idenf,
        ...(growsafeToken?.trim() ? { growsafeToken: growsafeToken.trim() } : {}),
      },
    );
    const pfeChildId = res.data.pfeChildId;
    if (!pfeChildId) {
      debugLog.bridgeWarn('link-child returned no pfeChildId', { idenf, data: res.data });
      return cached ?? null;
    }
    map[key] = pfeChildId;
    await writeMap(map);
    debugLog.bridge('child map linked', {
      idenf,
      pfeChildId,
      displayName: res.data.displayName,
    });
    return pfeChildId;
  } catch (err) {
    debugLog.bridgeWarn('link-child failed', {
      idenf,
      status: (err as { response?: { status?: number } })?.response?.status,
      details: (err as { response?: { data?: unknown } })?.response?.data,
      message: err instanceof Error ? err.message : String(err),
    });
    return cached ?? null;
  }
}

export async function clearChildIdMap(): Promise<void> {
  await AsyncStorage.removeItem(MAPPING_CACHE_KEY);
  debugLog.bridge('child map cleared');
}
