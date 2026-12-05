# MeNotch Custom Taskbar — Architecture & Implementation (`TASKBAR-IMPLEMENTATION.md`)

**Date**: 2026-12-03  
**Safety Backup**: `u:\notch\.backup-pre-taskbar-repair\` (`13` pre-reconstruction files)

---

## 1. Native Windows Bridge (`src/modules/media-session.ps1` & `src/modules/media-controller.js`)

### Win32 & COM Extensions (`TwoCode.Front`)
- **Event Pump & `SetWinEventHook` (`StartEventPump`)**: Dedicated STA background thread on `"Default"` desktop registering `EVENT_SYSTEM_FOREGROUND` (`0x0003`), `EVENT_SYSTEM_MINIMIZESTART..END` (`0x0016..0x0017`), and `EVENT_OBJECT_CREATE..UNCLOAKED` (`0x8000..0x8018`) filtered to top-level non-self windows (`idObject == 0 && idChild == 0 && pid != ParentPid`) with a 42ms coalesce timer and `[Task]::WaitAny` loop wakeup (`WaitForWinEventAsync` / `ConsumeWinEventDirty`, 65ms dispatch throttle).
- **Window Identity & Virtual Desktop**:
  - `GetApplicationUserModelId` + `SHGetPropertyStoreForWindow` (`PKEY_AppUserModel_ID`) -> `aumid`
  - `IVirtualDesktopManager::IsWindowOnCurrentVirtualDesktop` -> `onCurrentDesktop`
  - `IsTaskbarWindow` enhanced with `WS_EX_LAYERED` `alpha == 0` filtering and `IsWindow(hWnd)` validation in focus/min/max/restore/close helpers.
- **Pooled Hardware-Composited Previews (`MeNotchDwmSlotCls`)**:
  - 4 reusable click-through top-level HWNDs (`WS_EX_TOPMOST | WS_EX_TRANSPARENT | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE`, `WS_POPUP`) driven via `DwmRegisterThumbnail`, `DwmQueryThumbnailSourceSize`, `DwmUpdateThumbnailProperties`, `DwmUnregisterThumbnail`, and `CreateRoundRectRgn` / `SetWindowRgn`.
  - Returns exact status per slot (`available`, `reason`: `"ok"` / `"minimized"` / `"protected"` / `"unavailable"` / `"invalid"`, `srcW`, `srcH`) via `dwm_preview_status`.
- **Recent `.lnk` Jump Lists (`GetAppJumpList`) & Shell Triggers**:
  - Reads `$env:APPDATA\Microsoft\Windows\Recent\*.lnk` filtered by exe/title hint while respecting `HKCU\...\Explorer\Advanced\Start_TrackDocs`.
  - Handles `jump_list`, `power_menu`, `open_widgets`, `dwm_preview_sync`, and `dwm_preview_clear` on stdin.
- **Parent Death Cleanup (`WatchParent`)**: Calls `ClearDwmPreviews()`, `RestoreOriginalWorkArea()`, and restores `Shell_TrayWnd`/`Shell_SecondaryTrayWnd` + auto-hide state from `%APPDATA%\MeNotch\native-taskbar-recovery.json`.

### Node Controller (`src/modules/media-controller.js`)
- Exposed `triggerSearch()`, `triggerChevron()`, `triggerPowerMenu()`, `openWidgets()`, `showDesktop()`, `syncDwmPreviews(slots)`, `clearDwmPreviews()`, and `getAppJumpList(exe, title)`.

---

## 2. Main-Process Coordinator (`src/modules/taskbar-manager.js`, `src/main.js`, `src/renderer/taskbar-preload.js`)

- **Icon Cache & Enrichment**: Bounded `MAX_ICON_CACHE = 150` LRU; AUMID-aware `enrichWindowsWithIcons()`; extended `winSig`; replaced 2.5s `desktopCapturer` loop with 10s safety reconcile.
- **DPI-Accurate Work Area & DWM Slots**: `applyWorkAreaMode()` and `taskbar:sync-dwm-previews` map Electron DIP coordinates to physical pixels with `screen.dipToScreenRect()`.
- **Safe Native Replacement**: `writeRecoveryState()` + `checkAndRecoverNativeTaskbar()` on `init()`; `scheduleNativeTaskbarApply()` defers native hide until `taskbar:renderer-ready`; zero runtime `Add-Type` `runInlinePs` calls remain in `taskbar-manager.js`.
- **Recovery Entry Points**: `main.js` handles `--restore-taskbar` prior to `requestSingleInstanceLock()` via Base64 `-EncodedCommand` + `process.exit(0)`, alongside tray `"Restore Native Windows Taskbar"` and `taskbar:emergency-restore-native`.
- **Preload Bridges (`taskbar-preload.js`, `preload.js`)**: Exposed `syncDwmPreviews`, `clearDwmPreviews`, `getJumpList`, `openWidgets`, `emergencyRestoreNative`, `notifyRendererReady`, and `emergencyRestoreNativeTaskbar`.

---

## 3. Taskbar UI, State Machine & Settings Parity (`taskbar.*`, `settings.*`)

- **Window Grouping, Clock, Overflow & Drag-Drop (`taskbar.js`, `taskbar.html`, `taskbar.css`)**:
  - Minute-aligned clock timer (switches to 1s only when `showClockSeconds` is enabled).
  - Canonical `resolveCanonicalIdentityKey`, configurable `combineMode` (`always` | `overflow` | `never`), `isWindowOnCurrentDesktop` filtering, and AUMID -> exe path -> alias pin matching (`matchPinToGroup`).
  - Adaptive Overflow calculation (`applyAdaptiveOverflow()`) + `#tbBtnAppOverflow` / `#tbAppOverflowFlyout` popover + resize listener.
  - 6-state `hoverState` controller with `>8` compact vertical list (`is-compact-list`), async Jump Lists (`#tbCtxJumpListSection`), external `dragover` dwell activation (`550ms` app / `650ms` Show Desktop), `#tbBtnWidgets`, `.look-connected`, keyboard navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End`/`Shift+F10`), and `--tb-icon-size`/`--tb-btn-size`/`--tb-radius` tokens.
- **Settings UI (`settings.html`, `settings.js`)**:
  - Added `Connected` style pill, `Restore Now` (`#btnTbEmergencyRestore`), `selTbCombineMode`, `selTbVirtualDesktop`, `segTbPreviewDelay`, `chkTbWidgetSearch`, `chkTbWidgetWidgets`, `chkTbShowPinned`, `chkTbShowRunning`, and `chkTbClockSeconds`.
