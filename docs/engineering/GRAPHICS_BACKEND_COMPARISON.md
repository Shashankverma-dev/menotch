# Graphics Backend Comparison (Windows 11 Electron)

| Approach Evaluated | Corner Geometry | Background Blur Source | Visual & Stability Result on Win11 `26300` | Production Status |
| --- | --- | --- | --- | --- |
| Electron `backgroundMaterial: 'acrylic'` (`DWMWA_SYSTEMBACKDROP_TYPE`) | OS default | Live desktop behind window | **Failed** on `focusable: false` transparent shell overlays — Win11 renders opaque gray `#9CA3AF` inactive backdrop | Rejected |
| Win32 `SetWindowRgn` + `SWCA AccentState=4` | Sharp/jagged HRGN | Live desktop behind window | Jagged anti-aliased corners; conflicts with `WS_EX_NOREDIRECTIONBITMAP` (`transparent: true`); historical flicker vector | Disabled (`setWindowGlass(hwnd, false)` by default) |
| WebGL2 without Wallpaper Texture (`hasBackdrop: false`) | Smooth SDF `24px` | Synthetic procedural fallback only | Smooth pill silhouette, no real desktop color bleed-through | Replaced on Dock by Wallpaper-backed WebGL2 |
| **Hybrid Backend A (`SWCA AccentState=4` + `DWMWCP_DONOTROUND/ROUND`)** | Hardware `0px` (bar) / `10px` (popup) | **Real live desktop & Chrome/VS Code windows** | Smooth DWM Gaussian acrylic blur, `0%` idle CPU, zero flicker across 15 resize/hide-show cycles | **Active** on Mac Top Bar & Popups |
| **Hybrid Backend B (Wallpaper-Backed `LiquidGlassWebGLRenderer`)** | Smooth GPU SDF `24px` pill | **Real monitor-cropped Windows wallpaper** | Smooth pill corners impossible under `DWMWCP_ROUND` (8–10px cap), real sunrise/alpine reflection, `0%` idle CPU | **Active** on Mac Floating Dock |
| **Backend C (`css-fallback`)** | CSS `border-radius` | `rgba(...)` + dark/light surface gradient | Zero dependency fallback for Transparency Off / High Contrast / RDP / Performance Mode | **Active Fallback** |
