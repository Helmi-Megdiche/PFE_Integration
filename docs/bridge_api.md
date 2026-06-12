# Bridge API — GrowSafe ↔ PFE Identity Exchange

**Status:** Phase 1 implemented (`backend/src/services/bridgeService.ts`, `backend/src/routes/bridge.routes.ts`)  
**Service host:** PFE backend (`backend/`) on port **3000**  
**Consumer:** GrowSafe parent/child apps via `@pfe/mobile-sdk`

---

## Purpose

GrowSafe apps authenticate against **MySQL** (`backends/growsafe`, port 5008) with integer IDs (`idp`, `idenf`).  
The PFE AI layer requires **PostgreSQL** UUIDs and a JWT shaped for `verifyToken` middleware.

The bridge mints a **PFE JWT** after verifying a **GrowSafe JWT**, lazily provisioning `users` + `children` rows and recording the mapping in `growsafe_identity_map`.

---

## Trust models

| Option | Mechanism | Demo | Production |
|--------|-----------|------|------------|
| **A — Shared secret** ✅ recommended for PFE | PFE bridge verifies GrowSafe JWT with the same `JWT_SECRET` | **Use this** | Document as demo-only |
| **B — Introspection** | Bridge calls GrowSafe `GET` profile route with token | Fallback if secrets differ | Preferred for prod |
| **C — Service token** | GrowSafe server calls bridge with mTLS/service credential | Overkill for PFE | Enterprise |

### Option A setup (demo)

Set the **same** `JWT_SECRET` in:

- `backends/growsafe/.env`
- `backend/.env` (PFE)

GrowSafe JWT payloads today:

```json
// Parent login
{ "idp": 12, "email": "parent@example.com" }

// Child login
{ "idenf": 34, "email": "child@example.com" }
```

Role is inferred: presence of `idenf` → `child`; presence of `idp` → `parent`.

---

## Endpoints (Phase 1 implementation)

Base path: `/api/bridge` (mounted **before** `verifyToken` on public routes, or with its own middleware).

### `GET /api/bridge/health`

| | |
|---|---|
| Auth | None |
| Response | `{ "status": "ok" }` |

---

### `POST /api/bridge/exchange`

Exchange a valid GrowSafe JWT for a PFE JWT.

**Request**

```http
POST /api/bridge/exchange HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "growsafeToken": "<GrowSafe JWT from login>"
}
```

Alternative (optional): `Authorization: Bearer <GrowSafe JWT>` instead of body field.

**Success — 200**

```json
{
  "pfeToken": "eyJhbGciOiJIUzI1NiIs...",
  "role": "child",
  "pfeUserId": "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  "pfeChildId": "33333333-3333-3333-3333-333333333333",
  "expiresIn": "7d"
}
```

Parent response omits `pfeChildId` or sets it to `null`.

**PFE JWT claims** (must satisfy `backend/src/middleware/verifyToken.ts`):

```json
{
  "sub": "<pfeUserId UUID>",
  "role": "parent | child",
  "childId": "<pfeChildId UUID, child only>",
  "iss": "pfe-parental-control",
  "exp": ...
}
```

**Errors**

| Status | Body | Cause |
|--------|------|-------|
| 400 | `{ "error": "growsafeToken required" }` | Missing token |
| 401 | `{ "error": "Invalid GrowSafe token" }` | Verification failed |
| 403 | `{ "error": "Unknown role in token" }` | Neither `idp` nor `idenf` |
| 500 | `{ "error": "Provisioning failed" }` | DB error during lazy create |
| 503 | `{ "error": "Bridge disabled in production" }` | If gated by env flag |

---

### `POST /api/bridge/link-child` (parent only)

Explicitly map a GrowSafe child to PFE before AI calls. Requires **PFE parent JWT** (from prior parent exchange).

**Request**

```http
POST /api/bridge/link-child HTTP/1.1
Authorization: Bearer <PFE parent JWT>
Content-Type: application/json

{
  "growsafeChildIdenf": 34
}
```

**Success — 200**

```json
{
  "pfeChildId": "33333333-3333-3333-3333-333333333333",
  "displayName": "Ahmed"
}
```

Ensures parent is mapped, fetches child from GrowSafe (Option B) or trusts `idenf`, provisions PFE `children` row if missing.

---

## Lazy provisioning algorithm

```mermaid
sequenceDiagram
    participant App
    participant Bridge
    participant PG as PFE PostgreSQL
    participant GS as GrowSafe MySQL

    App->>Bridge: POST /exchange { growsafeToken }
    Bridge->>Bridge: verify JWT, infer role + growsafe_id
    Bridge->>PG: SELECT growsafe_identity_map
    alt not mapped
        Bridge->>PG: upsert users (placeholder password_hash)
        opt role = child
            Bridge->>PG: ensure parent mapped (idp from GrowSafe)
            Bridge->>PG: INSERT children
        end
        Bridge->>PG: INSERT growsafe_identity_map
    end
    Bridge->>Bridge: sign PFE JWT (sub, role, childId)
    Bridge-->>App: pfeToken + ids
```

**Ordering rule:** Child provisioning **must** ensure parent `growsafe_identity_map` exists first (`children.parent_id` FK).

**Idempotency:** `UNIQUE (growsafe_role, growsafe_id)` — safe to call `/exchange` on every app launch.

---

## Mobile SDK usage (Phase 2)

```typescript
// After GrowSafe login (existing AuthProvider)
const gsToken = user.token;
const { pfeToken, pfeChildId } = await exchangeGrowsafeToken(PFE_API, { growsafeToken: gsToken });
// Store pfeToken; on 401 from PFE API → re-exchange
```

See `packages/pfe-mobile-sdk/src/index.ts` (scaffold).

---

## Database

Migration: `backend/src/db/migrations/016_identity_bridge.sql`  
**Do not run until Phase 1** — file is drafted in Phase 0.

---

## Security notes (demo vs production)

- Option A shares one secret across two backends — acceptable for PFE demo, not for production.
- PFE `users.password_hash` for provisioned rows is a random placeholder; GrowSafe remains the password authority.
- Phase 4 should add parent–child ownership checks on all PFE `:childId` routes.

---

## Related

- `docs/integration_guide-plan.md` — full roadmap
- `docs/foreground_detection_decision.md` — native UsageStats overlap
- `docs/INTEGRATION_SETUP.md` — run both backends locally
