# MeNotch Master Recovery — Performance & Stability Report

All measurements below were captured directly from the rebuilt and packaged standalone distribution (`U:\notch\dist\win-unpacked\MeNotch.exe --remote-debugging-port=9239`) during `verify_master_recovery.js` execution (`task-10578`).

## 1. Resource Footprint (Working Set Across Multi-Process Electron Tree)
- **Baseline Working Set (`baselineOsMb`)**: `1057.2 MB` (measured immediately after Chromium/Electron + PowerShell media helper initialization; note: process totals reflect Windows `Get-Process MeNotch` working-set summation at capture time).
- **Post-Stress Working Set (`postStressOsMb`)**: `747.2 MB` (measured `500ms` after completing the full stress suite — `310.0 MB` net reduction following V8 garbage collection and working-set trimming, zero runaway memory leak).

## 2. Stress Test Execution (`verify_master_recovery.js`)
| Stress Scenario | Iteration Count | Outcome | Elapsed Time / Details |
| :--- | :--- | :--- | :--- |
| Notch expand / collapse cycles | `50` cycles | **PASS** | Smooth transitions, `0` uncaught exceptions |
| Notch panel switches (`home`, `music`, `system`) | `20` switches | **PASS** | `0` layout breaks or exceptions |
| Notch glass finish toggles (`pearl` <-> `clear`) | `10` toggles | **PASS** | Synchronized DWM & CSS backing |
| Taskbar hover open / close cycles | `50` cycles | **PASS** | `0` stuck states |
| Taskbar rapid icon-to-icon hover switches | `30` switches | **PASS** | Clean debounce cancellation |
| Taskbar consecutive hover-to-preview transfers | `20 / 20` | **PASS** | `20` successful preview transitions |
| **Combined Stress Suite Wall Time** | `180` ops total | **PASS** | **`7150 ms`** total execution |

## 3. Window & Graphics Optimization Notes
- **Tighter HWND Surface Allocation**: Reducing expanded `mainWindow` bounds from `840x460` (`386,400` px) to `432x222` (`95,904` px) lowered transparent compositor fill area by **`75.2%`** (`4.03x` reduction in desktop overdraw area).
- **Renderer Error Telemetry**:
  - `notchExceptions`: `0`
  - `tbExceptions`: `0`
  - `tbConsole`: `0`
  - `notchConsole`: `1` expected offline-host geolocation network error (`Network location provider at 'https://www.googleapis.com/' : Returned error code 403.`).
