# 04 — UI/UX & Apple Liquid Glass Verification (MeNotch)

## Visual & Computed-Style Verification (`verify_refinement.js`)

All 14 verification screenshots (`ref_01`–`ref_14` in session artifacts `scratch/`) and live DOM/CSS `getComputedStyle()` checks were captured directly against the rebuilt, packaged standalone `U:\notch\dist\win-unpacked\MeNotch.exe` over dark desktops, bright white `#FFFFFF` high-contrast browser text backdrops, and both `adaptive` Dark Glass and `pearl` Light Glass finishes.

### 1. Real Frosted Liquid Glass Material & Calibrated Optical Backing
- **DWM Acrylic + Calibrated Optical Tint**: Paired Win32 `ACCENT_ENABLE_ACRYLICBLURBEHIND` (`pearl: A8F8F5F2`, `clear: 361A1612`, `tinted: 5C321E10`, `adaptive: 58181410` in `src/main.js` and `src/modules/taskbar-manager.js`) with a single clean `.mn-lg-optical-backing` node in `GlassSurfaceHost.tsx` (`darkFloor`: `0.58` Notch/Taskbar, `0.66` Popups; `linear-gradient` top/bottom calibration).
- **Windows Accessibility (`EnableTransparency`) Compliance**: Reads `HKCU\...\Themes\Personalize\EnableTransparency` at startup via `media-session.ps1` -> `media-controller.js` -> `main.js` / `taskbar-manager.js`, gating DWM Acrylic when disabled and switching `body[data-os-transparency="off"]` in `glass-host.css` to a clean matte surface (`0.92` dark / `0.94` pearl).
- **Removed Stacked Blur & Legacy Filter Overhead**: Removed SVG `feImage` displacement pipelines from live surfaces in `GlassSurfaceHost.tsx` and redundant `backdrop-filter` rules inside `.expanded-dashboard`, `.apple-card`, `.vcard`, and `.mn-lg-optical-backing` over DWM-backed windows (`backdrop: "none"` confirmed on expanded Home cards).

### 2. Collapsed Resting Notch (`ref_01`–`ref_03`)
- Settled geometry `260x26px`, optical gradient `linear-gradient(rgba(22, 26, 33, 0.55) 0%, rgba(12, 15, 21, 0.66) 100%)` in `adaptive` and `linear-gradient(rgba(249, 250, 253, 0.76) 0%, rgba(235, 240, 247, 0.68) 100%)` in `pearl`.
- Replaced inline styles on `#restingWeatherGroup` / `#restingWeatherTemp` in `index.html` with `.resting-weather` / `.resting-weather-temp` classes and crisp dark ink contrast in Pearl (`#0f172a`).

### 3. Content-Driven Home Grid & Top Navigation Dock (`ref_04`–`ref_06`)
- **Fixed Opaque Widget Boxes & Empty Quadrant**: Included `.home-card-2x2` in `.has-rdev-glass` unified translucent plate rules (`bg: "rgba(255, 255, 255, 0.075)"`), tagged `.home-2x2-wrapper` `dataset.visibleCount`, applied `.is-span-2` on the 3rd visible card (`homeCardMetrics: 380x69px` spanning 2 columns under `homeCardFocus` `186x69px` + `homeCardWeather` `186x69px`, zero dead bottom-right quadrant), and dynamically sized `tab-home` (`140px` for <=2 cards, `210px` for >=3 cards).
- **Normalized Top Dock Icons**: All 12 `#notchpixelTopDock` buttons verified at `stroke-width="1.75"`, replaced the 6-dot filled `#npDockBtnMetrics` icon with a matching stroke bar-chart icon, removed purple accents / glowing `.metric-dot` indicators, and thinned the Focus progress ring (`2.5px`) with tabular numerals.
- **Pearl Home Contrast Verified (`ref_06`)**: Confirmed `#0f172a` headings/metrics (`44%`, `21% 53°`, `72%`), `#334155` labels/network rates, and clean translucent light card hairlines.

### 4. Control Center, Music & Notifications (`ref_07`–`ref_11`)
- **Control Center (`ref_07`–`ref_08`)**: Removed `mix-blend-mode: difference` (`pctMixBlend: "normal"` verified) and added high-contrast pill badges on `.np-slider-pct` (`rgba(15, 23, 42, 0.56)` with `#f8fafc` in dark; `rgba(255, 255, 255, 0.82)` with `#0f172a` in Pearl) so `100%` remains readable even at full slider fill.
- **Music Panel (`ref_09`–`ref_10`)**: Normalized `.np-music-art` placeholder and `.np-music-badge` border (`rgba(255, 255, 255, 0.94)` in Pearl instead of `#000000`), fixed `.np-music-title` (`rgb(15, 23, 42)`), `.np-time-txt` (`0:35` / `-1:24`), volume track/fill, and `#npWaveRemainingLine` / `#npWaveThumbBar` in Pearl.
- **Notification Pill (`ref_11`)**: Verified queued `WINDOWS SYSTEM` banner visibility and readability over bright `#FFFFFF` contrast stress backdrop.

### 5. Custom Taskbar Dock & Quick Settings (`ref_12`–`ref_14`)
- **Dark Dock & Clock/Date (`ref_12`)**: Verified `.tb-clock-date` contrast (`rgba(241, 245, 249, 0.78)`, `opacity: 1`), `text-shadow: none`, `5` pinned apps, Weather (`17° · AQI 237`), and tray controls at `1015.47x48px`.
- **Quick Settings Flyout (`ref_13`)**: Opened cleanly via `#tbWifiItem` (`356x421.56px`) with crisp Sky-Cyan active toggles (`Wi-Fi`, `Bluetooth`), Volume/Brightness sliders (`50%` / `100%`), and utility chips.
- **Pearl Light Taskbar (`ref_14`)**: Verified dark slate `#0f172a` clock/weather/media/tray ink over Pearl frosted dock (`browser text backdrop` behind).
