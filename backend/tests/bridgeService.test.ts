import jwt from 'jsonwebtoken';

jest.mock('../src/config/env', () => ({
  env: {
    jwtSecret: 'test-pfe-secret',
    jwtIssuer: 'pfe-parental-control',
    growsafeJwtSecret: 'test-growsafe-secret',
    growsafeApiBaseUrl: 'http://localhost:5008',
  },
}));

jest.mock('../src/db/pool', () => ({
  query: jest.fn(),
}));

jest.mock('../src/services/growsafeClient', () => ({
  fetchChildProfile: jest.fn(),
  fetchParentIdForChild: jest.fn(),
  assertChildBelongsToParent: jest.fn(),
}));

import { query } from '../src/db/pool';
import {
  fetchChildProfile,
  fetchParentIdForChild,
} from '../src/services/growsafeClient';
import {
  ensureParentMapped,
  exchangeGrowsafeToken,
  findIdentityMap,
  signPfeToken,
  verifyGrowsafeToken,
} from '../src/services/bridgeService';

const mockedQuery = query as jest.Mock;
const mockedFetchChildProfile = fetchChildProfile as jest.Mock;
const mockedFetchParentId = fetchParentIdForChild as jest.Mock;

const identityMaps: Array<{
  growsafe_role: string;
  growsafe_id: number;
  pfe_user_id: string;
  pfe_child_id: string | null;
}> = [];

const users: Array<{ id: string; email: string; role: string }> = [];
const children: Array<{ id: string; user_id: string; parent_id: string }> = [];

function signGrowsafeParent(idp: number, email: string): string {
  return jwt.sign({ idp, email }, 'test-growsafe-secret', { expiresIn: '1d' });
}

function signGrowsafeChild(idenf: number, email: string): string {
  return jwt.sign({ idenf, email }, 'test-growsafe-secret', { expiresIn: '7d' });
}

function setupInMemoryDbMock(): void {
  identityMaps.length = 0;
  users.length = 0;
  children.length = 0;

  mockedQuery.mockImplementation(async (sql: string, params?: unknown[]) => {
    if (sql.includes('FROM growsafe_identity_map')) {
      const role = params?.[0] as string;
      const growsafeId = params?.[1] as number;
      const row = identityMaps.find(
        (m) => m.growsafe_role === role && m.growsafe_id === growsafeId,
      );
      if (!row) return { rows: [] };
      return {
        rows: [
          {
            id: 'map-row',
            growsafe_role: row.growsafe_role,
            growsafe_id: row.growsafe_id,
            pfe_user_id: row.pfe_user_id,
            pfe_child_id: row.pfe_child_id,
          },
        ],
      };
    }

    if (sql.includes("growsafe_role = 'parent' AND pfe_user_id")) {
      const pfeUserId = params?.[0] as string;
      const row = identityMaps.find(
        (m) => m.growsafe_role === 'parent' && m.pfe_user_id === pfeUserId,
      );
      if (!row) return { rows: [] };
      return {
        rows: [
          {
            id: 'map-parent',
            growsafe_role: 'parent',
            growsafe_id: row.growsafe_id,
            pfe_user_id: row.pfe_user_id,
            pfe_child_id: null,
          },
        ],
      };
    }

    if (sql.includes('FROM users WHERE email')) {
      const email = params?.[0] as string;
      const row = users.find((u) => u.email === email);
      return { rows: row ? [{ id: row.id, role: row.role }] : [] };
    }

    if (sql.includes('INSERT INTO users')) {
      const email = params?.[0] as string;
      const role = params?.[1] as string;
      const id = role === 'parent' ? `parent-${users.length + 1}` : `child-${users.length + 1}`;
      users.push({ id, email, role });
      return { rows: [{ id }] };
    }

    if (sql.includes('INSERT INTO growsafe_identity_map')) {
      const role = params?.[0] as string;
      const growsafeId = params?.[1] as number;
      const pfeUserId = params?.[2] as string;
      const pfeChildId = (params?.[3] as string | null) ?? null;
      const existing = identityMaps.findIndex(
        (m) => m.growsafe_role === role && m.growsafe_id === growsafeId,
      );
      const entry = {
        growsafe_role: role,
        growsafe_id: growsafeId,
        pfe_user_id: pfeUserId,
        pfe_child_id: pfeChildId,
      };
      if (existing >= 0) {
        identityMaps[existing] = entry;
      } else {
        identityMaps.push(entry);
      }
      return { rows: [], rowCount: 1 };
    }

    if (sql.includes('INSERT INTO children')) {
      const userId = params?.[0] as string;
      const parentId = params?.[1] as string;
      const id = `child-row-${children.length + 1}`;
      children.push({ id, user_id: userId, parent_id: parentId });
      return { rows: [{ id }] };
    }

    if (sql.includes('SELECT id FROM children WHERE user_id')) {
      const userId = params?.[0] as string;
      const row = children.find((c) => c.user_id === userId);
      return { rows: row ? [{ id: row.id }] : [] };
    }

    if (sql.includes('UPDATE users SET email')) {
      return { rows: [], rowCount: 1 };
    }

    return { rows: [] };
  });
}

describe('verifyGrowsafeToken', () => {
  it('parses parent payload from idp claim', () => {
    const token = signGrowsafeParent(42, 'parent@test.com');
    const payload = verifyGrowsafeToken(token);
    expect(payload).toEqual({
      role: 'parent',
      growsafeId: 42,
      email: 'parent@test.com',
    });
  });

  it('parses child payload from idenf claim', () => {
    const token = signGrowsafeChild(7, 'child@test.com');
    const payload = verifyGrowsafeToken(token);
    expect(payload).toEqual({
      role: 'child',
      growsafeId: 7,
      email: 'child@test.com',
    });
  });

  it('rejects invalid token', () => {
    expect(() => verifyGrowsafeToken('not-a-jwt')).toThrow('Invalid GrowSafe token');
  });
});

describe('signPfeToken', () => {
  it('includes childId for child role', () => {
    const token = signPfeToken('user-uuid', 'child', 'child-uuid');
    const decoded = jwt.verify(token, 'test-pfe-secret', {
      issuer: 'pfe-parental-control',
    }) as jwt.JwtPayload;
    expect(decoded.sub).toBe('user-uuid');
    expect(decoded.role).toBe('child');
    expect(decoded.childId).toBe('child-uuid');
  });
});

describe('exchangeGrowsafeToken — parent', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setupInMemoryDbMock();
  });

  it('provisions new parent user and returns PFE JWT', async () => {
    const token = signGrowsafeParent(10, 'newparent@test.com');
    const result = await exchangeGrowsafeToken(token);

    expect(result.role).toBe('parent');
    expect(result.pfeUserId).toMatch(/^parent-/);
    expect(identityMaps.some((m) => m.growsafe_role === 'parent' && m.growsafe_id === 10)).toBe(
      true,
    );
  });

  it('returns existing mapping without creating a new user', async () => {
    identityMaps.push({
      growsafe_role: 'parent',
      growsafe_id: 10,
      pfe_user_id: 'existing-parent-uuid',
      pfe_child_id: null,
    });

    const token = signGrowsafeParent(10, 'parent@test.com');
    const result = await exchangeGrowsafeToken(token);

    expect(result.pfeUserId).toBe('existing-parent-uuid');
    expect(users.length).toBe(0);
  });

  it('provisions parent with bridge-scoped email when real email is already a child user', async () => {
    users.push({
      id: 'child-user-uuid',
      email: 'shared@test.com',
      role: 'child',
    });

    const token = signGrowsafeParent(2, 'shared@test.com');
    const result = await exchangeGrowsafeToken(token);

    expect(result.role).toBe('parent');
    expect(result.pfeUserId).toMatch(/^parent-/);
    expect(users.some((u) => u.email === 'growsafe.parent.2@bridge.internal' && u.role === 'parent')).toBe(
      true,
    );
    expect(
      identityMaps.some(
        (m) => m.growsafe_role === 'parent' && m.growsafe_id === 2 && m.pfe_user_id === result.pfeUserId,
      ),
    ).toBe(true);
  });
});

describe('exchangeGrowsafeToken — child', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setupInMemoryDbMock();
    mockedFetchChildProfile.mockResolvedValue({
      idenf: 5,
      idp: 10,
      nom: 'Dupont',
      prenom: 'Lea',
      email: 'child@test.com',
    });
  });

  it('ensures parent is mapped before creating child', async () => {
    const token = signGrowsafeChild(5, 'child@test.com');
    const result = await exchangeGrowsafeToken(token);

    expect(result.role).toBe('child');
    expect(result.pfeChildId).toMatch(/^child-row-/);
    expect(
      identityMaps.some((m) => m.growsafe_role === 'parent' && m.growsafe_id === 10),
    ).toBe(true);
    expect(
      identityMaps.some(
        (m) => m.growsafe_role === 'child' && m.growsafe_id === 5 && m.pfe_child_id,
      ),
    ).toBe(true);
    expect(mockedFetchChildProfile).toHaveBeenCalledWith(token, 5);
  });

  it('returns existing child mapping', async () => {
    identityMaps.push({
      growsafe_role: 'child',
      growsafe_id: 5,
      pfe_user_id: 'child-user-uuid',
      pfe_child_id: 'existing-child-uuid',
    });

    const token = signGrowsafeChild(5, 'child@test.com');
    const result = await exchangeGrowsafeToken(token);

    expect(result.pfeChildId).toBe('existing-child-uuid');
    expect(mockedFetchChildProfile).not.toHaveBeenCalled();
  });
});

describe('ensureParentMapped', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setupInMemoryDbMock();
  });

  it('returns existing parent map without insert', async () => {
    identityMaps.push({
      growsafe_role: 'parent',
      growsafe_id: 99,
      pfe_user_id: 'parent-uuid',
      pfe_child_id: null,
    });

    const result = await ensureParentMapped(99);
    expect(result.pfeUserId).toBe('parent-uuid');
    expect(users.length).toBe(0);
  });
});

describe('findIdentityMap', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setupInMemoryDbMock();
  });

  it('maps database row to IdentityMap', async () => {
    identityMaps.push({
      growsafe_role: 'child',
      growsafe_id: 3,
      pfe_user_id: 'u1',
      pfe_child_id: 'c1',
    });

    const map = await findIdentityMap('child', 3);
    expect(map).toEqual({
      id: 'map-row',
      growsafeRole: 'child',
      growsafeId: 3,
      pfeUserId: 'u1',
      pfeChildId: 'c1',
    });
  });
});

describe('child provisioning fallback', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setupInMemoryDbMock();
    mockedFetchChildProfile.mockRejectedValue(new Error('profile failed'));
    mockedFetchParentId.mockResolvedValue(10);
  });

  it('uses fetchParentIdForChild when profile fetch fails', async () => {
    const token = signGrowsafeChild(5, 'child@test.com');
    const result = await exchangeGrowsafeToken(token);

    expect(mockedFetchParentId).toHaveBeenCalledWith(token, 5);
    expect(result.pfeChildId).toMatch(/^child-row-/);
  });
});
