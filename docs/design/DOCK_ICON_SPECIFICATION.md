# Dock Icon & Interaction Specification

## 1. Real Windows Icon Extraction

- Pinned and running applications resolve native 32-bit transparent PNG icons via `MediaController.getShellIconAsync(target, sizePx)` (`src/modules/media-controller.js`, backed by `SHGetFileInfo` / Win32 shell extraction in `src/modules/media-session.ps1`), with clean vector/brand fallbacks for UWP or pathless executables.
- Verified live Dock icon extraction across Explorer, Google Chrome, Visual Studio Code, Notepad, Calculator, Windows Terminal, Antigravity IDE, OpenAI Codex/ChatGPT, and Recycle Bin (`docs/verification/screenshots/06b-dock-dom.png` and `06-dock-liquid-glass-composited.png`).

## 2. Running State Indicators & Badges

- **Running Dot (`--running-indicator-size: 5px`)**: Displayed directly beneath running applications when `macDockRunningIndicatorEnabled !== false` (`document.querySelector('.taskbar-container').classList.toggle('mac-dock-no-dots', ...)`).
- **Group / Recycle Badges**: Multi-window groups (e.g. 3 Chrome windows) and Recycle Bin count (`11`) display compact dark glass count pills in the top-right corner of the app icon (`32x32`–`48x48` icon slot scaling).

## 3. Dock Hover Magnification & Quick Preview Trigger

- Proximity cosine-falloff hover magnification scales icons smoothly within monitor bounds while leaving the `112 DIP` Dock host window stable (`role=mac-dock`).
- Hovering a running app icon requests `hover-preview` anchored upward from `anchorSurface: 'mac-dock'`, opening `#tbHoverPreview` directly above the hovered icon (`304×234` single window or `684×214` multi-window carousel).
