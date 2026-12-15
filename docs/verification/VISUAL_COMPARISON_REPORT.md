# Visual Comparison Report (vs Reference `media_1797350157325_efcea20b.jpg`)

All rendered screenshots are stored under `docs/verification/screenshots/` (`desktopCapturer` composited captures + Chromium DOM captures) and were visually inspected after the final edit (`task-21298`).

| Screenshot | Verified Layout & Material Observations | Alignment / Status |
| --- | --- | --- |
| `01-desktop-full.png` (`1920×1080`) | Clean desktop with zero default desktop widgets (`widgetManager.windows.size === 0`), full-width dark translucent top menu bar, borderless `MeNotch File Edit View Window Help` labels, floating WebGL2 Dock centered above bottom work area. | **RUNTIME VERIFIED** |
| `02-upper-bar-idle.png` (`1920×64`) | Seamless native SWCA Acrylic blur (`borderBottomWidth: 0px`, `#tbMacActivityBay` `rgba(0,0,0,0)` / `0px` border); crisp white menu buttons and right system tray (`Q`, Task View, Wi-Fi, Bluetooth, Volume, Tray, Battery `100%`, Clock). | **RUNTIME VERIFIED** |
| `03-upper-bar-media.png` (`1920×60`) | Center integrated activity zone showing `After Hours / The Weeknd`, equalizer waveform, and playback buttons cleanly on glass. | **RUNTIME VERIFIED** |
| `04-upper-bar-download.png` (`1920×60`) | Active download progress state in center bay without expanding container jitter. | **RUNTIME VERIFIED** |
| `05-notch-expanded-hover.png` (`392×253`) | Expanded `#tbMacActivityFlyout` synchronized with bar media, crisp dark-mode contrast over Acrylic, seek slider, 4 functional tool tabs (`Timer`, `Notes`, `Shelf`, `Clipboard`), `Notifications`, and `MeNotch Settings`. | **RUNTIME VERIFIED** |
| `06-dock-liquid-glass-composited.png` & `06b-dock-dom.png` | `439×73` WebGL2 canvas (`data-lg-backend="webgl2"`) with live underlying window transparency, Snell edge highlights, Fresnel rim, crisp app icons, group badge (`3`), running indicators, divider, and Recycle Bin (`11`). | **RUNTIME VERIFIED** |
| `07-quick-preview-single.png` (`304×234`) & `08-quick-preview-multi.png` (`684×214`) | Crisp single VS Code preview card & 3-card Chrome row; `0px` width/height drift across `30` hover ticks and `100` rapid cycles, `0` scroll overflow. | **RUNTIME VERIFIED** |
| `09-control-center-composited.png` (`404×556`) & `13-control-center-light-tone.png` (`400×554`) | 5-row Control Center over SWCA Acrylic with `DWMWCP_ROUND` hardware corners, adaptive contrast across bright backdrop (`data-surface-tone="light"` while `data-app-theme="dark"` and `hasLightThemeClass: false` remained invariant), crisp utility tile SVG icons and sliders. | **RUNTIME VERIFIED** |
| `10-wifi-subpanel.png` (`400×243`) & `11-bluetooth-subpanel.png` (`400×243`) | Compact subpanels with high-contrast labels, refresh/toggle controls, and `Key` / `Connect` buttons (`#tbQsWifiView`, `#tbQsBtView`). | **RUNTIME VERIFIED** |
| `12-notification-center-composited.png` (`368×235`) | Notification Center cards (`Clear all`, app icon badges, dismiss buttons; synthetic test entries). | **RUNTIME VERIFIED** |
| `14-portrait-bar.png` (`1080×44`) & `15-secondary-negative-bar.png` (`1920×55`) & `16-non-mac-dock-regression.png` | Portrait secondary (`1920,-534`), mixed-DPI negative secondary (`-1536,216 @ 1.25x`), and standard Windows `dock` preset regression pass cleanly. | **RUNTIME VERIFIED** |
| `17-tooltip-no-double-box.png` (`118×40`) | Standalone tooltip pill (`Search` + `Win+S`) with native SWCA disabled (`backend: "css-fallback"`, `nativeAcrylic: "off"`), eliminating rectangular double-box Halo. | **RUNTIME VERIFIED** |
