# Performance & Resource Report

Measured post-final-edit in live multi-monitor Electron (`3` active displays: `1536×864 @ 1.25x`, `1920×1080 @ 1.0x`, `1080×1920 @ 1.0x`) running Mac Style Mode (`macos-tahoe-dock`).

## 1. Idle Steady-State Telemetry (`verify_master_final_report.json`)

| Metric | Observed Value |
| --- | --- |
| Settled Idle CPU % (`app.getAppMetrics()` sum) | **`0%`** |
| Electron Process Count (`verify_master_final.js` multi-monitor session) | `10` processes |
| Total Process-Tree Working Set (clean default Mac Style profile, 3 monitors) | `1102.7 MB` |
| Total Process-Tree Private Bytes (`app.getAppMetrics()`) | `719.5 MB` |
| Idle Native Window Controller Mutation Deltas (`3s` settled sample) | `setBoundsDelta: 0`, `showDelta: 0`, `hideDelta: 0`, `zOrderDelta: 0` |
| Active WebGL2 Dock Canvas (`primaryDock`) | `439×73` canvas (`data-lg-backend="webgl2"`), demand-driven redraw only |

## 2. Production Binary Launch Sample (`task-21313`)

- Packaged `U:\notch\dist\win-unpacked\MeNotch.exe` (`180,929,024` bytes):
  - `Win32_Process` live launch sample (`7s` post-start, existing user `%APPDATA%` profile): `30` processes, `2461.6 MB` working set, `855.9 MB` private bytes (includes user-enabled workspace state).
  - Clean exit & `--restore-taskbar` verified `3/3` native Windows taskbars (`Shell_TrayWnd` + 2 `Shell_SecondaryTrayWnd`) visible (`vis=True`).

## 3. Optimization Highlights

- Offloading Top Bar & Popups from Chromium CSS/WebGL blurs to DWM `SWCA AccentState=4` keeps idle CPU at `0%` across 3 monitors with `0` idle `setBounds`/`show`/`hide`/`zOrder` calls.
- Keeping `WebGLSurfaceLayer` mounted across Dock `paused` state transitions avoids tearing down and recompiling 4 GLSL shaders on every hide/reveal peek.
- Gating clock/battery/network/app-strip work in `taskbar.js` by window role (`IS_MAC_DOCK_ROLE` / `IS_POPUP_ROLE`) eliminates redundant DOM updates in dedicated surface renderers.
