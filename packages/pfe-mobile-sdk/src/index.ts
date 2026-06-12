/**
 * @pfe/mobile-sdk — scaffold (Phase 0)
 *
 * Will host:
 * - Dual API config (GrowSafe :5008 + PFE :3000)
 * - Bridge token exchange client
 * - PFE apiClient (ported from MobileApp/src/services/apiClient.ts)
 * - Auto re-exchange on 401
 *
 * Not imported by child/parent apps until Phase 1–2.
 */

export const SDK_VERSION = '0.0.0-phase0';

export type BridgeExchangeRequest = {
  growsafeToken: string;
};

export type BridgeExchangeResponse = {
  pfeToken: string;
  role: 'parent' | 'child';
  pfeChildId?: string;
  pfeUserId: string;
  expiresIn: string;
};

export type PfeApiConfig = {
  growsafeBaseUrl: string;
  pfeBaseUrl: string;
};

/** Placeholder — implemented in Phase 1. */
export async function exchangeGrowsafeToken(
  _pfeBaseUrl: string,
  _request: BridgeExchangeRequest,
): Promise<BridgeExchangeResponse> {
  throw new Error(
    '@pfe/mobile-sdk: exchangeGrowsafeToken not implemented yet (Phase 1)',
  );
}
