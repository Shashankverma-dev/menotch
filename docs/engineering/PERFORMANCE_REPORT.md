# Performance & Resource Report

Measured post-final-edit in live multi-monitor Electron (`3` active displays: `1536×864 @ 1.25x`, `1920×1080 @ 1.0x`, `1080×1920 @ 1.0x`) running Mac Style Mode (`macos-tahoe-dock`).

## 1. Idle Steady-State Telemetry (`verify_master_final_report.json`)

| Metric | Observed Value |
| --- | --- |
| Settled Idle CPU % (`app.getAppMetrics()` sum) | **`0%`** (`0.00%`) |
| Electron Process Count (3×Bar + 3×Dock + Popup + Main/GPU/Net/Utility) | `10` processes |
| Total Process-Tree Working Set (unpacked test host, 3 monitors active) | `1074.6 MB` |
| Total Process-Tree Private Bytes (`app.getAppMetrics()`) | `654.6 MB` |
| Active WebGL2 Surface Count | `3` Dock pills (`551×73` canvas per monitor); Top Bar & Popups offloaded to DWM `SetNativeAcrylic` (`0` GPU shader passes at rest) |

## 2. Production Binary Launch Sample (`task-20623`)

- Packaged `U:\notch\dist\win-unpacked\MeNotch.exe` (`180,929,024` bytes):
  - `LAUNCH_ALIVE = True`
  - Child + Electron process tree (`Win32_Process` including PowerShell helper): `11` processes, `1148.6 MB` working set at 8s cold start across all active monitors.

## 3. Optimization Highlights

- Offloading Top Bar & Popups from WebGL2/CSS blur to hardware DWM `SWCA AccentState=4` eliminates idle Chromium `backdrop-filter` shader passes on full-width `1920px`/`1536px`/`1080px` bars.
- `GlassBackend.appliedSigs` and PowerShell `_nativeAcrylicCache` prevent duplicate DWM / SWCA composition updates across hover, quick-preview, and display-sync events.
- `desktopWidgets.enabled: false` removes 3 idle Chromium `BrowserWindow` renderers from default Mac Style Mode startup.
