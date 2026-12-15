# Integrated Notch Specification (MeNotch Mac Style Mode)

## 1. Visual Behavior & Seamless Integration

- **Host Window (`role=bar`)**: Full-width seamless continuous translucent surface (`width = display.bounds.width`, `height = 44 DIP`, `border-radius: 0`, `DWMWCP_DONOTROUND` = `1`).
- **Idle Center State (`data-mode="idle"`)**: `#tbMacActivityBay` renders with `background-color: rgba(0, 0, 0, 0)` and `0px` borders so there is **no visible pill, outline, notch cutout, or placeholder music widget** during idle desktop operation (verified visually in `docs/verification/screenshots/01-desktop-full.png` and `02-upper-bar-idle.png`).
- **Compact Active States**:
  - `media`: Compact center readout displaying album artwork/music badge, track title, artist, animated waveformbars, and inline transport buttons (`Previous`, `Play/Pause`, `Next`) (`03-upper-bar-media.png`).
  - `download`: Compact center progress badge displaying download filename and percentage bar (`04-upper-bar-download.png`).
  - `notif` / `timer`: Compact transient alert/countdown indicator in the same center bay.

## 2. Hover State Machine (`src/renderer/taskbar.js`)

State progression implemented for `#tbMacActivityBay` -> `#tbMacActivityFlyout` (`role=popup`):

`IDLE` → `HOVER_PENDING` (`120ms`, or `60ms` when reduced-motion / `macDockPerformanceMode` is enabled) → `EXPANDING` → `EXPANDED` → `COLLAPSE_PENDING` (`220ms` grace, or `100ms` reduced-motion) → `COLLAPSING` → `IDLE`

- **Early-Exit Cancellation**: Leaving `#tbMacActivityBay` before `120ms` clears `macNotchHoverTimer` and returns immediately to `IDLE` without creating/flashing the popup.
- **Pointer Continuity (`role=bar` <-> `role=popup`)**: Entering `#tbMacActivityFlyout` emits `taskbar:notify-popup-hovered` via `src/renderer/taskbar-preload.js` -> `src/modules/taskbar-manager.js` -> `taskbar:mac-activity-popup-hover`, keeping the flyout open indefinitely while the user interacts with scrubber/buttons across the `6px` inter-window gap (`gapY: 6`).
- **Click Override**: Clicking `#tbMacActivityBay` opens or toggles `#tbMacActivityFlyout` immediately (`fromHover: false`).

## 3. Expanded Activity Flyout (`#tbMacActivityFlyout`)

- Width: `356 DIP` (`372px` remote popup envelope clamped to display bounds, centered beneath `#tbMacActivityBay`).
- Stacking Fix (`src/renderer/taskbar.css`): `.tb-mac-activity-flyout > :not(.mn-lg-mount)` explicitly promotes content to `position: relative; z-index: 2` so `.mn-lg-mount` never obscures foreground typography.
- Foreground Synchronization (`syncMacActivityFlyoutContent` in `src/renderer/taskbar.js`): Falls back to `liveActivityState.media` when `latestMediaPayload` is inactive so the expanded flyout always matches the compact top bar media readout (`05-notch-expanded-hover.png`).

## 4. Verified Metrics (`verify_master_final_report.json`)

| Assertion | Result |
| --- | --- |
| Still closed at 45ms (`HOVER_PENDING`) | `true` |
| Opened `#tbMacActivityFlyout` after 120ms | `true` |
| Persisted while pointer inside flyout | `true` |
| Collapsed after leaving flyout | `true` |
| 50 rapid cancel cycles (<25ms hover) | `0` premature opens |
| 100 enter/exit stress cycles clean final `IDLE` | `true` |
