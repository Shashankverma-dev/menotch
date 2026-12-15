# Implementation Report

## Summary of Modified & Created Source Files

| File | Responsibility Implemented |
| --- | --- |
| `src/modules/glass-backend.js` *(new)* | `GlassBackend`: capability detection (`probeCapabilities`), adaptive ABGR tint selection (`resolveAbgrTint`), Win32 SWCA + DWM corner routing (`applyWindowBackdrop`), cover-cropped `WallpaperBackdropProvider` (`getWallpaperBackdropForDock`). |
| `src/modules/media-session.ps1` | Fixed duplicate `DeleteObject` P/Invoke; added `[TwoCode.Front]::SetNativeAcrylic` (`WCA_ACCENT_POLICY`, `DWMWA_WINDOW_CORNER_PREFERENCE`, `_nativeAcrylicCache`, `SetWindowRgn` clear) and `native_acrylic` command handler. |
| `src/modules/media-controller.js` | Added `setNativeAcrylic(hwnd, enabled, cornerPref, gradientColorHex)` and timeouts for darkMode/shellIcon queries. |
| `src/modules/taskbar-manager.js` | Integrated `GlassBackend`, `pushWallpaperBackdropToDock`, `applyDisplayGlass` on Mac `bar`/`popup` (including `did-finish-load` init + non-Mac `off` cleanup), `taskbar:get-glass-capabilities`, `taskbar:get-wallpaper-backdrop`, `taskbar:notify-popup-hovered` (using `getDisplayIdForWindow`). |
| `src/renderer/taskbar-preload.js` | Exposed `getGlassCapabilities`, `getWallpaperBackdrop`, `notifyPopupHovered`, `onNativeAcrylicState`, `onWallpaperBackdrop`, `onMacActivityPopupHover`. |
| `src/renderer/glass-engine/presets.ts`, `GlassSurfaceHost.tsx`, `index.tsx` | Added `backdropSrc` & `backdropKey` image loader feeding real cropped wallpaper textures into `LiquidGlassWebGLRenderer` (`hasBackdrop: true`) and rebuilt `src/renderer/bundles/glass-runtime.js`. |
| `src/renderer/taskbar.css` | Seamless full-width `44px` Menu Bar with native Acrylic transparency; invisible idle `#tbMacActivityBay`; flush hardware-rounded popups (`padding: 0`, `border-radius: 10px`); `.tb-mac-activity-flyout > :not(.mn-lg-mount)` stacking fix; light/dark Control Center card contrast & spacing (`#tbClockItem` `margin-left: 6px`). |
| `src/renderer/taskbar.js` | Integrated Notch hover state machine (`IDLE -> HOVER_PENDING -> EXPANDING -> EXPANDED -> COLLAPSE_PENDING -> COLLAPSING -> IDLE`); pointer continuity across bar/popup gap; `setQsSubView` resize counter reset; `syncMacActivityFlyoutContent` media fallback; initial `getGlassCapabilities` pull on `IS_POPUP_ROLE`; WebGL2 Dock wallpaper listener. |
| `src/modules/settings-schema.js` | Verified `desktopWidgets.enabled: false` default while keeping optional widget toggles intact. |
