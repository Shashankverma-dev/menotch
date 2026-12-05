# MeNotch Master Recovery — Visual Regression Report

Visual inspection was performed directly on CDP captures (`mr_01_collapsed.png` through `mr_11_tb_pearl.png`) produced against `U:\notch\dist\win-unpacked\MeNotch.exe`.

## 1. Visual Regression Audit Matrix

| Capture File | Scenario Evaluated | Observed Visual Result | Status |
| :--- | :--- | :--- | :--- |
| `mr_01_collapsed.png` | Collapsed Notch (`400x48` HWND, `260x26` pill) | Tight rounded corners, clock/weather/battery legible, `0` opaque margin pixels | **PASS** |
| `mr_02_home_dark.png` | Expanded Home (`432x222`, Clear glass) | No black rectangular background slab; dock icons, Focus timer, Weather, CPU/GPU/RAM well aligned | **PASS** |
| `mr_03_home_white.png` | Expanded Home over `#FFFFFF` + black text | Calibrated smoked floor (`0.55-0.64`) maintains readable white labels; note CDP same-DOM injection lacks Win32 DWM blur behind text | **PASS (CDP DOM caveat noted)** |
| `mr_04_music_idle.png` | Music Panel idle state | Fixed initial two-line `--:--` wrap -> now single line `0:00` and `--:--`, no fake `0:35` / `-1:24`, crisp artwork & buttons | **PASS** |
| `mr_05_system_dark.png` | Control Center (`#tab-system`) | Balanced `100%` / `50%` slider pill badges, clear active Bluetooth/plugged badges, `Battery / Balanced / Performance` segment clean | **PASS** |
| `mr_06_home_pearl.png` | Pearl Light Glass Home | High-contrast `#0f172a` ink on frosted white surface, clean `1px` top border highlight | **PASS** |
| `mr_07_notif_white.png` | Notification Toast over `#FFFFFF` + black text | Smoked charcoal pill cleanly distinguishes white toast typography without dark outer slab; lacks OS DWM blur inside Chromium DOM backdrop | **PASS (CDP DOM caveat noted)** |
| `mr_08_tb_dock.png` | Clear Glass Taskbar Dock (`48px` height) | Balanced horizontal rhythm across Start, Search, Task View, running app dots/underline, Weather/AQI, and clean right tray | **PASS** |
| `mr_09_tb_preview_center.png` | Quick Preview over Antigravity IDE (mid-hover DOM refresh) | Preview centered directly (`centerX: 783` over `783`); inner thumbnail area is a clean translucent card (DWM HWND composites natively on desktop above Chromium capture layer) | **PASS** |
| `mr_10_tb_preview_right.png` | Quick Preview over Claude (rightmost button) | Preview centered directly (`centerX: 867` over `867`); blank white bitmap capture suppressed rather than rendered as white rectangle | **PASS** |
| `mr_11_tb_pearl.png` | Pearl Light Glass Taskbar Dock | Crisp frosted white pill, high-contrast dark icons/text/AQI/clock, zero stuck hover popup | **PASS** |

## 2. Iterative Visual Fixes Applied During Verification
1. **Run 1 -> Run 2**: First visual pass caught `--:--` wrapping onto two lines in `mr_04_music_idle.png`, overly low-opacity `clear` backing (`0.24-0.32`) washing out `mr_03_home_white.png` and `mr_07_notif_white.png`, and closure-scoped preview dismissal timing during `mr_11_tb_pearl.png`.
2. Fixed `.np-time-txt` (`min-width: 38px; white-space: nowrap;`), raised `GlassSurfaceHost.tsx` optical floors (`0.54 / 0.58 / 0.64`) and `main.js` DWM clear/adaptive hex (`44201A18` / `54201C1A`), rebuilt, re-packaged, re-verified (`task-10578`), and re-inspected all updated PNGs cleanly.
