# 05 — System Interaction & Taskbar Report (MeNotch)

## Windows Shell, DWM & Multi-Monitor Architecture

### 1. Zero-Flicker DWM Composition & WorkArea Management
- **Acrylic Region Application (`src/modules/media-session.ps1`)**:
  - `[TwoCode.Front]::SetWindowGlass` now hashes `{radius, topFlush, gradientColor, rects}` per `HWND` in `_glassStateCache` and passes `bRedraw = false` to `SetWindowRgn`. This keeps rounded DWM Acrylic bounds aligned to CSS geometry without triggering synchronous GDI `WM_NCPAINT` redraws over Chromium DirectComposition frames.
- **Desktop Work Area (`SetDesktopWorkArea` / `RestoreOriginalWorkArea`)**:
  - Removed the redundant `PostMessage(0xFFFF, 0x001A, ...)` call because `SystemParametersInfo(SPI_SETWORKAREA, ..., 2)` (`SPIF_SENDCHANGE`) already broadcasts a single `WM_SETTINGCHANGE` when monitor work areas genuinely change.
  - Under default `customTaskbar.autoHide: true`, work area remains `full-screen` so maximized apps are undisturbed and floating docks glide smoothly above windows.

### 2. Custom Taskbar Coexistence & Native Taskbar Handling
- **Immediate Startup App Population**: Added startup `GetRunningWindows` emission in `media-session.ps1` right after `SendEndpoints` so `#tbPinnedApps` receives active window state without waiting for the first `2.5s` poll tick.
- **Consolidation onto Resident Daemon**: Added `taskbar_autohide` command support in `media-session.ps1` + `media-controller.js`, eliminating transient `powershell.exe` `Add-Type` subprocess creation during `setNativeTaskbarAutoHide`.
- **Smooth Auto-Hide Conceal**: `TaskbarManager.doConceal` waits `220ms` before clearing OS Acrylic (`applyDisplayGlass`) so CSS slide-down & opacity transitions finish cleanly without a visual backdrop pop.
- **Interactive Edge Polling**: Raised near-edge `cursorTick()` cadence to `20ms` (`32ms` on battery) within `90px` of top/bottom display edges so fast cursor sweeps to Notch (`y=0`) or Auto-Hide Taskbar (`bottom`) trigger reliably.

### 3. WinRT Notification Pipeline (`UserNotificationListener`)
- **Live Permission Verification**: Confirmed `Windows.UI.Notifications.Management.UserNotificationListener` status returns `Allowed` on this machine.
- **Error Observability & Conflict Prevention**: Startup permission status (`notif_status`) and first runtime exception (`notif_error`) are emitted cleanly on the JSON event stream; incoming notifications while Notch is expanded (`isExpanded === true`) are queued to `notifQueue` and presented smoothly once collapsed; hovering a notification pauses its auto-dismiss timer.

### 4. Known Test Environment Limitation (OS UIPI Session Isolation)
- **Hardware Pointer Sweep (`SetCursorPos`)**: `NOT TESTED` from background non-interactive subshell because Windows session UIPI blocks `SetCursorPos` from background PowerShell against the interactive desktop (`PT=0,0`). Cursor-driven `notifyHover`, `expand`, `collapse`, and DOM pointer/focus transitions were verified live via IPC/CDP (`phase14_verify.js`). Full physical mouse sweep validation in the interactive desktop session should be spot-checked by the user.
