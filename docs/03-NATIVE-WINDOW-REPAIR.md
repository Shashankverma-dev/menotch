# 03 — NATIVE WINDOW REPAIR

## 1. Focus & Non-Activating Window Policy
- **Notch Window ([`src/main.js`](file:///u:/notch/src/main.js))**:
  - `createWindow()` uses `focusable: false` and `ready-to-show` calls `mainWindow.showInactive()`.
  - `expandWindow()`, `tray.on('click' / 'double-click')`, and `app.on('second-instance')` never call `mainWindow.focus()`.
  - Added `ipcMain.handle('notch:set-focusable', ...)` + `window.notch.setFocusable(bool)` in [`src/preload.js`](file:///u:/notch/src/preload.js).
  - [`src/renderer/renderer.js`](file:///u:/notch/src/renderer/renderer.js) activates focusability **only** on `pointerdown` onto `<input>`, `<textarea>`, `<select>`, or `[contenteditable="true"]` or `openSpotlight()`, restoring `setFocusable(false)` on `focusout`, `closeSpotlight()`, or `collapseWindow()`.
- **Global Shortcuts**: Removed `CommandOrControl+,` from `globalShortcut.register()` and changed Spotlight global trigger from `CommandOrControl+Shift+Space` to `CommandOrControl+Alt+K`.
- **Companion Overlay ([`src/modules/buddy.js`](file:///u:/notch/src/modules/buddy.js))**: Set `focusable: false` on `BuddyManager.layer` and replaced `show()/focus()` with `showInactive()`.

## 2. Desktop Flickering & Composition Stabilization
- **Win32 Glass / Clipping ([`src/modules/media-session.ps1`](file:///u:/notch/src/modules/media-session.ps1))**:
  - Removed `SetWindowPos(hWnd, ..., SWP_FRAMECHANGED)` from `SetWindowGlass()` so region updates never invalidate non-client desktop frames.
  - Gated undocumented `ACCENT_ENABLE_ACRYLICBLURBEHIND (4)` off by default (`MENOTCH_NATIVE_ACRYLIC=1` opt-in) to avoid DWM composition conflicts with Electron DirectComposition (`transparent: true`) on hybrid Intel+NVIDIA laptops.
- **Z-Order & Geometry Stability**:
  - Added `ensureTopmostIfNeeded()` in [`src/main.js`](file:///u:/notch/src/main.js) checking `!mainWindow.isAlwaysOnTop()` instead of repeatedly calling `setAlwaysOnTop(true, 'screen-saver', 1)`.
  - Fixed stale `770` / `840` constants in `cursorTick` and `syncSettledGlassGeometry`.
  - Coalesced `taskbar:report-dock-rect` glass updates with `120ms` debounce and `>= 3px` delta hysteresis in [`src/modules/taskbar-manager.js`](file:///u:/notch/src/modules/taskbar-manager.js), and removed duplicate `setWindowGlass()` in [`src/modules/media-controller.js`](file:///u:/notch/src/modules/media-controller.js).

## 3. Native Recovery & Startup Hygiene
- Cleaned duplicate `HKCU\Software\Microsoft\Windows\CurrentVersion\Run\MeNotch` & legacy entries from `applyAutostart()`.
- Verified early `--restore-taskbar` recovery flag executes before `app.requestSingleInstanceLock()` (`restoreExitZero: true`).
