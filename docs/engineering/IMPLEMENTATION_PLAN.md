# MeNotch — Mac Style Mode & Adaptive Liquid Glass Implementation Plan

## Execution Order & Engineering Principles

1. **Preserve All Working Systems**:
   - Keep `islands`, `dock`, and `full` taskbar styles byte-for-byte visually intact when Mac Style Mode is off.
   - Keep existing `mainWindow` Dynamic Island modes active when Mac Style Mode is off.
   - Never break native Windows taskbar recovery (`--restore-taskbar`, `restoreNativeTaskbar`, AppBar cleanup, shutdown hooks).

2. **Phase 1 — Native Shell, Dark Mode, High-Res Icons, & Notch Activity Integration**:
   - **`media-session.ps1` + `media-controller.js`**:
     - Upgrade icon extraction to `64×64` (`PrivateExtractIcons`) + COM `IShellItemImageFactory` (`96×96` via `shell:AppsFolder\<AUMID>` / `.lnk` / `.exe`) so UWP & Win32 icons are native, sharp, and transparent without square tiles.
     - Add `dark_mode_get` / `dark_mode_set` (`HKCU\...\Personalize`) with `WM_SETTINGCHANGE("ImmersiveColorSet")`.
     - Add `window_bottom <hwnd>` using `SetWindowPos(h, HWND_BOTTOM, ...)` so desktop widgets stay behind application windows.
   - **`taskbar-window-controller.js` + `scripts/test-native-taskbar-visibility-contract.js`**:
     - Update Mac menu bar work-area reservation cleanly (`44 DIP` edge reserve -> `38px` frosted capsule + `6px` top breathing margin) and update the corresponding contract assertion (`return 44;` vs `34`) so maximized apps always clear the top bar with zero overlap on `100%`–`200%` DPI.
   - **`main.js` + `taskbar-manager.js`**:
     - When `macos-tahoe-dock` is active: suppress standalone hanging `mainWindow`, forward unified notch activity state (`media`, `notifications`, `downloads`, `timer`, `toast`) to active `bar` & `popup` windows, add `dark-mode` & `mac-activity` IPC, and enrich tray/bar/dock icons + notification app icons cleanly.

3. **Phase 2 — Shared Design System, Top Menu Bar, Merged Notch, & Dock (`taskbar.html/js/css` + `glass-tokens.css`)**:
   - Create `src/renderer/glass-tokens.css` with Adaptive Liquid Glass material tokens, spacing, radii, typography (`Segoe UI Variable`), light/dark/busy adaptation, and reduced-transparency fallbacks.
   - Reconstruct **Mac Top Menu Bar (`role=bar`)**: continuous rounded floating glass capsule, left MeNotch brand + `File Edit View Window Help` menus (responsive collapse on portrait `<1100px`), **center sculpted integrated Activity Bay** (Media art + title + artist + animated CSS waveform + Prev/Play/Next, or Notifications / Downloads / Timer / clean Idle), right controls (`Search`, `Task View`, `Wi-Fi`, `Bluetooth`, `Volume`, `Battery %`, `Date & Time`).
   - Add **Anchored Expanded Activity Popup** (`kind: 'mac-activity'`) opened when clicking the center Activity Bay.
   - Refine **Mac Bottom Dock (`role=mac-dock`)**: `46–48px` crisp icons, `12–14px` spacing, `26px` radius, `16–20px` bottom offset, `5px` glowing running indicator dots, optical divider before Recent Apps / Recycle Bin, restrained smooth hover feedback.

4. **Phase 3 — Control Center, Subpanels, Notification Center, & Quick Preview (`taskbar.html/js/css`)**:
   - Restructure Mac Control Center (`body.mac-desktop-enabled #tbQuickSettingsFlyout`) to match reference:
     - Row 1: Stacked `Wi-Fi` & `Bluetooth` card beside interactive `Now Playing` media card.
     - Row 2: Brightness pill slider + `%` (real WMI/DDC or honest unavailable banner).
     - Row 3: Volume pill slider + `%` + output chevron `>`.
     - Row 4: `Focus`, `Airplane`, `Hotspot`, `Cast` 4-tile grid.
     - Row 5: `Night Light`, `Dark Mode`, `Battery Saver`, `Settings` 4-tile grid (plus compact secondary access for VPN / A11y / Project).
   - Polish Wi-Fi, Bluetooth, Audio, VPN, & A11y subpanels inside the exact same adaptive glass container.
   - Reconstruct Mac Notification Center (`body.mac-desktop-enabled #tbNotifCalendarFlyout`) with real `UserNotificationListener` cards, app icon badges, relative timestamps, individual dismiss, `Clear all`, DND badge, and accurate empty state.
   - Refine Quick Preview single/multi-window styling (`16px` Adaptive Liquid Glass, crisp `16:10` live preview, circular close pill, zero ResizeObserver growth across 100 cycles & 60s continuous hover).

5. **Phase 4 — Optional Modular Desktop Widgets (`widget-manager.js`, `widgets.html/js/css`, `settings-schema.js`, `settings.html/js`)**:
   - Build 3 independent compact click-only desktop windows (`Date & Clock`, `Weather`, `Today Calendar`) anchored above wallpaper (`HWND_BOTTOM`), using real system time, `WeatherClient`, and `CalendarManager` (`+` quick event creation), draggable & toggleable in Settings & View menu.

6. **Phase 5 — Package, Stress Tests, Performance Profiling, Visual Regression Screenshots & Final Docs**:
   - Rebuild `glass-runtime.js` + `npm run package` -> verify `dist/win-unpacked/MeNotch.exe`.
   - Execute full automated & stress suite (100 preview cycles, 60s hover, 30 mode switches, 3-monitor layout/bounds/native restore, CPU/RAM measurements).
   - Capture live runtime visual regression screenshots in `docs/design/visual-regression/` and complete all remaining docs in `docs/design/` and `docs/engineering/`.
