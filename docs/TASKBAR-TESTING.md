# MeNotch Custom Taskbar — Verification & Testing Report (`TASKBAR-TESTING.md`)

**Date**: 2026-12-03  
**Latest Verified Build**: `U:\notch\dist\win-unpacked\MeNotch.exe` (`node scripts/package-app.js` exit `0`)

---

## 1. Automated & Diagnostic Checks Executed After Final Edit

| Check | Command / Script | Result | Scope & Exact Output |
|---|---|---|---|
| **JS Syntax (`node --check`)** | 9 JS files (`src/main.js`, `src/preload.js`, `src/modules/media-controller.js`, `src/modules/taskbar-manager.js`, `src/renderer/renderer.js`, `src/renderer/taskbar-preload.js`, `src/renderer/taskbar.js`, `src/renderer/settings.js`, `sync-app.js`) | **PASS** | `JS_FAILED=0` |
| **CSS Syntax & Brace Balance** | `scratch/check_css.js` on `styles.css`, `taskbar.css`, `glass-host.css` | **PASS** | `endDepth: 0`, `inCmt: false`, `inStr: false` on all 3 CSS bundles |
| **PowerShell AST & Strict C# 5 Compile** | `[System.Management.Automation.Language.Parser]::ParseFile` + `Microsoft.CSharp.CSharpCodeProvider` on `src/modules/media-session.ps1` | **PASS** | `PS_AST_ERRORS=0`, `CSHARP_ERRORS=0` (all `Add-Type` C# blocks) |
| **Helper Live Smoke Check** | Interactive spawn of `media-session.ps1` + `windows_get` + `jump_list` + `dwm_preview_sync` | **PASS** | `STDERR_LEN=0`; emitted `notif_status: "Allowed"`, `os_transparency: true`, `audioDevices`, `windows` (9–10 live HWNDs), and `dwm_preview_status` (`available: true` for Chrome `67030`, `available: false, reason: "minimized"` for Explorer `1183168`) |
| **Packaged E2E Parity Suite** | `scratch/verify_taskbar_parity.js` (`MeNotch.exe --remote-debugging-port=9239`) | **PASS (with test-harness/env notes)** | `GROUPING_MODES` (`9`/`12`/`12`), `PREVIEW_STRESS` (`50`/`30`/`20`), `CTX_JUMPLIST` (`5` real `.lnk` items), `QS_CLOCK` (`qsOpened: true`, `"9:09:02 PM"`), `STYLES` (`look-connected`), `SETTINGS_UI` (9/9 controls present), `SOAK_HEAP` (`deltaKB: 0`), `cli_restore_exit: 0`, `remaining_procs: 0`. Note: headless WinForms `testWinCount` remained `0` in Node detached spawn, so synthetic multi-window add/close assertions did not execute there. |
| **Real App DWM, Overflow & `SetWinEventHook` Suite** | `scratch/verify_real_apps_dwm.js` + `scratch/verify_dwm_and_gt8_live.js` | **PASS** | `REAL_WIN_EVENT_HOOK`: `hookEventsFired: 3`, `hookRoundtripMs: 2796`, `totalWins: 9`; `REAL_DWM_CONTRACT`: `hwnd 67030` (`available: true`, `1920x1080`), `hwnd 1509742` (`available: false`, `"minimized"`); `CHROME_MULTI_PREVIEW`: `pvHidden: false`, `rowChildren: 2`, `hasDwmLiveCount: 1`; `GT8_COMPACT_VERIFY`: `isCompactList: true`, `rowChildren: 10`, `maxH: "360px"`; `LIVE_OVERFLOW_FIT`: `overflowBtnVisible: true`, `overflowCount: "7"`, `fitsInsidePill: true`. |
| **Visual Screenshot Audit (`read_file`)** | Inspected `tb_parity_1_dock.png` through `tb_parity_9_notch_coexist.png` | **PASS** | Visually confirmed dock, multi-preview live cutout + minimized fallback, `>8` compact vertical list, overflow popover inside pill, Jump List context menu, Pearl battery dark-ink contrast, Connected single-row look, Settings Taskbar panel, and Notch expansion. |
| **Physical Cursor Sweep / OS Screen Grab / Native Tray Check** | `SetCursorPos`, `CopyFromScreen`, `FindWindow('Shell_TrayWnd')` | **NOT TESTED** | Background-shell UIPI blocks `SetCursorPos` / `CopyFromScreen`; `FindWindow('Shell_TrayWnd')` returned `0` (`shell_tray_visible: false`) in this session's Explorer state; external OS drag-drop onto taskbar also not tested physically. |

---

## 2. Iterative Fixes Discovered via Testing
1. Fixed `Say` called before `function Say` in `media-session.ps1` (discovered when `media-session.ps1` exited `1` on first E2E run).
2. Fixed `--restore-taskbar` isolation in `main.js` before `requestSingleInstanceLock()` + cleaned `ELECTRON_RUN_AS_NODE` in test runner (discovered when `--restore-taskbar` initially exited `9`/`1`).
3. Added flex rules to `.taskbar-container.look-connected .taskbar-island`, added Pearl dark-ink overrides for `.tb-battery-pct`/`.tb-timer-digits`, rewrote `applyAdaptiveOverflow()` width math (`Math.max(0, ...)` + `resize` listener), and added `white-space: nowrap` to `.tb-weather-widget` after inspecting early screenshots.
4. Added `--tb-btn-size` scaling for `cfg.iconSize` in `taskbar.js` and unwrapped `{ customTaskbar }` patches in `taskbar-manager.js`.
