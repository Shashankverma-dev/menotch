# Root-Cause Analysis (MeNotch Mac Style Mode & Stabilization)

1. **Synthetic Glass vs Native Windows Blur**:
   - *Cause*: `setWindowGlass` fell back to pure procedural WebGL/CSS overlays (`hasBackdrop: false`), while direct Electron `backgroundMaterial: 'acrylic'` on `focusable: false` shell windows renders solid `#9CA3AF` gray on Windows 11 Build `26300`.
   - *Fix*: Implemented `[TwoCode.Front]::SetNativeAcrylic` (`WCA_ACCENT_POLICY = 19`, `AccentState = 4`, `DWMWA_WINDOW_CORNER_PREFERENCE = 33`) in `src/modules/media-session.ps1` + `GlassBackend` (`src/modules/glass-backend.js`) for Top Bar and Popups, plus `WallpaperBackdropProvider` feeding `LiquidGlassWebGLRenderer` for the rounded bottom Dock capsule.
2. **Duplicate `DeleteObject` P/Invoke Collision (`src/modules/media-session.ps1`)**:
   - *Cause*: Duplicate `[DllImport("gdi32.dll")] DeleteObject` declaration aborted PowerShell `Add-Type` compilation (`native_handle` helper exit).
   - *Fix*: Removed duplicate declaration; PowerShell helper now compiles with zero stderr (`PS AST OK`).
3. **`getDisplayIdForWin` Typo in New IPCs (`src/modules/taskbar-manager.js`)**:
   - *Cause*: `taskbar:get-wallpaper-backdrop` and `taskbar:notify-popup-hovered` called `this.getDisplayIdForWin(...)` instead of `this.getDisplayIdForWindow(...)`.
   - *Fix*: Replaced both calls; caught immediately during live Electron verification.
4. **Expanded Notch Flyout Dimmed Foreground (`src/renderer/taskbar.css`)**:
   - *Cause*: `.tb-mac-activity-flyout > :not(.mn-lg-mount)` was missing from the `z-index: 2` promotion selector rule, allowing positioned `.mn-lg-mount` to paint over `#tbMacActivityFlyout` text and buttons.
   - *Fix*: Added `.tb-mac-activity-flyout > :not(.mn-lg-mount)` (`z-index: 2`), pulled `getGlassCapabilities` on popup startup to skip redundant DOM glass overlays under native Acrylic, and synced `syncMacActivityFlyoutContent` to fall back to `liveActivityState.media`.
5. **Control Center Bluetooth Subpanel Dead Space & Footer Clip (`src/renderer/taskbar.js`)**:
   - *Cause*: `popupResizeCount >= 4` never reset on subview switches (`setQsSubView`), locking Bluetooth (`qsBtView`) at `588px` after Wi-Fi + Back; and `padMargin: 0` clipped ~4px off `All Settings`.
   - *Fix*: Reset `popupResizeCount = 0; lastPopupFitSig = '';` in `setQsSubView`, and set `padMargin = 8` for `isNativeMac`.
6. **Light Tone Control Center Dark Container Bleed (`src/renderer/taskbar.css`, `src/modules/glass-backend.js`)**:
   - *Cause*: `.tb-qs-sliders` and `.tb-cc-controls-section` kept dark Win11 card fills and `.tb-qs-card-label` / `.tb-qs-settings-btn` missed `--lg-text-primary` rules.
   - *Fix*: Cleared container fills inside `#qsMainView`, unified foreground variables, and tuned `light` ABGR SWCA tint (`62EFF4FA` / `8AF2F6FC`).
7. **Visible Idle Notch & Left Widgets Deviation**:
   - *Cause*: `#tbMacActivityBay` displayed pill chrome and `desktopWidgets.enabled` defaulted `true`.
   - *Fix*: Stripped idle `#tbMacActivityBay` border/fill/placeholder artwork (`rgba(0,0,0,0)` / `0px`) and defaulted `desktopWidgets.enabled: false` (`settings-schema.js`).
8. **Orange Horizontal Line Investigation**:
   - *Cause*: Repository scan confirmed `#f59e0b`/`#fb923c` only exist in scoped media fallback art, NightLight icon tint, classic Edge Light, and Settings swatches — earlier full-screen capture reflected the user's wallpaper horizon streak.
