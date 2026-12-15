# Final Reference Specification (`e2cbbfe8-ab33-4874-99f9-674bba25baee.png`)

Reference resolution: **1671 × 941 pixels** (`media_1797350157325_efcea20b.jpg`). Normalized into logical DIPs (targeting standard `1920×1080` / `1671×941` desktop proportions at `1.0x` scale):

## 1. Visual Architecture Overview
- **Clean Desktop Policy**: Left-side desktop widgets (Clock, Weather, Calendar) are **removed from the default Mac Style Mode layout** (`desktopWidgets.enabled: false` by default). Preserved strictly as optional opt-in Settings.
- **Seamless Upper Glass Menu Bar**: Full display width (`100vw`, zero side/top inset gaps, zero rounded outer margins), continuous optical frosted backdrop (`44 DIP` AppBar top reserve), delicate `1px` lower optical rim (`rgba(255,255,255,0.18)` dark / `rgba(15,23,42,0.12)` light).
- **Invisible Integrated Center Notch**: Placed in Grid Column 2 of the top menu bar with **zero separate background fill, zero separate border, zero pill outline, zero curved edge notches**. In idle state, completely invisible (retains hover target region); in media playback, renders rounded square artwork (`26×26px`), track title (`12px` 600), artist (`10.5px`), 12-bar dynamic waveform, and `Prev / Pause / Next` buttons directly over the bar material.

## 2. Normalized Region Measurements
| Region | Reference Estimate (`1671×941`) | Target Logical Spec (`DIP`) | Notes |
| :--- | :--- | :--- | :--- |
| Upper Menu Bar | `1671 × 49–51 px` | `100% × 44 DIP` (AppBar reserve) | Preserves `return 44;` AppBar contract & `test-mac-menu-electron.js` (`<= 44 DIP`) |
| Center Activity Zone | `420–440 px` wide | `max-width: min(44vw, 440 DIP)` | Transparent container; no separate fill/outline |
| Left Menu Cluster | Brand + 5 menus | `MeNotch` (4-tile glyph + bold label) + `File  Edit  View  Window  Help` | `12.5px` UI Sans (`500` weight, `700` brand) |
| Right Status Cluster | Tray + Date/Time | `Search`, `Switcher`, `Wi-Fi`, `BT`, `Volume`, `Control Center`, `Battery %`, `Tue, Dec 15 6:45 PM` | Even `5–6px` gaps, tabular battery/clock figures |
| Floating Bottom Dock | `~850 × 84 px` (`~30 px` bottom gap) | Auto-fit width × `74–80 DIP` capsule (`border-radius: 24–26px`, `bottom offset: 16–20px`) | Unboxed crisp native Win32/Store icons (`46–48px`), `5px` glowing dots centered cleanly below active apps, `1px × 32px` separator before Recycle Bin |
| Control Center | `~420 × 455 px` | `404–416 DIP` wide × `450–495 DIP` tall (`padding: 14px`) | Row 1: 2-col Connectivity (Wi-Fi + BT) & Now Playing; Rows 2–3: Pill Brightness & Volume sliders; Rows 4–5: `4×2` square tiles (`Focus`, `Airplane`, `Hotspot`, `Cast`, `Night light`, `Dark Mode`, `Battery Saver`, `Settings`); compact footer |
| Notification Center | `~400 × 210 px` | `376–400 DIP` wide × bounded height (`max-height` scrollable list) | Right-aligned directly under top bar / Control Center without overlap; Header + `Clear all`, app-badged rounded notification cards with relative time |

## 3. Material & Typography Tokens
- **Font Stack**: `"Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif` (system-native typography; no proprietary bundled fonts).
- **Glass Backend Strategy**:
  - **Top Menu Bar (`role=bar`)**: Win32 `SWCA(state=4)` Native Acrylic + `DWMWCP_DONOTROUND (1)` (`backgroundMaterial` fallback disabled on `focusable: false` overlays) + luminous optical sheen CSS.
  - **Popups (`role=popup`)**: Win32 `SWCA(state=4)` Native Acrylic + `DWMWCP_ROUND (2)` + native shadow (`border-radius: 10px` CSS frame alignment).
  - **Bottom Dock (`role=mac-dock`)**: Wallpaper-backed `LiquidGlassWebGLRenderer` (`24–26px` SDF superellipse pill, separable GPU Gaussian blur, restrained Snell edge refraction, Fresnel specular rim, optional capture mode disabled by default).
  - **Reduced Transparency / Fallback**: Clean high-contrast translucent/solid fallback preserving identical geometry.
