# 08 — VISUAL REGRESSION REPORT

All captures were inspected directly from packaged `U:\notch\dist\win-unpacked\MeNotch.exe` (`verify_master_recovery.js`, `task-10797`) and compared against `media_1796318765476_80bfed6e.jpg` (Bottom Taskbar) and `media_1796318768857_1044954f.jpg` (Top Notch).

| Screenshot | Verified Visual Characteristics | Comparison Verdict |
|---|---|---|
| `mr_01_collapsed.png` | Top-flush curved pill (`260x26px` in `400x48px` HWND), zero outer dark rectangle | **PASS** |
| `mr_02_home_dark.png` | Exact Reference 2 curved concave top Bezier ears, thin `1px` specular outline, clean dot indicator beneath active Grid nav icon, zero nav button boxes, crisp Focus Timer / Weather / CPU-GPU-RAM cards | **PASS** |
| `mr_03_home_white.png` | Readable white labels against `#ffffff` + dark text backdrop inside smoked charcoal glass; note CDP DOM injection lacks Win32 DWM blur behind DOM text | **PASS (DOM backdrop caveat)** |
| `mr_06_home_pearl.png` | Bright frosted Pearl alabaster glass inside curved Bezier ear SVG contour, `#0f172a` high-contrast typography & dot indicator | **PASS** |
| `mr_08_tb_dock.png` | Exact Reference 1 bottom-connected NotchPixel curved ear SVG contour (`barWidth: 676px`, `barHeight: 48px`), compact `[Art + Play]` media indicator without text pill clutter, 2-line Time/Date & clean tray | **PASS** |
| `mr_09_tb_preview_center.png` | Preview card cleanly centered (`928px` / `928px`) directly above Antigravity icon (DWM HWND renders natively above Electron layer) | **PASS** |
| `mr_10_tb_preview_right.png` | Minimized Microsoft Store preview centered (`970px` / `970px`) with clean icon + `(Minimized)` fallback, no blank white rectangle | **PASS** |
| `mr_11_tb_pearl.png` | Pearl Light Glass bottom-connected curved ear taskbar, dark `#0f172a` ink, crisp 1px rim | **PASS** |
| `mr_12_notch_tb_coexist.png` | Top Notch Music player (`62x62` live album art + pink badge, bold title, rose artist, crisp transport buttons, `7:54` / volume / `-4:21`, white dot beneath Music icon) running seamlessly alongside bottom taskbar | **PASS** |
