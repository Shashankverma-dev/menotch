# Mac Style Mode Component Specifications

## 1. Top Menu Bar (`role=bar`, `44 DIP` Reserved Height)
Implemented across [taskbar.html](file:///u:/notch/src/renderer/taskbar.html), [taskbar.css](file:///u:/notch/src/renderer/taskbar.css), and [taskbar.js](file:///u:/notch/src/renderer/taskbar.js):
- **3-Column CSS Grid** (`grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr)`):
  - **Left Column (`.tb-dock-main-cluster`)**: 6 interactive menus — `#tbTahoeMenuApp` (4-tile MeNotch SVG + bold `MeNotch` brand label), `#tbTahoeMenuFile`, `#tbTahoeMenuEdit`, `#tbTahoeMenuView`, `#tbTahoeMenuWindow`, `#tbTahoeMenuHelp`. Child spans/SVGs enforce `pointer-events: none` so hit-testing always lands cleanly on the `<button>`.
  - **Center Column (`#tbMacActivityBay`)**: Merged live Notch hub supporting `is-idle` (compact transparent trigger), `is-media` (album art / fallback, title, artist, 12-bar CSS waveform `.tb-mac-act-wave`, and `Prev / Play-Pause / Next`), `is-notif` (real notification banner), `is-download` (filename, percentage, progress bar), and `is-timer` (countdown / stopwatch). Clicking opens `#tbMacActivityFlyout` (`356px` wide anchored popover) with scrubber and details.
  - **Right Column (`.taskbar-tray-group`)**: Ordered right-aligned status controls:
    1. `#tbBtnMacSearch` (Search flyout)
    2. `#tbBtnMacTaskView` (Windows Task View trigger)
    3. `#tbWifiItem` (opens `'wifi'` subview)
    4. `#tbBtnMacBt` (opens `'bt'` subview)
    5. `#tbBtnVolume` (speaker volume)
    6. `#tbBtnMacControlCenter` (2-pill toggle glyph, opens Control Center `'main'`)
    7. `#tbBatteryItem` (horizontal battery glyph + tabular percentage)
    8. `#tbClockItem` (single-line Mac clock `Tue, Dec 15 9:17 PM`, toggles Notification Center)

## 2. Control Center (`#tbQuickSettingsFlyout`, `404px` wide in Mac Style Mode)
- **Row 1**: 2-column top row combining Connectivity frosted card (`#tbQsWifiCard` + `#tbQsBluetoothCard` with `#1688ff` active circles) and `#tbQsMediaCard` (album art, title/artist, transport controls).
- **Rows 2–3**: Full-width rounded pill slider rows for Brightness (`#tbQsBrightnessRow`) and Volume (`#tbQsVolume`) with `16px` pill tracks, `20px` circular white thumbs, and tabular numeric percentages.
- **Rows 4–5**: Equal `4×2` control tile grid (`Focus`, `Airplane`, `Hotspot`, `Cast`, `Night light`, `Dark Mode`, `Battery Saver`, `Settings`). Extra non-Mac tiles (`VPN`, `A11y`, `Project`, `Nearby`, `Location`) are scoped out in `body.role-popup.mac-desktop-enabled` while remaining active in Windows 11 modes.
- **Footer**: Battery charging indicator (`#tbQsBattery`) + `All Settings` launcher.

## 3. Notification Center (`#tbNotifCalendarFlyout`)
- Uses `.tb-nc-header` (`Notifications` + `Clear all`) and rounded frosted `.tb-nc-notif-item` cards with colored app badges (`.tb-nc-badge`), relative timestamp (`.tb-nc-notif-time`), title, body, and per-notification dismiss button.

## 4. Optional Desktop Widgets (`src/modules/widget-manager.js`, `src/renderer/widgets.*`)
- Off by default unless enabled in Settings -> Mac Style Mode or Top Bar `View -> Toggle Desktop Widgets`.
- Three independent compact `BrowserWindow`s stacked cleanly on the left (`x` auto-inset from work area, `y >= display.bounds.y + 44`):
  - **Date & Analog Clock**: `260×142` (`Day`, large date number, month, SVG watch face with hour/minute/second hands).
  - **Weather**: `260×120` (live location + Open-Meteo conditions, temperature, high/low).
  - **Today Agenda**: `260×212` (color-coded schedule items from `CalendarManager` + inline `+` add modal + remove action).
- Placed via `HWND_BOTTOM` (`window_bottom`) behind normal desktop application windows, draggable within bounded display `workArea`.
