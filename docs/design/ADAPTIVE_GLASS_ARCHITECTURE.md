# Adaptive Liquid Glass Architecture

## 1. Wallpaper & Theme Adaptation Pipeline
Implemented in [glass-tokens.css](file:///u:/notch/src/renderer/glass-tokens.css), [media-controller.js](file:///u:/notch/src/modules/media-controller.js), and [taskbar-manager.js](file:///u:/notch/src/modules/taskbar-manager.js):
1. Native wallpaper/backdrop luminance & variance sampling emits `backdrop-tone-changed` (`{ tone: 'dark' | 'busy' | 'light', luma, variance }`).
2. `TaskbarManager` (`resolveBackdropToneForDisplay`) forwards `taskbar:backdrop-tone-updated` across all 3 window maps (`windows`, `macDockWindows`, `popupWindows`) while `main.js` forwards it to `WidgetManager.setBackdropTone()`.
3. Renderers apply `data-backdrop-tone` (`dark` / `busy` / `light`) and `data-os-transparency` (`on` / `off`) on `document.body`, allowing CSS variables in `glass-tokens.css` to adapt all surfaces instantaneously without rebuilding DOM.

## 2. Adaptive Material Values (`glass-tokens.css`)
| State | Surface Background (`--lg-surface-deep-bg`) | Primary Ink (`--lg-text-primary`) | Secondary Ink (`--lg-text-secondary`) | Rim / Specular |
| :--- | :--- | :--- | :--- | :--- |
| Dark (`default`) | `rgba(22,30,50,0.72) -> rgba(14,19,34,0.78)` | `rgba(248,250,255,0.96)` | `rgba(214,224,242,0.76)` | `rgba(255,255,255,0.24)` rim + specular |
| Busy / Colorful | `rgba(16,22,38,0.80) -> rgba(11,15,28,0.86)` | `rgba(248,250,255,0.96)` | `rgba(214,224,242,0.76)` | `rgba(255,255,255,0.28)` rim |
| Light / Pearl | `rgba(250,252,255,0.88) -> rgba(236,242,252,0.84)` | `rgba(15,23,42,0.95)` | `rgba(30,41,59,0.78)` | `rgba(255,255,255,0.78)` rim + `rgba(255,255,255,0.90)` top specular |
| OS Transparency Off | Solid fallback (`0.96–0.99` opacity, `--lg-blur: none`) | Tone-matched ink | Tone-matched secondary | Crisp edge border |

## 3. Contrast Guarantees
Following visual regression inspection of Light-tone Notification Center (`03-notification-center.png` initial capture), hardcoded dark-mode colors (`#f8fafc`, `#f1f5f9`, `#ffffff`) on `.tb-nc-title`, `.tb-nc-notif-title`, `.tb-nc-notif-body`, `.tb-nc-clear-btn`, `.tb-cc-mini-label`, `.tb-cc-media-title`, `.tb-qs-card-title`, `.tb-qs-subview-title`, `.tb-mac-menu-item`, and `.tb-hover-title` were overridden under `body.role-popup.mac-desktop-enabled` to consume `--lg-text-primary` and `--lg-text-secondary` directly.
