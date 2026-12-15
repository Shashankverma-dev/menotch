# Functional Test Report (`verify_master_final.js`)

Executed against live Electron `31.7.7` on Windows 11 Build `26300` (`EXIT=0`, `0` errors in `verify_err.log`, `passed: true`).

## Summary of Live Functional Assertions (`verify_master_final_report.json`)

| Category | Verified Case | Outcome |
| --- | --- | --- |
| Default Clean Startup | `desktopWidgets.enabled === false` & `widgetManager.windows.size === 0` | **PASS** |
| Hybrid Native Glass | `supportsSwcaAcrylic: true`, `supportsDwmRoundCorners: true`, `activeBackend: "native-swca-hybrid"`, `body.dataset.nativeAcrylic === "on"` on Bar & Popups | **PASS** |
| WebGL2 Dock Pill | `LiquidGlassWebGLRenderer` mounted inside `#tbDockMainGlassHost` with `551×73` canvas (`hasCanvas: true`) | **PASS** |
| Integrated Notch Hover | Stays closed at `45ms`; opens `#tbMacActivityFlyout` past `120ms`; persists while pointer inside flyout; collapses after leave; `0` premature opens across `50` <25ms cancels; `100` enter/exit cycles end clean `IDLE` | **PASS** |
| Multi-Monitor Topology | `3/3` displays verified (`-1536,216` @ `1.25x`, `0,0` @ `1.0x`, `1920,-534` @ `270°`); all Bar & Dock bounds contained inside respective display bounds | **PASS** |
| Control Center & Subpanels | Opens `384×492`, navigates to Wi-Fi (`404×247` cropped), returns & navigates to Bluetooth (`404×247` cropped), toggles dark <-> light tones cleanly | **PASS** |
| Quick Preview | Single (`304×234`), Multi (`684×214`), `30` hover ticks (`maxWDriftPx: 0`, `maxHDriftPx: 0`, `scrollOverflowCount: 0`), `100` rapid open/close cycles | **PASS** |
| Native Taskbar Ownership | Hidden while active (`visibleCount: 0 / 3`); cleanly restored after `destroy()` (`visibleCount: 3 / 3`, `primaryVisible: true`, `secondaryVisible: 2`) | **PASS** |
