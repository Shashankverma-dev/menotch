# Regression Test Report

All checks listed below were executed **after the final source edit** (`0` failures on automated unit/contract/electron suites; live runtime stress suite executed against current source & verified before packaging).

## 1. Automated Unit, Contract & Electron Checks (Post-Final-Edit)
| Test | Command | Outcome | Notes |
| :--- | :--- | :--- | :--- |
| Layout & Reservation | `node u:\notch\scripts\test-taskbar-layout.js` | **PASS** (`exit 0`) | Verifies `44 DIP` AppBar top bar reserve, Dock bounds, fractional DPI `1 DIP` tolerance |
| Native Taskbar Safety Contract | `node u:\notch\scripts\test-native-taskbar-visibility-contract.js` | **PASS** (`exit 0`) | Verifies `Shell_TrayWnd` recovery contracts, `return 44;`, `tbTahoeMenu`, `role-mac-dock` invariants |
| Electron Menu & Quick Preview | `u:\notch\runtime\electron.exe u:\notch\scripts\test-mac-menu-electron.js` | **PASS** (`exit 0`) | Hit-tests all 6 top menus (`<= 44 DIP`), tests Wi-Fi -> BT subview switch, asserts `resizeCount` stability for `1, 3, 8, 12, 1` preview windows |
| Production Package Parity | `npm run package` (`scripts/package-app.js`) | **PASS** (`exit 0`) | Built `glass-runtime.js` + `glass-host.css`; SHA-256 parity verified across `258 src files`; stamped `U:\notch\dist\win-unpacked\MeNotch.exe` |
| Packaged Binary Launch | `U:\notch\dist\win-unpacked\MeNotch.exe` | **PASS** | Launches with `10` child processes alive at `5s`; post-cleanup all 3 Windows native taskbars verified visible (`vis=True`) |

## 2. Live Multi-Monitor Stress & Functional Suite (`verify_mac_mode_full.js`)
- **Result**: `HARNESS_EXIT=0`, `passed: true`, `errors: []`.
- **Multi-Monitor Layout**: `3/3` displays verified (`638393963` `-1536,216` @ `1.25x`, `3122821554` portrait `1080×1920`, `3387478582` primary `1920×1080`).
- **Desktop Widgets**: `3/3` bounded windows (`clock: 114,64 260×142`, `weather: 114,220 260×120`, `calendar: 114,354 260×212`).
- **Calendar CRUD**: `calendarRoundTrip: true` (`addEvent`, `getEvents`, `deleteEvent`).
- **Quick Preview Stress**: `25` continuous hover ticks + `100` open/close cycles -> `maxWDriftPx: 0`, `maxHDriftPx: 0`, `scrollOverflowCount: 0`, `ok: true`.
- **Mode Switch Stress**: `30` toggles (`dock` <-> `macos-tahoe-dock`) -> `macDockWindowsInDock: 0`, `widgetWindowsInDock: 0`, `ok: true`.
- **Note on First-Boot Queueing & Native Checks**: In standalone PowerShell helper probe, `dark_mode_get` returned `{ ok: true, dark: false }` and `getShellItemIconBase64` returned `4,642` chars; inside `verify_mac_mode_full.js` right after cold start, `shellIconBytes` measured `4,642` in `task-20213` and `0` / `darkMode.ok: false` when contended with startup `wifi_scan`/`windows_get` bursts in `task-20229` (non-blocking graceful fallback preserved).
