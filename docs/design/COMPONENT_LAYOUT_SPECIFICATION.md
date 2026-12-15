# Component Layout Specification (Mac Style Mode)

Matches the approved layout (`media_1797350157325_efcea20b.jpg`, 1671×941 logical spec) scaled cleanly to multi-monitor Windows 11 displays.

## 1. Upper Menu Bar (`role=bar`)

- **Geometry**: Full monitor width × `44 DIP` height, anchored at `(display.bounds.x, display.bounds.y)`.
- **Left Zone**: Brand glyph (`MeNotch`) + menu actions (`File`, `Edit`, `View`, `Window`, `Help`). Responsive compact hiding of secondary labels below `780px` width.
- **Center Zone (`#tbMacActivityBay`)**: Seamless when idle (`rgba(0,0,0,0)`, `0px` border); active compact readout for media, downloads, timers, or notifications; hover expands `#tbMacActivityFlyout`.
- **Right System Zone**: Search trigger, Task View / Desktop switcher, Wi-Fi, Bluetooth, Volume, Control Center toggle, Battery (`%` badge, `6px` clock margin), Date & Time (`Tue, Dec 15 h:mm PM`) opening Notification Center.

## 2. Bottom Floating Dock (`role=mac-dock`)

- **Host Envelope**: Centered horizontal strip anchored above bottom of monitor (`height: 112 DIP` total headroom for hover magnification + running dots, visible capsule `~66–70px` height via `#tbDockMainCluster`).
- **Corner & Glass Geometry**: Rounded pill (`border-radius: 24px`, `cornerRadius = round(iconSize * 0.48)`), rendered by `LiquidGlassWebGLRenderer` (WebGL2) sampled with cropped monitor wallpaper texture (`tbDockMainGlassHost`).
- **Items**: Real Windows app icons (`Explorer`, `Chrome`, `VS Code`, `Notepad`, `Terminal`, `Antigravity`, etc.), notification count badges, active-app dot indicator (`5px`), vertical separator (`|`), and Recycle Bin with item count badge.

## 3. Control Center & Subpanels (`role=popup`)

- **Main 5-Row Grid (`#qsMainView`)**:
  - Row 1 (2 columns): Left Connectivity Card (`Wi-Fi` + `Bluetooth` split toggles with chevron arrows) | Right Media Card (track title, artist, transport controls).
  - Row 2: Brightness slider pill (`#tbQsBrightnessRow`) + Audio Volume slider pill (`#tbQsVolumeRange`) + output device chevron.
  - Row 3 (4×2 Utility Grid): `Focus`, `Airplane`, `Hotspot`, `Cast`, `Night light`, `Dark Mode`, `Battery Saver`, `Settings`.
  - Row 4 Footer: Battery status (`100% · Charging`) + `All Settings` button.
- **Dynamic Subpanels (`qsWifiView`, `qsBtView`, `qsAudioView`)**: `setQsSubView` resets `popupResizeCount` and `lastPopupFitSig` so navigating from Control Center (`~500px`) into Wi-Fi or Bluetooth cleanly compacts the popup window (`~221–247px` height) without dead space.

## 4. Notification Center & Quick Preview (`role=popup`)

- **Notification Center (`#tbNotifCalendarFlyout`, `344 DIP` width)**: Header (`Notifications` + `Clear all`) and scrollable card stack (`tb-nc-notif-item`) rendered over SWCA Acrylic + DWM rounded corners (`10px`).
- **Quick Preview (`#tbHoverPreview`)**: Fixed-size single (`304×234 DIP`) and multi-window (`684×214 DIP`) horizontal card layouts with live DWM thumbnail refresh and `0px` feedback growth.

## 5. Desktop Widgets (Optional)

- `customTaskbar.desktopWidgets.enabled` defaults to `false` so Mac Style Mode opens cleanly with `0` desktop widget windows (`widgetManager.windows.size === 0`), strictly matching the clean reference desktop while preserving optional widgets in Settings.
