# Quick Preview & Popup Resize Repair

## 1. Fixes Applied

- **Fixed-Size Preview Lock (`src/renderer/taskbar.js`, `src/modules/taskbar-manager.js`)**:
  - `schedulePopupResize` explicitly skips `hoverPreview`, preventing ResizeObserver thumbnail decode ticks from feeding back into `popupWindow.setSize`.
  - `TaskbarManager.resizePopup` short-circuits when `st.popupKind === 'hover-preview'`.
  - `#tbHoverPreview` CSS enforces `overflow: hidden !important; max-width: min(100%, var(--preview-width, 100%)) !important; max-height: min(calc(100vh - 12px), var(--preview-height, 100vh)) !important;` and clean horizontal card layout (`208px` mini cards).
- **Subpanel Navigation Resize Reset (`setQsSubView` in `src/renderer/taskbar.js`)**:
  - Previously, `popupResizeCount >= 4` only reset on `popup:open`, causing the 3rd navigation step inside Control Center (`Control Center -> Wi-Fi -> Back -> Bluetooth`) to skip resizing and leave Bluetooth with ~360px empty height below it.
  - Resetting `popupResizeCount = 0; lastPopupFitSig = '';` inside `setQsSubView` reduced Bluetooth subpanel height from `588px` to `221–247px` matching Wi-Fi (`11-bluetooth-subpanel.png`).

## 2. Verification Metrics (`verify_master_final_report.json`)

- Single-window preview (`304×234`, VS Code): PASS (`07-quick-preview-single.png`).
- Multi-window group preview (`684×214`, 3 Chrome windows): PASS (`08-quick-preview-multi.png`).
- Continuous hover stability (`30` ticks @ `180ms`): `maxWDriftPx = 0`, `maxHDriftPx = 0`, `scrollOverflowCount = 0`.
- Rapid open/close cycle stress: `100` cycles completed with clean close and zero stuck popup state.
