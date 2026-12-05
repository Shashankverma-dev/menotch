# MeNotch Critical System Recovery — Root Cause Analysis

## Executive Summary
An engineering-level root cause audit and live instrumentation pass against `U:\notch\dist\win-unpacked\MeNotch.exe` identified **seven concrete architectural defects** causing mouse cursor flickering, desktop composition lag, broken Liquid Glass transition curves, notification width clipping, and elevated idle CPU usage (~7.30% steady across 16 cores / 5.84s per 5s).

---

## Confirmed Root Causes

### 1. System-Wide `WH_MOUSE_LL` Hook via `{ forward: true }` (`u:\notch\src\modules\buddy.js`)
- **Defect**: `BuddyManager` called `this.layer.setIgnoreMouseEvents(true, { forward: true })` (and `!isOver, { forward: true }` / `!on, { forward: true }`) across a **full-screen** transparent overlay window at 9 call sites (`lines 104, 141, 204, 212, 234, 277, 320, 330, 344`).
- **Mechanism**: On Windows, Electron's `{ forward: true }` installs a low-level `WH_MOUSE_LL` mouse hook across the entire desktop session so Chromium can forward `WM_MOUSEMOVE` events through IPC. This degrades pointer responsiveness system-wide and triggers `WM_SETCURSOR` / overlay hit-test jitter.
- **Resolution**: Removed every `{ forward: true }` flag in `u:\notch\src\modules\buddy.js`. Replaced with main-process cursor-coordinate hit-testing (`buddyManager.updateCursor(cursor)` invoked in `u:\notch\src\main.js` before the `windowY > 56` fast exit) toggling `setIgnoreMouseEvents(!isOver)` purely in the kernel without hooks.

### 2. Broad `SetWinEventHook(0x8000..0x8018)` Idle CPU & `UtilReadIcon` Storm (`u:\notch\src\modules\media-session.ps1`, `u:\notch\src\modules\taskbar-manager.js`)
- **Defect A**: `TwoCode.Front.StartEventPump()` (`u:\notch\src\modules\media-session.ps1:484`) registered `_objHook = SetWinEventHook(0x8000, 0x8018, ...)` globally across **all objects and child widgets** on the desktop. Events `0x800B` (`EVENT_OBJECT_LOCATIONCHANGE`), `0x800C` (`EVENT_OBJECT_NAMECHANGE`), and `0x800E` (`EVENT_OBJECT_VALUECHANGE`) fire continuously on cursor moves, blinking carets, scrollbars, and progress updates, waking `WinEventCallback` every `42–65ms` to re-run `CheckFront` + `GetRunningWindows`.
- **Defect B**: Failed or blank `app.getFileIcon(...)` lookups in `TaskbarManager` (`enrichWindows`, `enrichTrayApps`, `enrichPinnedApps` in `u:\notch\src\modules\taskbar-manager.js`) were not negatively cached, repeatedly spawning `chrome.mojom.UtilReadIcon` utility processes. Additionally, `front-window` events blindly re-invoked `getRunningWindows()` even when the HWND was already cached.
- **Measured Impact**: Steady idle (`t=12s..17s` after launch, zero input) burned **`5.8437s` CPU per `5s`** (`7.30%` normalized across 16 cores), including `3.0781s` in `browser-main`, `0.9844s` in `powershell`, `0.9688s` in `gpu-process`, and `1.13s` across renderers.
- **Resolution**: Restricted `SetWinEventHook` in `media-session.ps1` to top-level root windows (`GetAncestor(hwnd, 2) == hwnd`) on `0x0003`, `0x0016..0x0017`, `0x8000..0x8003` (`CREATE..HIDE`), and `0x8017..0x8018` (`CLOAKED..UNCLOAKED`) with `110ms` coalescing / `140ms` push throttle; added empty-string negative caching to `iconCache`; avoided redundant `getRunningWindows()` on known HWNDs. Steady 5s idle CPU dropped from `5.8437s` (`7.30%`) to **`0.125s` (`0.15%`)** — a **97.9% reduction**.

### 3. Hover Hit-Test Boundary Jitter & Oversized Expanded Hitbox (`u:\notch\src\main.js`, `u:\notch\src\modules\taskbar-manager.js`)
- **Defect**: `main.js` initialized `currentExpandedH = 256` (`line 183`) and clamped `expH = Math.max(currentExpandedH || 256, 260)` (`lines 895, 1342`) even though the actual expanded Home Notch height is `210px`, causing a double `484x268 -> 484x222` swapchain resize on initial expand and a `~50px` invisible hit-test overhang below the Notch. Rapid edge grazing could toggle `setWindowIgnoreMouse` / `setWinIgnoreMouse` without leave hysteresis.
- **Resolution**: Aligned `currentExpandedH = 210`, matched `expH = Math.max(currentExpandedH || 210, 180)` with `safetyBuffer = 12`, added asymmetric spatial margins (`+2px` enter / `+8px` exit) + `140ms` leave debounce in `main.js`, and added `130ms` exit hysteresis (`ignoreMouseState`) in `taskbar-manager.js`.

### 4. Frozen SVG Contour Morph During Liquid Glass Transitions (`u:\notch\src\renderer\renderer.js`)
- **Defect**: Inside `startContourTransition()`'s `requestAnimationFrame` spring loop (`renderer.js:662`), `if (!isGlassMode) updateNotchContour(false, w, h);` **skipped updating the SVG `#notchBgPath` and `#notchBaseBorderPath` contours on every intermediate frame** whenever Liquid Glass (`has-rdev-glass`) was active.
- **Measured Impact** (`scratch\repro_baseline.js`): `expandSampling` (`38` frames) and `collapseSampling` (`104` frames) both recorded `uniqueBgPathCount: 2` — the curved Bezier Notch shell stayed frozen at its start shape across the entire spring duration and snapped once at `finishContourTransition()`.
- **Resolution**: Removed the `!isGlassMode` gate so `updateNotchContour(false, w, h)` drives the Bezier SVG paths at full display refresh rate on every intermediate frame while `syncSettledGlassGeometry(true, ...)` remains deferred until transition completion (`uniqueBgPathCount` increased from `2` to `9–10`).

### 5. CSS Override Killing Functional Animations (`u:\notch\src\renderer\styles.css`)
- **Defect A**: `.notch-container.has-rdev-glass` (`styles.css:379-387`) applied `transition: none !important;`, suppressing container transitions.
- **Defect B**: `.notch-container.expanded.tab-*-active` (`styles.css:14110-14134`) enforced `width: 420px !important; height: 215px !important;` without `:not(.transition-active)`.
- **Defect C**: `.expanded-dashboard` and `.collapsed-pill` toggled `display: none` and `display: flex` in the same style frame as `.transition-active.is-opening` / `.is-closing` (`styles.css:1687-1718`), causing Chromium to skip CSS transitions (`uniqueDashOpacities: ["0.00", "1.00"]`).
- **Resolution**: Removed `transition: none !important;` from `.has-rdev-glass`, scoped `:not(.transition-active)` on `.notch-container.expanded*` dimension locks, and replaced `display`-interrupted transitions with GPU-composited `@keyframes` (`notchDashEnter`, `notchDashExit`, `notchPillEnter`, `notchPillExit`, `notifContentReturn`), producing `22` intermediate opacity frames (`0.00` -> `1.00`).

### 6. Unsynchronized Main/Renderer Transition Epochs & Double Spring Calls (`u:\notch\src\main.js`, `u:\notch\src\preload.js`, `u:\notch\src\renderer\renderer.js`)
- **Defect**: `main.js` had no monotonic transition epoch across `expandWindow` / `collapseWindow`, `onExpandedState` invoked `switchTab()` (triggering `startContourTransition()`) followed immediately by a second `startContourTransition()`, and `dismissNotificationNow()` stalled `160ms` before initiating spring collapse.
- **Resolution**: Added monotonic `transitionEpoch` in `main.js` + `lastHandledMainEpoch` + explicit `notchFsmState` (`COLLAPSED`, `HOVER_PENDING`, `EXPANDING`, `EXPANDED`, `COLLAPSE_PENDING`, `COLLAPSING`) in `renderer.js`, added `skipTransition` flag in `switchTab()` when driven by `onExpandedState`, and tuned `dismissNotificationNow()` delay to `50ms` + `(0.19, 0.96)` spring (`20/20` notification stress cycles passed with `stuckCount: 0`).

### 7. Notification Window Clipping Above 360px Width (`u:\notch\src\main.js`)
- **Defect**: `COLLAPSED_WIDTH` fixed `mainWindow` at `400x48` when `!isExpanded`. Dynamic content-hugging notifications up to `470x44` clipped the left app badge and right dismiss button (`alphaBoundary.notification` `400x48` vs `finalW: 470`).
- **Resolution**: Updated `getBounds(false)` and `notification:state` / `notification:dismiss` IPC handlers in `u:\notch\src\main.js` to expand the collapsed window width to `Math.min(620, currentNotificationW + 56)` (`526x54` verified) when active and cleanly shrink back to `400x48` upon dismissal.
