# Production Build Report

## 1. Glass & Distribution Packaging (`npm run package`)

- Command: `$env:ELECTRON_RUN_AS_NODE=''; npm run package` (`task-21308`, duration `18s`, `exit 0`).
- Glass bundle build (`scripts/build-glass.js`):
  - Output: `src/renderer/bundles/glass-runtime.js` & `src/renderer/bundles/glass-host.css`.
- Source Staging & Integrity (`scripts/package-app.js`):
  - `[package-app] SHA-256 parity verified (259 src files).`
  - Brand icon & metadata embedded into `U:\notch\dist\win-unpacked\MeNotch.exe`.

## 2. Binary & Live Execution Verification (`task-21313`)

| Verification Check | Observed Output |
| --- | --- |
| Binary Path | `U:\notch\dist\win-unpacked\MeNotch.exe` |
| File Size & Timestamp | `180,929,024` bytes (`2026-12-15T18:21:16Z`) |
| Live Packaged Launch (`7s` sample) | `30` processes (existing user `%APPDATA%` profile), `2461.6 MB` WS / `855.9 MB` Private |
| Emergency Recovery CLI (`MeNotch.exe --restore-taskbar`) | Exit `0` |
| Post-Exit Windows Native Taskbar Status | `Shell_TrayWnd:65790:vis=True`, `Shell_SecondaryTrayWnd:49157004:vis=True`, `Shell_SecondaryTrayWnd:7409782:vis=True` |
