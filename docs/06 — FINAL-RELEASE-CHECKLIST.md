# 06 — Final Release Checklist (MeNotch)

## Build, Syntax, Visual & Packaging Verification

| Check | Command / Evidence | Status |
| :--- | :--- | :--- |
| Main, Preload & Renderer JS Syntax | `node --check` on `src/main.js`, `src/preload.js`, `media-controller.js`, `taskbar-manager.js`, `renderer.js`, `taskbar-preload.js`, `taskbar.js`, `settings.js` | **PASS** |
| PowerShell Script Grammar | `[System.Management.Automation.Language.Parser]::ParseFile('u:\notch\src\modules\media-session.ps1')` (`PS_PARSE_ERRORS=0`) | **PASS** |
| CSS Syntax & Brace Balance | `scratch/check_css.js` on `styles.css`, `taskbar.css`, `glass-host.css` (`endDepth: 0`, `inCmt: false`, `inStr: false`) | **PASS** |
| React Glass Host Bundle | `npm run build:glass` -> built `src/renderer/bundles/glass-runtime.js` & `glass-host.css` | **PASS** |
| Standalone Production Package | `npm run package` -> generated & icon-stamped `U:\notch\dist\win-unpacked\MeNotch.exe` | **PASS** |
| Visual & Multi-Theme Audit (`MeNotch.exe`) | `verify_refinement.js` (`task-9850`): `14` PNGs (`ref_01`–`ref_14`) inspected across Collapsed, Home 3-card `.is-span-2`, System sliders, Music, Notification, Taskbar Dock + QS Flyout in `adaptive` & `pearl` finishes; `0` uncaught exceptions (`0` taskbar errors, `1` offline `googleapis.com` 403) | **PASS** |
| Packaged Idle Footprint (`MeNotch.exe`) | `PACKAGED_TARGETS_COUNT: 4`, `ps_count: 1`, `idle_cpu_pct: 4.8%` (`16` cores), `ws_mb: 991.4` (`14` OS processes) | **PASS** |
| Environment Cleanup (`MeNotch`) | Final process check verified `FINAL_MENOTCH_PROCS=0` | **PASS** |
| Physical OS Cursor Sweep (`SetCursorPos`) | Blocked by background shell UIPI isolation (`PT=0,0` in non-interactive session) | **NOT TESTED** |
| Live Multi-Window OS `CopyFromScreen` DWM Composite | Returns black capture from background service session (`ScreenCopy` blocked outside interactive desktop) | **NOT TESTED** |

## Summary of Files Updated in UI & Glass Refinement Cycle
- `src/modules/media-session.ps1` — Emits `os_transparency` from `HKCU\...\Themes\Personalize\EnableTransparency`.
- `src/modules/media-controller.js` — Tracks `osTransparency` and emits `os-transparency-changed`.
- `src/main.js` & `src/modules/taskbar-manager.js` — Calibrated DWM Acrylic `colHex` accents (`A8F8F5F2` pearl, `361A1612` clear, `5C321E10` tinted, `58181410` adaptive) and gated `applyNotchGlassGeometry` / `applyDisplayGlass` on `osTransparency !== false`.
- `src/renderer/glass-engine/GlassSurfaceHost.tsx` & `glass-host.css` — Single clean `.mn-lg-optical-backing` node without legacy SVG `feImage` displacement stacks, calibrated dark optical floors (`0.58`–`0.66`) & Pearl gradients, matte `data-os-transparency="off"` fallback, restrained top rim highlight, and rebuilt `src/renderer/bundles/glass-runtime.js` & `glass-host.css`.
- `src/preload.js`, `src/renderer/taskbar-preload.js`, `src/renderer/renderer.js`, `src/renderer/taskbar.js` — Bridged `os-transparency-changed`, implemented content-driven `.is-span-2` 3-card Home telemetry span (`140px`/`210px` height sizing), and synchronized finishes cleanly.
- `src/renderer/index.html`, `src/renderer/styles.css`, `src/renderer/taskbar.css` — Fixed unclosed `.home-2x2-wrapper` brace, unified translucent card plates, normalized `1.75` stroke dock icons, fixed `.np-slider-pct` pill readability, fixed Music/Home/Control Center/Notification/Weather/Clipboard Pearl Light Glass contrast, fixed `.tb-clock-date` contrast, and refined Pearl taskbar hover preview cards.
- `docs/03`, `04`, `06` — Updated performance, visual/glass verification, and final release checklist reports.

## User Quick Launch
Run `u:\notch\start-notch.bat` (or launch `U:\notch\dist\win-unpacked\MeNotch.exe` directly) to run the packaged build cleanly.
