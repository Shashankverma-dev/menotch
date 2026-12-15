# Multi-Monitor Architecture (MeNotch Mac Style Mode)

## 1. Per-Display Window Topology (`src/modules/taskbar-manager.js`)

For every enabled `Electron.Display` in `screen.getAllDisplays()` (or primary only when `allDisplays === false`):
- `windows.get(display.id)` (`role=bar`): `width = display.bounds.width`, `height = 44 DIP` at `(display.bounds.x, display.bounds.y)`.
- `macDockWindows.get(display.id)` (`role=mac-dock`): centered along monitor bottom (`height = 112 DIP` hover envelope, `dockReserveHeight = ~84 DIP` auto-hide aware via `syncMacDockCoverage`).
- `popupWindows.get(display.id)` (`role=popup`): dedicated monitor-local popup window reused per display so flyouts never cross display boundaries or trigger cross-DPI distortion.

## 2. Verified Live Multi-Monitor Hardware Setup (`verify_master_final_report.json`)

| Display ID | Role / Orientation | Bounds (DIP) | Scale Factor | Rotation | Verified `bar` Bounds | Verified `dock` Bounds |
| --- | --- | --- | --- | --- | --- | --- |
| `638393963` | Secondary Negative Left | `-1536, 216, 1536×864` | `1.25` | `0°` | `-1536, 216, 1536×44` | `-1536, 920, 1536×112` |
| `3387478582` | Primary Center | `0, 0, 1920×1080` | `1.00` | `0°` | `0, 0, 1920×44` | `0, 920, 1920×112` |
| `3122821554` | Secondary Portrait Right | `1920, -534, 1080×1920` | `1.00` | `270°` | `1920, -534, 1080×44` | `1920, 1226, 1080×112` |

## 3. Monitor Lookup & Wallpaper Synchronization

- `TaskbarManager.getDisplayIdForWindow(win)` resolves `windows`, `popupWindows`, and `macDockWindows` uniformly to their owning `displayId`.
- `pushWallpaperBackdropToDock(displayId)` slices each display's individual cover-mapped region from `TranscodedWallpaper`, giving landscape, negative-coordinate, and portrait docks independent wallpaper refraction textures.
- `test-taskbar-layout.js` simulates negative, portrait, mixed-DPI (`1.25x`), and dynamic display-change scenarios (`exit 0`).
