# Known Platform Constraints & Limitations (Windows 11 + Electron 31)

Disclosed transparently per verified runtime tests on Windows 11 Build `10.0.26300` / Electron `31.7.7`:

1. **Electron `backgroundMaterial: 'acrylic'` Inactive Gray Bug**:
   - On Windows 11 `26300`, Electron's built-in `backgroundMaterial: 'acrylic'` (`DWMWA_SYSTEMBACKDROP_TYPE`) degrades to opaque `#9CA3AF` gray on `focusable: false` transparent shell overlays (`prototype_native_glass` findings). MeNotch therefore avoids `backgroundMaterial` and uses `SetWindowCompositionAttribute(AccentState = 4)` + `DwmSetWindowAttribute(DWMWA_WINDOW_CORNER_PREFERENCE)` via `[TwoCode.Front]::SetNativeAcrylic`.
2. **DWM Hardware Corner Radius Cap on Popups vs Rounded Dock**:
   - `DWMWCP_ROUND` (`2`) rounds popup windows cleanly at the native Windows 11 radius (`~8–10px`), whereas `DWMWCP_DONOTROUND` (`1`) keeps the full-width top menu bar flat (`0px`). Because Windows DWM does not provide a native 24px pill hardware clip without jagged `SetWindowRgn` corners, the floating Dock capsule (`24px` corners) uses `LiquidGlassWebGLRenderer` (WebGL2) sampled from the active monitor's cropped Windows wallpaper. Consequently, the Dock refracts the user's wallpaper rather than live arbitrary overlapping windows underneath it, while Top Bar and Popups refract live underlying windows and desktop via hardware DWM SWCA.
3. **Notification Center Populated Content Requires Active OS Toast Stream**:
   - In live runtime, Windows Notification Center displays captured OS notifications from Windows Notification Listener; test capture `12-notification-center-composited.png` used synthetic sample items injected via `taskbarManager.setNotificationsSnapshot` after async listener polling.
4. **Desktop Capture Hardware Environment Dependency**:
   - True SWCA DWM blur renders at the Windows compositor level (`desktopCapturer`) rather than inside `win.webContents.capturePage()`, which captures transparent DOM buffers.
