# MeNotch Mac Style Mode — Reference Visual Specification (`4a965d0d-7786-4662-b687-ee28a97b1b2e.png`)

## 1. Purpose & Viewport Reference
- **Reference Canvas Size**: `1648 × 928 px` (16:9 widescreen desktop).
- **Goal**: Translate every visual proportion, hierarchy, glass material layer, corner geometry, typography weight, and spacing rhythm into **resolution- and DPI-independent logical DIP design tokens** (`100%`, `125%`, `150%`, `175%`, `200%`, landscape & portrait) for Windows 11, backed 100% by real system integrations.

---

## 2. Structural Layout & Reference Proportions

| Surface | Ref Bounds (`1648×928`) | Normalized Proportion | Logical Windows 11 Target (`DIP`) | Native Positioning Role |
| :--- | :--- | :--- | :--- | :--- |
| **Top Menu Bar** | `~1626 × 50 px`, inset `~11 px` sides, `~8 px` top | `98.6% W × 5.4% H` | `100% - 20px` pill inside `48–50 DIP` top reserve (`42–44 DIP` bar + `4–6 DIP` outer margin), or responsive compact on Portrait (`<1100 DIP`) | Fixed Top AppBar (`role=bar`, per-monitor) |
| **Integrated Center Activity Bay** | `~500 × 50 px` centered inside top bar | `~30%` bar width | Max `440 DIP` centered grid column inside top bar (never expands outer bar window!) | Child of `role=bar` + anchored `role=popup` details |
| **Bottom Dock** | `~838 × 84 px`, bottom margin `~30 px` | `~50.8% W`, `9% H` | Auto-fit content (`46–48 DIP` icons, `12–14 DIP` gap, `10–12 DIP` padding-y, `18–22 DIP` padding-x, `24–26 DIP` radius, `14–22 DIP` bottom gap) | Bottom overlay (`role=mac-dock`) |
| **Control Center** | `~413 × 452 px`, top-right inset `~16 px` | `~25% W` | `388–410 DIP` wide, bounded `calc(100vh - 24px)` height | On-demand popup (`role=popup`) |
| **Notification Center** | `~392 × 207+ px`, top-right | `~23.8% W` | `376–396 DIP` wide, auto-fit list up to `520 DIP` scrollable | On-demand popup (`role=popup`) |
| **Quick Preview** | (Follows Control/Notification glass spec) | Single: `~300–340 DIP`, Multi: bounded row/grid | Single `316 × 226 DIP`; Multi `N × 208 + gap` clamped to monitor; internal scroll > space | Hover popup (`role=popup`) |
| **Desktop Widgets (3 cards)** | `~263 px` wide, left margin `~114 px` (clear of desktop icons), gap `~14 px` | Stacked column | `260 DIP` wide cards (`Clock 144`, `Weather 128`, `Calendar 206`), optional toggleable desktop-level windows (`HWND_BOTTOM`) | Independent card-sized click-only windows |

---

## 3. Component-by-Component Visual Specification

### A. Top Menu Bar & Seamless Integrated Notch
1. **Material**: Single continuous horizontal capsule (`border-radius: 15px`) using **Adaptive Liquid Glass** — frosted desktop translucency, subtle optical top edge rim (`1px solid rgba(255,255,255,0.22)`), soft shadow (`0 6px 24px rgba(0,0,0,0.18)`), ZERO hanging black cutout box below the bar!
2. **Left Menu Group**:
   - Clean 4-tile grid mark + crisp **MeNotch** (`600` weight, `13.5px`).
   - Horizontal menus: `File`, `Edit`, `View`, `Window`, `Help` (`500` weight, `13px`, `padding: 4px 10px`, subtle pill hover background).
   - On narrow displays (`width < 1100 DIP`, e.g., portrait `1080×1920`), collapse lower-priority menus (`Edit`, `View`, `Window`, `Help`) into a clean overflow/App menu so Left / Center / Right sections NEVER collide.
3. **Center Integrated Activity Bay (`#tbMacActivityBay`)**:
   - Gently sculpted inset recess inside the **same glass bar** (`border-radius: 11px`, subtle `1px` inner hairline sheen `rgba(255,255,255,0.12)` and slight dark/light adaptive backdrop tint when active — NEVER an opaque black box).
   - **Media Active**: `26×26px` rounded `6px` artwork | Stacked `12px 600` Title & `10.5px` Artist (`text-overflow: ellipsis`, bounded `max-width: 150px`) | 16-bar symmetric audio waveform (animated smoothly during `Playing`, calm/flat when `Paused`) | `Previous`, `Play/Pause`, `Next` `22×22px` ghost controls.
   - **Priority States**: Real incoming notifications (WhatsApp/System badge + sender + message preview), browser Download progress bar, Timer/Stopwatch digits, System alert, or clean seamless Idle center (only subtle resting glass divider / current foreground app pill if preferred, zero fake text).
   - **Click Interaction**: Clicking the artwork/title opens the **Anchored Expanded Activity Popup** (`kind: 'mac-activity'`) right below center with full track card, seek bar, queue/lyrics, notifications, downloads, or timer actions.
4. **Right System Tray Group**:
   - Search (`🔍` -> Integrated Spotlight Search), Task View / Window switcher (`Win + Tab`), Wi-Fi icon, Bluetooth indicator icon, Volume icon (when enabled), Battery icon + numeric `%` (e.g. `82%` — hidden on desktop AC-only PCs without battery), Notification bell dot, and `Tue, Dec 15  6:45 PM` (`tabular-nums`, `12.5px 500`).
   - Clicking clock/bell opens **Notification Center**; clicking Wi-Fi / Bluetooth / Sliders opens **Control Center** cleanly anchored below top-right on that monitor.

### B. Bottom Floating Dock
1. **Container**: Floating pill centered horizontally (`margin-bottom: 16–22px`, `border-radius: 24px`, `padding: 9px 18px 11px`), translucent frosted glass (`rgba(22, 28, 42, 0.46)` dark / `rgba(246, 249, 255, 0.68)` pearl light + WebGL specular highlight rim).
2. **Icons (`46px` default, `12px` gap)**:
   - First: **Windows Start** logo button (launches Start Menu / `Win+X` context menu).
   - Middle: User's pinned apps + running unpinned apps extracted cleanly via `IShellItemImageFactory` (`96×96` AUMID/Store) + `PrivateExtractIcons` (`64×64` Win32) + `app.getFileIcon({ size: 'large' })` — **NO extra opaque tile boxes behind native shaped icons**.
   - Below running apps: `5px` glowing white/blue indicator dot cleanly centered beneath the icon (`bottom: 2px`), brighter/pill-wide on active foreground window.
   - Divider (`1px × 28px`, `rgba(255,255,255,0.22)`) before optional Recent Apps and far-right **Recycle Bin** icon (with optional badge + context menu Open / Empty Recycle Bin).
3. **Interaction**: Crisp hover glow + optional gentle Gaussian magnification (bounded safely inside dock window without changing native BrowserWindow bounds!).

### C. Control Center & Subpanels
1. **5-Row Modular Grid (`~392 DIP` wide, `border-radius: 22px`, `padding: 14px`, `gap: 10px`)**:
   - **Row 1 (2 Equal Columns, height ~112px)**:
     - Left card: **Connectivity Stack** (`Wi-Fi` `#1688FF` circular active badge + SSID + `>`; `Bluetooth` `#1688FF` circular badge + `On`/device + `>`). Clicking left switches toggle radio; clicking label/`>` slides smoothly into Wi-Fi / Bluetooth subpanel!
     - Right card: **Now Playing Widget** (`40×40` rounded art + Title + Artist + `[Prev | Play/Pause | Next]` row). Opens media/activity or reflects real SMTC session!
   - **Row 2**: **Display Brightness** rounded pill container (`Sun` icon + full-width thick track & white knob slider + `%`; shows honest unavailable note + Display Settings button when external monitor has no DDC/WMI).
   - **Row 3**: **Audio Volume** rounded pill container (`Volume` mute toggle + thick track & white knob slider + `%` + output switcher `>` button).
   - **Row 4 (`4` square glass tiles, `height ~68px`)**: `Focus` (Do Not Disturb), `Airplane`, `Hotspot`, `Cast`.
   - **Row 5 (`4` square glass tiles, `height ~68px`)**: `Night Light`, `Dark Mode` (real Windows Light/Dark personalization toggle!), `Battery Saver`, `Settings`.
   - **Preserved Extras**: Subtle footer chips for **All Settings**, **VPN / A11y / Project** when needed, Battery %, plus existing **Wi-Fi**, **Bluetooth**, **Audio Output**, **VPN**, **A11y** subpanels!

### D. Notification Center
- Rounded `22px` Adaptive Liquid Glass panel (`380 DIP` wide), `Notifications` heading + `Clear all` glass pill.
- Real notification cards (`UserNotificationListener`): rounded `36×36` app icon/glyph badge (WhatsApp, GitHub, Mail, etc.), bold app title, muted relative time (`2m ago`, `12m ago`), 1–2 line message body, hover dismiss `×`, accurate empty state `"No new notifications"`.

### E. Optional Desktop Widgets (3 Independent Modular Cards)
1. **Date & Clock (`260 × 140 DIP`)**: Left `Tue` / `32px Bold` Date number / `Dec`; Right crisp SVG circular clock dial with 12 markers, white hour/min hands, `#1688FF` second hand. Updates once per second ONLY when visible (`setInterval` suspended when hidden/minimized!).
2. **Weather (`260 × 118 DIP`)**: `📍 City, Region`, `36px` temperature (`18°`), crisp SVG weather condition icon, condition text (`Partly Cloudy`), `H: 22°  L: 12°` (uses real `WeatherClient`, shows loading/offline states cleanly, never fake data).
3. **Today / Calendar (`260 × 192+ DIP`)**: `📅 Today` + `+` circular glass button (inline add-event input form); sorted real events from `CalendarManager` with colored status dots, bold title, muted time window, delete button on hover, clean empty state when no events scheduled.
