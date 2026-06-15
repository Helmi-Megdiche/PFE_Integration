import { createHash, randomBytes } from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { query } from '../db/pool';
import { BridgeError } from '../errors/bridgeError';
import { logger } from '../utils/logger';
import type {
  CreatePfeChildResult,
  EnsureParentMappedResult,
  EnsurePfeUserResult,
  ExchangeResult,
  GrowsafePayload,
  GrowsafeRole,
  IdentityMap,
} from '../types/bridge.types';
import {
  assertChildBelongsToParent,
  fetchChildProfile,
  fetchParentIdForChild,
} from './growsafeClient';

const PFE_TOKEN_EXPIRY = '7d';

interface RawGrowsafeJwt {
  idp?: number;
  idenf?: number;
  email?: string;
}

function placeholderPasswordHash(): string {
  return createHash('sha256').update(randomBytes(32)).digest('hex');
}

function syntheticParentEmail(parentGrowsafeId: number): string {
  return `growsafe.parent.${parentGrowsafeId}@bridge.internal`;
}

function syntheticChildEmail(childGrowsafeId: number): string {
  return `growsafe.child.${childGrowsafeId}@bridge.internal`;
}

function bridgeScopedEmail(role: GrowsafeRole, growsafeId: number): string {
  return role === 'parent'
    ? syntheticParentEmail(growsafeId)
    : syntheticChildEmail(growsafeId);
}

function buildDisplayName(nom?: string, prenom?: string, fallback?: string): string {
  const parts = [prenom, nom].filter(Boolean).join(' ').trim();
  return parts || fallback || 'GrowSafe User';
}

/** Verify GrowSafe JWT (Option A: shared secret, no issuer check). */
export function verifyGrowsafeToken(token: string): GrowsafePayload {
  if (!token?.trim()) {
    throw new BridgeError('growsafeToken required', 400);
  }

  let decoded: RawGrowsafeJwt;
  try {
    decoded = jwt.verify(token.trim(), env.growsafeJwtSecret, {
      algorithms: ['HS256'],
    }) as RawGrowsafeJwt;
  } catch (err) {
    logger.warn('GrowSafe JWT verification failed', {
      err: err instanceof Error ? err.message : String(err),
    });
    throw new BridgeError('Invalid GrowSafe token', 401);
  }

  const email = typeof decoded.email === 'string' ? decoded.email.trim() : '';
  if (!email) {
    throw new BridgeError('GrowSafe token missing email claim', 401);
  }

  if (typeof decoded.idenf === 'number') {
    const parentFromJwt =
      typeof decoded.idp === 'number' && decoded.idp > 0 ? decoded.idp : undefined;
    return {
      role: 'child',
      growsafeId: decoded.idenf,
      email,
      parentGrowsafeId: parentFromJwt,
    };
  }

  if (typeof decoded.idp === 'number') {
    return {
      role: 'parent',
      growsafeId: decoded.idp,
      email,
    };
  }

  throw new BridgeError('Unknown role in GrowSafe token', 403);
}

export function signPfeToken(
  sub: string,
  role: GrowsafeRole,
  childId?: string,
): string {
  const payload: Record<string, string> = { sub, role };
  if (role === 'child' && childId) {
    payload.childId = childId;
  }

  return jwt.sign(payload, env.jwtSecret, {
    issuer: env.jwtIssuer,
    algorithm: 'HS256',
    expiresIn: PFE_TOKEN_EXPIRY,
  });
}

export async function findIdentityMap(
  role: GrowsafeRole,
  growsafeId: number,
): Promise<IdentityMap | null> {
  const { rows } = await query<{
    id: string;
    growsafe_role: GrowsafeRole;
    growsafe_id: number;
    pfe_user_id: string;
    pfe_child_id: string | null;
  }>(
    `SELECT id, growsafe_role, growsafe_id, pfe_user_id, pfe_child_id
     FROM growsafe_identity_map
     WHERE growsafe_role = $1 AND growsafe_id = $2
     LIMIT 1`,
    [role, growsafeId],
  );

  const row = rows[0];
  if (!row) return null;

  return {
    id: row.id,
    growsafeRole: row.growsafe_role,
    growsafeId: row.growsafe_id,
    pfeUserId: row.pfe_user_id,
    pfeChildId: row.pfe_child_id,
  };
}

export async function findParentMapByPfeUserId(
  pfeUserId: string,
): Promise<IdentityMap | null> {
  const { rows } = await query<{
    id: string;
    growsafe_role: GrowsafeRole;
    growsafe_id: number;
    pfe_user_id: string;
    pfe_child_id: string | null;
  }>(
    `SELECT id, growsafe_role, growsafe_id, pfe_user_id, pfe_child_id
     FROM growsafe_identity_map
     WHERE growsafe_role = 'parent' AND pfe_user_id = $1
     LIMIT 1`,
    [pfeUserId],
  );

  const row = rows[0];
  if (!row) return null;

  return {
    id: row.id,
    growsafeRole: row.growsafe_role,
    growsafeId: row.growsafe_id,
    pfeUserId: row.pfe_user_id,
    pfeChildId: row.pfe_child_id,
  };
}

export async function ensurePfeUser(
  email: string,
  role: GrowsafeRole,
  growsafeId: number,
): Promise<EnsurePfeUserResult> {
  const existingMap = await findIdentityMap(role, growsafeId);
  if (existingMap) {
    if (email && !email.endsWith('@bridge.internal')) {
      await query(
        `UPDATE users SET email = $1 WHERE id = $2 AND email LIKE '%@bridge.internal'`,
        [email, existingMap.pfeUserId],
      );
    }
    return { userId: existingMap.pfeUserId, isNew: false };
  }

  const { rows: byEmail } = await query<{ id: string; role: string }>(
    `SELECT id, role FROM users WHERE email = $1 LIMIT 1`,
    [email],
  );

  if (byEmail[0]) {
    if (byEmail[0].role !== role) {
      const scopedEmail = bridgeScopedEmail(role, growsafeId);
      if (scopedEmail === email) {
        throw new BridgeError('Email already registered with a different role', 409);
      }
      logger.warn('GrowSafe email already used by another PFE role; provisioning with bridge-scoped email', {
        email,
        requestedRole: role,
        existingRole: byEmail[0].role,
        growsafeId,
        scopedEmail,
      });
      return ensurePfeUser(scopedEmail, role, growsafeId);
    }
    if (role === 'parent') {
      await insertIdentityMap(role, growsafeId, byEmail[0].id, undefined);
    }
    return { userId: byEmail[0].id, isNew: false };
  }

  const { rows: inserted } = await query<{ id: string }>(
    `INSERT INTO users (email, role, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [email, role, placeholderPasswordHash()],
  );

  const userId = inserted[0]?.id;
  if (!userId) {
    throw new BridgeError('Failed to create PFE user', 500);
  }

  if (role === 'parent') {
    await insertIdentityMap(role, growsafeId, userId, undefined);
  }

  return { userId, isNew: true };
}

export async function ensureParentMapped(
  parentGrowsafeId: number,
  parentEmail?: string,
): Promise<EnsureParentMappedResult> {
  const existing = await findIdentityMap('parent', parentGrowsafeId);
  if (existing) {
    return { pfeUserId: existing.pfeUserId };
  }

  const email = parentEmail?.trim() || syntheticParentEmail(parentGrowsafeId);
  const { userId } = await ensurePfeUser(email, 'parent', parentGrowsafeId);
  return { pfeUserId: userId };
}

export async function createPfeChild(
  userId: string,
  parentId: string,
  displayName: string,
  birthYear?: number | null,
): Promise<CreatePfeChildResult> {
  const { rows } = await query<{ id: string }>(
    `INSERT INTO children (user_id, parent_id, display_name, birth_year)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [userId, parentId, displayName, birthYear ?? null],
  );

  const childId = rows[0]?.id;
  if (!childId) {
    throw new BridgeError('Failed to create PFE child', 500);
  }

  return { childId };
}

/** Ensure a PFE child row is owned by the parent who linked via GrowSafe. */
export async function ensureChildOwnedByParent(
  pfeChildId: string,
  parentPfeUserId: string,
): Promise<void> {
  const { rowCount } = await query(
    `UPDATE children SET parent_id = $1 WHERE id = $2 AND parent_id IS DISTINCT FROM $1`,
    [parentPfeUserId, pfeChildId],
  );
  if (rowCount && rowCount > 0) {
    logger.info('Reassigned PFE child to bridge parent', {
      pfeChildId,
      parentPfeUserId,
    });
  }
}

export async function insertIdentityMap(
  role: GrowsafeRole,
  growsafeId: number,
  pfeUserId: string,
  pfeChildId?: string,
): Promise<void> {
  await query(
    `INSERT INTO growsafe_identity_map (growsafe_role, growsafe_id, pfe_user_id, pfe_child_id)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (growsafe_role, growsafe_id) DO UPDATE
       SET pfe_user_id = EXCLUDED.pfe_user_id,
           pfe_child_id = COALESCE(EXCLUDED.pfe_child_id, growsafe_identity_map.pfe_child_id),
           updated_at = NOW()`,
    [role, growsafeId, pfeUserId, pfeChildId ?? null],
  );
}

async function provisionParentFromExchange(
  payload: GrowsafePayload,
): Promise<ExchangeResult> {
  const { pfeUserId: userId } = await ensureParentMapped(
    payload.growsafeId,
    payload.email,
  );

  const pfeToken = signPfeToken(userId, 'parent');
  return {
    pfeToken,
    pfeUserId: userId,
    role: 'parent',
    expiresIn: PFE_TOKEN_EXPIRY,
  };
}

async function provisionChildFromExchange(
  payload: GrowsafePayload,
  growsafeToken: string,
): Promise<ExchangeResult> {
  const existing = await findIdentityMap('child', payload.growsafeId);
  if (existing?.pfeChildId) {
    const pfeToken = signPfeToken(
      existing.pfeUserId,
      'child',
      existing.pfeChildId,
    );
    return {
      pfeToken,
      pfeUserId: existing.pfeUserId,
      pfeChildId: existing.pfeChildId,
      role: 'child',
      expiresIn: PFE_TOKEN_EXPIRY,
    };
  }

  let parentGrowsafeId = payload.parentGrowsafeId;
  let nom = payload.nom;
  let prenom = payload.prenom;

  if (env.growsafeApiBaseUrl) {
    try {
      const profile = await fetchChildProfile(growsafeToken, payload.growsafeId);
      parentGrowsafeId = profile.idp;
      nom = profile.nom;
      prenom = profile.prenom;
    } catch (err) {
      if (!parentGrowsafeId) {
        try {
          parentGrowsafeId = await fetchParentIdForChild(
            growsafeToken,
            payload.growsafeId,
          );
        } catch (parentErr) {
          logger.warn('Could not resolve parent id from GrowSafe API; will use fallback', {
            idenf: payload.growsafeId,
            err: parentErr instanceof Error ? parentErr.message : String(parentErr),
          });
        }
      }
    }
  }

  if (!parentGrowsafeId || parentGrowsafeId <= 0) {
    logger.warn('Child has no linked parent (idp); using demo parent id 1 for bridge', {
      idenf: payload.growsafeId,
    });
    parentGrowsafeId = 1;
  }

  const { pfeUserId: parentPfeUserId } = await ensureParentMapped(parentGrowsafeId);

  const { userId: childUserId } = await ensurePfeUser(
    payload.email,
    'child',
    payload.growsafeId,
  );

  const displayName = buildDisplayName(
    nom,
    prenom,
    `Child ${payload.growsafeId}`,
  );

  const { rows: existingChildRows } = await query<{ id: string }>(
    `SELECT id FROM children WHERE user_id = $1 LIMIT 1`,
    [childUserId],
  );

  let pfeChildId = existingChildRows[0]?.id;
  if (!pfeChildId) {
    const created = await createPfeChild(
      childUserId,
      parentPfeUserId,
      displayName,
    );
    pfeChildId = created.childId;
  }

  await insertIdentityMap('child', payload.growsafeId, childUserId, pfeChildId);

  const pfeToken = signPfeToken(childUserId, 'child', pfeChildId);
  return {
    pfeToken,
    pfeUserId: childUserId,
    pfeChildId,
    role: 'child',
    expiresIn: PFE_TOKEN_EXPIRY,
  };
}

/** Main exchange: verify GrowSafe JWT, map IDs, lazy-provision, mint PFE JWT. */
export async function exchangeGrowsafeToken(
  growsafeToken: string,
): Promise<ExchangeResult> {
  const payload = verifyGrowsafeToken(growsafeToken);

  if (payload.role === 'parent') {
    return provisionParentFromExchange(payload);
  }

  return provisionChildFromExchange(payload, growsafeToken);
}

export interface LinkChildResult {
  pfeChildId: string;
  displayName: string;
}

/** Parent-only: link a GrowSafe child idenf to a PFE child UUID. */
export async function linkGrowsafeChild(
  parentPfeUserId: string,
  growsafeChildIdenf: number,
  growsafeToken?: string,
): Promise<LinkChildResult> {
  const parentMap = await findParentMapByPfeUserId(parentPfeUserId);
  if (!parentMap) {
    throw new BridgeError('Parent not linked via bridge; exchange parent token first', 403);
  }

  const { pfeUserId: mappedParentPfeUserId } = await ensureParentMapped(
    parentMap.growsafeId,
  );

  const existingChild = await findIdentityMap('child', growsafeChildIdenf);
  if (existingChild?.pfeChildId) {
    await ensureChildOwnedByParent(existingChild.pfeChildId, mappedParentPfeUserId);
    const { rows } = await query<{ display_name: string }>(
      `SELECT display_name FROM children WHERE id = $1`,
      [existingChild.pfeChildId],
    );
    return {
      pfeChildId: existingChild.pfeChildId,
      displayName: rows[0]?.display_name ?? `Child ${growsafeChildIdenf}`,
    };
  }

  if (!growsafeToken?.trim()) {
    throw new BridgeError('growsafeToken required to verify child ownership', 400);
  }

  const childRecord = await assertChildBelongsToParent(
    growsafeToken.trim(),
    parentMap.growsafeId,
    growsafeChildIdenf,
  );

  const email =
    typeof childRecord.email === 'string' && childRecord.email
      ? childRecord.email
      : `growsafe.child.${growsafeChildIdenf}@bridge.internal`;

  const { userId: childUserId } = await ensurePfeUser(email, 'child', growsafeChildIdenf);

  const displayName = buildDisplayName(
    childRecord.nom,
    childRecord.prenom,
    `Child ${growsafeChildIdenf}`,
  );

  const { childId } = await createPfeChild(
    childUserId,
    mappedParentPfeUserId,
    displayName,
  );

  await insertIdentityMap('child', growsafeChildIdenf, childUserId, childId);

  return { pfeChildId: childId, displayName };
}
