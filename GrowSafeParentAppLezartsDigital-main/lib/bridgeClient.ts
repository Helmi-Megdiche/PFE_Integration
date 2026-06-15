import { PFE_API } from './pfeConfig';
import { debugLog, summarizeJwt } from './debugLog';

export interface BridgeExchangeResult {
  pfeToken: string;
  pfeUserId?: string;
  pfeChildId?: string | null;
  role: 'parent' | 'child';
  expiresIn?: string;
}

const BRIDGE_TIMEOUT_MS = 10_000;

export async function exchangeBridgeToken(
  growsafeToken: string,
  bridgeUrl: string = PFE_API,
): Promise<BridgeExchangeResult> {
  const base = bridgeUrl.replace(/\/$/, '');
  const endpoint = `${base}/api/bridge/exchange`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), BRIDGE_TIMEOUT_MS);
  const startedAt = Date.now();

  debugLog.bridge('exchange start', {
    endpoint,
    growsafeJwt: summarizeJwt(growsafeToken),
    timeoutMs: BRIDGE_TIMEOUT_MS,
  });

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ growsafeToken }),
      signal: controller.signal,
    });

    const bodyText = await res.text().catch(() => '');
    const ms = Date.now() - startedAt;

    if (!res.ok) {
      debugLog.bridgeError('exchange rejected', {
        status: res.status,
        ms,
        body: bodyText,
        growsafeJwt: summarizeJwt(growsafeToken),
      });
      throw new Error(
        `Bridge exchange failed: ${res.status}${bodyText ? ` — ${bodyText}` : ''}`,
      );
    }

    const result = JSON.parse(bodyText) as BridgeExchangeResult;
    debugLog.bridge('exchange ok', {
      status: res.status,
      ms,
      role: result.role,
      pfeUserId: result.pfeUserId,
      pfeChildId: result.pfeChildId ?? null,
      expiresIn: result.expiresIn,
      pfeJwt: summarizeJwt(result.pfeToken),
    });
    return result;
  } catch (err) {
    const ms = Date.now() - startedAt;
    const aborted = err instanceof Error && err.name === 'AbortError';
    debugLog.bridgeError(aborted ? 'exchange timeout' : 'exchange failed', {
      ms,
      endpoint,
      growsafeJwt: summarizeJwt(growsafeToken),
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}
