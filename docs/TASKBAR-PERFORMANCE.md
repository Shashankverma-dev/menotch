# MeNotch Custom Taskbar — Performance & Footprint Report (`TASKBAR-PERFORMANCE.md`)

**Date**: 2026-12-03  
**Target Binary**: `U:\notch\dist\win-unpacked\MeNotch.exe` (`node scripts/package-app.js`)

---

## 1. Architectural Optimizations Implemented
1. **Event-Driven Wakeups Replacing Fixed Polling**: Replaced heavy fixed polling in [media-session.ps1](file:///u:/notch/src/modules/media-session.ps1) with native Win32 `SetWinEventHook` callbacks + 42ms coalesce timer + `[Task]::WaitAny` loop wakeup (65ms dispatch throttle).
2. **Removed Background `desktopCapturer` Thumb Sweeps**: Replaced the 2.5s Electron `desktopCapturer` loop in [taskbar-manager.js](file:///u:/notch/src/modules/taskbar-manager.js) with a 10s lightweight reconcile + on-demand `DwmRegisterThumbnail` pooled compositor slots (`<=4` active HWNDs).
3. **Eliminated Runtime C# `Add-Type` Spawns**: Removed inline `runInlinePs` PowerShell/C# compilation calls from `setNativeTaskbarVisible`, `setNativeTaskbarAutoHide`, `registerProcessSafetyHooks`, shell triggers, and power menu handlers in `taskbar-manager.js`.
4. **Minute-Aligned Clock Updates**: `taskbar.js` aligns clock refreshes to the exact minute boundary (`60s`) by default, switching to `1s` only when `showClockSeconds` is toggled on.
5. **Bounded Caches**: Enforced `MAX_ICON_CACHE = 150` LRU in `taskbar-manager.js` and 32-entry thumbnail LRU in `taskbar.js`.

---

## 2. Measured Production Telemetry (`parity_verify_report.json`)

| Metric | Measured Value | Scope / Condition |
|---|---|---|
| **Process Tree Count (`idle.ps_count`)** | `10` (`MeNotch` x8 + `conhost` + `powershell`) | `verify_taskbar_parity.js` 3-second idle window (`task-10298`) |
| **Total Working Set (`idle.ws_mb`)** | `927.5 MB` (across entire 10-process tree incl. Notch, Settings, GPU, Taskbar, PowerShell) | `task-10298` 3-second idle measurement |
| **Idle CPU Utilization (`idle.idle_cpu_pct`)** | `6.21%` (normalized across logical processors; `4.56%` in earlier 12-proc run `task-10257`) | Active desktop w/ 9 running windows (`task-10298`) |
| **Renderer JS Heap (`SOAK_HEAP`)** | `9,766 KB` before -> `9,766 KB` after (`deltaKB: 0`) | 20 show/hide + `getWindows()` cycles (`task-10298`) |
| **Hover Stress Endurance (`PREVIEW_STRESS`)** | `50` hover opens + `30` rapid transitions + `20` interacting handoffs (`ok: true`, `0` exceptions) | CDP simulated mouse events (`task-10298`) |
| **Runtime Exceptions (`RUNTIME_ERRORS`)** | `notchExc: []`, `tbExc: []`, `settingsExc: []`, `tbConsole: []` | `1` filtered network console error from Google location API (403) in Notch |
| **Clean Shutdown / Orphan Processes** | `REMAINING_PROCS=0` (checked after teardown and `--restore-taskbar`) | Final verified PowerShell CIM scan (`task-10298` & post-edit check) |
