import { PFE_API } from '../config/apiConfig';

export type BridgeExchangeResult = {
  pfeToken: string;
  pfeChildId?: string | null;
  pfeUserId?: string;
  role?: 'parent' | 'child';
  expiresIn?: string;
};

/**
 * Exchange a GrowSafe JWT for a PFE JWT via POST /api/bridge/exchange.
 */
const BRIDGE_TIMEOUT_MS = 10_000;

export async function exchangeBridgeToken(
  growsafeToken: string,
  bridgeUrl: string = PFE_API,
): Promise<BridgeExchangeResult> {
  const base = bridgeUrl.replace(/\/$/, '');
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), BRIDGE_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(`${base}/api/bridge/exchange`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ growsafeToken }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(
        `Bridge exchange timed out after ${BRIDGE_TIMEOUT_MS / 1000}s — is PFE backend running on ${base}?`,
      );
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(
      `Bridge exchange failed: ${res.status}${body ? ` — ${body}` : ''}`,
    );
  }

  return res.json() as Promise<BridgeExchangeResult>;
}
