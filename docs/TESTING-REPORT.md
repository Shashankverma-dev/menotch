# MeNotch Critical System Recovery — Verification & Testing Report

All results below were measured strictly after the final source edits, glass runtime build (`npm run build:glass`), and standalone packaging (`node u:\notch\scripts\package-app.js` -> `U:\notch\dist\win-unpacked\MeNotch.exe`).

**Overall Verification Status**: **`PARTIALLY REPAIRED / VERIFIED WITHIN AUTOMATION SCOPE`** (all automated CDP, Win32 state, animation frame, stress, resource, static syntax, and packaging checks **PASSED**; physical interactive mouse cursor & foreground typing checks across real desktop windows are marked **`NOT TESTED`** due to the Session UIPI isolation boundary).

---

## Test Classification Matrix

| Test Case / Check | Result | Measured Evidence & Exact Scope |
|---|---|---|
| Static Syntax & Build (`PS_AST`, `node --check`, CSS braces, `build:glass`, `package-app`) | **PASS** | `JS_ERRORS=0`, `PS_AST_ERRORS=0`, CSS `BRACE_DEPTH=0`, `PKG_EXIT=0` (`task-11255` / `task-11143`). |
| Repo Automated Regression Suite (`npm test` -> `scripts/test_recovery_regression.js`) | **PASS** | `9/9` assertions passed cleanly on two consecutive runs (`task-11260`, `FINAL_SUITE_EXIT=0`). |
| Autostart Disabled & Run Key Clean | **PASS** | `defaultSettings.general.autostart: false`, `applyAutostart` fixed, `HKCU\...\Run` MeNotch keys removed (`0` entries). |
| Zero `{ forward: true }` (`WH_MOUSE_LL`) Mouse Hooks | **PASS** | All `9` occurrences removed from `buddy.js`; `main.js` & `taskbar-manager.js` use kernel `setIgnoreMouseEvents(ignore)` only. |
| Focus Non-Stealing (`startup`, `expanded`, `stressed`) | **PASS** | `startupFocusable: false`, `startupFocused: false`, `finalFocusable: false` across all stress phases (`task-11265`). |
| Idle Hit-Test Stability (`2.5s` idle delta) | **PASS** | `idleToggleDelta2_5s: 0`, `idleGlassDelta2_5s: 0` (`diagIgnoreMouseCount` zero churn while idle). |
| Cold & Warm Expand Animation Frames (`collapsed -> expanded`) | **PASS** | Cold: `38` frames (`5` widths/heights, `3` SVG paths, `3` opacities). Warm: `104` frames (`18` widths, `17` heights, `7` SVG paths, `8` opacities `0.00 -> 1.00`), settled `EXPANDED`. |
| Collapse Animation Frames (`expanded -> collapsed`) | **PASS** | `83` frames (`37` widths `420 -> 216`, `36` heights `210 -> 28`, `10` SVG paths), settled `COLLAPSED`. |
| Tab Transition (`Home 210 -> System 250 -> Home`) | **PASS** | Intermediate heights observed (`210, 243, 245, 250`), `settledSystemH: 250`, `settledHomeH: 210`. |
| Notification Staged Entry & Bounds Expansion | **PASS** | `56` frames (`25` widths `216 -> 470`, `12` heights `28 -> 44`), `sawAppearStage: true`, `sawExpandedStage: true`, window expanded cleanly to `526x54` (`after_notification.png`). |
| Notification Dismiss Stress (`20` cycles) | **PASS** | `cycles: 20`, `stuckCount: 0`, `finalFsm: "COLLAPSED"`, `finalW: 216`. |
| Expand/Collapse Endurance (`100` cycles) | **PASS** | `cycles: 100`, `failures: 0`, `finalFsm: "COLLAPSED"`, `diagExpanded: false`, `diagWinH: 48`. |
| Interrupted Transition Stress (`50` mid-flight cycles) | **PASS** | `cycles: 50`, `failures: 0`, `finalFsm: "COLLAPSED"`, `winBounds: 400x48`. |
| Rapid Direction Reversals (`30` cycles) | **PASS** | `cycles: 30`, `settledCleanly: true`, `finalFsm: "COLLAPSED"`. |
| Panel Switching Stress (`30` switches across 5 tabs) | **PASS** | `cycles: 30`, `failures: 0`, `settledW: 420`, `settledH: 210`. |
| Alpha Transparency Boundary (`outsideDarkOpaque`) | **PASS** | Collapsed `400x48`: `0`; Expanded Home `484x222`: `0`; Notification `526x54`: `0`. |
| Taskbar Dock Integrity & Exceptions | **PASS** | `exists: true`, `rect: 885x48`, `appCount: 10`, `focusable: false`, `errors.notch: []`, `errors.taskbar: []`. |
| Taskbar Thumbnail Pipeline (`getWindowThumb`) | **PASS** | `windowCount: 5`, `tested: 5`, `thumbsOk: 4`, `blankRejected: 1`. |
| Idle CPU (`5s` window) & Memory Stability | **PASS** | `idleCpuDeltaSec5s: 0.1406s` (`0.15%` normalized across `16` cores), `memBeforeStressMb: 680.14 -> memIdleMb: 719.82` across `7` processes. |
| Clean Shutdown & `--restore-taskbar` | **PASS** | `restoreExitCode: 0`, `remainingProcesses: 0`. |
| Live Physical OS Cursor Flicker & Cross-App Typing (Chrome/VS Code/Notepad) | **NOT TESTED** | Automated background shell cannot inject cross-UIPI OS mouse/keyboard input onto the active physical user desktop (`GetForegroundWindow()`/`Shell_TrayWnd` return `0` in isolated session). Code-level root causes (`{ forward: true }`, WinEvent storm, `focusable` locks) are eliminated; manual physical cursor/typing sign-off on the unlocked user desktop is required. |
