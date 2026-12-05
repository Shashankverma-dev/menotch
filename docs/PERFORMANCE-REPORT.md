# MeNotch Performance & Resource Optimization Report

## Hardware & OS Test Environment
- **OS**: Windows 11 Build `26300`
- **Runtime**: Electron `31.7.7`
- **CPU**: `16` logical cores
- **GPU**: Hybrid (`Intel(R) UHD Graphics` + `NVIDIA GeForce RTX 3050 6GB Laptop GPU`)
- **Executable Tested**: `U:\notch\dist\win-unpacked\MeNotch.exe` (`dist\win-unpacked`)

---

## Performance Bugs Eliminated
1. **Unfiltered `SetWinEventHook(0x8000..0x8018)` Loop (`u:\notch\src\modules\media-session.ps1`)**:
   - Subscribing to `0x800B..0x800E` (`LOCATIONCHANGE`, `NAMECHANGE`, `VALUECHANGE`) on all windows & child widgets triggered continuous `42–65ms` `WinEventCallback` wakeups, `EnumWindows` scans, stdout JSON bursts, and DWM/UI updates at complete idle.
   - Narrowed hooks to `0x0003`, `0x0016..0x0017`, `0x8000..0x8003`, and `0x8017..0x8018` filtered by `GetAncestor(hwnd, 2) == hwnd` (root top-level HWNDs only) with `110ms` coalescing and `140ms` push throttling.
2. **Repeated `UtilReadIcon` Spawns on Failed Icons (`u:\notch\src\modules\taskbar-manager.js`)**:
   - Unresolved/stub `app.getFileIcon` paths previously left `iconCache` unset, repeatedly spawning `chrome.mojom.UtilReadIcon` utility processes.
   - Added negative cache writes (`setBoundedIconCache(targetPath, '')`) across `enrichWindows`, `enrichTrayApps`, and `enrichPinnedApps`.
3. **Redundant `windows_get` on Known Foreground HWNDs (`u:\notch\src\modules\taskbar-manager.js`)**:
   - `front-window` events now broadcast active HWND highlights immediately without triggering `getRunningWindows()` unless the foreground HWND is absent from `this.cachedWindows`.
4. **Zero Idle Loops (`probe_idle.js` CDP Verification at `t=10s`)**:
   - Verified `document.getAnimations({ subtree: true }).length === 0` in both `index.html` and `taskbar.html` during resting idle (`bodyCls: "is-resting-idle app-idle"`).

---

## Measured BEFORE vs AFTER Resource Consumption

| Resource Metric | BEFORE (`task-10977` t=12..17s / `task-10949`) | AFTER (`task-11079` final verification) | Change |
|---|---|---|---|
| Idle CPU Delta (`5s` window) | `5.8437s` (`task-10977`) / `2.7656s` (`task-10949`) | **`0.125s`** | **-97.9%** vs `t=12..17s` |
| Normalized Idle CPU (`16` cores) | `7.30%` / `2.09%` | **`0.15%`** (< `1%` target) | **PASS** |
| Single-Core Equivalent Idle CPU | `116.87%` / `33.41%` | **`2.33%`** | **-98.0%** |
| Total Working Set (All Processes, Pre-Stress) | `944.64 MB` (`task-10949`) | **`699.71 MB`** (`7` procs) | **-25.9%** |
| Total Working Set (Post 230+ Stress Cycles) | `781.74 MB` (`task-10949`) | **`751.70 MB`** | Bounded / No Leak |
| Total Working Set (Post-Stress Idle Settle) | `836.45 MB` (`task-10949`) | **`711.82 MB`** (`+12.11 MB` delta from baseline) | Bounded |
| Orphaned Processes After `--restore-taskbar` | `7` remaining (`task-10949`) | **`0` remaining** (`restoreExitCode = 0`) | **PASS** |
