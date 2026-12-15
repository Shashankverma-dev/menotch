# Quick Preview Specification (`#tbHoverPreview`)

## 1. Zero-Growth Architecture (P0 Repair)
Previous Quick Preview sizing suffered an unbounded feedback loop on hover where `ResizeObserver` / `resizePopup` reacted to shadow pseudo-elements, CSS `transform` scales, or scrollbar bloat inside the `role=popup` host, progressively enlarging the preview window during continuous hover.

Fixes implemented across [taskbar.css](file:///u:/notch/src/renderer/taskbar.css) and [taskbar.js](file:///u:/notch/src/renderer/taskbar.js):
- **Host Size Lock**: `body.role-popup #tbHoverPreview` enforces:
  - `min-width: 0`
  - `max-width: min(100%, var(--preview-width, 100%)) !important`
  - `max-height: min(calc(100vh - 12px), var(--preview-height, 100vh)) !important`
  - `overflow: hidden !important; transform: none !important; border-radius: 16px !important`
- **Disabled Specular Pseudo-Box Growth**: `body.role-popup #tbHoverPreview::after { content: none !important; display: none !important; }`
- **Horizontal Card Strip Isolation**: `.tb-hover-cards-row` sets `overflow-x: auto; overflow-y: hidden; scrollbar-width: none; overscroll-behavior: contain` with `min-width: 0` on titles/cards so long titles ellipsis cleanly instead of expanding host width/height.
- **Fixed Thumbnail Viewport**: Live `DwmRegisterThumbnail` or clean fallback badge uses `object-fit: contain` inside fixed-ratio frames (`208px` card width on horizontal multi-window strip; compact vertical list layout for `>8` windows).

## 2. Verified Stability
- `test-mac-menu-electron.js`: verified zero resize feedback (`resizeCount` unchanged across 4 passes per group for `1`, `3`, `8`, `12`, and `1` windows).
- Live 100-cycle + 25-tick continuous hover stress test (`verify_mac_mode_full.js`): **`maxWDriftPx: 0`, `maxHDriftPx: 0`, `scrollOverflowCount: 0`**, matching `04-quick-preview-single.png` (`356×234`) and `05-quick-preview-multi.png` (`684×234`).
