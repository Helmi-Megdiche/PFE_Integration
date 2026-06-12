# Integration Guide & Plan — GrowSafe × PFE AI Layer

**Status:** Phase 0 **executed** (repo prep + docs; no app code changed)
**Owner:** Helmi Megdiche — PFE / ESPRIT
**Integration repo:** https://github.com/Helmi-Megdiche/PFE_Integration
**Scope of this document:** A detailed, buildable integration plan for merging the PFE AI monitoring layer (`MobileApp/` + PFE `backend/`) into the existing GrowSafe product, **child app first** (more complex), then the parent app. Includes backend bridge design, monorepo layout, and explicit limitation mitigations.

> **Hard constraint for Phase 0:** design and documentation only. No production code is modified. All code blocks below are *proposed* sketches, clearly marked, not edits.

---

## Table of Contents

1. [Why integration is hard (the real problem)](#1-why-integration-is-hard-the-real-problem)
2. [Current system inventory](#2-current-system-inventory)
3. [Target architecture](#3-target-architecture)
4. [The core blocker: two identities, two databases](#4-the-core-blocker-two-identities-two-databases)
5. [Backend bridge design](#5-backend-bridge-design)
6. [Monorepo layout](#6-monorepo-layout)
7. [Phase plan overview](#7-phase-plan-overview)
8. [CHILD APP integration (complex — do first)](#8-child-app-integration-complex--do-first)
9. [PARENT APP integration (do second)](#9-parent-app-integration-do-second)
10. [Limitation register & mitigations](#10-limitation-register--mitigations)
11. [Phase 0 concrete checklist](#11-phase-0-concrete-checklist)
12. [Risk register](#12-risk-register)
13. [Appendix: key file references](#13-appendix-key-file-references)

---

## 1. Why integration is hard (the real problem)

The PFE pre-final report states the gap honestly (`PFE_Intedration/docs/PREFINAL_REPORT.md` §4.1):

> *"Not plugged into existing parent/child apps… The deliverable is one child React Native app and a web parent dashboard — not a native parent app or host-product integration layer."*

So we are not "adding a feature". We are **fusing two independently built products** that disagree on almost every axis:

| Axis | GrowSafe (Lezarts) | PFE AI layer |
|------|--------------------|--------------|
| Backend runtime | Express + **Sequelize** | Express + raw **pg** (TypeScript) |
| **Database engine** | **MySQL** (port 3306) | **PostgreSQL** (port 5433/local) |
| Primary keys | **Integer** (`idenf`, `idp`) | **UUID** (`users.id`, `children.id`) |
| Auth payload | GrowSafe JWT (`idenf`, `idp`, custom) | PFE JWT `{ sub, role, childId }`, issuer `pfe-parental-control`, HS256 |
| Child app RN | **0.84.1** / React 19 | **0.74.5** / React 18 |
| Parent app | Expo 54 / RN 0.81.5 | (no native parent app) |
| Native package | `com.myapp` | `com.mobileapp` |
| API port | 5008 | 3000 |

The integration plan must therefore solve **four** distinct problems, in order of difficulty:

1. **Identity bridge** (MySQL int IDs ↔ PostgreSQL UUIDs, two JWTs).
2. **Native module merge** across two different React Native versions and two app packages.
3. **Dual-API client** so one app talks to both backends.
4. **Monorepo hygiene** so all of it is versioned together (today the GrowSafe backend is not even in the repo).

---

## 2. Current system inventory

```mermaid
graph TB
    subgraph GS["GrowSafe stack — WORKING classic control"]
        direction TB
        GPA["GrowSafe Parent App<br/>Expo 54 · RN 0.81 · expo-router"]
        GCA["GrowSafe Child App<br/>com.myapp · RN 0.84"]
        GBE["BackendGrowSafeRealProject<br/>Express + Sequelize<br/>MySQL :3306 · API :5008"]
        GPA -->|axios + JWT| GBE
        GCA -->|fetch + JWT| GBE
    end

    subgraph PFE["PFE AI stack — MATURE standalone"]
        direction TB
        MA["MobileApp (AI child)<br/>com.mobileapp · RN 0.74"]
        PBE["PFE backend<br/>Express + pg<br/>PostgreSQL · API :3000"]
        WEB["demo_dashboard.html<br/>web parent dashboard"]
        MA -->|fetch + PFE JWT| PBE
        WEB --> PBE
    end

    style GS fill:#fef3c7,stroke:#d97706
    style PFE fill:#dbeafe,stroke:#2563eb
```

**Repository membership today:**

| Component | In `PFE_Integration`? | Notes |
|-----------|----------------------|-------|
| `backend/` (PFE, PostgreSQL) | ✅ | TypeScript, JWT, missions/scores |
| `MobileApp/` (AI child) | ✅ | Native OCR/overlay/NSFW |
| `childVersionGrowSfaeAtLezarts.digital-main/` | ✅ | GrowSafe child |
| `GrowSafeParentAppLezartsDigital-main/` | ✅ | Pushed this session |
| `BackendGrowSafeRealProject-main/` (MySQL) | ❌ **MISSING** | Lives only in workspace root |
| `BackOfficeGrowSaffeLatestVersionLezarts-main/` | ❌ | Admin back-office (Next.js) |

---

## 3. Target architecture

```mermaid
graph TB
    subgraph Child["GrowSafe Child Device (Android)"]
        UI["GrowSafe Child UI<br/>tasks · gifts · messenger · blocking"]
        AI["AI pipeline (ported from MobileApp)<br/>capture · OCR · NSFW · missions"]
        SDK["pfe-mobile-sdk (shared TS)<br/>apiClient · types"]
        UI --> SDK
        AI --> SDK
    end

    subgraph Parent["GrowSafe Parent Device (Android)"]
        PUI["GrowSafe Parent UI"]
        PAI["AI dashboard screens<br/>scores · missions approval · alerts"]
        PSDK["pfe-mobile-sdk (shared TS)"]
        PUI --> PSDK
        PAI --> PSDK
    end

    subgraph Bridge["Integration / Bridge layer (NEW)"]
        BR["Auth bridge service<br/>GrowSafe JWT → PFE JWT<br/>ID mapping (int ↔ UUID)"]
        MAP[("child_identity_map<br/>growsafe_idenf ↔ pfe_child_uuid")]
        BR --> MAP
    end

    subgraph Backends["Backends"]
        GBE["GrowSafe API :5008<br/>MySQL"]
        PBE["PFE API :3000<br/>PostgreSQL"]
    end

    SDK -->|GrowSafe JWT| GBE
    SDK -->|exchange| BR
    SDK -->|PFE JWT| PBE
    PSDK -->|GrowSafe JWT| GBE
    PSDK -->|exchange| BR
    PSDK -->|PFE JWT| PBE
    BR --> GBE
    BR --> PBE

    style Bridge fill:#dcfce7,stroke:#16a34a
    style Backends fill:#f1f5f9,stroke:#64748b
```

**Design principle:** *Keep both backends. Do not migrate data.* Add a thin **bridge** that maps identities and mints PFE tokens. This is the lowest-risk path that still gives a true end-to-end integration for the PFE defense.

---

## 4. The core blocker: two identities, two databases

The PFE backend schema requires a `users` row (UUID, role) and a `children` row (UUID) for every child:

```3:18:c:\Users\helmi\OneDrive\Bureau\PFE-Docs\Integration_PFE\PFE_Intedration\backend\src\db\migrations\000_init.sql
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('parent', 'child')),
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS children (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  parent_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  display_name VARCHAR(100) NOT NULL,
  birth_year INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

The PFE JWT verifier expects exactly this shape:

```7:15:c:\Users\helmi\OneDrive\Bureau\PFE-Docs\Integration_PFE\PFE_Intedration\backend\src\middleware\verifyToken.ts
function isValidPayload(decoded: unknown): decoded is JwtPayload {
  if (!decoded || typeof decoded !== 'object') return false;
  const p = decoded as Record<string, unknown>;
  return (
    typeof p.sub === 'string' &&
    (p.role === 'parent' || p.role === 'child') &&
    (p.childId === undefined || typeof p.childId === 'string')
  );
}
```

Meanwhile GrowSafe identifies a child by an **integer** `idenf` in MySQL. So we must build a **mapping** that, given a GrowSafe child, guarantees a corresponding PFE `users`+`children` pair exists and returns its UUID.

### 4.1 Identity mapping table (new, lives in PFE PostgreSQL)

> Proposed migration sketch — `backend/src/db/migrations/016_identity_bridge.sql` (NOT created yet):

```sql
-- Maps GrowSafe MySQL integer IDs to PFE PostgreSQL UUIDs.
CREATE TABLE IF NOT EXISTS growsafe_identity_map (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  growsafe_role   VARCHAR(20) NOT NULL CHECK (growsafe_role IN ('parent','child')),
  growsafe_id     INTEGER NOT NULL,          -- idenf or idp
  pfe_user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pfe_child_id    UUID REFERENCES children(id) ON DELETE CASCADE, -- null for parents
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (growsafe_role, growsafe_id)
);
```

**Why store the map in PFE PostgreSQL (not GrowSafe MySQL)?**
- The bridge always needs the PFE UUIDs; co-locating with `users`/`children` keeps FK integrity.
- GrowSafe MySQL stays untouched (lower blast radius, no Sequelize model churn).

---

## 5. Backend bridge design

The bridge is a **token-exchange + lazy-provisioning** service. The recommended placement is a **new module inside the PFE backend** (`backend/src/routes/bridge.routes.ts`), so all PFE-side DB writes stay in one process.

### 5.1 Exchange flow

```mermaid
sequenceDiagram
    autonumber
    participant App as Child/Parent App
    participant GS as GrowSafe API :5008 (MySQL)
    participant BR as PFE Bridge :3000
    participant PFE as PFE core API :3000 (PostgreSQL)

    App->>GS: POST /parents/login or /enfants/login
    GS-->>App: GrowSafe JWT (+ idenf / idp, profile)

    App->>BR: POST /api/bridge/exchange<br/>{ growsafeToken }
    Note over BR: 1. Verify GrowSafe JWT (shared secret or GS introspection)<br/>2. Look up growsafe_identity_map<br/>3. If missing → provision users + children (+ map row)<br/>4. Mint PFE JWT { sub, role, childId }
    BR-->>App: { pfeToken, pfeChildId, expiresIn }

    App->>PFE: GET /api/scores/:childId (PFE JWT)
    PFE-->>App: scores / missions / events
```

### 5.2 Endpoint contract (proposed)

| Method | Path | Auth | Body | Returns |
|--------|------|------|------|---------|
| POST | `/api/bridge/exchange` | GrowSafe JWT in body or header | `{ growsafeToken }` | `{ pfeToken, pfeChildId?, role, expiresIn }` |
| GET | `/api/bridge/health` | none | — | `{ status: "ok" }` |
| POST | `/api/bridge/link-child` | parent PFE JWT | `{ growsafeChildIdenf }` | `{ pfeChildId }` |

### 5.3 Trust model between the two backends

Three options, pick by available time:

| Option | How GrowSafe JWT is trusted by bridge | Effort | Recommended |
|--------|----------------------------------------|--------|-------------|
| **A. Shared secret** | Both backends sign/verify HS256 with the same `JWT_SECRET`; bridge verifies GrowSafe token directly | Low | ✅ for PFE demo |
| **B. Introspection** | Bridge calls GrowSafe `GET /parents/me` (or `/enfants/me`) with the token to validate + fetch profile | Medium | If secrets cannot be shared |
| **C. mTLS / service token** | GrowSafe calls bridge with a service credential | High | Production only |

**Recommendation:** **Option A** for the PFE deliverable, documented as "demo trust" with Option B noted as the production hardening path. The PFE `env.ts` already centralizes the secret:

```13:26:c:\Users\helmi\OneDrive\Bureau\PFE-Docs\Integration_PFE\PFE_Intedration\backend\src\config\env.ts
export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: requireEnv('DATABASE_URL'),
  jwtSecret: requireEnv('JWT_SECRET'),
  jwtIssuer: process.env.JWT_ISSUER ?? 'pfe-parental-control',
  ...
```

### 5.4 Lazy provisioning algorithm (bridge `/exchange`)

> Pseudocode — proposed `backend/src/services/bridgeService.ts` (NOT created yet):

```ts
async function exchange(growsafeToken: string): Promise<ExchangeResult> {
  const gs = verifyGrowsafeToken(growsafeToken);        // {{ role, idenf|idp, email, name }}
  const role = gs.role;                                  // 'parent' | 'child'
  const growsafeId = role === 'child' ? gs.idenf : gs.idp;

  // 1. Already mapped?
  let map = await findMap(role, growsafeId);
  if (!map) {
    // 2. Provision PFE user (+ child) lazily
    const user = await upsertPfeUser({ email: gs.email, role });
    let pfeChildId: string | undefined;
    if (role === 'child') {
      const parentMap = await ensureParentMapped(gs.parentIdp);   // recursion-safe
      const child = await insertPfeChild({
        userId: user.id,
        parentId: parentMap.pfeUserId,
        displayName: gs.name,
        birthYear: gs.birthYear ?? null,
      });
      pfeChildId = child.id;
    }
    map = await insertMap({ role, growsafeId, pfeUserId: user.id, pfeChildId });
  }

  // 3. Mint PFE JWT matching verifyToken() shape
  const pfeToken = signPfe({
    sub: map.pfeUserId,
    role,
    childId: map.pfeChildId,           // undefined for parent
  });
  return { pfeToken, pfeChildId: map.pfeChildId, role, expiresIn: '7d' };
}
```

**Key correctness rules:**
- Child provisioning must first ensure the **parent** is mapped (so `children.parent_id` FK is valid).
- `upsertPfeUser` keys on `email` (PFE `users.email` is UNIQUE) — handles re-login.
- A random `password_hash` placeholder is stored (PFE auth is not used directly; GrowSafe owns passwords).
- The minted token is **byte-compatible** with `verifyToken.ts` (`sub`, `role`, optional `childId`, issuer, HS256).

---

## 6. Monorepo layout

### 6.1 Problems with the current layout

- GrowSafe MySQL backend is **not in the repo** → the integrated product can't be checked out and run from one clone.
- Folder names are inconsistent (`-main` suffixes, a typo remote `PFE_Intedration`).
- No shared TypeScript package → the AI `apiClient` would be copy-pasted into child and parent.

### 6.2 Proposed target layout

```text
PFE_Integration/
├── apps/
│   ├── child/                  # GrowSafe child (was childVersionGrowSfae…)  RN 0.84
│   ├── parent/                 # GrowSafe parent (was GrowSafeParentApp…)    Expo 54
│   └── ai-child-reference/     # MobileApp (kept as reference / source of native modules)
├── backends/
│   ├── growsafe/               # BackendGrowSafeRealProject (MySQL :5008)  ← BRING IN
│   └── pfe/                    # PFE backend (PostgreSQL :3000) + bridge module
├── packages/
│   └── pfe-mobile-sdk/         # shared TS: apiClient, types, bridge client, risk types
├── native/
│   └── pfe-screen-ai/          # extracted com.mobileapp native modules (Android lib)
├── docs/
│   ├── PREFINAL_REPORT.md
│   ├── integration_guide-plan.md   # this file
│   └── bridge_api.md               # (to write)
├── scripts/
└── README.md
```

> **Phase-0 reality:** we do **not** physically move folders yet (it would break the parent app commit + dev copies in `C:\dev`). Section 11 lists this as a *documented, deferred* refactor. The immediate Phase-0 action is to **add the GrowSafe backend** to the repo and **scaffold** `packages/pfe-mobile-sdk` and `backends/pfe/.../bridge`.

### 6.3 Migration mapping (when we do move)

| Current | Target |
|---------|--------|
| `childVersionGrowSfaeAtLezarts.digital-main/` | `apps/child/` |
| `GrowSafeParentAppLezartsDigital-main/` | `apps/parent/` |
| `MobileApp/` | `apps/ai-child-reference/` + `native/pfe-screen-ai/` |
| `BackendGrowSafeRealProject-main/` | `backends/growsafe/` |
| `backend/` (PFE) | `backends/pfe/` |

---

## 7. Phase plan overview

```mermaid
flowchart LR
    P0["Phase 0<br/>Bridge design + repo prep<br/>(THIS DOC)"]
    P1["Phase 1<br/>Bridge service + identity map<br/>backend only"]
    P2["Phase 2<br/>CHILD APP integration<br/>native + JS + dual API"]
    P3["Phase 3<br/>PARENT APP integration<br/>AI dashboard screens"]
    P4["Phase 4<br/>Monorepo refactor + hardening"]

    P0 --> P1 --> P2 --> P3 --> P4
    style P0 fill:#dcfce7,stroke:#16a34a
    style P2 fill:#fee2e2,stroke:#dc2626
```

| Phase | Goal | Est. effort | Touches code? |
|-------|------|-------------|---------------|
| **0** | This plan + bring GrowSafe backend into repo + scaffolds | 1–2 days | repo/docs only |
| **1** | Bridge `/exchange` + identity map + migration | 2–3 days | PFE backend |
| **2** | **Child app**: native merge + AI pipeline + dual API | 1–2.5 weeks | child app (heavy) |
| **3** | **Parent app**: scores/missions/alerts screens | ~1 week | parent app |
| **4** | Folder refactor, multi-child, auth hardening | 1–2 weeks | all |

---

## 8. CHILD APP integration (complex — do first)

This is the hardest piece because it requires **native Android module surgery across two RN versions** plus a background pipeline. We tackle it first so the rest is downhill.

### 8.1 What we are merging

From `MobileApp/` (package `com.mobileapp`, RN 0.74) into the GrowSafe child (`com.myapp`, RN 0.84):

| Layer | Source (MobileApp) | Action |
|-------|--------------------|--------|
| Native screen capture | `screencapture/ScreenCaptureModule.java` | Port → `com.myapp.screencapture` |
| Foreground app | `foreground/ForegroundAppModule.java` | Port (GrowSafe already has UsageStats code — reconcile) |
| Overlay missions | `overlay/*.java` | Port → `com.myapp.overlay` |
| NSFW TFLite | `nsfw/NsfwTfliteModule.java` + model asset | Port + copy `assets/models/nsfw.tflite` |
| MediaProjection service | `MediaProjectionForegroundService.java` | Port + manifest service entry |
| JS pipeline | `src/hooks/useScreenshotCapture.ts`, `utils/*`, `services/*`, `missions/*`, `native/*` | Port into child app TS |
| Screens | `MonitorScreen`, `MissionScreen`, mission games | Add to drawer |

### 8.2 Native merge strategy

```mermaid
flowchart TB
    A["MobileApp native modules<br/>com.mobileapp (RN 0.74)"]
    B{"RN API compatibility<br/>0.74 → 0.84?"}
    C["Direct port<br/>rename package com.mobileapp → com.myapp"]
    D["Adapt to RN 0.84<br/>new arch / ReactPackage signatures"]
    E["Register in MainApplication.kt<br/>add packages to PackageList"]
    F["Merge AndroidManifest permissions<br/>+ services"]
    G["Gradle: ML Kit + TFLite deps"]
    H["Device smoke test"]

    A --> B
    B -->|mostly same| C
    B -->|breaking| D
    C --> E
    D --> E
    E --> F --> G --> H
```

The child app already uses the **new RN architecture** and registers a single package:

```10:19:c:\Users\helmi\OneDrive\Bureau\PFE-Docs\Integration_PFE\childVersionGrowSfaeAtLezarts.digital-main\android\app\src\main\java\com\myapp\MainApplication.kt
class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList = PackageList(this).packages.apply {
        add(MyAppPackage())
      },
    )
  }
  ...
```

> Proposed change (Phase 2, NOT now): register the ported AI packages alongside `MyAppPackage()`:

```kotlin
packageList = PackageList(this).packages.apply {
  add(MyAppPackage())
  add(ScreenCapturePackage())   // ported
  add(ForegroundAppPackage())   // ported (reconcile with existing UsageStats)
  add(OverlayPackage())         // ported
  add(NsfwTflitePackage())      // ported
}
```

**RN version risk:** MobileApp native code targets RN 0.74; the child app is RN 0.84 with the **new architecture (Fabric/TurboModules-capable)**. Old-style `ReactContextBaseJavaModule` modules still work via interop, but:
- `ReactPackage.createNativeModules` signatures are stable → likely **direct port**.
- Event emitters (`RCTDeviceEventEmitter`) are stable → OK.
- Gradle plugin + Kotlin version differences → **expect build friction**, resolve per-error.

**Native conflict to reconcile:** GrowSafe child already has UsageStats (`com.myapp.timetracker`, `com.myapp.timeManagment`). The ported `ForegroundAppModule` overlaps. Decision: **keep one source of truth** — either expose GrowSafe's existing foreground detection to the AI pipeline via a thin adapter, or use the ported module and retire the duplicate. Document the choice in `bridge_api.md`.

### 8.3 JS pipeline port

Port these from `MobileApp/src/` (dependency order):

```text
utils/           (riskCombination, adaptiveCapture, appCapturePolicy, benignRiskContext, …)
native/          (ScreenCapture.ts, ForegroundApp.ts, OverlayMission.ts)
services/        (mixedScriptOcr, imageClassifier, nsfwClassifier, screenEventsApi, apiClient)
missions/        (presentMissionFromCapture, missionCompletion, missionNotificationLaunch)
hooks/           (useScreenshotCapture, useMissionOverlayListener, useRealForegroundTracker)
screens/         (MonitorScreen, MissionScreen, missions/* games)
components/      (ScreenMonitor, NsfwDebugPanel)
```

Add the missing deps to the child app `package.json` (Phase 2):
- `@react-native-ml-kit/text-recognition`
- `@react-native-ml-kit/image-labeling`
- `@devinikhiya/react-native-tesseractocr`

**React 18 → 19 caution:** MobileApp is React 18; child app is React 19. Watch for: `useEffect` double-invoke in strict mode, `forwardRef` deprecation warnings (same class of bug we just fixed in the parent app's Stripe import), and any legacy lifecycle usage.

### 8.4 Dual-API client (shared SDK)

The child app today hardcodes the GrowSafe URL:

```1:1:c:\Users\helmi\OneDrive\Bureau\PFE-Docs\Integration_PFE\childVersionGrowSfaeAtLezarts.digital-main\app\api\apiConfig.ts
export const API_BASE_URL = "http://192.168.1.101:5008";
```

> Proposed `packages/pfe-mobile-sdk` config (Phase 2, NOT now):

```ts
// Two independent base URLs, resolved like the parent app's lib/config.ts
export const GROWSAFE_API = process.env.EXPO_PUBLIC_GROWSAFE_HOST ?? "http://10.184.65.181:5008";
export const PFE_API      = process.env.EXPO_PUBLIC_PFE_HOST      ?? "http://10.184.65.181:3000";
```

The PFE `apiClient` is already config-driven and reusable as-is:

```33:48:c:\Users\helmi\OneDrive\Bureau\PFE-Docs\Integration_PFE\PFE_Intedration\MobileApp\src\services\apiClient.ts
export function configureApiClient(config: ApiClientConfig): void {
  clientConfig = {
    baseUrl: config.baseUrl.replace(/\/$/, ''),
    getAccessToken: config.getAccessToken,
  };
}
```

**Token wiring:** replace `useDevChildToken` (which calls `/api/dev/child-token`) with a real flow:

```mermaid
sequenceDiagram
    participant CH as Child App
    participant GS as GrowSafe :5008
    participant BR as Bridge :3000
    CH->>GS: login (existing AuthProvider)
    GS-->>CH: GrowSafe JWT (AsyncStorage)
    CH->>BR: POST /api/bridge/exchange { growsafeToken }
    BR-->>CH: pfeToken + pfeChildId
    Note over CH: configureApiClient({ baseUrl: PFE_API,<br/>getAccessToken: () => pfeToken })
    CH->>BR: AI pipeline posts screen-events with pfeToken
```

### 8.5 UX integration (consent-first)

Add a drawer entry **"SafeGuard Monitor"** mounting `MonitorScreen`, and start the foreground service only **after** explicit child/parent consent. The MobileApp `MonitorScreen` is already self-contained:

```6:14:c:\Users\helmi\OneDrive\Bureau\PFE-Docs\Integration_PFE\PFE_Intedration\MobileApp\src\screens\MonitorScreen.tsx
export function MonitorScreen(): React.JSX.Element {
  const [consentGranted] = useState(true);
  return (
    <View style={styles.container}>
      <ScreenMonitor consentGranted={consentGranted} intervalMs={60000} />
      {__DEV__ ? <NsfwDebugPanel /> : null}
    </View>
  );
}
```

### 8.6 Child app integration sequence (Phase 2 ordered steps)

1. Branch `feat/child-ai-integration`.
2. Copy native packages → `com.myapp.*`; register in `MainApplication.kt`.
3. Merge manifest permissions + services (MediaProjection, overlay, usage).
4. Add Gradle deps (ML Kit, TFLite); copy `nsfw.tflite` asset.
5. **Build a bare native smoke** (capture once, log OCR) before touching JS UI.
6. Port JS `utils → native → services → missions → hooks` (compile after each group).
7. Wire `pfe-mobile-sdk` dual API + bridge exchange after login.
8. Add drawer entry + consent gate.
9. Device test matrix (capture, overlay, missions, event POST to PFE).

---

## 9. PARENT APP integration (do second)

Simpler: no native modules. The parent app just needs **read/approval screens** backed by the PFE API using a **parent** PFE token.

### 9.1 Approaches

| Option | Description | Effort | UX | Pick |
|--------|-------------|--------|----|----|
| **Native screens** | New expo-router routes calling PFE API | Medium | Best | ✅ target |
| **WebView** | Embed `:3000/demo.html` with injected parent JWT | Low | Mediocre | Fast demo fallback |
| **Hybrid** | Native summary cards + WebView for approval detail | Medium | Good | Compromise |

### 9.2 New routes (proposed, Phase 3)

Under `app/(growsafe)/screen/`:
- `AiDashboard.tsx` → `GET /api/scores/:childId` (+ trend)
- `MissionApprovals.tsx` → list pending + `POST /api/missions/:id/approve|reject`
- `RiskEvents.tsx` → recent `screen_events`
- `Rewards.tsx` → reuse PFE rewards endpoints

### 9.3 Reuse the existing axios + JWT pattern

The parent app already centralizes auth headers; a **second instance** pointed at PFE fits naturally:

```54:69:c:\Users\helmi\OneDrive\Bureau\PFE-Docs\Integration_PFE\GrowSafeParentAppLezartsDigital-main\lib\config.ts
axiosInstance.interceptors.request.use(async (config) => {
  const isPublic = isPublicEndpoint(config.url, config.method);
  if (!isPublic) {
    const token = await getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});
```

> Proposed `lib/pfeConfig.ts` (Phase 3): a sibling axios instance whose `getToken` returns the **bridged parent PFE token**, base URL `PFE_API`.

### 9.4 Child selection

Map GrowSafe `idenf` → PFE `childId` via the bridge (`/api/bridge/link-child`) and reuse the existing `ChildList.tsx` to pick which child's AI dashboard to show.

---

## 10. Limitation register & mitigations

### 10.1 Child app integration limitations

| # | Limitation | Impact | Mitigation |
|---|-----------|--------|------------|
| C1 | RN 0.74 (MobileApp) vs 0.84 (child) native API drift | Build breakage | Port with package rename; fix per-error; keep `ai-child-reference` to diff against |
| C2 | React 18 → 19 behavior (forwardRef, strict mode) | Runtime warnings/bugs | Same fix family as parent Stripe issue; test on device |
| C3 | Duplicate UsageStats (GrowSafe `timetracker` vs ported `ForegroundAppModule`) | Conflicting foreground source | Choose one source; adapter over the survivor |
| C4 | `com.mobileapp` ↔ `com.myapp` package rename | Native class resolution | Global rename + manifest + BuildConfig audit |
| C5 | MediaProjection + overlay permissions | Extra consent prompts | Consent gate screen; start service post-consent only |
| C6 | TFLite + ML Kit APK size / ABI | Larger build, possible ABI mismatch | Confirm `abiFilters`; keep `nsfw.tflite` in assets gitignore exception |
| C7 | Battery cost of capture pipeline | UX/perf | Reuse adaptive capture (already in MobileApp) |
| C8 | Dual token lifecycle (GrowSafe + PFE) | Expiry desync, 401 storms | SDK auto-re-exchanges PFE token on 401; single refresh path |

### 10.2 Parent app integration limitations

| # | Limitation | Impact | Mitigation |
|---|-----------|--------|------------|
| P1 | No FCM; dashboard polls | Delayed alerts | Poll on focus; document FCM as future work |
| P2 | Multi-child ownership weak on PFE routes | Authorization gap | Bridge enforces `parent_id` ownership on `link-child`; harden routes in Phase 4 |
| P3 | Static child profile in current UI | Wrong/missing data | Use `/api/child/profile/:childId` + bridge map |
| P4 | WebView fallback UX | Clunky | Prefer native screens; WebView only if time-boxed |

### 10.3 Bridge / backend limitations

| # | Limitation | Impact | Mitigation |
|---|-----------|--------|------------|
| B1 | Two DB engines (MySQL + PostgreSQL) | No referential integrity across them | Identity map in PFE PG; GrowSafe stays source of truth for auth |
| B2 | Shared-secret trust (Option A) | Security weakness | Document as demo-only; Option B (introspection) for prod |
| B3 | Lazy provisioning race (two logins at once) | Duplicate rows | `UNIQUE(growsafe_role, growsafe_id)` + upsert on email |
| B4 | Parent must exist before child (FK) | Provisioning order | `ensureParentMapped` before child insert |
| B5 | GrowSafe backend not in repo | Can't run full stack from clone | **Phase 0 action**: add it |
| B6 | Email mismatch between systems | Wrong user merge | Key map on `(role, growsafe_id)`, not email; email is secondary |

---

## 11. Phase 0 concrete checklist

These are **safe, non-breaking** actions. Items marked ⏸ are deferred (documented, not done now). Nothing here modifies existing app code.

- [x] **Bring GrowSafe backend into the repo** — `backends/growsafe/` in `PFE_Integration` (versioned copy, no logic changes). *(B5)*
- [x] Write `docs/bridge_api.md` — `/api/bridge/*` contract from §5.2.
- [x] Decide trust model — **Option A (shared secret)** documented for demo.
- [x] Draft migration `016_identity_bridge.sql` (not run until Phase 1).
- [x] Scaffold `packages/pfe-mobile-sdk/` (package.json + index) — no app wiring yet.
- [x] Document side-by-side startup — `docs/INTEGRATION_SETUP.md`.
- [x] UsageStats overlap decision — `docs/foreground_detection_decision.md`.
- [ ] ⏸ Folder refactor to `apps/ backends/ packages/` (Phase 4 — would break dev copies in `C:\dev`).

**Definition of done for Phase 0:** the integration repo can be cloned and **both backends started**, the bridge contract and identity-map schema are written down, and the child-app native-merge order is agreed — all without altering existing app behavior.

---

## 12. Risk register

| Risk | Likelihood | Severity | Mitigation |
|------|-----------|----------|------------|
| Native module port fails on RN 0.84 | High | High | Bare native smoke first (8.6 step 5); keep reference app |
| Two-DB identity drift | Medium | High | Single map table + unique constraint |
| Token expiry desync → 401 loops | Medium | Medium | Auto re-exchange on 401 in SDK |
| APK bloat / ABI mismatch (TFLite) | Medium | Medium | Verify ABI filters early |
| Dev-copy vs repo divergence (`C:\dev`) | Medium | Low | Sync step before each phase; single source of truth |
| Scope creep into Phase 4 refactor | Medium | Medium | Keep folder move deferred until apps integrate |

---

## 13. Appendix: key file references

| Concern | File |
|---------|------|
| PFE JWT shape | `PFE_Intedration/backend/src/middleware/verifyToken.ts` |
| PFE schema (users/children) | `PFE_Intedration/backend/src/db/migrations/000_init.sql` |
| PFE env / secret | `PFE_Intedration/backend/src/config/env.ts` |
| PFE route mounting | `PFE_Intedration/backend/src/routes/index.ts` |
| Dev token minting (template for bridge signing) | `PFE_Intedration/backend/src/routes/dev.routes.ts` |
| Reusable AI API client | `PFE_Intedration/MobileApp/src/services/apiClient.ts` |
| AI pipeline entry | `PFE_Intedration/MobileApp/src/hooks/useScreenshotCapture.ts` |
| AI monitor screen | `PFE_Intedration/MobileApp/src/screens/MonitorScreen.tsx` |
| Child native registration | `childVersionGrowSfaeAtLezarts.digital-main/android/app/src/main/java/com/myapp/MainApplication.kt` |
| Child hardcoded API | `childVersionGrowSfaeAtLezarts.digital-main/app/api/apiConfig.ts` |
| Child auth provider | `childVersionGrowSfaeAtLezarts.digital-main/app/context/AuthProvider.tsx` |
| Parent API + JWT interceptor | `GrowSafeParentAppLezartsDigital-main/lib/config.ts` |
| GrowSafe DB (MySQL/Sequelize) | `BackendGrowSafeRealProject-main/config/db.js` |
| GrowSafe server / routes / CORS | `BackendGrowSafeRealProject-main/server.js` |

---

*End of Phase 0 plan. No code modified. Next action on approval: execute the Phase 0 checklist (starting by bringing the GrowSafe backend into the integration repo and writing `docs/bridge_api.md`).*
