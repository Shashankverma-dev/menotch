# Functional Test Report (`verify_master_final.js`)

Executed against live Electron `31.7.7` on Windows 11 Build `26300` (`EXIT_CODE=0`, `0` errors, `passed: true`, duration `2m30s` in `task-21298`).

## Summary of Live Functional Assertions (`verify_master_final_report.json`)

| Category | Verified Case | Outcome |
| --- | --- | --- |
| Default Clean Startup | `desktopWidgets.enabled === false` & `widgetManager.windows.size === 0` | **PASS** |
| Acknowledged Native Glass | `supportsSwcaAcrylic: true`, `supportsDwmRoundCorners: true`, `activeBackend: "native-swca-hybrid"`, `nativeGlassAck` (`initialState: "ACTIVE"`, `invalidHwndRejected: true`, `reapplyAfterInvalidationState: "ACTIVE"`), `nativeAcrylic: "on"` on Bar | **PASS** |
| WebGL2 Dock Pill | `LiquidGlassWebGLRenderer` mounted inside `#tbDockMainGlassHost` (`backend: "webgl2"`, `hasCanvas: true`, `canvasWidth: 439`, `canvasHeight: 73`, `brokenImgs: []`) | **PASS** |
| Theme vs Surface Tone | Bright backdrop (`luma: 0.86`) updates `surfaceTone: "light"` while keeping `appTheme: "dark"` & `hasLightThemeClass: false` invariant | **PASS** |
| Tooltip Material Gate | `popupKind: "tooltip"`, `nativeAcrylic: "off"`, `backend: "css-fallback"` (no double SWCA box) | **PASS** |
| Integrated Notch Hover | Pending at `45ms`; opens past `120ms` with `4` tools tabs (`toolsTabsCount: 4`); persists on flyout; passes **60s continuous hover soak** (`soak60sOk: true`, `soak60sDriftPx: 0`); collapses on leave; `0` premature opens across `50` cancel cycles; `100` enter/exit cycles end clean `IDLE` | **PASS** |
| Multi-Monitor Topology | `3/3` displays verified (`-1536,216` @ `1.25x`, `0,0` @ `1.0x`, `1920,-534` @ `270°`); all Bar & Dock bounds valid inside display bounds | **PASS** |
| Control Center & Popups | Opens Control Center (`380×488`), Wi-Fi & Bluetooth subpanels (`400×243`), Notification Center, and `100` rapid open/close cycles (`popup100CyclesOk: true`) | **PASS** |
| Quick Preview | Single (`304×234`), Multi (`684×214`), `30` hover ticks (`maxWDriftPx: 0`, `maxHDriftPx: 0`, `scrollOverflowCount: 0`), `100` rapid cycles (`ok: true`) | **PASS** |
| Idle Native Mutations | `nativeDiagIdleDelta`: `setBoundsDelta: 0`, `showDelta: 0`, `hideDelta: 0`, `zOrderDelta: 0` | **PASS** |
| Native Taskbar Recovery | Hidden while active (`visibleCount: 0 / 3`); standalone `MeNotch.exe --restore-taskbar` verified `Shell_TrayWnd` + `2/2 SecondaryTrayWnd` visible (`vis=True`) | **PASS** |
| Unrun Manual Cases | Physical exclusive fullscreen game & 10–30 minute extended soak | **NOT TESTED** |
