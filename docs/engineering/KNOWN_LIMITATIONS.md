# Known Platform Constraints & Limitations (Windows 11 + Electron 31)

Disclosed transparently per verified runtime tests on Windows 11 Build `10.0.26300` / Electron `31.7.7`:

1. **Electron `backgroundMaterial: 'acrylic'` Inactive Gray Bug**:
   - On Windows 11 `26300`, Electron's built-in `backgroundMaterial: 'acrylic'` degrades to opaque `#9CA3AF` gray on `focusable: false` transparent shell overlays. MeNotch uses `SetWindowCompositionAttribute(AccentState = 4)` + `DwmSetWindowAttribute(DWMWA_WINDOW_CORNER_PREFERENCE = 33, DWMWA_BORDER_COLOR = 34 -> 0xFFFFFFFE)` via `[TwoCode.Front]::SetNativeAcrylicEx`.
2. **Popup Corner Radius (`DWMWCP_ROUND`) vs Rounded Dock (`WebGL2`)**:
   - `DWMWCP_ROUND` (`2`) rounds popup windows cleanly at the native Windows 11 radius (`~8–10px`), whereas `DWMWCP_DONOTROUND` (`1`) keeps the full-width top menu bar flat (`0px`). The floating Dock pill (`21px` radius) uses `LiquidGlassWebGLRenderer` (`u_hasBackdrop == 0`) for transparent real-desktop crystal glass without repainting a static wallpaper slab over live windows underneath.
3. **SWCA Disable Latency on `tooltip` Transitions**:
   - Stripping SWCA Acrylic via `SetWindowCompositionAttribute(..., AccentState = 0)` on multi-monitor PowerShell queues can take up to `~500–1100ms` under contention (`verify_master_final.js` waits for `FALLBACK_ACTIVE`); `openPopup` updates `backend: 'css-fallback'` cleanly and waits up to `550ms` before showing tooltip windows.
4. **Notification Center Populated Content Requires Active OS Toast Stream**:
   - In live runtime, Windows Notification Center displays captured OS notifications from Windows Notification Listener; test capture `12-notification-center-composited.png` used synthetic sample items injected via `taskbarManager.setNotificationsSnapshot`.
5. **Unrun Manual / Extended Tests (`NOT TESTED`)**:
   - **Real Exclusive Fullscreen Game**: `NOT TESTED` (no physical fullscreen DirectX/Vulkan game launched during automated verification).
   - **Extended 10–30 Minute Memory Soak**: `NOT TESTED` (verified `60s` continuous Notch hover soak with `0px` drift + `100` hover/popup/Quick Preview stress cycles + `30` mode switches; longer 30-minute burn-in not executed).
