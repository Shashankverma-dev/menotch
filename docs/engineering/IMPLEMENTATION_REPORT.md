# Implementation Report

## Summary of Modified Source Files

| File | Responsibility Implemented |
| --- | --- |
| `src/modules/glass-backend.js` | `GlassBackend` per-HWND state machine (`UNINITIALIZED -> PROBING -> APPLYING -> ACTIVE \| FAILED -> FALLBACK_ACTIVE`), monotonic `generation` guard, `invalidateWindow` / `invalidateAll`, acknowledged Win32 backdrop application (`bar`, `popup`, `off`), and capability probing. |
| `src/modules/media-session.ps1` | `[TwoCode.Front]::SetNativeAcrylicEx` (`DWMWA_BORDER_COLOR = 0xFFFFFFFE`, SWCA return check, `DWMWA_WINDOW_CORNER_PREFERENCE`), `InvalidateNativeAcrylicCache`, and structured JSON `Reply` for `native_acrylic`. |
| `src/modules/media-controller.js` | Async `setNativeAcrylicAsync(hwnd, enabled, cornerPref, gradientColorHex, generation, timeoutMs)` RPC and `native-glass-invalidated` emission on helper start/exit/error. |
| `src/modules/taskbar-manager.js` | `POPUP_SPECS` (`tooltip: { requiresAcrylic: false }`), staged `openPopup` (`PREPARING -> BOUNDS_COMMITTED -> CONTENT_READY + MATERIAL_READY -> VISIBLE`) keyed by `popupId`, `_waitPopupContentReady`, `taskbar:popup-content-ready` & `taskbar:open-main-notch` handlers, `cachedFrontWindow` propagation, and primary popup pre-warming. |
| `src/main.js` | Exposed `global.openNotchTab(tabName)` for direct Notch tool switching from the expanded bar flyout. |
| `src/renderer/taskbar-preload.js` | Added `notifyPopupContentReady` and `openMainNotch` IPC bridges alongside `getGlassCapabilities`, `notifyPopupHovered`, `onNativeAcrylicState`, and `onMacActivityPopupHover`. |
| `src/renderer/glass-engine/GlassSurfaceHost.tsx`, `presets.ts` | Retained live transparent overlay mode (`u_hasBackdrop == 0`) on `role="taskbar"` and kept `WebGLSurfaceLayer` mounted across `paused` states (skipping draws while hidden instead of tearing down shaders); rebuilt `src/renderer/bundles/glass-runtime.js`. |
| `src/renderer/glass-tokens.css` | Separated `body[data-surface-tone="light"]` tokens from explicit `body.light-theme` application theme tokens. |
| `src/renderer/taskbar.html` | Added `#tbMacAfToolsStrip` (`Timer`, `Notes`, `Shelf`, `Clipboard`) inside `#tbMacActivityFlyout`. |
| `src/renderer/taskbar.css` | Consolidated Mac Style cascade (`role-bar`, `role-mac-dock`, `role-popup`), borderless transparent `#tbTahoeMenu button`, removed upper-bar bottom border hairline, `[data-popup-kind="tooltip"]` flush pill chrome, removed contradictory popup width overrides, and enforced adaptive `--lg-text-*` contrast across Control Center tiles and Wi-Fi/Bluetooth subpanels. |
| `src/renderer/taskbar.js` | Theme vs surface-tone separation with `320ms` hysteresis, synchronized hover state machine (`OPEN_REQUESTED -> OPENING -> EXPANDED`), `currentFrontHwnd !== null` & `suppressRemoteCloseDepth === 0` popup dismissal guards, tooltip zero-padding sizing, `[data-notch-tab]` wiring, and role-gated widget/strip init. |
| `start-notch.bat`, `scripts/run.js`, `scripts/test-mac-menu-electron.js` | Workspace-scoped MeNotch cleanup (`CommandLine`/`Path` filtering instead of global `taskkill /IM electron.exe`) and updated Electron test IPC stubs (`get-glass-capabilities`, `get-wallpaper-backdrop`). |
