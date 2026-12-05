# 06 — PERFORMANCE REPORT

All runtime measurements were collected directly from `U:\notch\dist\win-unpacked\MeNotch.exe --remote-debugging-port=9239` during `verify_master_recovery.js` (`task-10797`) on a `16`-core Windows 11 Build `26300` host.

## 1. Resource Measurements
| Metric | Before Stress (`baselineOsMb`) | After Stress (`postStressOsMb`) | Measured Delta / Result |
|---|---|---|---|
| **Multi-Process Working Set (7 Electron/PS PIDs)** | `1050.8 MB` | `718.3 MB` | **`-332.5 MB`** (memory reclaimed cleanly after stress) |
| **Idle CPU (3s window across 16 cores)** | — | `0.16%` | Meets `< 1%` sustained idle CPU objective (`0.16%`) |
| **GPU Composition Thrashing (`diagBoundsOpsCount`)** | `0` idle (`verify_gate_ab.js` `4s` idle) | `0` | Zero steady-state `setBounds` churn |
| **Combined Stress Suite (`180` operations)** | — | `7067 ms` total | `0` renderer exceptions (`notchExceptions: 0`, `tbExceptions: 0`) |

## 2. Stress Operations Executed (`task-10797`)
- `50` Notch expand/collapse cycles
- `20` Notch panel transitions (`tab-home`, `tab-music`, `tab-system`)
- `10` Liquid Glass finish toggles (`clear` <-> `pearl`)
- `50` Taskbar hover open/close cycles + `30` rapid icon switches + `20 / 20` consecutive hover-to-preview transfers
- Host cleanup verification: `ACTIVE_MENOTCH=0` (`0` live processes remaining).

## 3. Unmeasured / Environment-Constrained Telemetry (`NOT TESTED`)
- Dedicated GPU 3D/Copy engine telemetry (`D3D` compositor GPU% during sustained desktop video playback) and 10–30 minute interactive desktop soak were not run inside the headless automation session (`NOT TESTED`).
