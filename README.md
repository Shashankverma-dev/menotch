# MeNotch — The Complete 18-Tool Windows Dynamic Island, Vayli Pet & TwoCode Suite

**MeNotch** delivers the complete collection of eighteen everyday productivity tools from **Vayli** (`https://vayli.in/features/`) synthesized with the terminal AI coding monitor and companion of **TwoCode** (`https://twocode.nl/`), engineered with genuine **Apple Dynamic Island liquid spring physics**.

---

## 🌟 The 18 Tools Collection (Organized in 5 Categories)

### 1. 🏠 Everyday Tools
- 📋 **Clipboard History**: Searchable text, links, and code with **⭐ Pinning** and automatic password manager privacy exclusion (Bitwarden, 1Password, KeePass).
- 📝 **Notes & Checklists**: Write it down before it's gone. Autosaves as you type into local storage. Interactive checkable to-do items.
- 🔗 **Everyday Quick Links & Search**: Pinned rows for GitHub, YouTube, StackOverflow, Claude, Reddit. Search Google, YouTube, GitHub, and StackOverflow directly from the notch.
- 🌦️ **Live Weather (Open-Meteo)**: Real-time temperature, condition icon, city, UV index, wind speed, high/low, and °C/°F toggle with zero API keys required.
- 🔄 **Units & Currency Converter**: Instant conversion between USD, INR, EUR, GBP, JPY, feet, cm, kg, lbs, and temperature with recent conversion history.

### 2. 📁 Files Tools
- 📲 **Vayli Phone Drop**: Phone and PC in one scan. Scan the on-screen QR code with your iPhone or Android to stream photos and files directly over private local Wi-Fi (no cloud accounts or cables).
- 🗄️ **File Shelf**: Drop files or images on the notch to park them temporarily across applications; drag them back out into emails or folders when ready.
- 🖼️ **File Preview & Actions**: Image thumbnails, quick-open, and "Show in Folder".

### 3. ⏱️ Time & Focus Tools
- ⏱️ **Focus Pomodoro**: 25m Focus, 15m Short, and 50m Deep intervals.
- ⏳ **Time Left in Notch**: Live countdown timer mirrored into the resting collapsed pill.
- ⏱️ **Digital Stopwatch**: High-precision millisecond stopwatch.
- ☕ **Breaks & Water Reminders**: Soft companion speech bubbles reminding you to hydrate and stretch.

### 4. 💻 Desktop & Home Suite
- 🏠 **Home Panel (The Vayli Signature Screen)**: One glance view combining live Open-Meteo Weather, real-time CPU & RAM with live animated sparklines, Focus timer, and last-copied snippet.
- 📊 **System Monitor**: Real CPU %, Memory GB used/total, system uptime, and 60-second historical canvas sparklines.
- 💬 **Notch HUD Message**: "Put a note on your notch". Set text like *"On a call"*, *"Back in 10"*, or *"Streaming"* that displays directly in the collapsed pill across the top of your screen.

### 5. 🤖 Specialist & AI Coding (TwoCode Core)
- 🤖 **Terminal AI Coding Monitor (`127.0.0.1:47823`)**: Hooks into Claude Code, OpenAI Codex, and Antigravity terminals.
- ⚠️ **1-Click Permission Approval Banner**: Intercepts high-risk commands and drops an Allow / Deny approval banner right in the notch.
- 🐾 **Vayli Desktop Pet & TwoCode Robo Companion**:
  - 🐱 **Vayli Cat ("Mochi")**: Animated twitching ears, paws on the notch ledge, swishing tail, floating hearts (`❤️`), and purrs.
  - 🤖 **TwoCode Robo ("Robo")**: Pearlescent capsule with an **AI Status Antenna Bulb** (Orange = Coding, Red = Alert, Green = Done, Cyan = Ready).
  - **Dynamic Eye-Tracking**: Eyes calculate real-time angle and track your mouse cursor across the screen.
  - **Interactions**: Pet Head, Feed Snacks (🐟 Fish / ⚡ Battery), and Laser Pointer Toy.

---

## 🍏 Apple-Grade Smooth Island Architecture

- **Fixed Zero-Jitter Canvas (`880 × 440 px`)**: Eliminates Windows DWM redraw stutter by keeping the native transparent window at a fixed size at the screen top (`y=0`).
- **Apple Spring Easing (`cubic-bezier(0.16, 1, 0.3, 1)`)**: The notch smoothly morphs between a resting 310px pill and an 850px island with squircle corner radius transitions (`22px` to `36px`).
- **True Mouse Pass-Through**: When collapsed, clicks outside the 310px pill pass through directly to your desktop or apps (`setIgnoreMouseEvents(true, { forward: true })`). Moving your cursor onto the pill or pet activates mouse interactions.
- **iOS Segmented Sliding Navigation**: Includes a fluid pill slider (`.nav-slider`) that physically glides under the active tab with spring easing.
- **Synthesized Apple Micro-Audio**: Zero external audio downloads needed. Mechanical haptic clicks, soothing purrs, and crunchy treats are synthesized on-demand via the Web Audio API.

---

## 🚀 Quick Launch

- **Start**: Double-click `start-notch.bat` or run:
  ```cmd
  start-notch.bat
  ```
- **Stop**: Double-click `stop-notch.bat`.
- **Toggle**: Press `Ctrl + Alt + Space`, click the pill, or click the pet.

---

## 🛠️ Build from a Fresh Clone (Windows x64)

### Prerequisites
- **Node.js 20+** and `npm`
- **Rust stable MSVC toolchain** (`x86_64-pc-windows-msvc`) via [rustup.rs](https://rustup.rs/)
- **Microsoft C++ Build Tools** (*Desktop development with C++* workload) and **Windows 10/11 SDK**

### Setup, Build & Package
```powershell
git clone https://github.com/Shashankverma-dev/menotch.git
cd menotch

# 1. Install pinned Node dependencies
npm ci

# 2. Fetch & SHA-256 verify Electron 45.8.2 (electron-runtime.json),
#    compile native/menotch-core (--release --locked), and build glass/shell bundles
npm run build

# 3. Package branded dist/win-unpacked/MeNotch.exe (icon & version metadata via rcedit)
npm run package
```

### Individual Scripts
| Command | Purpose |
|---|---|
| `npm run runtime:ensure` | Downloads (or reuses cached `.electron-cache/`), verifies SHA-256, and extracts Electron `45.8.2` into `runtime/` |
| `npm run build:rust` | Checks Rust MSVC + Windows SDK, compiles `native/menotch-core` (`--release --locked`), copies verified binary to `src/modules/menotch-core.exe` |
| `npm run build:glass` | Bundles `src/renderer/bundles/glass-runtime.js`, `glass-host.css`, and `taskbar-shell.html` |
| `npm run build` | Runs `runtime:ensure`, `build:rust`, and `build:glass` (skips up-to-date outputs) |
| `npm run package` | Runs `build`, then stages branded `dist/win-unpacked/MeNotch.exe` with SHA-256 parity check |

Force a clean rebuild of Electron or Rust with:
```powershell
node scripts/ensure-electron.js --force
node scripts/build-rust.js --force
```

### Troubleshooting
- **Rust / Windows SDK not found**: Install Visual Studio Build Tools with *Desktop development with C++* and a Windows 10/11 SDK, then confirm `rustc -vV` shows `host: x86_64-pc-windows-msvc`.
- **Electron checksum mismatch**: Delete `.electron-cache/electron-v45.8.2-win32-x64.zip` and re-run `npm run runtime:ensure`.
- **Cached directories (gitignored)**: `.electron-cache/`, `runtime/`, `dist/`, `node_modules/`, and `native/*/target/` are all generated locally and excluded from Git.
