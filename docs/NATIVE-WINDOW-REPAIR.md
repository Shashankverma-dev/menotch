# MeNotch Native Window, Input & Composition Repair Report

## Modified Native & Main-Process Modules
- `u:\notch\src\main.js`
- `u:\notch\src\preload.js`
- `u:\notch\src\modules\buddy.js`
- `u:\notch\src\modules\focus-guard.js`
- `u:\notch\src\modules\media-session.ps1`
- `u:\notch\src\modules\taskbar-manager.js`

---

## Key Repairs Implemented

### 1. Complete Removal of Low-Level Mouse Hooks (`WH_MOUSE_LL`)
- Audited all `setIgnoreMouseEvents` calls across `u:\notch\src`.
- Removed `{ forward: true }` from all 9 occurrences in `u:\notch\src\modules\buddy.js` (`showBuddy`, `blur`, `updateCursor`, `buddy:interactive`, `buddy:let-go`, `buddy:card-bounds`).
- Moved `buddyManager.updateCursor(cursor)` in `u:\notch\src\main.js` above the `!isExpanded && windowY > 56` fast-exit branch so `BuddyManager` continues tracking the pointer cleanly over the desktop via main-process coordinate checks (`screen.getCursorScreenPoint()`) without any global hook.

### 2. Focus Isolation & Non-Activating Overlay Guarantees
- Verified `mainWindow` in `u:\notch\src\main.js` initializes with `focusable: false` and displays via `showInactive()`.
- Updated `u:\notch\src\modules\focus-guard.js` (`lines 171-174`) from `this.win.show(); this.win.focus();` to `this.win.showInactive();` so FocusGuard overlays never steal foreground IME/keyboard focus unprompted.
- Verified via CDP runtime diagnostics (`notch:get-glass-diagnostics`) across startup, expand, tab-switch, collapse, and `100 + 50 + 30 + 30` stress cycles: `startupFocusable === false`, `startupFocused === false`, `finalFocusable === false`.

### 3. Asymmetric Hit-Test Hysteresis & Tight Window Bounds
- `u:\notch\src\main.js`:
  - Changed initial `currentExpandedH` from `256` to `210` (`line 183`) and `expH` from `Math.max(currentExpandedH || 256, 260)` to `Math.max(currentExpandedH || 210, 180)` with `safetyBuffer = 12`, eliminating the `~50px` vertical overshoot below the expanded Notch and the double `484x268 -> 484x222` startup expand resize.
  - Added spatial exit cushion (`8px` exit vs `2px` enter) and `140ms` collapsed leave / `160ms` expanded leave debounces around `setWindowIgnoreMouse`.
  - Updated `getBounds(false)` and `ipcMain.on('notification:state')` / `notification:dismiss` so active notifications widen `mainWindow` dynamically (`526x54` verified for a `470x44` notification), preventing clipping of left badges and right dismiss buttons.
- `u:\notch\src\modules\taskbar-manager.js`:
  - Fixed `this.ignoreMouseState` hysteresis map (`130ms` exit debounce via `_exitIgnoreTimers`) in `onCursorPoint` (`lines 1079-1114`).

### 4. Composition & Alpha Boundary Integrity
- Preserved settled-only DWM `SetWindowGlass` updates (`settled: false` clears region during active morph; `settled: true` commits final rounded geometry once settled).
- RGBA pixel analysis over captured window surfaces (`scratch\verify_complete_recovery.js` / `decodePngRgbaStats`) verified:
  - Collapsed (`400x48`): `outsideDarkOpaque = 0` (`1879` outside samples)
  - Expanded Home (`484x222`): `outsideDarkOpaque = 0` (`961` outside samples)
  - Active Notification (`526x54`): `outsideDarkOpaque = 0` (`459` outside samples)

### 5. Clean Process Termination & Native Taskbar Recovery
- Verified `U:\notch\dist\win-unpacked\MeNotch.exe --restore-taskbar` exited cleanly (`restoreExitCode = 0`) with `remainingProcesses = 0` after shutdown.
