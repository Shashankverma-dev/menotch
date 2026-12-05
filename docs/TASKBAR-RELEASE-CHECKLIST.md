# MeNotch Custom Taskbar — Release Checklist (`TASKBAR-RELEASE-CHECKLIST.md`)

**Date**: 2026-12-03  
**Candidate**: `U:\notch\dist\win-unpacked\MeNotch.exe`

- [x] **Recoverable Pre-Reconstruction Backup Preserved**: `u:\notch\.backup-pre-taskbar-repair\` (`13` files) retained outside `src/`.
- [x] **Zero Syntax or Compile Errors**: `JS_FAILED=0` (9 JS files), `PS_AST_ERRORS=0`, `CSHARP_ERRORS=0`, CSS brace checks balanced (`endDepth: 0`).
- [x] **Packaged Binary Built Cleanly**: `node scripts/package-app.js` exited `0` after all source changes.
- [x] **Event-Driven Window & DWM Engine Operational**: `media-session.ps1` boots with `STDERR_LEN=0`, emits live `SetWinEventHook` deltas, and executes pooled `DwmRegisterThumbnail` slot sync + honest `minimized`/`protected` fallbacks.
- [x] **UI, Overflow, Jump Lists & Visual Polish Verified**: Dock, Connected look, Pearl contrast, Overflow popover (`fitsInsidePill: true`), Recent `.lnk` Jump Lists (`5` real items), Chrome mixed live+minimized preview (`hasDwmLiveCount: 1`), `>8` compact list (`rowChildren: 10`), Settings controls (`9/9`), and Top Notch coexistence visually inspected via screenshots.
- [x] **Safe CLI & Clean Teardown Verified**: `MeNotch.exe --restore-taskbar` exits `0`; post-test `REMAINING_PROCS=0`; user `notch_settings.json` restored cleanly.
- [ ] **Manual Interactive Sign-Off Recommended (UIPI / Session-Specific)**: Verify physical `SetCursorPos` auto-hide edge reveal, live desktop `DwmRegisterThumbnail` pixel compositing with hardware eyes, OS file drag-over-icon activation from File Explorer, multi-virtual-desktop switching (`Win+Ctrl+Left/Right`), and `Shell_TrayWnd` native hide/restore on an interactive Explorer desktop where `Shell_TrayWnd` is active (`FindWindow('Shell_TrayWnd')` returned `0` in the agent session).
