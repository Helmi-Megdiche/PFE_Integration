# Foreground App Detection — Integration Decision

**Status:** Phase 0 decision (implementation in Phase 2 child app)  
**Problem:** GrowSafe child and PFE `MobileApp` both implement UsageStats-based foreground detection with different native code paths.

---

## Overlap inventory

| Source | Package / path | Used for |
|--------|----------------|----------|
| **GrowSafe child** | `com.myapp.timetracker` (`UsageStatsHelper`, `LocalApiServer`) | Time management UI, embedded HTTP API for usage stats |
| **GrowSafe child** | `com.myapp.timeManagment` (`AppUsageService`, `UsageStatsServer`) | Parent-facing usage reporting |
| **PFE MobileApp** | `com.mobileapp.foreground` (`ForegroundAppModule`) | AI capture pipeline — `resolveForegroundAppWithRetry()`, app-switch triggers, adaptive intervals |

The AI pipeline (`useScreenshotCapture.ts`) depends on **accurate, low-latency** foreground package resolution with retry, cache, and launcher filtering. That logic is tuned in `ForegroundAppModule` + `ForegroundApp.ts`, not in GrowSafe's time-tracker modules.

---

## Decision ✅

**Use PFE `ForegroundAppModule` (ported to `com.myapp.foreground`) as the single source of truth for the AI monitoring pipeline.**

GrowSafe's existing UsageStats code **remains** for classic parental-control features (time management screens, blocking, parent API servers). It is **not** removed in Phase 2.

### Rationale

1. AI adaptive capture, mission overlay attribution, and benign-context rules are tested against PFE's module.
2. GrowSafe usage modules serve different UX (aggregated stats, local HTTP servers) — merging them into one Java class would be higher risk than coexistence.
3. Duplication is acceptable if responsibilities are separated by feature flag / namespace.

---

## Phase 2 implementation plan

```mermaid
flowchart LR
    subgraph AI["AI pipeline (new)"]
        FC[ForegroundAppModule<br/>com.myapp.foreground]
        SC[ScreenCaptureModule]
        OCR[useScreenshotCapture]
        OCR --> FC
        OCR --> SC
    end

    subgraph Classic["Classic GrowSafe (unchanged)"]
        TT[timetracker / timeManagment]
        UI[TimeManagement screen]
        UI --> TT
    end
```

1. Port `ForegroundAppModule.java` + `ForegroundAppPackage.java` → `com.myapp.foreground`.
2. Register `ForegroundAppPackage()` in `MainApplication.kt` alongside `MyAppPackage()`.
3. **Do not** modify `timetracker` or `timeManagment` packages in Phase 2.
4. If both modules query UsageStats simultaneously, monitor battery in device testing; add a shared native cache only if profiling shows duplicate work (Phase 2.1 optimization).

---

## Adapter alternative (rejected for Phase 2)

Expose GrowSafe's `UsageStatsHelper` to JavaScript and rewrite `ForegroundApp.ts` to call it.

**Rejected because:** PFE's TS wrapper includes single-flight serialization, 2.5s native timeout, and 120s grace cache — would need re-porting onto GrowSafe's different API surface. Direct port of `ForegroundAppModule` is faster and lower regression risk.

---

## Verification (Phase 2 acceptance)

- [ ] `resolveForegroundAppWithRetry()` returns correct package when switching Chrome → TikTok → launcher.
- [ ] Time management screen still loads usage stats from GrowSafe modules.
- [ ] No duplicate foreground-service notifications from both stacks.

---

## Related

- `docs/integration_guide-plan.md` §8.2 — native merge strategy
- `MobileApp/src/native/ForegroundApp.ts` — reference implementation
