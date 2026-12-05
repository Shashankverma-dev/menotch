# 04 — MENOTCH DESIGN SYSTEM

## 1. Visual Reference Alignment (`media_1796318768857_1044954f.jpg` & `media_1796318765476_80bfed6e.jpg`)
- **Top-Connected Notch Silhouette**: Curved concave upper Bezier ears flush at `y = 0` with continuous `1px` optical specular stroke (`#notchBgPath` / `#notchBaseBorderPath`), never masked behind rectangular boxes.
- **Bottom-Connected Taskbar Silhouette**: Inverted bottom-connected Bezier cutout (`#tbContourSvg` / `#tbContourBgPath` / `#tbContourRimPath`, `earX = 18`, `earY = 12`, `r = 18`) flush at the bottom monitor edge (`look-connected`), keeping optional `look-dock`, `look-islands`, and `look-full` layouts intact.

## 2. Glass Surface Material & Contrast Tokens
| Surface Finish | SVG Gradient / Optical Backing (`index.html`, `taskbar.html`, `GlassSurfaceHost.tsx`) | Optical Stroke (`1px`) | Text Palette |
|---|---|---|---|
| **Clear (Dark)** | `#181c26 (0.72)` -> `#0d1018 (0.78)` -> `#121620 (0.82)` | `notchLiquidRimGrad` (`0.12-0.30` white) | `#f8fafc` primary / `rgba(244,162,200,0.94)` artist |
| **Adaptive (Dark)** | `#141822 (0.80)` -> `#0b0d14 (0.84)` -> `#10141e (0.88)` | `rgba(255, 255, 255, 0.22)` | `#ffffff` high-contrast foreground |
| **Pearl (Light)** | `#ffffff (0.92)` -> `#f1f5f9 (0.86)` -> `#e2e8f0 (0.90)` | `rgba(15, 23, 42, 0.16)` | `#0f172a` slate primary / `#334155` secondary |
| **Popup Flyouts** | `darkFloor: 0.64` (`GlassSurfaceHost.tsx`) | Subtle specular top highlight (`::before`) | `>= 4.5:1` contrast over bright pages |

## 3. Navigation, Media & Taskbar Proportions
- **Notch Top Dock**: `30px` strip, `28x26px` borderless icon buttons, `14px` monochrome SVG stroke icons, crisp `4x4px` centered bottom dot (`.np-dock-btn.active .np-dock-dot`).
- **Notch Media Player**: `62x62px` rounded-`13px` artwork + `20x20px` bottom-right rounded music badge, `14.5px` Bold title, `12px` rose artist, borderless `17px / 22px` transport controls, `min-width: 38px; white-space: nowrap` monospace time labels.
- **Taskbar Connected Bar**: `48px` height (`barWidth: 676px` compact run), `38x36px` button hit targets, `24px` app icons, `4px` running dot / `14x2.5px` active white pill underline, compact `[Art + Play]` media indicator (`tb-media-meta` hidden in connected mode), 2-line stacked Clock/Date, Notification bell with badge dot.
