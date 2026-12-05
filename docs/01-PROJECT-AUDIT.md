# 01 — PROJECT AUDIT

## 1. Framework, Stack & Runtime Environment
- **Application**: MeNotch (`1.0.0`, MIT)
- **Desktop Shell**: Electron `31.7.7` ([`src/main.js`](file:///u:/notch/src/main.js))
- **Renderers**: Multi-window HTML/CSS/JS + bundled React 19 UI surface host ([`src/renderer/bundles/glass-runtime.js`](file:///u:/notch/src/renderer/bundles/glass-runtime.js), built from [`GlassSurfaceHost.tsx`](file:///u:/notch/src/renderer/glass-engine/GlassSurfaceHost.tsx))
- **Native Helper**: Single long-lived PowerShell host ([`src/modules/media-session.ps1`](file:///u:/notch/src/modules/media-session.ps1)) with inline compiled .NET/C# Win32/DWM/WinRT P/Invoke assembly (`[TwoCode.Front]`, `[TwoCodeVolume.Audio]`, `[TwoCode.Keys]`) managed via [`media-controller.js`](file:///u:/notch/src/modules/media-controller.js)
- **Host Target Verified**: Windows 11 Build `26300`, `16` logical CPU cores, hybrid Intel UHD Graphics + NVIDIA GeForce RTX 3050 6GB (`EnableTransparency = 1`)

## 2. Subsystem Ownership & Architecture Map
| Subsystem | Primary Controller(s) | Native Resources Managed |
|---|---|---|
| Notch Window & Hover Gaze | `src/main.js` (`createWindow`, `cursorTick`, `applyNotchGlassGeometry`), `src/renderer/renderer.js` | `mainWindow` (`BrowserWindow`), global shortcuts, tray icon |
| Custom Taskbar & Flyouts | `src/modules/taskbar-manager.js`, `src/renderer/taskbar.js`, `src/renderer/taskbar-preload.js` | Per-display `BrowserWindow` docks, SHAppBar work area, native taskbar hide/restore |
| Win32 / DWM / Media Bridge | `src/modules/media-controller.js`, `src/modules/media-session.ps1` | SMTC media, WinRT `UserNotificationListener`, `SetWinEventHook`, `DwmRegisterThumbnail` (`MeNotchDwmSlotCls`), `SetWindowRgn` |
| Desktop Companion & Focus Guard | `src/modules/buddy.js`, `src/modules/focus-guard.js` | Fullscreen transparent `alwaysOnTop` `BrowserWindow` overlays |
| Hardware / Network / Storage | `src/modules/system-monitor.js`, `src/modules/resource-manager.js`, `clipboard.js`, `shelf.js`, `drop-server.js`, `download-watcher.js`, `weather-client.js` | CPU/GPU/RAM counters, clipboard polling, downloads, LAN drop server |

## 3. Pre-Recovery Architectural Defects & Conflicts Found
1. **Conflicting Activation & Global Shortcut Interception**: `mainWindow` started `focusable: true` and invoked `.focus()` on expand/tray/second-instance events, `BuddyManager` and `FocusGuard` called `.focus()` on fullscreen overlays, and `main.js` registered `CommandOrControl+,` and `CommandOrControl+Shift+Space` globally across all Windows applications.
2. **Duplicate Glass Method & Composition Thrashing**: `media-controller.js` defined `setWindowGlass` twice (`lines 269` and `353`); toggling undocumented `SetWindowCompositionAttribute(ACCENT_ENABLE_ACRYLICBLURBEHIND = 4)` + `SetWindowPos(..., SWP_FRAMECHANGED)` + repeated `setAlwaysOnTop(..., 'screen-saver', 1)` / `reportDockRect` calls invalidated desktop DWM surfaces.
3. **Oversized Geometry & CSS Specificity Conflicts**: Stale `840`/`770` references lingered in `main.js`/`renderer.js`; `.has-rdev-glass #notchBgPath` forced SVG ear contours invisible, leaving plain rounded rectangles, while `.taskbar-container.theme-liquid-glass:not(.look-islands)` and `> :not(.mn-lg-mount)` conflicted with bottom-connected `.look-connected` SVG contours.
4. **Duplicate Startup Keys**: `applyAutostart()` created both `electron.app.MeNotch` and `MeNotch` entries under `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`.
