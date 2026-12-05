# 07 — TESTING REPORT

## 1. Verification Matrix (`task-10700` & `task-10797` Against Packaged `MeNotch.exe`)

| Test ID | Scope & Expectation | Actual Observed Result | Status |
|---|---|---|---|
| **T-01** Static JS/PS/CSS & C# 5 Compile | Zero syntax/AST/brace/compile errors across modified files | `node --check` (`9` JS files), `styles.css` (`2021`), `taskbar.css` (`593`), `glass-host.css` (`29`), `PS_AST_OK`, `CSHARP_STRICT_COMPILE_OK` | **PASS** |
| **T-02** Standalone Build & Stamp | Clean `build:glass` + `package-app.js` stamp | `Successfully stamped MeNotch.exe with brand icon!` (`PKG_EXIT=0`) | **PASS** |
| **T-03** Gate A Passive Focus Isolation | Passive & expanded Notch never hold or steal OS focus | `passiveFocusable: false`, `expandedFocusable: false`, `expandedFocused: false`, `spotlightFocusable: true`, `restoredFocusableAfterCollapse: false` | **PASS** |
| **T-04** Gate B Idle Bounds Stability | Zero `setBounds` calls during 4s steady idle | `idleDeltaBoundsOps: 0` | **PASS** |
| **T-05** Tight Notch Bounds & No Black Box | Margins outside contour remain transparent | Collapsed `400x48` (`outsideDarkOpaque: 0`), Expanded `484x222` (`outsideDarkOpaque: 2` AA edge px out of `961`) | **PASS** |
| **T-06** Center & Right Preview Anchor Stability | Hovering icons during `renderAppStrip` DOM rebuild centers preview directly above anchor | Leftmost `715/718` (`left: 384`), Center `928/928` (`left: 796`), Rightmost `970/970` (`left: 838`) | **PASS** |
| **T-07** Live Thumbnail Capture & Blank-White Guard | Non-minimized thumbnails valid; blank white rejected; minimized shows fallback | Antigravity (`220x150`, non-blank) & Chrome (`220x119`, non-blank); Claude (`1838852` earlier) blank white rejected (`gotDataUrl: false`); `syncDwmPreviews` `available: true` on non-minimized, `false` (`minimized`) on Store | **PASS** |
| **T-08** Stress Suite & Errors | `50/20/10` Notch + `50/30/20` Taskbar stress without errors | Completed in `7067 ms`; `notchExceptions: 0`, `tbExceptions: 0`, `tbConsole: 0` (`1` expected offline `googleapis.com` 403) | **PASS** |
| **T-09** Recovery & Teardown | `--restore-taskbar` returns `0` and leaves `0` live processes | `restoreExitZero: true`, `ACTIVE_MENOTCH=0` | **PASS** |
| **T-10** Real Typing & Physical DWM Desktop Flicker | Continuous physical typing in Notepad/Chrome/VS Code & `GetForegroundWindow` + OS `CopyFromScreen` + Explorer `Shell_TrayWnd` | Background automation shell is UIPI-isolated (`GetForegroundWindow = 0`, `FindWindow('Shell_TrayWnd') = 0`) | **NOT TESTED** |
