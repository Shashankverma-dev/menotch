# MeNotch Design System (Liquid Glass & NotchPixel Parity)

## 1. Visual Philosophy
MeNotch aligns with Apple Liquid Glass material clarity and NotchPixel spatial discipline:
- **Optical Translucent Depth**: Neutral frosted surfaces powered natively by Win32 `ACCENT_ENABLE_ACRYLICBLURBEHIND` (`DWMWA_WINDOW_CORNER_PREFERENCE = 33`) paired with subtle CSS optical backing layers (`GlassSurfaceHost.tsx`).
- **Strict Window Hugging**: Expanded and collapsed HWND boundaries wrap content closely (`<= 12px` buffer around rounded corner radii) with zero external bounding dark slabs.
- **High-Contrast Readability**: Smoked dark glass maintains >= 4.5:1 foreground contrast over bright white pages (`darkFloor`: `0.58` Notch, `0.54` Taskbar, `0.64` Popups), while Pearl finish uses bright frosted alabaster (`0.68-0.84` top-to-bottom light gradient) with slate `#0f172a` ink.

---

## 2. Glass Surface Material Tokens

| Surface Finish | DWM `ACCENT_POLICY` Hex (`0xAABBGGRR`) | Optical Backing Luminance (`GlassSurfaceHost.tsx`) | Specular Rim Highlight |
| :--- | :--- | :--- | :--- |
| **Clear (Dark)** | `44201A18` | `rgba(28, 32, 42, 0.55)` -> `rgba(16, 18, 26, 0.64)` | `inset 0 1px 0` top rim (`glass-host.css::before`) |
| **Adaptive (Dark)** | `54201C1A` | `rgba(28, 32, 42, 0.58)` -> `rgba(16, 18, 26, 0.66)` | Subtle hairline border (`borderOpacity` scaled) |
| **Tinted (Blue/Slate)** | `582E2014` | `rgba(28, 56, 94, 0.58)` -> `rgba(14, 30, 56, 0.66)` | Cool edge highlight |
| **Pearl (Light)** | `8EF6F4F0` | `rgba(252, 253, 255, 0.68-0.84)` -> `rgba(236, 241, 248, 0.60-0.78)` | `rgba(255, 255, 255, 0.72-0.95)` crisp top highlight |

---

## 3. Notch Dimensions & Layout Tokens (`src/main.js`, `src/renderer/styles.css`)
- **Collapsed Pill**: `400 x 48` DIP window wrapping `260 x 26px` Notch container (`cornerRadius: 13`, `topFlush: true`).
- **Expanded Dashboard**: Dynamically sized `currentExpandedW + 12` x `currentExpandedH + 12` (`432 x 222px` measured on Home `420 x 210px`, `cornerRadius: 24`, `topFlush: false`).
- **Top Dock Bar**: `.notchpixel-top-dock` height `30px`, crisp bottom hairline separator (`1px`), `.np-dock-btn` `27 x 25px` (`border-radius: 7px`), geometric `14 x 14px` stroke icons (`stroke-width: 1.75`).
- **Music Player (`#tab-music`)**: `.np-music-title` `13.5px` (`font-weight: 600`), `.np-music-artist` soft pink (`rgba(249, 168, 212, 0.92)`), `.np-time-txt` (`Geist Mono`, `11px`, `tabular-nums`, `min-width: 38px`, `white-space: nowrap`), clean idle timestamps (`0:00` / `--:--`).

---

## 4. Taskbar Layout & Preview Tokens (`src/renderer/taskbar.css`)
- **Bar Height**: `48px` unified dock / islands / full bar (`barWidth` adaptive, measured `1091px` in Clear dock).
- **App Button Hit Target**: `.tb-app-btn` `38 x 36-38px` (`calc(var(--tb-icon-size, 24px) + 14px)`), `9px` squircle hover surface.
- **Running / Active Indicators**: `.tb-app-indicator` `4 x 4px` dot (running) transitioning to `14 x 2.5px` pill (active focused window).
- **Hover Preview Flyout**: `.tb-hover-preview` `14px` border radius, optical `rgba(22, 24, 30, 0.78)` fallback (`0 10px 28px rgba(0, 0, 0, 0.38)` shadow), `rgba(255, 255, 255, 0.05)` / `rgba(15, 23, 42, 0.24)` thumbnail backing (eliminating solid `#0b0f17` cutouts), clean `rgba(255, 255, 255, 0.56)` Pearl variant.
