# Responsive Layout & Multi-Display Guidelines

## 1. Per-Monitor Window Topology
Managed exclusively through [taskbar-window-controller.js](file:///u:/notch/src/modules/taskbar-window-controller.js) and [taskbar-manager.js](file:///u:/notch/src/modules/taskbar-manager.js):
- `allDisplays: true` spawns 1 top bar (`role=bar`, `44 DIP` AppBar top edge) and 1 bottom Dock (`role=mac-dock`) per active display, keyed by numeric `display.id`.
- `allDisplays: false` targets only `screen.getPrimaryDisplay()`, cleanly destroying stale secondary `BrowserWindow`s and unregistering stale AppBar rects.
- `commitBounds` applies `1 DIP` tolerance so fractional scale factors (e.g., `1.25x` on negative-coordinate secondary monitors) never oscillate between Win32 physical rounds and Electron DIP bounds.

## 2. Screen Orientation & Narrow Width Rules
Implemented in [taskbar.css](file:///u:/notch/src/renderer/taskbar.css#L6618-L6631):
- **Standard & Portrait (`>= 781px`, including `1080×1920` portrait monitor)**:
  - All 6 left menu bar items (`MeNotch`, `File`, `Edit`, `View`, `Window`, `Help`) remain visible and hit-testable (`10-portrait-bar.png`).
  - Below `1040px` width (portrait displays), `.tb-mac-act-wave` collapses gracefully and `.tb-mac-act-text` caps at `max-width: 110px` so the right system tray (`Search`, `TaskView`, `Wi-Fi`, `BT`, `Volume`, `Control Center`, `Battery`, `Clock`) never overflows or wraps.
- **Ultra-Narrow (`<= 780px`)**:
  - Hides secondary menu items (`#tbTahoeMenuEdit`, `#tbTahoeMenuHelp`) to protect system tray clickability.

## 3. Safe Popup & Flyout Clamping
- Every popup (`tbQuickSettingsFlyout`, `tbNotifCalendarFlyout`, `tbMacActivityFlyout`, `tbHoverPreview`, `tbMacMenu`, `tbContextMenu`) renders inside its display's own `popupWindows` host and is clamped strictly inside `display.bounds` so popups on secondary, portrait, or negative-coordinate monitors never open off-screen or straddle monitor edges.
