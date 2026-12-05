# MeNotch Documentation Suite

Welcome to the documentation suite for **MeNotch** (formerly NotchX) — the precision Dynamic Island and 18-in-1 productivity overlay for Windows 10 & 11.

This directory serves as the single source of truth for both the **marketing landing page** and the **underlying technical architecture**.

---

## 📚 Document Index

| Document | Purpose | Audience | Primary Use Case |
| :--- | :--- | :--- | :--- |
| [**`LANDING_PAGE_CONTENT.md`**](file:///u:/notch/docs/LANDING_PAGE_CONTENT.md) | **Marketing & Landing Page Copy** | Web Designers, Copywriters, Marketers | Ready-to-use section-by-section copy, hero headers, feature matrices, comparison tables, value stats, and FAQs for building the official product website. |
| [**`FEATURES_AND_ARCHITECTURE.md`**](file:///u:/notch/docs/FEATURES_AND_ARCHITECTURE.md) | **Technical & Architectural Reference** | Developers, Maintainers, Contributors | In-depth engineering specification of all 18 tools, Win32/WinRT APIs, process isolation model, IPC interfaces, and local file storage schemas. |

---

## 🚀 How to Build Your Landing Page Using This Documentation

`LANDING_PAGE_CONTENT.md` is structured in the exact chronological order of a high-converting modern SaaS/developer landing page:

1. **Navigation Bar**: Logo, anchor links, and primary download CTA.
2. **Hero Section**: H1 headline, sub-headline, trust badges, and primary action buttons.
3. **Value Stats Bar**: High-impact metrics (18 tools, 0 API keys, 100% real data, <0.5% CPU).
4. **Interactive Feature Showcase**: Organized into 5 logical categories:
   - *Everyday Productivity*: Clipboard Manager, Notes, Quick Links, Live Weather, Currency & Unit Converter.
   - *Files & Direct Transfer*: P2P Phone Drop, Desktop File Shelf, Offline File & Image Converter.
   - *Time & Deep Work*: Focus Pomodoro, Digital Stopwatch, Focus Guard (Mindful Pause), World Clock, Calendar.
   - *System Telemetry & Media*: Real Hardware Telemetry (CPU/RAM/Disk), WinRT Media & Synced Lyrics, Ambient Edge Light.
   - *Companion & Dev Suite*: Interactive Companion (Robot, Visor, Cat), Multi-Color Gaze Eyes, Terminal AI Coding Approval Hub.
5. **Interactive Companion Spotlight**: Visualizing the 3 modes and dynamic cursor tracking.
6. **Privacy & Architecture Manifesto**: Explaining the "No Cloud Relay" standard.
7. **Technical Specifications & Compatibility**: OS requirements, zero external runtime dependencies.
8. **Competitive Comparison Matrix**: MeNotch vs. standard taskbar apps vs. cloud-dependent utilities.
9. **Frequently Asked Questions (FAQ)**: Direct answers to user queries regarding privacy, API keys, performance, and multi-monitor setups.
10. **Footer & Download CTA**: Final conversion block.

### Recommended Website Frameworks:
- **Astro / Next.js / Nuxt**: For blazing-fast static generation and dynamic interactive mockups.
- **Tailwind CSS**: Pre-styled dark-mode aesthetic matching MeNotch (`#0d0e12` background, neon cyan/violet accents).
- **Framer / Webflow**: Direct copy-paste of copy blocks into visual landing page builders.

---

## 🛠️ How to Maintain These Documents

To ensure that your landing page and product documentation remain accurate as you evolve MeNotch, follow this maintenance protocol whenever a feature is modified or added:

### When Adding or Modifying a Feature:
1. **Update the Technical Spec** (`FEATURES_AND_ARCHITECTURE.md`):
   - Add the new tool under Section 4 with its underlying Win32/Node API, data flow, and file persistence schema.
   - If a new IPC channel is introduced, record it in Section 6 (IPC Map).
2. **Update the Landing Page Copy** (`LANDING_PAGE_CONTENT.md`):
   - Update the relevant tool description under Section 2 or 5.
   - Adjust the feature count and stats bar if tools are added or expanded.
   - Add an entry to the FAQ if the feature changes user workflows or permissions.
3. **Verify Zero Fake Data Rule**:
   - Confirm that the new feature adheres to the core philosophy: **100% real system data, zero synthetic mockups, and zero cloud API keys**.

---

## 📂 Project Directory Quick Links

- [**Application Main Entrypoint**](file:///u:/notch/src/main.js)
- [**Preload Security Bridge**](file:///u:/notch/src/preload.js)
- [**Dynamic Island UI Renderer**](file:///u:/notch/src/renderer/renderer.js)
- [**Notch Markup & Structure**](file:///u:/notch/src/renderer/index.html)
- [**Visual Styling & Liquid Physics CSS**](file:///u:/notch/src/renderer/styles.css)
- [**Settings Window Hub**](file:///u:/notch/src/renderer/settings.html)

