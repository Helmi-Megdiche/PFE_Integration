/**
 * @pfe/mobile-sdk — shared bridge + PFE API client (Phase 1+)
 */

export const SDK_VERSION = '0.1.0-phase1';

export type BridgeExchangeRequest = {
  growsafeToken: string;
};

export type BridgeExchangeResponse = {
  pfeToken: string;
  pfeUserId: string;
  pfeChildId?: string | null;
  role: 'parent' | 'child';
  expiresIn: string;
};

export type PfeApiConfig = {
  growsafeBaseUrl: string;
  pfeBaseUrl: string;
};

export class BridgeExchangeError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'BridgeExchangeError';
    this.status = status;
  }
}

/**
 * Exchange a GrowSafe JWT for a PFE JWT via POST /api/bridge/exchange.
 * @param bridgeUrl PFE API base URL (e.g. http://10.184.65.181:3000)
 */
export async function exchangeGrowsafeToken(
  bridgeUrl: string,
  growsafeToken: string,
): Promise<BridgeExchangeResponse> {
  const base = bridgeUrl.replace(/\/$/, '');
  const res = await fetch(`${base}/api/bridge/exchange`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ growsafeToken }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new BridgeExchangeError(
      res.status,
      `Bridge exchange failed: ${res.status}${body ? ` — ${body}` : ''}`,
    );
  }

  return res.json() as Promise<BridgeExchangeResponse>;
}
