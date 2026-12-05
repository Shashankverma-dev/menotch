# MeNotch Master Recovery — Root Cause Report

## 1. Executive Summary
Systematic code and runtime auditing across `src/main.js`, `src/modules/media-session.ps1`, `src/modules/taskbar-manager.js`, `src/renderer/glass-engine/GlassSurfaceHost.tsx`, `src/renderer/styles.css`, `src/renderer/index.html`, `src/renderer/taskbar.js`, and `src/renderer/taskbar.css` identified four compound root causes behind the visual and functional regressions in MeNotch.

---

## 2. Root Cause Breakdown

### RC-1: Expanded Notch Oversized Window Bounds & Exposed Backdrop Layer
- **Symptom**: A large dark rectangular background (`~840x460px`) and backdrop blur slab appeared behind the compact expanded Notch (`~420x210px`), especially during state transitions and across DWM composition boundaries.
- **Root Causes**:
  1. `EXPANDED_WIDTH = 840` and `EXPANDED_HEIGHT = 460` in `src/main.js` allocated a `BrowserWindow` surface roughly 4x larger than the actual expanded Notch card (`420x210px`).
  2. `applyNotchGlassGeometry()` previously passed DIP coordinates rather than physical screen coordinates (`screen.dipToScreenRect`), causing DWM `SetWindowRgn` clipping mismatches on scaled monitors and transition frames.
  3. Over-dark DWM acrylic accent hex tints stacked with aggressive `--theme-expanded-shadow` (`drop-shadow(0 16px 40px rgba(0, 0, 0, 0.85))`), making the surrounding canvas look like a heavy dark box.

### RC-2: Optical Glass Contrast & Readability Defects
- **Symptom**: Over-dark glass hid underlying wallpaper depth, while uncalibrated low-alpha `clear` tint (`0.24-0.32`) dropped white foreground text contrast below WCAG 4.5:1 against bright white backdrops. In the Music panel idle state, `#npMusicTimeElapsed` and `#npMusicTimeRemaining` displayed static placeholder values (`"0:35"` and `"-1:24"`), and `.np-time-txt` (`width: 32px`) wrapped `--:--` onto two lines.
- **Root Causes**:
  1. Hardcoded placeholder timestamps in `src/renderer/index.html` (`0:35` / `-1:24`) appeared whenever no live media session was active.
  2. `.np-time-txt` fixed `width: 32px` constrained monospace `--:--` strings into vertical line wrapping.
  3. `buildStaticBackingStyle()` in `GlassSurfaceHost.tsx` used uncalibrated floors (`0.36` vs `0.24` on `clear`), failing either to stay optical/neutral or to keep white foreground typography legible against light pages.

### RC-3: Quick Preview Anchor Detachment & Far-Left (`posX = 10px`) Jump
- **Symptom**: Hovering taskbar icons frequently rendered `#tbHoverPreview` snapped to the far-left edge (`left: 10px`) instead of centered above the hovered application button. Live DWM preview slots also failed to align synchronously with initial flyout reveal.
- **Root Causes**:
  1. `renderAppStrip()` clears and recreates `.tb-app-btn` DOM elements whenever background window polling (`taskbar:windows-updated`) arrives.
  2. If a refresh arrived during the `150ms` `hoverDebounceTimer` (`hoverState = 'HOVER_PENDING'`), the closure-captured `anchorEl` was detached from the document (`!anchorEl.isConnected`), causing `anchorEl.getBoundingClientRect()` to return `{ left: 0, width: 0 }` and clamping `Math.max(10, 0 + 0 - previewWidth / 2)` directly to `posX = 10`.
  3. `showHoverPreview()` invoked `syncVisibleDwmThumbnails()` after a 16ms `requestAnimationFrame` before the asynchronous IPC `expandCanvas(520)` call finished expanding the taskbar `BrowserWindow` bounds (`window.innerHeight >= 260`).

### RC-4: Blank White Preview Thumbnails for GPU/Chromium Windows
- **Symptom**: Fallback captured thumbnails for Chromium/Electron apps such as `Claude` occasionally returned solid white (`#FFFFFF`) frames, displaying white rectangles inside `.tb-hover-thumbnail`.
- **Root Causes**:
  1. `CaptureWindowThumbnail()` in `src/modules/media-session.ps1` only checked byte array size (`arr.Length < 400`), accepting valid PNG-encoded flat solid white or black GPU compositor frames.
  2. `desktopCapturer.getSources()` in `src/modules/taskbar-manager.js` accepted `!match.thumbnail.isEmpty()` without pixel variance inspection.
  3. `SetWindowGlass()` in `media-session.ps1` did not pair Win32 `DwmSetWindowAttribute(DWMWA_WINDOW_CORNER_PREFERENCE = 33)` with `SWP_FRAMECHANGED`.
