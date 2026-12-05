# MeNotch — Technical Features & Architecture Specification

> **Document Purpose**: Complete technical reference, architectural overview, and feature working mechanisms for **MeNotch** (formerly NotchX). Use this document to understand how the system works under the hood, how real system data is captured without synthetic fallbacks, and how to maintain the app and its documentation across versions.

---

## 1. System Overview & Philosophy

**MeNotch** is an ultra-fluid, native-integrated Dynamic Island and productivity overlay for Windows 10 and 11. It docks discreetly to the top center of the primary display (or floating island configuration) and expands with Apple-grade liquid spring physics to expose a suite of 18 everyday productivity utilities.

### Core Philosophy
1. **100% Real System Data**: No synthetic placeholders, no fake demo mockups, and no randomized telemetry. Every metric (CPU, RAM, Disk, Screen Time, Battery, Media, Window titles) reflects actual hardware and operating system states.
2. **Zero Cloud Relays & Zero API Keys**: Every feature functions completely out-of-the-box without requiring user accounts, subscription tokens, or proprietary API keys. Open-access public APIs (Open-Meteo, LRCLIB, Open Exchange Rates) are queried directly without user identifiers.
3. **Absolute Local Privacy**: All clipboard logs, notes, calendar events, screen time statistics, and dropped files are stored solely on the user's local disk in `%APPDATA%\MeNotch\`. Telemetry and analytics tracking code do not exist in the codebase.
4. **Sub-0.5% CPU Idle Efficiency**: Built on Electron with Chromium GPU acceleration, native Win32/WinRT bindings, and event-driven debouncing to prevent background battery drain.

---

## 2. Process Architecture & Security Model

MeNotch follows Electron's multi-process security architecture with complete context isolation:

```mermaid
flowchart TD
    subgraph Main_Process ["Main Process (Node.js & Win32 Runtime)"]
        WM[Window Manager & Bounds Engine]
        HW[Hardware Telemetry: os, fs.statfs]
        ST[Screen Time Tracker & Win32 Hook]
        SMTC[WinRT Media Controller]
        CB[Clipboard Poller & Privacy Filter]
        PD[Phone Drop P2P HTTP Server :49200]
        AI[AI Monitor Loopback Daemon :47823]
        STORE[Local JSON Storage Engine]
    end

    subgraph Preload_Bridge ["Preload Bridge (contextBridge)"]
        API[window.notch - Strongly Typed Secure IPC Context Bridge]
    end

    subgraph Renderer_Process ["Renderer Process (Chromium UI)"]
        UI[Dynamic Island UI & Liquid Spring CSS]
        PET[Interactive Companion Canvas & Eye Engine]
        EDGE[SVG Ambient Glow Shaders]
        MODULES[18 Tab Modules & Controllers]
    end

    subgraph Mascot_Process ["Desktop Mascot Companion"]
        MB[Transparent Floating Buddy Window]
    end

    subgraph Settings_Process ["Settings Window"]
        SW[Dedicated Settings Window]
    end

    Main_Process -->|IPC Events / webContents.send| Preload_Bridge
    Preload_Bridge -->|Safe Invocation| Renderer_Process
    Renderer_Process -->|ipcRenderer.invoke| Preload_Bridge
    Preload_Bridge -->|IPC Handlers / ipcMain.handle| Main_Process
    Main_Process <--> Mascot_Process
    Main_Process <--> Settings_Process
```

### 2.1 Process Separation
- **Main Process (`src/main.js`)**: Runs in the privileged Node.js environment. Owns window lifecycles, global tray, native Win32 / WinRT system calls, local file system I/O, background HTTP servers, and single-instance locks.
- **Preload Bridge (`src/preload.js`)**: Executes with `contextIsolation: true` and `nodeIntegration: false`. Exposes strongly-typed, sanitized methods under `window.notch`. Zero Node.js primitives or `require` functions leak into the DOM.
- **Renderer Process (`src/renderer/renderer.js`, `index.html`, `styles.css`)**: Pure browser DOM environment rendering the notch at 60 FPS. Receives reactive state updates and dispatches user actions via `window.notch`.
- **Settings Window (`src/renderer/settings.html`, `settings.js`, `settings.css`)**: Separate detached window for managing appearance, notch dimensions, companion poses/wardrobe, privacy rules, and system startup.
- **Desktop Mascot Buddy (`src/renderer/buddy.html`, `buddy-preload.js`)**: Detached, frameless, transparent, click-through capable window that allows the companion mascot to roam the desktop independently.

### 2.2 Local HTTP Servers
1. **Phone Drop Server (`port 49200`)**: An embedded Node.js HTTP server accepting local Wi-Fi multipart file uploads from mobile browsers. Bound to the local network interface IP (`192.168.x.x`).
2. **Terminal AI Monitor Daemon (`port 47823`)**: Local loopback HTTP daemon listening on `127.0.0.1` for command approval webhooks from CLI agents (Claude Code, OpenAI Codex, Antigravity CLI).

---

## 3. Window Management & Geometry Engine

### 3.1 Transparent Frameless Docking
MeNotch creates a custom Electron `BrowserWindow` with:
- `transparent: true`
- `frame: false`
- `alwaysOnTop: true` with level `'screen-saver'` or `'floating'`
- `skipTaskbar: true`
- `hasShadow: false` (custom CSS drop-shadows provide precision depth without Windows DWM blur artifacts)

### 3.2 Dynamic Island States & Styles
1. **Resting Pill Mode (`collapsed`)**:
   - Anchored at `top: 0`, horizontally centered on the primary monitor.
   - 3 Architectural Styles:
     - **Notch**: Sleek Apple bezel contour with smooth concave ears physically docking to the screen's top bezel.
     - **Island**: Floating detached capsule with full rounded perimeter floating just beneath the bezel.
     - **Line**: Ultra-minimalist slim accent line across the top display border.
   - Dynamic Dimensions:
     - Resting: 228px × 34px (Standard), 260px (Wide), 220px (Compact).
     - Live Media: 340px × 40px with animated 4-bar equalizer and track metadata.
     - Live Focus: 190px × 36px with active countdown timer and one-click play/pause.
     - Notifications: 480px × 56px (Standard), 520px × 56px (Wide), 440px × 56px (Compact) Dynamic Island with animated companion pet reactions, clean single-dot header separation, full 2-line text previews, and non-overlapping dismiss button.
   - Click-through zones ensure that clicking outside the physical pill passes directly through to underlying applications.

2. **Expanded Dashboard Mode (`expanded`)**:
   - Expands dynamically to 760px × 430px via GPU-accelerated CSS transforms (`cubic-bezier(0.16, 1, 0.3, 1)`).
   - Features the **2×3 Modular Home Dashboard Grid**:
     - *Card 1*: Media Player & Screen Time Toggle (interactive play/pause and step controls with responsive sub-40ms execution, unclipped controls with generous bottom breathing room, scrub seek bar, and 7-day usage breakdown).
     - *Card 2*: Hardware Telemetry with 3 Circular SVG Progress Rings (CPU, RAM, Disk).
     - *Card 3*: Live Weather & Forecast with instant city search.
     - *Card 4*: Focus Pomodoro Session Hub with one-click start/pause.
     - *Card 5*: Quick Clipboard History with one-click copy and previews.
     - *Card 6*: Quick Notes & Markdown Scratchpad with instant note save and auto-persistence.
   - Smoothly collapses on mouse leave (with debounced hysteresis) or on ESC key press. Can be pinned via the pin icon.

---

## 4. In-Depth Feature Working Mechanisms

Below is the complete engineering specification for all 18 built-in tools and subsystems.

---

### Feature 1: Real-Time Hardware Telemetry
* **Visual Presentation**: CPU, Memory, and Disk capacity meters with 60-second rolling historical SVG sparklines.
* **Underlying Technology**: Node.js `os` module, `fs.statfsSync('C:\\')`.
* **How It Works**:
  1. **CPU Usage**: Calculates exact CPU delta between two time samples by summing `user`, `nice`, `sys`, `irq`, and `idle` tick counts across all logical CPU cores via `os.cpus()`. Usage percentage = `(1 - idleDelta / totalDelta) * 100`.
  2. **Memory Tracking**: Reads exact physical RAM using `os.totalmem()` and `os.freemem()`. Calculates `usedBytes = totalmem - freemem` and formats to GB with two decimal places.
  3. **Storage Health**: Calls `fs.statfsSync('C:\\')` to retrieve disk block size, total blocks, and available blocks. Computes exact GB used, total GB, and percentage fill.
  4. Telemetry is polled every 2,000ms and broadcast via `system:stats-updated`.

---

### Feature 2: Screen Time & App Usage Tracker
* **Visual Presentation**: Daily total screen time ring, 7-day historical bar chart, categorized breakdown (VS Code, Browsers, Communication, System), and granular per-process list.
* **Underlying Technology**: Win32 native calls (`GetForegroundWindow`, `GetWindowTextW`, `GetWindowThreadProcessId`) executed via compiled Node native addon or PowerShell/C# inline fallback.
* **How It Works**:
  1. A background polling loop checks the active foreground window every 1,000ms.
  2. Extracts the executable name (e.g. `Code.exe`, `chrome.exe`, `slack.exe`) and active window title.
  3. Validates user activity using `electron.powerMonitor.getSystemIdleTime()`. If idle time exceeds 180 seconds, tracking pauses to prevent inflating stats when away from the PC.
  4. Categorizes the executable into one of 5 buckets:
     - `Development`: VS Code, Visual Studio, Windows Terminal, JetBrains, Sublime, Git.
     - `Browsing & Research`: Chrome, Edge, Firefox, Brave, Arc, Opera.
     - `Communication`: Slack, Teams, Discord, Outlook, Telegram, WhatsApp.
     - `Productivity & System`: Explorer, MeNotch, Word, Excel, Notion, Obsidian.
     - `Other / Entertainment`: Games, Media players, Uncategorized.
  5. Aggregates daily seconds into `%APPDATA%\MeNotch\screentime.json`. Automatically computes rolling 7-day daily totals and daily averages.

---

### Feature 3: Media Player & Synced Lyrics Engine
* **Visual Presentation**: Album artwork thumbnail, 2-line clamped title, artist, live interactive seek bar with position / duration stamps, play/pause and skip controls, volume control, and synchronized line-by-line scrolling lyrics.
* **Underlying Technology**: Windows Runtime (WinRT) `GlobalSystemMediaTransportControlsSessionManager` (GSMTC) via PowerShell background daemon, open-access LRCLIB / NetEase APIs, Canvas image color extraction.
* **How It Works**:
  1. Actively connects to running media sessions across the entire operating system (Spotify, Chrome, Edge, YouTube, Apple Music, VLC, Windows Media Player).
  2. Intelligently selects the active playing session or the last paused session without losing session state when playback pauses.
  3. Reads track title, artist name, album name, timeline position, duration, and thumbnail stream.
  4. Bidirectional Controls:
     - **Play / Pause / Toggle**: Invokes WinRT `TryPlayAsync()` / `TryPauseAsync()` / `TryTogglePlayPauseAsync()` with automatic virtual hardware media key fallback (`keybd_event(0xB3)`).
     - **Track Skipping**: Calls `TrySkipNextAsync()` and `TrySkipPreviousAsync()`.
     - **Timeline Seeking**: Dispatches `seek <ms>` commands mapped to `TryChangePlaybackPositionAsync()` for instant, seamless scrub seeking across audio and web video players.
     - **Volume & Mute**: Integrated core Windows audio endpoint control.
  5. Samples album art pixels to compute dominant colors for SVG Ambient Edge Lighting.
  6. **Zero-API-Key Lyrics**: Resolves timestamped LRC lines via `https://lrclib.net/api/get` andNetEase fallbacks, synchronized to the sub-second playback timeline.

---

### Feature 4: Clipboard Manager & Privacy Shield
* **Visual Presentation**: Multi-entry clipboard history list with search bar, text preview, one-click copy back to clipboard, favorite pinning (`⭐`), and entry deletion.
* **Underlying Technology**: `electron.clipboard` polling with SHA-256 deduplication and regex privacy rules.
* **How It Works**:
  1. The main process polls the Windows clipboard every 800ms.
  2. If new text is detected, it computes a hash to avoid duplicate consecutive entries.
  3. **Privacy Exclusion Filter**: Compares the active foreground application window at copy time. If copied from password managers (`Bitwarden`, `1Password`, `KeePass`, `LastPass`) or if matching high-entropy token/password patterns, the item is immediately discarded and never written to disk.
  4. Safe history entries are appended to `%APPDATA%\MeNotch\clipboard.json` (maximum 100 entries, FIFO). Pinned entries are flagged with `isPinned: true` and persist indefinitely until manually removed.

---

### Feature 5: Local P2P Phone Drop
* **Visual Presentation**: Dedicated Phone Drop tab with a dynamic QR code, local Wi-Fi connection instructions, and real-time incoming file transfer progress.
* **Underlying Technology**: Node.js `http` module, `os.networkInterfaces()`, multipart streaming parser, QR code Canvas generator.
* **How It Works**:
  1. The main process launches a lightweight HTTP server on port `49200`.
  2. Queries `os.networkInterfaces()` to find the active Wi-Fi IPv4 address (e.g. `192.168.1.16`).
  3. Renders a QR code encoding `http://<local-ip>:49200/`.
  4. When the user scans the QR code with an iPhone or Android phone on the same Wi-Fi network, the mobile browser loads a clean, dark-mode file upload page served directly by MeNotch.
  5. The mobile user selects photos, videos, or documents. The phone streams binary chunks directly over the LAN router to MeNotch.
  6. MeNotch pipes the upload stream directly into `%APPDATA%\MeNotch\shelf\`, plays a pleasant chime, and automatically inserts the received file into the Desktop File Shelf.
  7. **100% Private**: Data moves strictly through the local LAN router switch. Zero packets are routed to external cloud servers.

---

### Feature 6: Desktop File Shelf
* **Visual Presentation**: Staging dock showing thumbnail cards for files, file size, extension badge, quick reveal in Windows Explorer, and drag-out handles.
* **Underlying Technology**: HTML5 Drag and Drop API, Electron `startDrag`, Node.js `fs` file watcher.
* **How It Works**:
  1. Users can drag files from anywhere on their desktop or Windows Explorer directly into the notch file shelf.
  2. Files can also arrive automatically via Phone Drop or screenshots.
  3. Stored in `%APPDATA%\MeNotch\shelf\`.
  4. Implements Electron's native `startDrag` protocol: users can grab any file card from the notch and drag it directly into an email draft, Discord channel, Photoshop canvas, or VS Code editor.

---

### Feature 7: Offline File & Image Converter
* **Visual Presentation**: Drop-zone supporting PNG, JPEG, WEBP conversions, target format picker, quality slider, and one-click convert/download.
* **Underlying Technology**: Native HTML5 Canvas / offscreen ImageBitmap pipeline executed on local CPU.
* **How It Works**:
  1. File is loaded locally into memory as a Blob/ArrayBuffer.
  2. Decoded onto an offscreen canvas context.
  3. Re-encoded into the destination MIME type (`image/png`, `image/jpeg`, `image/webp`) with user-specified compression quality.
  4. Saved back to the user's Downloads or Shelf folder. 100% offline, zero server uploads, infinite file privacy.

---

### Feature 8: Focus Guard (Mindful Distraction Interceptor)
* **Visual Presentation**: Calming, full-screen Zen interruption screen ("Take one mindful breath before opening") with animated breathing circle and cancel/proceed options.
* **Underlying Technology**: Active window polling hook, custom blacklist matching.
* **How It Works**:
  1. User specifies distracted domains or apps in Settings (e.g. `reddit.com`, `x.com`, `twitter.com`, `youtube.com`, `netflix.com`).
  2. Background window watcher matches active window titles.
  3. When a blacklisted app or browser tab is brought to the foreground, MeNotch summons the Mindful Guard overlay.
  4. Displays a 5-second guided breathing cycle (inhale 4s, hold 4s, exhale 4s).
  5. Breaks compulsive dopamine-seeking autopilot browsing habits without requiring aggressive, un-bypassable firewall blockers.

---

### Feature 9: Focus Pomodoro Timer & Digital Stopwatch
* **Visual Presentation**: Circular progress ring, timer mode selector (25m Focus, 15m Break, 50m Deep Work), active resting pill status mirroring, and millisecond stopwatch with lap splits.
* **Underlying Technology**: Drift-free high-resolution `performance.now()` interval timer, Web Audio API chime synthesis.
* **How It Works**:
  1. Calculates countdown using timestamp target deltas (`targetTime - Date.now()`) to prevent timer drift caused by Chromium background tab throttling.
  2. When the notch collapses, the remaining time is mirrored directly into the top resting pill (`"24:18"`), providing glanceable progress without opening the expanded island.
  3. Upon timer completion, synthesizes an acoustic two-tone bell chime using the browser's native `AudioContext` oscillator, eliminating external audio asset loading.

---

### Feature 10: Notes & Interactive Checklists
* **Visual Presentation**: Dual-mode scratchpad with freeform Markdown text editor and interactive task checklist with strike-through toggles.
* **Underlying Technology**: Local JSON persistence with 300ms debounced auto-save.
* **How It Works**:
  1. Stores notes and tasks in `%APPDATA%\MeNotch\notes.json`.
  2. Every keystroke triggers a debounced write cycle.
  3. Checkboxes update completion states in-place.
  4. Features 1-click "Clear Completed" and "Copy All" actions.

---

### Feature 11: World Clock & Remote Team Matrix
* **Visual Presentation**: Multi-clock grid showing local times, UTC offsets, day indicators (+1d / -1d), and color-coded business hour badges.
* **Underlying Technology**: ECMAScript `Intl.DateTimeFormat` API with IANA timezone database.
* **How It Works**:
  1. Formats current UTC epoch across user-selected IANA timezones (e.g. `America/New_York`, `Europe/London`, `Asia/Tokyo`, `Asia/Kolkata`).
  2. Determines whether the remote city is currently within business hours (09:00 - 18:00 local time) and displays green/amber/gray indicators.
  3. Automatically accounts for daylight saving time (DST) shifts without hardcoded offsets.

---

### Feature 12: Live Weather Engine (Open-Meteo)
* **Visual Presentation**: Current temperature, feels-like, condition icon, humidity %, wind speed (km/h), UV index, next 8-hour timeline, and 5-day forecast.
* **Underlying Technology**: Open-Meteo free API (`https://api.open-meteo.com/v1/forecast`), WMO weather code mapping table.
* **How It Works**:
  1. Automatically detects city coordinates via IP-API fallback or respects user-configured city in Settings.
  2. Queries hourly and daily forecast parameters (`temperature_2m`, `relative_humidity_2m`, `apparent_temperature`, `weather_code`, `wind_speed_10m`, `uv_index`).
  3. Maps standard WMO weather codes (0: Clear sky, 1-3: Partly cloudy, 51-65: Rain, 71-77: Snow, 95: Thunderstorm) to native SVG animated weather glyphs.
  4. Results are cached locally in memory for 15 minutes to prevent redundant network queries.
  5. **Zero API Keys**: Uses the public Open-Meteo open-source infrastructure.

---

### Feature 13: Currency & Unit Converter
* **Visual Presentation**: Dual-input real-time conversion panel supporting 9 major world currencies and metric/imperial units.
* **Underlying Technology**: Open Exchange Rates open JSON endpoint, offline mathematical conversion matrices.
* **How It Works**:
  1. **Currency**: Fetches exchange rates relative to USD (`https://open.er-api.com/v6/latest/USD`) and computes cross-rates for USD, EUR, GBP, INR, JPY, CAD, AUD, CHF, and CNY. Caches rates for 24 hours.
  2. **Units (100% Offline)**:
     - Length: Meters, Kilometers, Centimeters, Millimeters, Miles, Yards, Feet, Inches.
     - Mass: Kilograms, Grams, Milligrams, Pounds, Ounces, Metric Tons.
     - Temperature: Celsius, Fahrenheit, Kelvin via exact conversion formulas (`(°C * 9/5) + 32 = °F`).

---

### Feature 14: Quick Links & Search Router
* **Visual Presentation**: Grid of curated web shortcuts (GitHub, StackOverflow, Claude, Reddit, YouTube, ChatGPT) + instant web search bar with provider dropdown.
* **Underlying Technology**: Electron `shell.openExternal`.
* **How It Works**:
  1. Typing a query and pressing Enter dispatches the search URL directly to the user's default Windows web browser via `shell.openExternal()`.
  2. Supports Google, DuckDuckGo, Bing, GitHub Code Search, YouTube, and StackOverflow search prefixes.
  3. Allows adding custom user-defined bookmark tiles stored in `settings.json`.

---

### Feature 15: Calendar & Agenda Manager
* **Visual Presentation**: Clean month calendar view, day selector, upcoming agenda events list, and event creation modal.
* **Underlying Technology**: Local ISO date arithmetic, `%APPDATA%\MeNotch\calendar.json`.
* **How It Works**:
  1. Allows scheduling tasks, meetings, and deadlines with titles, dates, times, and priority tags.
  2. High-priority events due within the next 60 minutes display a notification badge on the notch.
  3. All data remains 100% on the local drive.

---

### Feature 16: Ambient Edge Light
* **Visual Presentation**: Specular perimeter glow tracing the bottom curved contour of the notch with smooth flowing light effects.
* **Underlying Technology**: GPU-accelerated SVG linear gradients and CSS `filter: drop-shadow()`.
* **How It Works**:
  1. **4 Animation Shaders**:
     - *Traveling Runner*: An energetic beam of concentrated light traverses back and forth across the notch contour.
     - *Solid Halo*: A tranquil, steady radiant aura.
     - *Pulse Wave*: A rhythmic breathing pulsation synchronized with the user's resting state.
     - *Rainbow Chromatic*: Continuous full-spectrum color cycling.
  2. **Music Reactive Mode**: When media is playing, the ambient light extracts color palettes from active album art, harmonizing the desktop atmosphere with the currently playing track.

---

### Feature 17: Interactive Companion & Multi-Colour Eye System
* **Visual Presentation**: Expressive companion character embedded in the resting notch and expandable into 3 presentation modes, accompanied by a detachable desktop mascot buddy.
* **Underlying Technology**: HTML5 Canvas, SVG vector rendering, dynamic trigonometric gaze vector interpolation, CSS keyframe state machine.
* **How It Works**:
  1. **3 Presentation Modes**:
     - **Robot Companion**: Expressive cybernetic character with 5 interactive poses (Wave 👋, Workout ⚡, Sleep 🌙, Idle ✨, Study 📖).
     - **Status Visor**: Sleek hardware status visor with live terminal sync indicators and cursor gaze tracking.
     - **Geometric Cat**: Minimalist geometric desktop companion.
  2. **Real-Time Mouse Gaze Tracking**: An event listener monitors global cursor coordinates $(X_m, Y_m)$ relative to the notch's screen center $(X_c, Y_c)$. Computes pupil displacement vectors using bounded trigonometric tangents:
     $$\Delta X = \max(-4, \min(4, \frac{X_m - X_c}{30})), \quad \Delta Y = \max(-2, \min(2, \frac{Y_m - Y_c}{30}))$$
     The eyes smoothly follow the cursor across multiple monitors without DWM latency.
  3. **Eye Aesthetics**: 9 pre-calibrated neon themes (Cyan, Emerald, Violet, Rose, Amber, Arctic, Solar, Ruby, Ghost) + full custom HEX color picker, glow intensity slider, and contrast controls.
  4. **Detachable Desktop Buddy**: Clicking "Summon Desktop Mascot" in Settings spawns a separate, transparent, floating companion window (`src/renderer/buddy.html`) that accompanies the user across all desktop applications.

---

### Feature 18: Terminal AI Coding Monitor & Approval Hub
* **Visual Presentation**: Notch alert banner popping down when a terminal coding agent requests approval, displaying the exact command, danger level, and 1-click **[Allow]** / **[Deny]** buttons.
* **Underlying Technology**: Local loopback HTTP daemon listening on `http://127.0.0.1:47823`.
* **How It Works**:
  1. Terminal coding agents (such as Claude Code, OpenAI Codex, Antigravity CLI, or custom shell scripts) send a POST request to `http://127.0.0.1:47823/approval` containing:
     ```json
     {
       "id": "req-1234",
       "command": "git push --force origin main",
       "risk": "high",
       "cwd": "C:\\projects\\app"
     }
     ```
  2. MeNotch immediately flashes an alert state on the resting notch pill and expands the approval HUD.
  3. The user reviews the command and clicks **Allow** or **Deny**.
  4. The HTTP daemon responds back to the waiting terminal process with `{ "decision": "approved" }` or `{ "decision": "rejected" }`.
  5. Developers can run autonomous AI agents in their terminal with full confidence that destructive commands will not execute without visual confirmation.

### 4.10 Native Windows Audio Output Switcher (CoreAudio COM)
* **Goal**: Provide an instant, one-click toggle between active playback devices (e.g., Headphones vs. Built-in Speakers) directly inside the Now Playing media card.
* **Architecture**:
  - Direct Win32 CoreAudio interop via `IMMDeviceEnumerator` (`{A95664D2-9614-4F35-A746-DE8DB63617E6}`) and Windows 10/11 `IPolicyConfig` (`{f8679f50-850a-41cf-9c72-430f290290c8}`).
  - Resolves active endpoints without third-party utilities or audio interruption.
  - Queries `HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\MMDevices\Audio\Render\{GUID}\Properties` for human-friendly device descriptions and friendly names.
  - Dynamic SVG icon rendering switching automatically between Headphones and Speaker icons.

### 4.11 Spotlight Command Palette & Unified Search (`SearchBox`)
* **Goal**: Instant keyboard-driven navigation (`Ctrl+K` or `Ctrl+Space`), app launching, math evaluation, and web routing modeled after NotchPixel's SkiaSharp `SearchBox` system.
* **Architecture**:
  - Interactive overlay (`#notchSpotlightModal`) with frosted backdrop and Geist typography.
  - **Omni-Search Sources**:
    - **System Apps**: Launches Windows utilities (`calc:`, `notepad.exe`, `explorer.exe`, `wt.exe`, `taskmgr.exe`, `ms-settings:`).
    - **Tab Navigation**: Direct jump to all 10 dashboard views.
    - **Quick Actions**: Audio switching, mute/unmute, play/pause, edge light theme cycling, focus sessions.
    - **Live Math Evaluation**: Instant client-side computation for arithmetic and scientific expressions (`sqrt`, trigonometric, powers).
    - **Clipboard Matching**: Deep queries through local clipboard history snippets.
    - **Web Search**: One-click Google, GitHub, and YouTube search dispatch.

---

## 5. Local Storage & File System Schema

All user data, logs, and configurations reside strictly in `%APPDATA%\MeNotch\`:

```
%APPDATA%\MeNotch\
├── settings.json          # Master configuration: notch geometry, eye color, theme, hotkeys
├── screentime.json        # Process-level usage logs and 7-day aggregated historical seconds
├── clipboard.json         # Filtered clipboard history and pinned favorites
├── notes.json             # Markdown scratchpad and checklist task states
├── calendar.json          # Local agenda events and reminders
└── shelf\                 # Files dropped via drag-and-drop or received via Phone Drop
    ├── IMG_20261102.jpg
    └── Document.pdf
```

### Auto-Migration from Legacy Versions
If the user previously ran NotchX, `src/main.js` automatically detects `%APPDATA%\NotchX\` on startup, migrates all files seamlessly to `%APPDATA%\MeNotch\`, and preserves all existing settings, notes, and clipboard history.

---

## 6. IPC Interface & Bridge Map

All communication between Renderer and Main processes flows through `src/preload.js` via the `window.notch` bridge:

| IPC Channel | Direction | Exposed Bridge Method | Purpose |
| :--- | :--- | :--- | :--- |
| `notch:expand` | Renderer $\rightarrow$ Main | `window.notch.expand()` | Expands notch window to dashboard bounds |
| `notch:collapse` | Renderer $\rightarrow$ Main | `window.notch.collapse()` | Collapses notch window to resting pill |
| `notch:set-mode` | Renderer $\rightarrow$ Main | `window.notch.setNotchMode(mode, opts)` | Switches live activity pill mode |
| `system:get` | Renderer $\rightarrow$ Main (Invoke) | `window.notch.getSystemMetrics()` | Retrieves real CPU, RAM, and Disk metrics |
| `media:toggle` | Renderer $\rightarrow$ Main (Invoke) | `window.notch.mediaToggle()` | Toggles active Windows media playback |
| `media:next` | Renderer $\rightarrow$ Main (Invoke) | `window.notch.mediaNext()` | Skips to next track/video |
| `media:previous` | Renderer $\rightarrow$ Main (Invoke) | `window.notch.mediaPrevious()` | Returns to previous track |
| `media:seek` | Renderer $\rightarrow$ Main (Invoke) | `window.notch.mediaSeek(ms)` | Changes playback position on active session |
| `media:volume` | Renderer $\rightarrow$ Main (Invoke) | `window.notch.mediaSetVolume(vol)` | Adjusts system endpoint volume (0-100) |
| `timer:focus-start` | Renderer $\rightarrow$ Main (Invoke) | `window.notch.startFocus(mins)` | Starts Pomodoro focus timer session |
| `timer:focus-pause` | Renderer $\rightarrow$ Main (Invoke) | `window.notch.pauseFocus()` | Pauses active Pomodoro focus timer |
| `notes:get` | Renderer $\rightarrow$ Main (Invoke) | `window.notch.getNotes()` | Retrieves saved notes and checklist |
| `notes:save` | Renderer $\rightarrow$ Main (Invoke) | `window.notch.saveNoteContent(txt)` | Persists updated note content to disk |
| `clipboard:get` | Renderer $\rightarrow$ Main (Invoke) | `window.notch.getClipboardHistory()` | Retrieves safe local clipboard history |
| `clipboard:copy` | Renderer $\rightarrow$ Main (Invoke) | `window.notch.copyClipboardItem(id)` | Copies snippet by ID back to clipboard |
| `weather:get` | Renderer $\rightarrow$ Main (Invoke) | `window.notch.getWeather(query)` | Fetches live Open-Meteo forecast |
| `screentime:get` | Renderer $\rightarrow$ Main (Invoke) | `window.notch.getScreenTime()` | Retrieves real 7-day process usage |
| `audio:get-devices` | Renderer $\rightarrow$ Main (Invoke) | `window.notch.getAudioDevices()` | Enumerates active CoreAudio playback endpoints |
| `audio:set-device` | Renderer $\rightarrow$ Main (Invoke) | `window.notch.setAudioDevice(id)` | Sets default Windows audio playback endpoint |
| `system:launch-app` | Renderer $\rightarrow$ Main (Invoke) | `window.notch.launchApp(target)` | Launches Windows app, protocol, or system tool |
| `pet:trigger-pose` | Renderer $\rightarrow$ Main | `window.notch.triggerPetPose(pose)` | Dispatches companion animation |

---

## 7. Packaging & Distribution

MeNotch utilizes a high-performance two-stage distribution pipeline:
- **Runtime Staging (`scripts/package-app.js`)**:
  - Packages and brands the standalone Electron distribution at `dist/win-unpacked/MeNotch.exe`.
  - Stamps official product metadata, branding, and high-resolution icons into the executable.
- **Inno Setup Standalone Installer (`scripts/build-installer.js`, `scripts/installer.iss`)**:
  - Compiles the production Windows installer (`dist/installer/MeNotch-Setup.exe`).
  - Supports clean silent upgrades, desktop shortcuts, start menu registration, and automatic startup.
- **Target OS**: Windows 10 (Build 19041+) and Windows 11 (64-bit x64).
- **Zero Dependencies**: Bundles all runtime requirements in a self-contained ~89MB standalone package.

