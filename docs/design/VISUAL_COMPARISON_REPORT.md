# Visual Comparison Report (Reference vs Live Runtime)

Primary reference specification: `media_1797346943251_22d862da.jpg` (1648×928).

## 1. Feature & Material Comparison
| Area | Reference Target | Implemented Live Build | Status & Notes |
| :--- | :--- | :--- | :--- |
| Top Menu Bar Capsule | Continuous rounded translucent strip, left menus, center media waveform, right tray + clock | Floating `38px` capsule in `44 DIP` top space; 6 menus + `#tbMacActivityBay` (art + waveform + `Prev/Play/Next`) + right tray & `Tue, Dec 15` clock (`06-mac-top-bar.png`, `10-portrait-bar.png`, `11-secondary-negative-bar.png`) | Aligned; dark & light backdrop tones verified |
| Notch Suppression | No separate black cutout hanging over top menu bar | `isMacStyleDesktopActive()` suppresses standalone `mainWindow`; live media/download/notification state merges into `#tbMacActivityBay` | Aligned; non-Mac modes restore `mainWindow` |
| Control Center | 2-col top row (Connectivity + Media), Brightness & Volume pill sliders, 4×2 8-tile grid, footer | `404 DIP` CSS layout (`388×530` capture `02-control-center.png`) with Connectivity + Media, pill sliders, exact 8 tiles (`Focus`..`Settings`), footer (`All Settings`) | Aligned; extra W11 tiles scoped out in Mac mode |
| Notification Center | Header + `Clear all`, rounded translucent cards with app icon badge & timestamp | `03-notification-center.png` + Notification stack verified in `01-desktop-full.png`; adaptive Light/Dark ink tokens enforced | Aligned after light-tone text contrast fix |
| Bottom Dock | Floating rounded pill with unboxed icons, running dots below, separator, Recycle Bin | `07-mac-dock.png` (`1920×112`), `01-desktop-full.png` (`3` Chrome badge, `11` Recycle Bin badge, crisp native icons, dots) | Aligned |
| Desktop Widgets | Left column: Date/Clock (`260×142`), Weather (`260×120`), Today (`260×212`) | `widget-manager.js` (`clock`, `weather`, `calendar`) verified with `HWND_BOTTOM`; dark & light calendar widget captures (`08-widget-calendar-dark.png`, `09-widget-calendar-light.png`) | Optional setting (`desktopWidgets.enabled`); real Weather/Calendar |
| Multi-Monitor Parity | Consistent UI & scaling across screens | Tested on `1920×1080` primary, `1536×864` @ `1.25x` negative (`-1536, 216`), and `1080×1920` portrait (`1920, -534`) | All 3 bars & docks verified (`10-portrait-bar.png`, `11-secondary-negative-bar.png`) |
| Quick Preview Stability | Stable card hover preview with zero inflation | `04-quick-preview-single.png` (`356×234`), `05-quick-preview-multi.png` (`684×234`); 100-cycle + continuous hover = `0px` drift | Verified stable |

## 2. Visual Regression Captures
All live captures are stored in [visual-regression](file:///u:/notch/docs/design/visual-regression/):
- `01-desktop-full.png` (`1920×1080`)
- `02-control-center.png` (`388×530`)
- `03-notification-center.png` (`356×105`)
- `04-quick-preview-single.png` (`356×234`)
- `05-quick-preview-multi.png` (`684×234`)
- `06-mac-top-bar.png` (`1920×44`)
- `07-mac-dock.png` (`1920×112`)
- `08-widget-calendar-dark.png` (`260×212`)
- `09-widget-calendar-light.png` (`260×212`)
- `10-portrait-bar.png` (`1080×44`)
- `11-secondary-negative-bar.png` (`1920×55`)
- `12-non-mac-dock-regression.png` (`1920×64`)
