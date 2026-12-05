# 03 — Performance Report (MeNotch)

## Methodology
Measurements were captured on Windows 11 (`16` logical cores) against live Electron and PowerShell daemon processes before (`BASELINE`) and after applying all stabilization, consolidation, compositor cleanup, and UI/glass refinements (`POST-FIX` & latest packaged `MeNotch.exe` run).

## Measured Before vs. After Summary

| Metric | Pre-Fix Baseline (Observed) | Post-Stabilization (`verify_packaged_exe.js`) | Post-Glass Refinement (`verify_refinement.js`, `task-9850`) |
| :--- | :--- | :--- | :--- |
| Idle CPU % (Collapsed) | `32%` (`BASELINE_CLOSED_CPU_PCT: 32`) | `3.48%` (`4s` sampled across `16` cores) | `4.8%` (`4s` sampled across `16` cores) |
| Resident PowerShell Processes | `5` non-IDE processes (`~509 MB` WS total) | **`1`** resident `powershell.exe` daemon (`73.1–104.6 MB` WS) | **`1`** resident `powershell.exe` daemon (`media-session.ps1`) |
| Total Process Tree Footprint | `17` Electron + `5` PS processes | `16–18` total processes (multi-display taskbars) | `14` total OS processes, `991.4 MB` combined WS |
| Non-Network Console / JS Errors | `1` expected Chromium geolocation 403 | `0` non-network errors | `0` uncaught exceptions (`0` taskbar console errors; `1` expected offline `googleapis.com` geolocation 403 on Notch) |

## Optimizations Implemented
1. **Eliminated Ad-Hoc PowerShell Spawns & Consolidated Win32/Settings Listeners**:
   - Routed `taskbar-manager.js` `setNativeTaskbarAutoHide()` through `media-controller.js` / `media-session.ps1` stdin pipe (`taskbar_autohide`) and added startup `HKCU\...\Themes\Personalize\EnableTransparency` reporting (`os_transparency`).
   - Removed duplicate `showTaskbar()` execution inside `TaskbarManager.restoreNativeTaskbar()` and kept `30s` visibility watchdog with `IsWindowVisible` short-circuiting.
2. **Removed Stacked Glass Blur Filters & SVG Displacement Overhead**:
   - Simplified `GlassSurfaceHostInner` (`src/renderer/glass-engine/GlassSurfaceHost.tsx`) to `.mn-lg-host > .mn-lg-stage > .mn-lg-optical-backing` without per-surface SVG `feImage` base64 displacement pipelines.
   - Removed stacked CSS `backdrop-filter` from `.expanded-dashboard`, `.apple-card`, `.vcard`, and DWM Acrylic-backed `.mn-lg-optical-backing` (`src/renderer/glass-engine/glass-host.css`, `src/renderer/styles.css`).
   - Stripped idle `will-change` promotions from `.notch-container`, `.taskbar-wrapper`, and `.taskbar-container`.
3. **Adaptive Cursor Polling & DWM Caching**:
   - Tuned `cursorTick()` in `src/main.js` (`20ms` near top/bottom `90px` edge; slower mid-screen/stationary).
   - Used Win32 `_glassStateCache` deduplication in `media-session.ps1` `SetWindowGlass` (`bRedraw = false`) and bounded spring transitions (`380ms` cap).
