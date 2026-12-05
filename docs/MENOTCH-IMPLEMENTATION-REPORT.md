# MeNotch Master Recovery — Implementation Report

## 1. Modified Files & Concrete Changes

### Main Process & IPC (`src/main.js`, `src/preload.js`)
- Tightened Notch geometry constants (`COLLAPSED_WIDTH = 400`, `COLLAPSED_HEIGHT = 48`, `EXPANDED_WIDTH = 440`, `EXPANDED_HEIGHT = 248`) and changed `getBounds(expanded)` to tightly wrap settled expanded dimensions (`currentExpandedW + 12`, `currentExpandedH + 12`) instead of `840x460`.
- Converted `applyNotchGlassGeometry()` clipping rectangles using `screen.dipToScreenRect(mainWindow, dipRect)` for DPI-exact Win32 region synchronization.
- Calibrated `getGlassAccentHex()` values (`pearl: '8EF6F4F0'`, `clear: '44201A18'`, `tinted: '582E2014'`, `adaptive: '54201C1A'`).
- Added `ipcMain.handle('notch:get-glass-diagnostics')` and exposed `getGlassDiagnostics` in `src/preload.js` for live inspection of window bounds, settled signature, and scale factor.

### Native Win32 Helper (`src/modules/media-session.ps1`)
- Added `DwmSetWindowAttribute` P/Invoke to `SetWindowGlass()`, applying `DWMWA_WINDOW_CORNER_PREFERENCE` (`33`: `2` rounded when `!topFlush`, `0` default when `topFlush`/`off`) followed by `SetWindowPos(..., SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED)`.
- Implemented `IsUniformOrBlankBitmap(Bitmap)` inside `CaptureWindowThumbnail()`, sampling a `12x8` pixel grid and rejecting uniform solid white (`mean >= 242 && range <= 8`) or black (`mean <= 14 && range <= 8`) GPU frames by returning `""`.

### Liquid Glass Surface Engine (`src/renderer/glass-engine/GlassSurfaceHost.tsx`, `src/renderer/glass-engine/glass-host.css`, rebuilt via `npm run build:glass`)
- Calibrated `buildStaticBackingStyle()` `darkFloor` (`0.64` popup, `0.58` notch, `0.54` taskbar) and ensured `clear`, `tinted`, and `adaptive` presets respect readability floors without opaque walls.
- Refined outer shadows and top specular highlight (`0.14` in `.mn-lg-optical-backing::before`).

### Notch UI & CSS (`src/renderer/index.html`, `src/renderer/styles.css`)
- Replaced hardcoded fake idle timestamps (`0:35`, `-1:24`) in `#tab-music` with `"0:00"` and `"--:--"`.
- Fixed `.np-time-txt` horizontal wrapping by adding `min-width: 38px; width: auto; white-space: nowrap; flex-shrink: 0;`.
- Reduced `--theme-expanded-shadow` from `drop-shadow(0 16px 40px rgba(0, 0, 0, 0.85))` to `drop-shadow(0 8px 20px rgba(0, 0, 0, 0.42))` (`0.24` in Liquid Glass) and polished `.notchpixel-top-dock`, `.np-dock-btn`, `.np-music-title`, `.np-music-artist`, `#npWaveThumbBar`, and `.np-tile-btn`.

### Taskbar Coordinator & Hover Preview Engine (`src/modules/taskbar-manager.js`, `src/renderer/taskbar.js`, `src/renderer/taskbar.css`)
- Assigned persistent `data-anchor-key` (`pin:...` and `grp:...`) attributes on every taskbar button in `renderAppStrip()` and passed `anchorKey` into `showHoverPreview(anchorEl, grp, anchorKey)`.
- Added live DOM re-resolution inside `showHoverPreview()`: when `renderAppStrip()` detaches `anchorEl` during the `hoverPreviewDelayMs` wait, `showHoverPreview()` re-queries `.tb-app-btn[data-anchor-key]` on connected elements and aborts cleanly instead of clamping `{ left: 0, width: 0 }` to `posX = 10`.
- Synchronized `syncVisibleDwmThumbnails()` with `window.taskbar.onCanvasResized` (plus 180ms fallback timeout and post-settle `finalizePreviewBoundsAndDwm()` re-alignment) so DWM slot geometry is only submitted after `expandCanvas(520)` expands `window.innerHeight >= 260`.
- Added `isUniformBlank` BGRA pixel grid filtering (`12x8` luminance range check) to `desktopCapturer` fallback thumbnails inside `taskbar:get-window-thumb`.
- Lightened `.tb-hover-preview`, `.tb-hover-card`, `.tb-hover-thumbnail`, `.tb-hover-mini-thumb`, and `.tb-fluent-tooltip` surface tokens in `src/renderer/taskbar.css`.

## 2. Build & Packaging
- Rebuilt browser bundle via `npm run build:glass` -> regenerated `src/renderer/bundles/glass-runtime.js` and `src/renderer/bundles/glass-host.css`.
- Staged standalone executable cleanly via `node u:\notch\scripts\package-app.js` -> stamped `U:\notch\dist\win-unpacked\MeNotch.exe`.
