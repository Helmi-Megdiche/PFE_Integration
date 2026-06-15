# GrowSafe Parent App — PFE Integration (Phase 3)

Expo/React Native parent application combining **GrowSafe classic parental control** with the **PFE AI Safety & Gamification backend**. Parents use a single app for messaging, tasks, gifts, location, app blocking, and the new **AI Safety Dashboard**.

| Item | Value |
|------|--------|
| **Framework** | Expo 54, Expo Router 6, React 19 |
| **Package name** | `appversionparent` |
| **GrowSafe API** | Port **5008** (auth, children, classic features) |
| **PFE API** | Port **3000** (AI scores, missions, badges, rewards, bridge) |
| **Integration branch** | `integrate-safeguard` in [PFE_Integration](https://github.com/Helmi-Megdiche/PFE_Integration) |

---

## Table of contents

1. [Executive summary](#1-executive-summary)
2. [System architecture](#2-system-architecture)
3. [Identity bridge](#3-identity-bridge)
4. [Dual API clients](#4-dual-api-clients)
5. [AI Safety Dashboard](#5-ai-safety-dashboard)
6. [Project structure](#6-project-structure)
7. [Environment & configuration](#7-environment--configuration)
8. [Installation & run](#8-installation--run)
9. [PFE endpoints consumed](#9-pfe-endpoints-consumed)
10. [Gamification reference](#10-gamification-reference)
11. [Internationalization](#11-internationalization)
12. [Debug & observability](#12-debug--observability)
13. [Session lifecycle](#13-session-lifecycle)
14. [Troubleshooting](#14-troubleshooting)
15. [Related documentation](#15-related-documentation)

---

## 1. Executive summary

### What this app does

The GrowSafe parent app is the **parent-facing mobile client** in the PFE integration monorepo. It was extended in **Phase 3** to connect to the PFE PostgreSQL backend without replacing GrowSafe:

- **GrowSafe (MySQL, :5008)** — login, children, messaging, tasks, gifts, subscriptions, location proxy, app blocking.
- **PFE (:3000)** — AI addiction/wellbeing scores, mission approval workflow, badge catalog, child interests, parent-defined rewards.

### Design principle: additive integration

Classic GrowSafe screens and APIs are **unchanged**. PFE features are added through:

1. A **bridge** that maps GrowSafe JWT → PFE JWT on login.
2. A **child ID map** (`idenf` → PFE UUID).
3. One new screen: **`AiDashboard.tsx`**.

### Phase 3 deliverables (parent app)

| Deliverable | Status |
|-------------|--------|
| Bridge token exchange on login / session restore | Done |
| Secure PFE token storage (Expo SecureStore) | Done |
| GrowSafe `idenf` → PFE child UUID mapping | Done |
| AI Safety Dashboard screen | Done |
| Navigation from Child List & Control Hub | Done |
| Mission approve / reject | Done |
| Parent rewards CRUD | Done |
| Child interests (validated chip picker) | Done |
| Badge catalog (compact + modal) | Done |
| i18n EN / FR / AR | Done |
| Dev debug logging for integration | Done |

---

## 2. System architecture

### High-level context

```mermaid
flowchart TB
  subgraph Device["Parent phone (Android dev build)"]
    APP["GrowSafe Parent App"]
  end

  subgraph PC["Developer PC / LAN"]
    METRO["Metro bundler :8081"]
    GS["GrowSafe backend :5008"]
    PFE["PFE backend :3000"]
  end

  APP -->|"JS bundle"| METRO
  APP -->|"GrowSafe JWT"| GS
  APP -->|"PFE JWT"| PFE
  PFE -->|"verify child ownership"| GS
```

### In-app architecture

```mermaid
flowchart LR
  subgraph UI["Screens"]
    CL["ChildList"]
    CP["ControllePage"]
    AI["AiDashboard"]
    GScreens["Classic GrowSafe screens"]
  end

  subgraph Core["Integration layer"]
    CTX["SessionProvider\ncontext/ctx.tsx"]
    BR["bridgeClient.ts"]
    MAP["childMapping.ts"]
    PFEAPI["service/pfeApi.ts"]
  end

  subgraph HTTP["HTTP clients"]
    GSC["lib/config.ts\nGrowSafe axios"]
    PFEC["lib/pfeConfig.ts\nPFE axios"]
  end

  CL --> AI
  CP --> AI
  AI --> CTX
  AI --> MAP
  AI --> PFEAPI
  GScreens --> GSC
  CTX --> BR
  CTX --> PFEC
  MAP --> PFEC
  PFEAPI --> PFEC
  BR --> PFE
  GSC --> GSBackend["GrowSafe :5008"]
  PFEC --> PFEBackend["PFE :3000"]
```

---

## 3. Identity bridge

GrowSafe and PFE use **separate user databases**. The bridge links identities at runtime.

### 3.1 Parent bridge (login)

```mermaid
sequenceDiagram
  participant Parent as Parent App
  participant GS as GrowSafe :5008
  participant PFE as PFE :3000

  Parent->>GS: POST /parents/login
  GS-->>Parent: GrowSafe JWT

  Parent->>PFE: POST /api/bridge/exchange<br/>{ growsafeToken }
  PFE-->>Parent: PFE JWT (role: parent)

  Note over Parent: PFE token saved in SecureStore
```

**Implementation**

| Step | File | Function |
|------|------|----------|
| Exchange | `lib/bridgeClient.ts` | `exchangeBridgeToken()` |
| Persist token | `lib/pfeConfig.ts` | `savePfeToken()` |
| Orchestration | `context/ctx.tsx` | `syncPfeBridge()` |

**Timeout:** 10 seconds (bridge call aborts rather than blocking the UI indefinitely).

**On failure:** Classic GrowSafe features still work; AI dashboard shows *"PFE bridge unavailable"*.

### 3.2 Child mapping (AI dashboard)

GrowSafe children use numeric `idenf`. PFE uses UUIDs.

```mermaid
sequenceDiagram
  participant AI as AiDashboard
  participant PFE as PFE :3000
  participant Cache as AsyncStorage

  AI->>Cache: Read pfeChildIdMap
  AI->>PFE: POST /api/bridge/link-child<br/>{ growsafeChildIdenf, growsafeToken }
  PFE-->>AI: { pfeChildId, displayName }
  AI->>Cache: Update pfeChildIdMap
  AI->>PFE: GET /api/scores/{pfeChildId}, etc.
```

**Implementation:** `lib/childMapping.ts` → `getPfeChildId(idenf, growsafeToken?)`

The link is **refreshed on every dashboard load** so PFE child ownership stays aligned with the logged-in parent (fixes prior 403 errors on interests/rewards).

### 3.3 Logout cleanup

On `signOut()` (`context/ctx.tsx`):

- GrowSafe session cleared (AsyncStorage + SecureStore)
- PFE token cleared (`clearPfeToken()`)
- Child ID map cleared (`clearChildIdMap()`)
- `pfeBridgeReady` set to `false`

---

## 4. Dual API clients

| Client | Module | Base URL | Authorization |
|--------|--------|----------|---------------|
| GrowSafe | `lib/config.ts` | `http://{HOST}:5008/` | GrowSafe JWT (existing `TokenManager`) |
| PFE | `lib/pfeConfig.ts` | `http://{HOST}:3000/api` | `Bearer {pfeToken}` from SecureStore |

**Android emulator:** both clients auto-resolve host to `10.0.2.2`.

**Physical device:** set your PC LAN IPv4 in `.env` (see [§7](#7-environment--configuration)).

### Request flow comparison

```mermaid
flowchart TD
  A[Screen action] --> B{Which backend?}
  B -->|Login, children, messages, tasks| C[lib/config.ts]
  B -->|Scores, missions, badges, rewards| D[lib/pfeConfig.ts]
  C --> E[GrowSafe :5008]
  D --> F[PFE :3000]
  D --> G{401?}
  G -->|Yes| H[clearPfeToken]
```

---

## 5. AI Safety Dashboard

**Route:** `app/(growsafe)/screen/AiDashboard.tsx`  
**Expo path:** `/(growsafe)/screen/AiDashboard`  
**Params:** `idenf` (number), `childName` (string, optional)

### 5.1 Entry points

| Location | File | Trigger |
|----------|------|---------|
| Child list | `app/(growsafe)/screen/ChildList.tsx` | Stats chart icon on each child row |
| Control hub | `app/(growsafe)/screen/ControllePage.tsx` | “AI Safety Dashboard” gradient card (id: 7) |

Both pass `idenf` and `childName` as route params.

### 5.2 Screen sections

```mermaid
flowchart TB
  subgraph Dashboard["AI Safety Dashboard"]
    H[Header + back + child name]
    P[Child picker chips if multiple children]
    S[Latest scores card]
    T[7-day trend chart]
    M1[Pending mission approvals]
    M2[Completed missions history]
    B[Badges summary + View all button]
    I[Interest chip selector]
    R[Rewards manager]
  end

  B --> MOD[Badges modal full catalog]
```

| Section | Data source | Parent actions |
|---------|-------------|----------------|
| **Latest scores** | `GET /scores/{childId}` | Read-only |
| **7-day trend** | `GET /scores/{childId}/trend?days=7` | Read-only bar chart |
| **Pending approvals** | `GET /missions/child/{childId}` | Approve / Reject |
| **Mission history** | Same endpoint (`completed`) | Read-only (last 10) |
| **Badges** | `GET /badges?childId=` | View catalog in modal |
| **Interests** | `GET/PUT /child/interests` | Multi-select chips + Save |
| **Rewards** | `GET/POST/DELETE /rewards` | Create / delete unclaimed |

### 5.3 Empty states

| Condition | UI behavior |
|-----------|---------------|
| No AI scores yet | Shows *"No AI scores yet"* — normal when child has not run the AI pipeline |
| No pending missions | *"No missions awaiting approval"* |
| No earned badges | Summary shows `0 / 19`; modal shows locked badges |
| PFE bridge down | Error banner: start PFE backend on port 3000 |
| Child mapping failed | Error banner: could not link child to PFE |

**Note:** A 404 on latest scores is **expected** and handled silently (no LogBox error).

### 5.4 Badges UX

The badge catalog contains **19 badges** across four categories. Showing all badges inline made the dashboard too long.

**Current UX:**

1. **Collapsed (default):** title, `X / Y badges earned`, preview icons for up to 5 earned badges.
2. **Button:** *View all badges* opens a slide-up **modal** with the full grid grouped by category.
3. Each badge card shows: icon, name, description, bonus points, **Earned** / **Locked** status.

### 5.5 Child interests UX

Interests guide AI mission suggestions. The PFE backend only accepts these enum values:

| Key | English label |
|-----|---------------|
| `sports` | Sports |
| `art` | Art & creativity |
| `reading` | Reading |
| `family` | Family time |
| `brain` | Brain games |

Defined in `lib/pfeInterests.ts` (must match PFE `ALLOWED_INTERESTS` validator).

**UI:** Orange toggle chips (same pattern as child picker). Free-text input was removed to prevent validation 400 errors.

### 5.6 Rewards

Parents can:

- **Create** a reward: title, description, points required.
- **Delete** rewards that have not been claimed by the child.
- **View** claimed status per reward.

---

## 6. Project structure

Integration-related files (Phase 3):

```
GrowSafeParentAppLezartsDigital-main/
├── app/(growsafe)/
│   ├── _layout.tsx                 # Registers AiDashboard route (hidden tab)
│   └── screen/
│       ├── AiDashboard.tsx         # ★ AI Safety Dashboard
│       ├── ChildList.tsx           # Stats icon → dashboard
│       └── ControllePage.tsx       # AI dashboard card
├── context/
│   └── ctx.tsx                     # Session + bridge + pfeBridgeReady
├── lib/
│   ├── bridgeClient.ts             # POST /api/bridge/exchange
│   ├── childMapping.ts             # POST /api/bridge/link-child + cache
│   ├── config.ts                   # GrowSafe axios + debug logging
│   ├── debugLog.ts                 # [API] [PFE] [bridge] [auth] tags
│   ├── jwtUtils.ts                 # Client-side JWT expiry check
│   ├── pfeConfig.ts                # PFE axios + SecureStore token
│   └── pfeInterests.ts             # Allowed interest enum
├── service/
│   └── pfeApi.ts                   # Typed PFE API functions
├── i18n/locales/
│   ├── en-US/translation.json      # aiDashboard.* keys
│   ├── fr-FR/translation.json
│   └── ar-KSA/translation.json
├── .env.example
└── README.md                       # This file
```

---

## 7. Environment & configuration

Copy `.env.example` to `.env`:

```env
EXPO_PUBLIC_API_HOST=10.0.0.0
EXPO_PUBLIC_API_PORT=5008
EXPO_PUBLIC_PFE_HOST=10.0.0.0
EXPO_PUBLIC_PFE_PORT=3000
```

Replace `10.0.0.0` with your **PC LAN IPv4** when testing on a physical device (e.g. `10.184.65.181`).

| Variable | Purpose |
|----------|---------|
| `EXPO_PUBLIC_API_HOST` | GrowSafe API host |
| `EXPO_PUBLIC_API_PORT` | GrowSafe port (default 5008) |
| `EXPO_PUBLIC_PFE_HOST` | PFE API host |
| `EXPO_PUBLIC_PFE_PORT` | PFE port (default 3000) |

> **Do not commit `.env`** — it is local-only. Use `.env.example` as the template.

---

## 8. Installation & run

### Prerequisites

| Service | Command (from monorepo root) | Port |
|---------|------------------------------|------|
| GrowSafe backend | `cd backends/growsafe && npm run dev` | 5008 |
| PFE backend | `cd backend && npm run dev` | 3000 |
| Node.js | 20.19.4+ recommended (22+ per engines) | — |

### Parent app

```bash
cd GrowSafeParentAppLezartsDigital-main
npm install
npx expo start --port 8081
```

| App | Metro port | Notes |
|-----|------------|-------|
| **Parent** | **8081** | This app |
| Child | 8082 | Avoid port conflict when both run |

**Device:** use a **development build** (`npx expo run:android`), not Expo Go, if your device blocks sideloading (e.g. MIUI).

**Reload after code changes:**

```bash
npx expo start --port 8081 --clear
```

### Quick verification checklist

- [ ] Parent login succeeds (GrowSafe)
- [ ] Metro log shows `[bridge] exchange ok`
- [ ] AI dashboard opens from Child List or Control Hub
- [ ] Interests save without 403/400
- [ ] Rewards create/delete works
- [ ] Badges open in modal via *View all badges*

---

## 9. PFE endpoints consumed

All paths relative to `http://{HOST}:3000/api`.

| Method | Endpoint | Used by | Purpose |
|--------|----------|---------|---------|
| `POST` | `/bridge/exchange` | `bridgeClient.ts` | GrowSafe JWT → PFE JWT |
| `POST` | `/bridge/link-child` | `childMapping.ts` | Map `idenf` → PFE UUID |
| `GET` | `/scores/{childId}` | `pfeApi.fetchChildScores` | Latest daily scores |
| `GET` | `/scores/{childId}/trend` | `pfeApi.fetchScoreTrend` | 7-day trend |
| `GET` | `/missions/child/{childId}` | `pfeApi.fetchChildMissions` | Pending + completed |
| `POST` | `/missions/{id}/approve` | `pfeApi.approveMission` | Approve mission |
| `POST` | `/missions/{id}/reject` | `pfeApi.rejectMission` | Reject mission |
| `GET` | `/badges?childId=` | `pfeApi.fetchBadgeCatalog` | Full catalog + earned flag |
| `GET` | `/child/interests/{childId}` | `pfeApi.fetchChildInterests` | Load interests |
| `PUT` | `/child/interests` | `pfeApi.updateChildInterests` | Save interests |
| `GET` | `/rewards` | `pfeApi.fetchParentRewards` | List rewards |
| `POST` | `/rewards` | `pfeApi.createReward` | Create reward |
| `DELETE` | `/rewards/{id}` | `pfeApi.deleteReward` | Delete reward |

---

## 10. Gamification reference

### Badge categories (parent view)

| Category | `requirement_type` | Examples | Unlock condition |
|----------|-------------------|----------|------------------|
| Points ranks | `total_points` | Rising Star (100) → Legend (10,000) | Child accumulates mission points |
| Mission ranks | `missions_completed` | First Steps (1) → Guardian Angel (500) | Child completes missions |
| Age badges | `age_range` | Little Explorer (6–9), Teen Champion (13–17) | Child birth year in PFE profile |
| Special | other | Various | Rule-specific |

Badges award **bonus points** when earned. Locked badges are visible in the modal so parents understand progression goals.

### Scores

- **Addiction score** — risk indicator from AI pipeline analysis.
- **Wellbeing score** — positive digital behaviour indicator.
- Scores appear after the **child app** runs the PFE AI pipeline and data is stored in PostgreSQL.

---

## 11. Internationalization

Namespace: **`aiDashboard`** in:

- `i18n/locales/en-US/translation.json`
- `i18n/locales/fr-FR/translation.json`
- `i18n/locales/ar-KSA/translation.json`

Covers: screen title, score labels, mission actions, badge categories, interest option labels, empty states, error/success alerts, badge modal strings.

---

## 12. Debug & observability

Dev-only logging via `lib/debugLog.ts`:

| Tag | Source | Content |
|-----|--------|---------|
| `[API]` | `lib/config.ts` | GrowSafe requests, child-proxy route kinds, hints on 504/400 |
| `[PFE]` | `lib/pfeConfig.ts` | PFE requests; score 404 logged as info not error |
| `[bridge]` | `bridgeClient.ts`, `childMapping.ts` | Exchange / link-child flow |
| `[auth]` | `context/ctx.tsx` | Login, restore, bridge ready state |

**JWT logging:** `summarizeJwt()` decodes payload safely (role, expiry) without printing secrets.

---

## 13. Session lifecycle

```mermaid
stateDiagram-v2
  [*] --> Loading: App start
  Loading --> Authenticated: Valid GrowSafe JWT
  Loading --> Unauthenticated: No / expired token
  Authenticated --> BridgeReady: PFE token in SecureStore or exchange ok
  Authenticated --> BridgePending: Exchange failed
  BridgeReady --> Authenticated: AI features available
  BridgePending --> Authenticated: Classic GrowSafe still works
  Authenticated --> Unauthenticated: signOut clears all tokens + child map
```

**Context API** (`useSession()`):

| Field / method | Type | Description |
|----------------|------|-------------|
| `session` | `SessionData \| null` | GrowSafe parent + token |
| `pfeToken` | `string \| null` | Current PFE JWT |
| `pfeBridgeReady` | `boolean` | AI APIs callable |
| `syncPfeBridge()` | `async` | Re-run bridge exchange |
| `signIn` / `signOut` | `async` | Login / full cleanup |

---

## 14. Troubleshooting

| Symptom | Likely cause | Action |
|---------|--------------|--------|
| *PFE bridge unavailable* | PFE backend not running | `cd backend && npm run dev` |
| Interests 403 | Child linked to wrong PFE parent | Re-open dashboard (link-child refresh) |
| Interests 400 | Invalid interest value | Use chip picker only (5 allowed values) |
| Red LogBox on scores 404 | Stale bundle | Reload with `--clear`; 404 is expected with no scores |
| GrowSafe 504 on block apps / location | Child LAN IP invalid or child servers down | Child app login on same Wi‑Fi (separate child-app fix) |
| Metro port in use | Parent + child both on 8081 | Parent **8081**, child **8082** |
| Bridge 409 on login | Email exists in PFE with different role | PFE backend uses bridge-scoped email (fixed in backend) |

---

## 15. Related documentation

| Document | Location |
|----------|----------|
| Monorepo integration setup | `docs/INTEGRATION_SETUP.md` |
| Bridge API specification | `docs/bridge_api.md` |
| Scoring formulas | `docs/scoring_formulas.md` |
| Integration plan | `docs/integration_guide-plan.md` |
| Expo docs | [docs.expo.dev](https://docs.expo.dev/) |

---

## Version history (parent app integration)

| Phase | Commit area | Summary |
|-------|-------------|---------|
| Phase 1 | PFE backend | Bridge exchange + lazy provisioning |
| Phase 2 | Child app | AI pipeline, dual API, native modules |
| Phase 3 | **This app** | AI Safety Dashboard, dual HTTP clients, child mapping, UX polish |

**Latest integration commit:** badge modal, interest chips, debug logging, link-child ownership fix — branch `integrate-safeguard` on [PFE_Integration](https://github.com/Helmi-Megdiche/PFE_Integration).
