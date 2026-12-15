# Production Build Report

## 1. Glass & Distribution Packaging (`npm run package`)

- Command: `$env:ELECTRON_RUN_AS_NODE=''; npm run package` (`task-20619`, duration `25s`, `exit 0`).
- Glass bundle build (`build-glass.js`):
  - Output: `src/renderer/bundles/glass-runtime.js` & `src/renderer/bundles/glass-host.css`.
- Source Staging & Integrity (`scripts/package-app.js`):
  - `[package-app] SHA-256 parity verified (259 src files).`
  - Brand icon & version metadata embedded into `U:\notch\dist\win-unpacked\MeNotch.exe`.

## 2. Binary & Live Execution Verification (`task-20623`)

| Verification Check | Observed Output |
| --- | --- |
| Binary Path | `U:\notch\dist\win-unpacked\MeNotch.exe` |
| File Size & Timestamp | `180,929,024` bytes (`2026-12-15T16:36:07.2597774Z`) |
| Live Cold Launch (8s check) | `LAUNCH_ALIVE=True` (`11` process-tree instances, `1148.6 MB` working set) |
| Emergency Recovery CLI (`MeNotch.exe --restore-taskbar`) | `RESTORE_FLAG_EXIT=0` |
| Post-Exit Windows Native Taskbar Status | `PrimaryTray vis=True`, `SecondaryTray#1 vis=True`, `SecondaryTray#2 vis=True` |
