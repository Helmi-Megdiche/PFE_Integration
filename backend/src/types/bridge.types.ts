export type GrowsafeRole = 'parent' | 'child';

export interface GrowsafePayload {
  role: GrowsafeRole;
  growsafeId: number;
  email: string;
  /** Present on child tokens when resolved via GrowSafe API. */
  parentGrowsafeId?: number;
  nom?: string;
  prenom?: string;
}

export interface IdentityMap {
  id: string;
  growsafeRole: GrowsafeRole;
  growsafeId: number;
  pfeUserId: string;
  pfeChildId: string | null;
}

export interface ExchangeResult {
  pfeToken: string;
  pfeUserId: string;
  pfeChildId?: string;
  role: GrowsafeRole;
  expiresIn: string;
}

export interface EnsurePfeUserResult {
  userId: string;
  isNew: boolean;
}

export interface EnsureParentMappedResult {
  pfeUserId: string;
}

export interface CreatePfeChildResult {
  childId: string;
}
