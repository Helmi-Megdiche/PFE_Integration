# Repository map (PFE_Integration monorepo)

**Purpose:** Navigate this monorepo without renaming folders. Physical moves to `apps/` / `services/` are **deferred** (Phase 4) so local dev copies (`C:\dev\…`) and Android paths stay stable.

**Last updated:** 1 July 2026

---

## Quick reference

| You want… | Go here | Port / notes |
|-----------|---------|--------------|
| **Run PFE AI API** | [`backend/`](../backend/) | **3000** — PostgreSQL, missions, screen-events, bridge |
| **Run GrowSafe API** | [`backends/growsafe/`](../backends/growsafe/) | **5008** — MySQL, auth, children, tasks |
| **Develop integrated child app** | [`childVersionGrowSfaeAtLezarts.digital-main/`](../childVersionGrowSfaeAtLezarts.digital-main/) | Dual API: 5008 + 3000 — **primary app for Sprint 6** |
| **Develop parent app** | [`GrowSafeParentAppLezartsDigital-main/`](../GrowSafeParentAppLezartsDigital-main/) | Expo → 5008 + PFE dashboard |
| **Reference AI-only child app** | [`MobileApp/`](../MobileApp/) | RN 0.74 reference; logic merged into child app |
| **Shared bridge client** | [`packages/pfe-mobile-sdk/`](../packages/pfe-mobile-sdk/) | Scaffold — JWT exchange helpers |
| **Parent web dashboard (source)** | [`demo_dashboard.html`](../demo_dashboard.html) | Sync to `backend/public/demo.html` |
| **Integration docs** | [`docs/`](./) | Setup, bridge API, pre-final report |
| **Run unit tests** | [`scripts/run-all-tests.ps1`](../scripts/run-all-tests.ps1) | MobileApp + PFE backend Jest |

**Friendly aliases (documentation only — paths unchanged):**

| Alias | Actual path |
|-------|-------------|
| `apps/child` | `childVersionGrowSfaeAtLezarts.digital-main/` |
| `apps/parent` | `GrowSafeParentAppLezartsDigital-main/` |
| `apps/ai-reference` | `MobileApp/` |
| `services/pfe` | `backend/` |
| `services/growsafe` | `backends/growsafe/` |

---

## Directory tree (logical)

```text
PFE_Integration/
├── backend/                          # PFE AI API (PostgreSQL)
├── backends/
│   └── growsafe/                     # GrowSafe API (MySQL)
├── childVersion…/                    # GrowSafe child + AI pipeline (ACTIVE)
├── GrowSafeParentApp…/               # GrowSafe parent (Expo)
├── MobileApp/                        # PFE AI reference child (READ-ONLY baseline)
├── packages/
│   └── pfe-mobile-sdk/               # Shared bridge SDK scaffold
├── docs/                             # Reports, integration guides, this file
├── scripts/                          # Test runners, dev helpers
├── demo_dashboard.html               # Parent dashboard source
└── README.md                         # Main entry point
```

Long folder names (`*-main`) come from upstream GitHub zip exports. **Do not rename** until Phase 4 refactor is scheduled and dev mirrors are updated.

---

## What is active vs reference

| Path | Status | Description |
|------|--------|-------------|
| `childVersionGrowSfaeAtLezarts.digital-main/` | **Active** | Integrated GrowSafe child: screen capture, overlays, missions, dual API |
| `GrowSafeParentAppLezartsDigital-main/` | **Active** | Parent app with PFE AI dashboard (Phase 3) |
| `backend/` | **Active** | PFE backend + bridge routes |
| `backends/growsafe/` | **Active** | GrowSafe legacy backend |
| `MobileApp/` | **Reference** | Original PFE child app; kept for tests and diffing against port |
| `packages/pfe-mobile-sdk/` | **Scaffold** | Future shared client; not required for daily dev |
| `demo_dashboard.html` | **Active source** | Edited here; served from `backend/public/demo.html` |

---

## Typical dev sessions

### Full stack (both backends)

See [`INTEGRATION_SETUP.md`](./INTEGRATION_SETUP.md).

```powershell
# Terminal 1 — PFE
cd backend; npm run dev

# Terminal 2 — GrowSafe
cd backends/growsafe; npm run dev
```

### Child app (integrated)

```powershell
cd childVersionGrowSfaeAtLezarts.digital-main
npm start          # Metro (port 8081)
npm run android    # Device / emulator
```

Set `DEV_LAN_HOST` in `src/config/apiConfig.ts` to your PC Wi‑Fi IP.

### Parent app

```powershell
cd GrowSafeParentAppLezartsDigital-main
npx expo start
```

---

## Git branches

| Branch | Role |
|--------|------|
| `main` | Stable baseline before GrowSafe integration |
| `integrate-safeguard` | **Current integration work** — child/parent bridge, overlay enforcement |

Clone:

```powershell
git clone https://github.com/Helmi-Megdiche/PFE_Integration.git
cd PFE_Integration
git checkout integrate-safeguard
```

---

## Phase 4 (deferred) — physical refactor

When ready, folders may move to:

| Current | Target |
|---------|--------|
| `childVersionGrowSfaeAtLezarts.digital-main/` | `apps/child/` |
| `GrowSafeParentAppLezartsDigital-main/` | `apps/parent/` |
| `MobileApp/` | `apps/ai-reference/` |
| `backend/` | `backends/pfe/` |

**Prerequisites before moving:** update `C:\dev\` mirrors, `.gitignore` model paths, all `docs/` and `scripts/` references, and verify Android builds. See [`integration_guide-plan.md`](./integration_guide-plan.md) §6.3.

---

## Related docs

| Document | Content |
|----------|---------|
| [`README.md`](../README.md) | Project overview, sprint status, setup |
| [`INTEGRATION_SETUP.md`](./INTEGRATION_SETUP.md) | Run both backends locally |
| [`bridge_api.md`](./bridge_api.md) | JWT exchange, link-child |
| [`integration_guide-plan.md`](./integration_guide-plan.md) | Full phase plan |
| [`PREFINAL_REPORT.md`](./PREFINAL_REPORT.md) | Technical report for defence |
