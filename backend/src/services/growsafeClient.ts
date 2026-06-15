import { env } from '../config/env';
import { BridgeError } from '../errors/bridgeError';
import { logger } from '../utils/logger';

export interface GrowsafeChildRecord {
  idenf: number;
  idp: number;
  nom?: string;
  prenom?: string;
  email?: string;
}

/**
 * Optional HTTP calls to GrowSafe API for child/parent metadata during provisioning.
 * Skipped when GROWSAFE_API_BASE_URL is unset (demo: synthetic parent email only).
 */
export async function fetchParentIdForChild(
  growsafeToken: string,
  idenf: number,
): Promise<number> {
  const base = env.growsafeApiBaseUrl;
  if (!base) {
    throw new BridgeError(
      'GrowSafe API URL not configured; cannot resolve parent for child provisioning',
      503,
    );
  }

  const url = `${base.replace(/\/$/, '')}/enfants/getParentIdByEnfantId/${idenf}`;
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${growsafeToken}` },
  });

  if (!response.ok) {
    logger.warn('GrowSafe getParentIdByEnfantId failed', {
      idenf,
      status: response.status,
    });
    throw new BridgeError('Failed to resolve parent for child', 502);
  }

  const data = (await response.json()) as { parentId?: unknown; idp?: unknown };
  const parentId = Number(data.parentId ?? data.idp);
  if (!Number.isFinite(parentId) || parentId <= 0) {
    throw new BridgeError('Invalid parent id from GrowSafe API', 502);
  }

  return parentId;
}

export async function fetchChildProfile(
  growsafeToken: string,
  idenf: number,
): Promise<GrowsafeChildRecord> {
  const base = env.growsafeApiBaseUrl;
  if (!base) {
    throw new BridgeError('GrowSafe API URL not configured', 503);
  }

  const url = `${base.replace(/\/$/, '')}/enfants/${idenf}`;
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${growsafeToken}` },
  });

  if (!response.ok) {
    throw new BridgeError('Failed to fetch child profile from GrowSafe', 502);
  }

  const data = (await response.json()) as GrowsafeChildRecord;
  const childId = Number(data.idenf);
  const parentId = Number(data.idp);
  if (!Number.isFinite(childId) || childId <= 0) {
    throw new BridgeError('Invalid child profile from GrowSafe API', 502);
  }

  return {
    ...data,
    idenf: childId,
    idp: Number.isFinite(parentId) && parentId > 0 ? parentId : 0,
  };
}

export async function assertChildBelongsToParent(
  growsafeToken: string,
  parentGrowsafeId: number,
  childGrowsafeId: number,
): Promise<GrowsafeChildRecord> {
  const base = env.growsafeApiBaseUrl;
  if (!base) {
    throw new BridgeError('GrowSafe API URL not configured for link-child', 503);
  }

  const url = `${base.replace(/\/$/, '')}/enfants/getAllChildByIdParent/${parentGrowsafeId}`;
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${growsafeToken}` },
  });

  if (!response.ok) {
    throw new BridgeError('Failed to verify child ownership', 403);
  }

  const children = (await response.json()) as GrowsafeChildRecord[];
  const match = children.find((c) => c.idenf === childGrowsafeId);
  if (!match) {
    throw new BridgeError('Child does not belong to this parent', 403);
  }

  return match;
}
