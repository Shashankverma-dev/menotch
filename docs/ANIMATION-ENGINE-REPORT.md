# MeNotch Animation Engine & Interaction State Machine Report

## Architecture Summary
Reconstructed the Notch animation pipeline across `u:\notch\src\main.js`, `u:\notch\src\preload.js`, `u:\notch\src\renderer\renderer.js`, and `u:\notch\src\renderer\styles.css` with a synchronized epoch-guarded Interaction FSM and unified `AppleSpring` + SVG Bezier + `@keyframes` orchestration.

---

## Interaction State Machine (`notchFsmState`)
Explicit states exposed via `#notchContainer.dataset.fsmState` and `window.__notchAnimDiag`:
1. `COLLAPSED` — resting pill (`240–260x26–28px`), `transition-active` cleared, DWM glass settled, mouse pass-through active when cursor is outside bounds.
2. `HOVER_PENDING` — pointer entered collapsed bounds (`notch:hover-state = true`), resting border/glass highlight active while waiting on `opensOn === 'hover'` dwell timer (`180–200ms`).
3. `EXPANDING` — `transitionEpoch` incremented; `is-opening` + `transition-active` active; `AppleSpring` interpolates width/height while `updateNotchContour(false, w, h)` updates `#notchBgPath` and `#notchBaseBorderPath` per frame, and `@keyframes notchDashEnter` fades/scales `#expandedDashboard` cleanly from `0 -> 1`.
4. `EXPANDED` — spring converged (`finishContourTransition()`), `transition-active` removed, SVG finalized, `syncSettledGlassGeometry(true, w, h)` applied cleanly to DWM.
5. `COLLAPSING` — `transitionEpoch` incremented; `is-closing` + `transition-active` active; `@keyframes notchDashExit` / `notchPillEnter` cross-fade while `AppleSpring` contracts to target resting contour, followed by `finalizeCollapsedBounds(epoch)`.

*Notification Queue Isolation*: Notification mode (`currentNotchMode === 'notification'`) runs staged entry (`notif-stage-appear` `65ms` -> `notif-stage-expanded`), crisp dismiss fade (`50ms` `notif-seq-return` -> spring collapse), and cleanly yields/clears if the user triggers `expandWindow()`.

---

## Measured BEFORE vs AFTER Frame Telemetry (`U:\notch\dist\win-unpacked\MeNotch.exe`)

| Metric | BEFORE (`repro_baseline.js`) | AFTER (`verify_complete_recovery.js`) |
|---|---|---|
| Warm Expand `rAF` Frames | `38` | **`128`** (Cold first expand: **`74`**) |
| Expand Unique Widths / Heights | `19` / `20` | **`37` / `38`** (Cold: `18` / `19`) |
| Expand Unique SVG Contour Paths (`#notchBgPath`) | **`2`** (frozen then snap) | **`10`** (continuous morph; Cold: **`7`**) |
| Expand `.expanded-dashboard` Unique Opacities | **`2`** (`["0.00", "1.00"]`) | **`22`** (`0.00 -> 1.00`; Cold: **`9`**) |
| Tab Switch (`Home 210` -> `System 250`) Heights | *Not instrumented* | **`21` unique heights**, settled `250px` / `210px` |
| Collapse `rAF` Frames | `104` | **`80`** |
| Collapse Unique Widths / Heights | `40` / `41` | **`37` / `38`** |
| Collapse Unique SVG Contour Paths | **`2`** (frozen then snap) | **`10`** (continuous morph) |
| Notification Entry (`240 -> 470px`) Frames | `0` (API mismatch) | **`78` frames**, `41` widths, `17` heights, `appear` + `expanded` stages observed |
| Notification Dismiss Stress (`20` cycles) | `20` stuck (before dismiss tuning) | **`0 / 20` stuck** (`finalFsm: COLLAPSED`) |

---

## Bounded Interruption & Watchdog Recovery
- **Renderer Watchdog**: `transitionWatchdogTimer` (`300ms`) guarantees `transition-active` / `is-opening` / `is-closing` cannot hang if Chromium drops frames.
- **Main Process Epoch Guard**: `finalizeCollapsedBounds(expectedEpoch)` cancels stale `340ms` fallback timers whenever a newer `expandWindow()` / `collapseWindow()` epoch is active, eliminating half-collapsed / shrunk-bounds races.
- **Verified Stress Resilience**: `100 / 100` expand/collapse cycles (`0` failures), `50 / 50` interrupted mid-flight cycles (`0` failures), `30 / 30` rapid direction reversals (`settledCleanly: true`), `30 / 30` panel switches (`0` failures).
