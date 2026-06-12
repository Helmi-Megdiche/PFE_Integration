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
export async function exchangeBridgeToken(
  growsafeToken: string,
  bridgeUrl: string = PFE_API,
): Promise<BridgeExchangeResult> {
  const base = bridgeUrl.replace(/\/$/, '');
  const res = await fetch(`${base}/api/bridge/exchange`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ growsafeToken }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(
      `Bridge exchange failed: ${res.status}${body ? ` — ${body}` : ''}`,
    );
  }

  return res.json() as Promise<BridgeExchangeResult>;
}
