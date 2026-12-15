# MeNotch Mac Style Design System (`liquid-glass` / Tahoe Preset)

## 1. Hybrid Rendering Stack

MeNotch separates surfaces by geometric constraints on Windows 11 (`10.0.26300`):

- **Backend A (`native-swca-hybrid`) — Top Bar & Flush Popups**:
  - Uses Win32 `SetWindowCompositionAttribute(WCA_ACCENT_POLICY = 19, ACCENT_ENABLE_ACRYLICBLURBEHIND = 4)` paired with `DwmSetWindowAttribute(DWMWA_WINDOW_CORNER_PREFERENCE = 33)` (`DWMWCP_DONOTROUND = 1` on Top Bar, `DWMWCP_ROUND = 2` + `setHasShadow(true)` on Popups).
  - Real desktop wallpaper and live background windows (browsers, editors, Explorer) blur through hardware DWM composition at `0%` idle CPU.
- **Backend B (`webgl2` + Wallpaper Backdrop) — Rounded Bottom Dock Capsule**:
  - `WallpaperBackdropProvider` (`src/modules/glass-backend.js`) crops Windows' `TranscodedWallpaper` / `WallPaper` using cover-scaling math mapped to each monitor's `display.bounds` and Dock coordinates.
  - `LiquidGlassWebGLRenderer` (`src/renderer/glass-engine/LiquidGlassWebGLRenderer.ts`) renders GPU SDF capsule corners (`~22–26px`), Gaussian blur passes, Snell chromatic-safe edge refraction gradient, and top Fresnel rim highlight onto `.mn-lg-webgl-canvas`.
- **Backend C (`css-fallback`) — Compatibility Mode**:
  - Automatically engaged when Windows Transparency Effects are disabled, High Contrast is active, Remote Desktop (`RDP-*`) is detected, or `macDockPerformanceMode` is enabled.

## 2. Shared Glass Tokens (`src/renderer/glass-tokens.css`)

- Typography: `--mac-font-sans: "Segoe UI Variable Text", "Segoe UI", "Geist", system-ui, sans-serif` (tabular numerals enforced on battery `%` and clock).
- Dark / Standard Palette (`data-backdrop-tone="dark"`):
  - SWCA Tint (`ABGR`): Bar `34221812`, Popup `46241812` (`clear`: `261E1612` / `38201814`; `busy`: `441D1510` / `541E1612`).
  - Text tokens: `--lg-text-primary: rgba(248, 250, 255, 0.96)`, `--lg-text-secondary: rgba(214, 224, 242, 0.76)`, `--lg-tile-bg: rgba(255, 255, 255, 0.10)`.
- Light / Pearl Adaptation (`data-backdrop-tone="light"` or `.light-theme`):
  - SWCA Tint (`ABGR`): Bar `62EFF4FA`, Popup `8AF2F6FC`.
  - Text tokens: `--lg-text-primary: rgba(15, 23, 42, 0.95)`, `--lg-text-secondary: rgba(30, 41, 59, 0.78)`, `--lg-tile-bg: rgba(15, 23, 42, 0.06)`, verified in `docs/verification/screenshots/13-control-center-light-tone.png`.
