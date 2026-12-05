# MeNotch — Landing Page Copy & Content Specification
> **Document Purpose**: Master content, section-by-section marketing copy, feature matrices, and technical proof points to build and maintain the official marketing landing page for **MeNotch**.

---

## 🧭 Navigation Bar
- **Logo**: `MeNotch` (with signature pill icon)
- **Nav Links**:
  - Features
  - 18 Built-in Tools
  - How It Works
  - Privacy First
  - Architecture
  - FAQ
- **CTA Button**: `Download for Windows` (Free · Open Source)

---

## ⚡ Hero Section

### Tagline Badge
`✨ The Precision Dynamic Island & Productivity Suite for Windows 10 & 11`

### Main Headline (H1)
# The Dynamic Island Windows Always Deserved.

### Sub-headline
> Experience Apple-grade liquid spring physics synthesized with **18 everyday productivity tools**, native hardware telemetry, a local AI coding monitor, and an interactive desktop companion — running **100% on real system data** with **zero cloud relays** and **zero API keys**.

### Primary Call to Actions (CTAs)
- `[⬇️ Download Free for Windows (v1.1.60)]` *(Compatible with Windows 10 & Windows 11)*
- `[▶️ Watch 60s Tour]` or `[⭐ Star on GitHub]`

### Trust & Credibility Badges
- **100% Free & Open-Access**: No subscriptions, no paywalls, no trial expirations.
- **Zero API Keys Required**: Weather, currency, and lyrics run out-of-the-box without accounts.
- **Offline & Private**: Zero cloud telemetry. All clipboard data and files remain strictly on your PC.
- **Native Performance**: Engineered with Win32 APIs, consuming `< 0.5%` idle CPU.

---

## 📊 By The Numbers (Value Stats Bar)

| Metric | Proof Point |
| :--- | :--- |
| **18** | Everyday productivity tools unified into a single resting notch |
| **0** | API keys, sign-ins, or cloud accounts needed |
| **100%** | Real system and hardware telemetry — Zero mock or synthetic data |
| **60 FPS** | Mathematical liquid spring physics with precision concave shoulders |
| **< 0.5%** | Background idle CPU footprint on modern Windows PCs |
| **P2P** | Direct phone-to-PC local Wi-Fi transfer without third-party servers |

---

## 💎 Signature Features Showcase

### 1. The Dynamic Island Notch (Resting & Expanded Modes)
- **Liquid Spring Physics**: Features authentic mathematical curvature with smooth concave shoulders and specular 1px border contours that seamlessly dock to the top edge of your monitor.
- **Interactive Resting Pill**:
  - **Live Clock & Real Battery**: View the exact system time and real hardware battery percentage with live green charging lightning bolts.
  - **Gaze-Tracking Eyes**: Companion eyes that dynamically track your mouse cursor across multi-monitor setups at 60 FPS without DWM compositor latency.
  - **Live Notch HUD**: "Put a note on your notch" — display custom status tags like *"On a call"*, *"Streaming"*, or active Pomodoro countdowns directly in the resting pill.
- **Configurable Form Factor**: Switch between **Line**, **Notch**, and **Floating Island** styles, with custom widths (**Wide 260px**, **Standard 228px**, **Compact 220px**) and alignment controls.

---

### 2. The 18 Unified Productivity Tools

#### 🏠 Category A: Everyday Productivity
1. **📋 Clipboard Manager & Privacy Guard**:
   - Instant search across text, links, and code snippets.
   - **⭐ Pinning & Favorites**: Keep frequently used templates and code snippets permanently at hand.
   - **Privacy Exclusion Filter**: Automatically ignores and discards sensitive passwords copied from Bitwarden, 1Password, and KeePass.
2. **📝 Notes & Interactive Checklists**:
   - Write thoughts down before they fade. Autosaves in real time as you type into local JSON storage.
   - Interactive checkbox tasks with completion toggles and quick note creation.
3. **🔗 Quick Links & Web Search Router**:
   - One-click pinned shortcuts for GitHub, YouTube, StackOverflow, Claude, Reddit, and custom bookmarks.
   - Direct web search bar dispatching queries to Google, GitHub, YouTube, or Stack Overflow in your default browser.
4. **🌦️ Live Weather (Open-Meteo)**:
   - Instant live weather for your city: current temperature, feels-like, humidity %, wind speed (km/h), UV index, condition icons, next 8-hour timeline, and 5-day forecast.
   - **Zero API keys or registration required**; gracefully displays offline indicators if disconnected.
5. **🔄 Currency & Unit Converter**:
   - Real-time exchange rate calculations across USD, INR, EUR, GBP, JPY, CAD, AUD, CHF, and CNY.
   - 100% offline conversions for Length (meters, km, feet, inches, miles), Weight (kg, grams, pounds, ounces), and Temperature (°C, °F, Kelvin).

#### 📁 Category B: Files & Direct P2P Transfer
6. **📲 Phone Drop (Local P2P Transfer)**:
   - Connect your phone and PC with a single QR code scan.
   - Stream photos, videos, and documents directly over your private local Wi-Fi router.
   - **Zero cloud relays, zero accounts, zero cables**. Files land directly on your desktop shelf.
7. **🗄️ Desktop File Shelf**:
   - A convenient staging desk parked right under your notch. Drop files, screenshots, or documents onto the shelf to hold them temporarily across workspaces.
   - Drag items back out directly into emails, chat apps, or project directories when ready.
8. **🖼️ Offline File & Image Converter**:
   - Convert image formats between PNG, JPEG, and WEBP entirely on your local CPU.
   - Zero uploads to remote conversion servers; completely private and instantaneous.

#### ⏱️ Category C: Time & Deep Work Focus
9. **⏱️ Focus Pomodoro Timer**:
   - Pre-configured 25m Focus, 15m Short Break, and 50m Deep Work intervals with gentle audio chimes.
   - Live time-left mirrored directly into the collapsed top notch pill so you never lose focus.
10. **⏲️ Digital Stopwatch**:
    - High-resolution millisecond precision stopwatch with lap controls for tracking granular task duration.
11. **🛡️ Focus Guard (Mindful Distraction Interceptor)**:
    - Automatically monitors active window titles against your custom blacklist (e.g., YouTube, Reddit, Twitter, Netflix).
    - Drops a peaceful, full-screen mindful breathing pause ("Take one breath first") before allowing access.
12. **🌐 World Clock & Remote Team Tracker**:
    - Real-time global clocks powered by ECMAScript `Intl` and system hardware clock.
    - View local time, day difference (+/- hours), and working hours status across global timezones (UTC, EST, PST, GMT, CET, IST, JST).
13. **📅 Calendar & Agenda Manager**:
    - Clean schedule planner for meetings, deadlines, and reminders stored 100% locally on your machine.

#### 📊 Category D: System Telemetry & Media
14. **📊 Real-Time System Hardware Telemetry**:
    - **CPU Utilization**: Real usage percentage calculated from hardware user/system CPU time deltas via `os.cpus()`.
    - **Memory Tracking**: Real GB used vs. total installed RAM via `os.totalmem()` / `os.freemem()`.
    - **Storage Health**: Real disk capacity, used space, and free space on `C:\` drive via `fs.statfsSync('C:\\')`.
    - 60-second live historical rolling sparklines.
15. **🎵 Windows Media & Synced Lyrics (WinRT SMTC)**:
    - Automatically captures what is playing anywhere on your PC (Spotify, YouTube in Chrome/Edge, Apple Music, VLC).
    - Displays track title, artist, album art, duration, and volume controls.
    - Synchronizes live, line-by-line synced lyrics from the open community database (LRCLIB & NetEase) with zero Spotify developer accounts needed.
16. **🌈 Ambient Edge Light**:
    - GPU-accelerated SVG contour light featuring Traveling Runner, Solid Halo, Pulse Wave, and Rainbow Chromatic modes.
    - Dynamic music-reactive mode extracting live color palettes from currently playing album art.

#### 🤖 Category E: Interactive Companion & Developer Suite
17. **🐾 Dynamic Companion & Multi-Colour Eye System**:
    - **3 Presentation Modes**:
      - **Robot Companion**: Interactive animated character with dynamic poses (Wave 👋, Workout ⚡, Sleep 🌙, Idle ✨, Study 📖).
      - **Status Visor**: Sleek cybernetic visor with live cursor gaze tracking.
      - **Geometric Cat**: Subtle minimalist feline desktop companion.
    - **Custom Aesthetics**: 9 eye color themes + custom HEX color picker, glow intensity slider, brightness contrast, and 12-state activity expressions.
    - **Detachable Desktop Buddy**: Summon a transparent, floating mascot buddy that glides above windows and accompanies your desktop tasks.
18. **🤖 Terminal AI Coding Monitor & Approval Hub**:
    - Built-in local loopback server (`http://127.0.0.1:47823`) that hooks into terminal coding agents (Claude Code, OpenAI Codex, Antigravity CLI).
    - Intercepts sensitive terminal commands and displays a 1-click **Allow / Deny** approval banner right in your notch.

---

## 🔒 Privacy & Architecture Manifesto

### The "No Cloud Relay" Standard
Most desktop companion utilities require an online account, cloud synchronization, and periodic tracking beacons. **MeNotch is fundamentally different**:

1. **Zero Tracking or Telemetry**: No analytics packages, no user tracking, and no external usage telemetry.
2. **Local Storage First**: All settings, clipboard history, screen time, notes, and calendar events are stored purely as local JSON files in `%APPDATA%\MeNotch\`.
3. **No Proprietary Cloud Dependencies**: All external network calls (weather, currency, lyrics) query open-access public endpoints with zero user identifiers or tokens.
4. **P2P Wi-Fi Security**: Phone Drop streams data strictly across your private LAN subnet (`192.168.x.x`). Data never leaves your room.

---

## 💻 Technical Specifications

- **Operating System**: Windows 10 & Windows 11 (64-bit)
- **Framework**: Electron + Node.js Native Runtime
- **OS Subsystems**: 
  - Win32 API (`user32.dll`, `shell32.dll`, `GetForegroundWindow`)
  - WinRT System Media Transport Controls (`Windows.Media.Control`)
  - Node.js Kernel Telemetry (`os`, `fs.statfsSync`, `child_process`)
  - HTML5 Canvas & SVG Vector Mathematical Engines
- **IPC Architecture**: Context-isolated secure preload bridge with 97 verified channels and 0 unhandled rejections.
- **Resource Footprint**:
  - Memory: ~45–65 MB typical working set
  - CPU: `< 0.5%` idle background utilization
  - Disk Space: ~120 MB self-contained runtime

---

## 🥊 Comparison: Why Choose MeNotch?

| Feature | Generic Dynamic Island Clones | Paid Productivity Launchers | **MeNotch** |
| :--- | :---: | :---: | :---: |
| **Price** | Freemium ($5–$15) | Paid Subscriptions | **100% Free & Open Source** |
| **API Keys Needed** | Yes (OpenWeather, Spotify) | Yes | **Zero (0 Keys Required)** |
| **18 Unified Tools** | ❌ (Media & Clock only) | ❌ (Fragmented) | **✅ Yes (Complete Suite)** |
| **Real Screen Time Tracking** | ❌ None | ❌ None | **✅ Yes (Win32 Native)** |
| **Phone-to-PC Drop (No Cloud)**| ❌ None | ❌ Cloud Only | **✅ Yes (Direct Local Wi-Fi)** |
| **Terminal AI Coding Monitor** | ❌ None | ❌ None | **✅ Yes (Local Webhook Hub)** |
| **Hardware Telemetry** | ❌ None | ⚠️ Limited | **✅ Yes (CPU, RAM, Disk, Battery)**|
| **Interactive Companion & Eyes**| ❌ None | ❌ None | **✅ Yes (Robot, Visor, Cat)** |
| **Offline-First Privacy** | ⚠️ Relies on remote APIs | ⚠️ Heavy Cloud Sync | **✅ 100% Local PC Storage** |

---

## ❓ Frequently Asked Questions (FAQ)

#### Q: Do I need to buy API keys or create developer accounts?
**A**: **No.** MeNotch is designed to work immediately upon installation. Weather uses Open-Meteo, currency uses Open Exchange Rates, media playback hooks directly into Windows SMTC, and lyrics query open community databases. No keys, logins, or credit cards are needed.

#### Q: Does MeNotch track or transmit my copied passwords?
**A**: **Never.** MeNotch features an automated privacy guard that actively detects and ignores clipboard entries originating from password managers (Bitwarden, 1Password, KeePass). Furthermore, your clipboard history never leaves your local machine.

#### Q: How does Phone Drop work without cloud servers?
**A**: MeNotch spins up a lightweight, secure HTTP listener on your local Wi-Fi network. When you scan the on-screen QR code with your mobile camera, your phone connects directly to your PC's local IP address (`192.168.x.x`) to transfer files without going through third-party servers.

#### Q: Can I customize what appears on the resting notch?
**A**: **Yes.** You can choose between **Clock & Battery**, **Pet Companion**, or **Both**, and toggle between corner and center alignment. You can also customize eye color, glow intensity, edge lighting styles, and dock module visibility in the Settings window.

#### Q: How does Screen Time tracking work without killing battery or CPU?
**A**: MeNotch hooks into native Win32 window manager events (`GetForegroundWindow`) to register active window transitions rather than constantly scanning processes. If you are away from your keyboard and mouse for more than 2 minutes, tracking automatically pauses.

---

## 🚀 Final Call to Action Section

### Headline (H2)
## Ready to Upgrade Your Windows Desktop Experience?

### Subhead
> Download MeNotch today and get the complete 18-tool Dynamic Island, system telemetry, and companion suite. Free, open, and private forever.

### Action Buttons
- `[⬇️ Download MeNotch for Windows (.exe)]`
- `[📖 Read Complete Documentation]`
- `[💬 Join Community Discussions]`

---
*MeNotch is an independent open-source productivity suite created for Windows power users, developers, and creators.*

