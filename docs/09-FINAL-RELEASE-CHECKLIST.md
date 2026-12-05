# 09 — FINAL RELEASE CHECKLIST

## Final Recovery Status: `PARTIALLY REPAIRED`
*(All programmatic focus, shortcut, flickering, glass contour, preview alignment, blank-thumbnail, stress, and static build gates passed on `MeNotch.exe`; physical interactive desktop typing and Win32 DWM desktop `CopyFromScreen` checks require user desktop verification due to background-shell UIPI isolation.)*

## 1. Acceptance Gates Summary
- [x] Passive Notch & Taskbar windows configured `focusable: false` with dynamic input-only focusability (`notch:set-focusable`, `taskbar:set-focusable`)
- [x] Global `CommandOrControl+,` & `CommandOrControl+Shift+Space` interception removed; Spotlight global shortcut rebound cleanly to `CommandOrControl+Alt+K`
- [x] Duplicate `setWindowGlass` removed; `SWP_FRAMECHANGED` & un-gated `ACCENT_ENABLE_ACRYLICBLURBEHIND` thrashing eliminated; `reportDockRect` debounced (`120ms` / `3px`)
- [x] Curved Bezier ear silhouettes & NotchPixel layouts restored on Top Notch and Bottom Connected Taskbar (`48px` height, `676px` compact width)
- [x] Quick preview `data-anchor-key` alignment (`0px` center delta on center/rightmost buttons) & blank-white bitmap rejection verified
- [x] Duplicate startup Run keys cleaned (`applyAutostart()` fixed, auto-start left disabled for safe testing)
- [ ] User manual desktop verification: 30s rapid typing in Chrome/VS Code/Notepad + physical multi-app desktop flicker observation + interactive Win+Alt Explorer taskbar coexistence

## 2. Emergency Recovery Command
If native Windows taskbar restoration or emergency reset is ever needed:
```powershell
& "U:\notch\dist\win-unpacked\MeNotch.exe" --restore-taskbar
```
