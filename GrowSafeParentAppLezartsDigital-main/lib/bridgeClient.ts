import { PFE_API } from './pfeConfig';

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
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), BRIDGE_TIMEOUT_MS);

  try {
    const res = await fetch(`${base}/api/bridge/exchange`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ growsafeToken }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(
        `Bridge exchange failed: ${res.status}${body ? ` — ${body}` : ''}`,
      );
    }

    return (await res.json()) as BridgeExchangeResult;
  } catch (err) {
    if (__DEV__) {
      console.warn('[bridge] exchange failed', err);
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}
