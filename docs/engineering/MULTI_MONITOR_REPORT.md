# Multi-Monitor Verification Report

## 1. Connected Hardware Topology Tested
Verified against 3 live monitors simultaneously during `verify_mac_mode_full.js`:

| Display ID | Role | Resolution / DIP Bounds | Scale | Rotation | Top Bar Bounds (`barBounds`) | Dock Bounds (`dockBounds`) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `3387478582` | Primary | `x: 0, y: 0, 1920×1080` | `1.0x` | `0°` | `x: 0, y: 0, 1920×44` | `x: 0, y: 920, 1920×112` |
| `638393963` | Secondary (Negative X, Fractional DPI) | `x: -1536, y: 216, 1536×864` | `1.25x` | `0°` | `x: -1536, y: 216, 1536×44` | `x: -1536, y: 920, 1536×112` |
| `3122821554` | Secondary (Portrait) | `x: 1920, y: -534, 1080×1920` | `1.0x` | `270°` | `x: 1920, y: -534, 1080×44` | `x: 1920, y: 1226, 1080×112` |

## 2. Key Multi-Monitor Guarantees Verified
1. **1 Bar + 1 Dock per Monitor**: `taskbarManager.windows.size === 3` and `taskbarManager.macDockWindows.size === 3` in `allDisplays: true` mode; zero duplicate `BrowserWindow`s.
2. **Display-Local Backdrop & Theme Sync**: `resolveBackdropToneForDisplay` sets independent light/dark tone per monitor (`11-secondary-negative-bar.png` adapts to light tone on Display 2 while `10-portrait-bar.png` renders dark tone on Portrait Display 3).
3. **Full Menu Access on Portrait (`1080px`)**: All 6 menu bar buttons (`MeNotch`, `File`, `Edit`, `View`, `Window`, `Help`), `#tbMacActivityBay`, and all 8 right tray controls remain unclipped on `1080×1920`.
4. **Native Windows Taskbar Safety**: Verified `PrimaryTray vis=True`, `SecondaryTray#1 vis=True`, and `SecondaryTray#2 vis=True` immediately after teardown and `--restore-taskbar`.
