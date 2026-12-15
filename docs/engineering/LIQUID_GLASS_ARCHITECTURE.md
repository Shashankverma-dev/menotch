# Hybrid Liquid Glass Architecture

## 1. Capability Probe (`src/modules/glass-backend.js`)

`GlassBackend.probeCapabilities(tbCfg)` inspects:
- Windows build number (`os.release()` build `>= 18362` for SWCA, `>= 22000` for DWM corner rounding; verified build `26300`).
- `mediaController.osTransparency !== false`
- `systemPreferences.isInvertedColorScheme()` (`highContrast === false`)
- Remote session (`process.env.SESSIONNAME` prefix `RDP-`)
- User performance mode (`macDockPerformanceMode` or `liquidGlass.performanceMode`)

Active backend selection:
- When all checks pass in `macos-tahoe-dock` preset: `activeBackend: "native-swca-hybrid"`.
- Otherwise: `"css-fallback"`.

## 2. Backend A: Native Windows SWCA + DWM Corners (`src/modules/media-session.ps1`, `src/modules/media-controller.js`)

- `[TwoCode.Front]::SetNativeAcrylic(IntPtr hWnd, bool enable, int cornerPref, uint gradientColor)` in `src/modules/media-session.ps1`:
  - Clears legacy `SetWindowRgn` (`SetWindowRgn(hWnd, IntPtr.Zero, false)`) so Win32 redirection regions never artifact transparent Electron windows.
  - Calls `DwmSetWindowAttribute(hWnd, 33 /* DWMWA_WINDOW_CORNER_PREFERENCE */, ref cornerPref, 4)` (`1 = DWMWCP_DONOTROUND` on `role=bar`, `2 = DWMWCP_ROUND` on `role=popup`).
  - Calls `SetWindowCompositionAttribute(hWnd, data)` with `WCA_ACCENT_POLICY (19)` and `AccentState = 4 (ACCENT_ENABLE_ACRYLICBLURBEHIND)` + ABGR `GradientColor`.
  - Deduplicated via `GlassBackend.appliedSigs` (`hwnd -> "1|cornerPref|abgrHex"`) and `_nativeAcrylicCache` to prevent redundant DWM calls during steady state or hover loops.
- `TaskbarManager.applyDisplayGlass(displayId)` invokes `GlassBackend.applyWindowBackdrop(...)` and sends `taskbar:native-acrylic-state`, disabling redundant DOM `backdrop-filter` and CSS/WebGL popup overlays when native Acrylic is active (`dataset.nativeAcrylic = "on"`).

## 3. Backend B: Wallpaper-Backed WebGL2 Capsule (`src/modules/glass-backend.js`, `src/renderer/glass-engine/`)

- `WallpaperBackdropProvider` (`getWallpaperBackdropForDock(display, dockBounds)`) reads `TranscodedWallpaper` / `WallPaper` registry path, applies cover crop matching the target display's bounds and Dock rectangle, resizes to `280×32` JPEG data URL, and sends `taskbar:wallpaper-backdrop`.
- `GlassSurfaceHost.tsx` (`src/renderer/glass-engine/GlassSurfaceHost.tsx`) loads `config.backdropSrc` keyed by `config.backdropKey` into `LiquidGlassWebGLRenderer` (`hasBackdrop: true`), executing GPU SDF capsule corners (`~22–26px`), Gaussian blur passes, chromatic-safe edge refraction, and Fresnel specular highlight inside `#tbDockMainGlassHost` (`.mn-lg-webgl-canvas`).

## 4. Non-Mac Mode Preservation

When switching to non-Mac presets (`dock`, `islands`, `full`, `connected`), `applyDisplayGlass` passes `role = 'off'` to clean SWCA state and leaves existing non-Mac Taskbar CSS/glass paths intact (verified across 30 rapid mode-switch cycles in `verify_master_final_report.json`).
