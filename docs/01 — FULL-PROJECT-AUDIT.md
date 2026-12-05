# 01 — Full Project Audit (MeNotch)

## Scope & Environment
- **Workspace**: `u:\notch` (not a Git repository)
- **Runtime**: Electron `31.7.7` (`runtime\electron.exe`), Node `v24.16.0`, React 19 (`liquid-glass-react` host bundled via `npm run build:glass`)
- **Host OS**: Windows 11 (`26H2` Build `26300`, `16` logical cores)
- **Active Settings Profile**: `C:\Users\rockr\AppData\Roaming\MeNotch\notch_settings.json` (`visibility: "smart"`, `opensOn: "hover"`, `theme: "liquid-glass"`, `style: "notch"`, `shape: "wide"`, `customTaskbar.enabled: true`, `autoHide: true`, `nativeTaskbar: "hide"`)

## Architecture Inventory

| Layer | Key Modules | Responsibility |
| :--- | :--- | :--- |
| Main Process | `src/main.js` | Single-instance lock, frameless transparent Notch `BrowserWindow`, multi-display geometry, cursor hit-testing (`cursorTick`), IPC hub, power/lifecycle handlers |
| Taskbar Orchestrator | `src/modules/taskbar-manager.js` | Multi-display custom dock windows (`taskbar.html`), `SPI_SETWORKAREA` & Win32 AppBar management, native taskbar show/hide/autohide, UWP/window/tray enrichment, dock/popup glass geometry |
| Native Windows Daemon | `src/modules/media-session.ps1`, `src/modules/media-controller.js` | Resident WinRT/Win32 PowerShell daemon: GSMTC media, WinRT `UserNotificationListener`, audio endpoints/volume, Wi-Fi/BT/VPN, `SHQueryUserNotificationState` fullscreen/D3D check, `SetWindowGlass`, `SetDesktopWorkArea` |
| Notification Bridge | `src/modules/notification-watcher.js` | Bridges resident `mediaController` WinRT notification events and fallback PS watcher into main/renderer IPC |
| Notch Frontend | `src/renderer/index.html`, `src/renderer/renderer.js`, `src/renderer/styles.css` | Spring physics contour transitions (`AppleSpring`), collapsed pill modes (resting, notification, music, volume, download, gaming, timer), expanded dashboard & utility tabs |
| Taskbar Frontend | `src/renderer/taskbar.html`, `src/renderer/taskbar.js`, `src/renderer/taskbar.css`, `src/renderer/taskbar-preload.js` | Floating dock / islands / edge-to-edge bar, pinned & running window strip (`#tbPinnedApps`), hover previews, Quick Settings, Tray, Calendar/Notification flyouts |
| Glass Engine | `src/renderer/glass-engine/GlassSurfaceHost.tsx`, `src/renderer/glass-engine/presets.ts`, `src/renderer/glass-engine/glass-host.css` | Static React optical glass mount compiled to `src/renderer/bundles/glass-runtime.js` & `glass-host.css` (`displacementScale: 0`, `aberrationIntensity: 0`) |
| Settings Window | `src/renderer/settings.html`, `src/renderer/settings.js` | Live configuration UI synced to main, notch, and taskbar windows |
| Packaging & Launch | `scripts/package-app.js`, `scripts/build-glass.js`, `scripts/run.js`, `start-notch.bat`, `sync-app.js` | Bundles React glass host, packages standalone `dist/win-unpacked/MeNotch.exe`, stamps app icon, sanitizes Electron env flags (`ELECTRON_RUN_AS_NODE`) |

## Baseline Gaps Identified Prior to Repair
1. **Missing Standalone Build (`dist/win-unpacked/MeNotch.exe`)**: Absent on disk despite `HKCU\...\Run` startup entries pointing to it.
2. **DWM Composition & WorkArea Flicker**: `SetWindowRgn(..., true)` redraws + `ACCENT_ENABLE_ACRYLICBLURBEHIND` toggles + redundant `HWND_BROADCAST WM_SETTINGCHANGE` (`PostMessage(0xFFFF, 0x001A)`).
3. **Broken Expanded & Collapsed Glass Rendering**: Hardcoded `#000000 !important` background on `.notch-container.expanded`, omitted `visibility: visible !important` in `.transition-active.is-opening .expanded-dashboard`, omitted `#notchGlassHost` from settled `.collapsed` exclusion list, and lagging `260x26` `liquid-glass-react` sibling `<span>` outlines.
4. **Auto-Collapse & Hover Mismatches**: Focus bounce collapsing expanded Notch immediately on `blur`, `72x14px` smart-tuck hit target missing visible pill edges, toast lockouts on hover expand, and slow `100–350ms` edge cursor polling.
5. **Process & Startup Bloat**: `5` PowerShell processes (`~509 MB` WS) and `32%` idle baseline CPU during unoptimized polling/daemon spawns.
