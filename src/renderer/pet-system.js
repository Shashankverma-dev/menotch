// =============================================================================
// MeNotch: Unified Animated Pet System
// 12 Activity States, Multi-Colour Eye System & Hardware-Accelerated SVG Vectors
// Reference: media_1793622506672_bc1b72a7.jpg
// =============================================================================

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.NotchPetSystem = factory();
  }
})(typeof window !== 'undefined' ? window : this, function () {

  // 1. Predefined Eye Colours matching official specifications (Poster & Control Panel)
  const PREDEFINED_COLORS = [
    { name: 'White (Default)', hex: '#FFFFFF', def: true },
    { name: 'Mint', hex: '#A8F0C6' },
    { name: 'Blue', hex: '#3B82F6' },
    { name: 'Cyan', hex: '#38BDF8' },
    { name: 'Purple', hex: '#A855F7' },
    { name: 'Pink', hex: '#F472B6' },
    { name: 'Peach', hex: '#FB923C' },
    { name: 'Lime', hex: '#84CC16' }
  ];

  // 2. Exact Vector SVGs for all 12 App-Aware Activity States + Classic Fallbacks
  // viewBox="0 0 100 48", center at (50, 24)
  const STATE_SVGS = {
    // 1. YOUTUBE: Watching video (Round eyes looking right with attention dashes + screen with red play ▶)
    youtube: `
      <g class="pet-eyes-group gaze-layer">
        <ellipse class="pet-eye pet-eye-left" cx="37" cy="24" rx="4.5" ry="7" fill="currentColor" />
        <ellipse class="pet-eye pet-eye-right" cx="49" cy="24" rx="4.5" ry="7" fill="currentColor" />
      </g>
      <g class="pet-accessory pet-attention-dashes">
        <line x1="55" y1="17" x2="59" y2="15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        <line x1="57" y1="21" x2="62" y2="21" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        <line x1="55" y1="25" x2="59" y2="27" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
      </g>
      <g class="pet-accessory pet-youtube-screen">
        <rect x="67" y="15" width="22" height="18" rx="4" fill="none" stroke="currentColor" stroke-width="1.6" />
        <polygon points="76,20 83,24 76,28" fill="#ef4444" />
      </g>
    `,

    // 2. SPOTIFY: Listening to music (Happy arch eyes + cyan/blue headphones + floating ♫ note)
    spotify: `
      <g class="pet-eyes-group">
        <path d="M 36 26 Q 43 18 50 26" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" />
        <path d="M 52 26 Q 59 18 66 26" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" />
      </g>
      <g class="pet-accessory pet-headphones">
        <path d="M 30 25 A 22 18 0 0 1 72 25" fill="none" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round" />
        <rect x="25.5" y="21" width="5.5" height="13" rx="2.5" fill="#38bdf8" />
        <rect x="71" y="21" width="5.5" height="13" rx="2.5" fill="#38bdf8" />
      </g>
      <g class="pet-accessory pet-music-note">
        <path d="M 77 15 A 2 2 0 1 1 75 13 L 75 8 L 82 6.5 L 82 12 A 2 2 0 1 1 80 10" fill="currentColor" />
      </g>
    `,

    // 3. INSTAGRAM: Browsing reels & photos (Round eyes looking right + camera + pink floating heart ♥)
    instagram: `
      <g class="pet-eyes-group gaze-layer">
        <ellipse class="pet-eye pet-eye-left" cx="37" cy="24" rx="4.5" ry="7" fill="currentColor" />
        <ellipse class="pet-eye pet-eye-right" cx="49" cy="24" rx="4.5" ry="7" fill="currentColor" />
      </g>
      <g class="pet-accessory pet-attention-dashes">
        <line x1="55" y1="17" x2="59" y2="15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        <line x1="57" y1="21" x2="61" y2="21" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
      </g>
      <g class="pet-accessory pet-insta-camera">
        <rect x="67" y="18" width="20" height="15" rx="4" fill="none" stroke="currentColor" stroke-width="1.6" />
        <circle cx="77" cy="25.5" r="3.8" fill="none" stroke="currentColor" stroke-width="1.4" />
        <circle cx="83" cy="21" r="1.1" fill="currentColor" />
        <!-- Floating pink heart ♥ -->
        <path d="M 83 14 C 83 12.2, 80.5 11.2, 80.5 13 C 80.5 14.8, 83 16.5, 83 16.5 C 83 16.5, 85.5 14.8, 85.5 13 C 85.5 11.2, 83 12.2, 83 14 Z" fill="#f472b6" />
      </g>
    `,

    // 4. WHATSAPP: Chatting & messaging (Happy arch eyes + green speech bubble with ...)
    whatsapp: `
      <g class="pet-eyes-group">
        <path d="M 36 25 Q 43 17 50 25" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" />
        <path d="M 52 25 Q 59 17 66 25" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" />
      </g>
      <g class="pet-accessory pet-chat-bubble">
        <path d="M 68 16 Q 88 16 88 24 Q 88 32 77 32 L 72 35 L 73 32 Q 68 32 68 24 Z" fill="none" stroke="#22c55e" stroke-width="1.6" stroke-linejoin="round" />
        <circle cx="74" cy="24" r="1.4" fill="#22c55e" />
        <circle cx="78" cy="24" r="1.4" fill="#22c55e" />
        <circle cx="82" cy="24" r="1.4" fill="#22c55e" />
      </g>
    `,

    // 5. DISCORD: Voice chat & hangout (Round alert eyes + microphone with broadcast audio arcs)
    discord: `
      <g class="pet-eyes-group gaze-layer">
        <ellipse class="pet-eye pet-eye-left" cx="37" cy="24" rx="4.5" ry="6.5" fill="currentColor" />
        <ellipse class="pet-eye pet-eye-right" cx="49" cy="24" rx="4.5" ry="6.5" fill="currentColor" />
      </g>
      <g class="pet-accessory pet-discord-mic">
        <rect x="74" y="17" width="6" height="10" rx="3" fill="#5865f2" />
        <path d="M 71 22 C 71 27, 83 27, 83 22" fill="none" stroke="#5865f2" stroke-width="1.6" stroke-linecap="round" />
        <line x1="77" y1="27" x2="77" y2="31" stroke="#5865f2" stroke-width="1.6" stroke-linecap="round" />
        <line x1="74" y1="31" x2="80" y2="31" stroke="#5865f2" stroke-width="1.6" stroke-linecap="round" />
        <path d="M 68 20 A 7 7 0 0 0 68 26" fill="none" stroke="#5865f2" stroke-width="1.4" stroke-linecap="round" />
        <path d="M 86 20 A 7 7 0 0 1 86 26" fill="none" stroke="#5865f2" stroke-width="1.4" stroke-linecap="round" />
      </g>
    `,

    // 6. NETFLIX: Watching a show (Round curious eyes + TV screen with bold red N logo)
    netflix: `
      <g class="pet-eyes-group gaze-layer">
        <ellipse class="pet-eye pet-eye-left" cx="37" cy="24" rx="4.5" ry="6.5" fill="currentColor" />
        <ellipse class="pet-eye pet-eye-right" cx="49" cy="24" rx="4.5" ry="6.5" fill="currentColor" />
      </g>
      <g class="pet-accessory pet-netflix-tv">
        <rect x="68" y="16" width="22" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="1.6" />
        <line x1="79" y1="32" x2="79" y2="35" stroke="currentColor" stroke-width="1.8" />
        <line x1="74" y1="35" x2="84" y2="35" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        <path d="M 74 20 L 74 28 M 74 20 L 80 28 M 80 20 L 80 28" fill="none" stroke="#e50914" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      </g>
    `,

    // 7. CHROME / WEB: Browsing the web (Eyes peering over top of browser window toolbar)
    web: `
      <g class="pet-eyes-group gaze-layer">
        <path d="M 33 22 A 6 6 0 0 1 45 22 Z" fill="currentColor" />
        <path d="M 47 22 A 6 6 0 0 1 59 22 Z" fill="currentColor" />
      </g>
      <g class="pet-accessory pet-browser-window">
        <rect x="63" y="18" width="26" height="18" rx="3" fill="none" stroke="currentColor" stroke-width="1.5" />
        <line x1="63" y1="23" x2="89" y2="23" stroke="currentColor" stroke-width="1" />
        <circle cx="67" cy="20.5" r="1" fill="#ea4335" />
        <circle cx="70.5" cy="20.5" r="1" fill="#fbbc05" />
        <circle cx="74" cy="20.5" r="1" fill="#34a853" />
        <rect x="77" y="19.5" width="10" height="2" rx="1" fill="rgba(255,255,255,0.4)" />
      </g>
    `,

    // 8. GMAIL: Reading email (Round eyes with attention dashes + red envelope)
    gmail: `
      <g class="pet-eyes-group gaze-layer">
        <ellipse class="pet-eye pet-eye-left" cx="37" cy="24" rx="4.5" ry="6.5" fill="currentColor" />
        <ellipse class="pet-eye pet-eye-right" cx="49" cy="24" rx="4.5" ry="6.5" fill="currentColor" />
      </g>
      <g class="pet-accessory pet-attention-dashes">
        <line x1="55" y1="18" x2="59" y2="16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        <line x1="57" y1="22" x2="61" y2="22" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
      </g>
      <g class="pet-accessory pet-gmail-envelope">
        <rect x="67" y="18" width="22" height="15" rx="3" fill="none" stroke="#ea4335" stroke-width="1.6" />
        <path d="M 67 19 L 78 26 L 89 19" fill="none" stroke="#ea4335" stroke-width="1.6" stroke-linejoin="round" />
      </g>
    `,

    // 9. ZOOM / TEAMS: In a video meeting (Polite smiling arc eyes + blue video camera)
    zoom: `
      <g class="pet-eyes-group">
        <path d="M 36 25 Q 43 17 50 25" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" />
        <path d="M 52 25 Q 59 17 66 25" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" />
      </g>
      <g class="pet-accessory pet-video-camera">
        <rect x="68" y="19" width="14" height="13" rx="3" fill="none" stroke="#3b82f6" stroke-width="1.6" />
        <polygon points="82,23 88,19 88,31 82,27" fill="#3b82f6" />
      </g>
    `,

    // 10. VS CODE: Coding & development (Angled determined hacker eyes + code brackets </>)
    vscode: `
      <g class="pet-eyes-group">
        <polygon points="36,18 48,22 46,26 35,23" fill="currentColor" />
        <polygon points="62,18 50,22 52,26 63,23" fill="currentColor" />
      </g>
      <g class="pet-accessory pet-code-brackets">
        <text x="78" y="28" text-anchor="middle" font-size="12" font-family="'Cascadia Code', monospace" font-weight="700" fill="#38bdf8" letter-spacing="-0.5">&lt;/&gt;</text>
      </g>
    `,

    // 11. STEAM / GAMING: Playing a game (Anime gaming eyes > < with dashes + controller)
    gaming: `
      <g class="pet-eyes-group">
        <path d="M 35 19 L 43 24 L 35 29" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M 53 19 L 45 24 L 53 29" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
      </g>
      <g class="pet-accessory pet-gaming-dashes">
        <line x1="56" y1="16" x2="60" y2="13" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        <line x1="59" y1="20" x2="63" y2="19" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
      </g>
      <g class="pet-accessory pet-gamepad">
        <path d="M 69 22 C 69 19, 87 19, 87 22 L 88 28 C 88 32, 85 33, 83 30 L 81 27 L 75 27 L 73 30 C 71 33, 68 32, 68 28 Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
        <line x1="72" y1="23" x2="76" y2="23" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
        <line x1="74" y1="21" x2="74" y2="25" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
        <circle cx="81" cy="22" r="1" fill="#38bdf8" />
        <circle cx="84" cy="24" r="1" fill="#ef4444" />
      </g>
    `,

    // 12. FILE EXPLORER: Organizing files & folders (Round curious eyes + yellow/amber folder icon)
    explorer: `
      <g class="pet-eyes-group gaze-layer">
        <ellipse class="pet-eye pet-eye-left" cx="37" cy="24" rx="4.5" ry="6.5" fill="currentColor" />
        <ellipse class="pet-eye pet-eye-right" cx="49" cy="24" rx="4.5" ry="6.5" fill="currentColor" />
      </g>
      <g class="pet-accessory pet-folder-icon">
        <path d="M 68 20 L 73 20 L 75 22 L 87 22 C 88 22, 89 23, 89 24 L 89 31 C 89 32, 88 33, 87 33 L 68 33 C 67 33, 66 32, 66 31 L 66 22 C 66 21, 67 20, 68 20 Z" fill="none" stroke="#f59e0b" stroke-width="1.6" stroke-linejoin="round" />
        <line x1="66" y1="24" x2="89" y2="24" stroke="#f59e0b" stroke-width="1.2" />
      </g>
    `,

    // BASE IDLE & COMPANION INTERACTIVE POSES
    idle: `
      <g class="pet-eyes-group gaze-layer">
        <rect class="pet-eye pet-eye-left" x="40" y="15" width="8" height="18" rx="4" fill="currentColor" />
        <rect class="pet-eye pet-eye-right" x="52" y="15" width="8" height="18" rx="4" fill="currentColor" />
      </g>
      <g class="pet-accessory pet-peaceful-sparkle">
        <circle cx="74" cy="18" r="1.3" fill="currentColor" opacity="0.6" />
        <circle cx="28" cy="22" r="1.1" fill="currentColor" opacity="0.4" />
      </g>
    `,
    waving: `
      <g class="pet-accessory pet-yoga-mat">
        <rect x="22" y="34" width="56" height="4" rx="2" fill="rgba(56, 189, 248, 0.4)" stroke="rgba(56, 189, 248, 0.7)" stroke-width="0.8" />
      </g>
      <g class="pet-eyes-group pet-bounce">
        <path d="M 33 24 Q 40 16 47 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" />
        <path d="M 49 24 Q 56 16 63 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" />
      </g>
      <g class="pet-accessory pet-waving-hand">
        <path d="M 68 24 Q 75 16 82 13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
        <circle cx="83" cy="12" r="2.2" fill="currentColor" />
        <line x1="82" y1="8" x2="85" y2="6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
        <line x1="87" y1="11" x2="91" y2="10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
        <line x1="86" y1="15" x2="90" y2="17" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
      </g>
    `,
    workout: `
      <g class="pet-accessory pet-yoga-mat">
        <rect x="18" y="34" width="64" height="4" rx="2" fill="rgba(56, 189, 248, 0.45)" stroke="rgba(56, 189, 248, 0.7)" stroke-width="0.8" />
      </g>
      <g class="pet-eyes-group gaze-layer">
        <ellipse class="pet-eye pet-eye-left" cx="37" cy="22" rx="4.5" ry="6" fill="currentColor" />
        <ellipse class="pet-eye pet-eye-right" cx="49" cy="22" rx="4.5" ry="6" fill="currentColor" />
      </g>
      <g class="pet-accessory pet-weights">
        <rect x="62" y="21" width="3" height="8" rx="1.2" fill="#f59e0b" />
        <rect x="71" y="21" width="3" height="8" rx="1.2" fill="#f59e0b" />
        <line x1="64" y1="25" x2="72" y2="25" stroke="#f59e0b" stroke-width="2" stroke-linecap="round" />
      </g>
      <g class="pet-accessory pet-bottle">
        <rect x="78" y="18" width="6.5" height="13" rx="2" fill="none" stroke="#06b6d4" stroke-width="1.4" />
        <rect x="79.5" y="16" width="3.5" height="2" rx="0.8" fill="#06b6d4" />
        <line x1="79.5" y1="23" x2="83" y2="23" stroke="#06b6d4" stroke-width="1" />
      </g>
    `,
    study: `
      <g class="pet-eyes-group gaze-layer">
        <ellipse class="pet-eye pet-eye-left" cx="37" cy="22" rx="4.5" ry="6" fill="currentColor" />
        <ellipse class="pet-eye pet-eye-right" cx="49" cy="22" rx="4.5" ry="6" fill="currentColor" />
      </g>
      <g class="pet-accessory pet-study-notebook">
        <path d="M 62 20 Q 71 22 80 20 L 80 31 Q 71 33 62 31 Z" fill="none" stroke="#38bdf8" stroke-width="1.5" stroke-linejoin="round" />
        <line x1="71" y1="21" x2="71" y2="32" stroke="#38bdf8" stroke-width="1.2" />
        <line x1="64" y1="24" x2="69" y2="24" stroke="#38bdf8" stroke-width="1" opacity="0.75" />
        <line x1="64" y1="27" x2="69" y2="27" stroke="#38bdf8" stroke-width="1" opacity="0.75" />
        <line x1="73" y1="24" x2="78" y2="24" stroke="#38bdf8" stroke-width="1" opacity="0.75" />
        <line x1="73" y1="27" x2="78" y2="27" stroke="#38bdf8" stroke-width="1" opacity="0.75" />
      </g>
      <g class="pet-accessory pet-study-pencil">
        <line x1="84" y1="18" x2="89" y2="28" stroke="#eab308" stroke-width="2" stroke-linecap="round" />
        <polygon points="89,28 90,32 87,30" fill="#eab308" />
      </g>
    `,
    blink: `
      <g class="pet-eyes-group">
        <path d="M 37 25 Q 44 16 51 25" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
        <path d="M 53 25 Q 60 16 67 25" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
      </g>
    `,
    happy: `
      <g class="pet-eyes-group pet-bounce">
        <path d="M 36 25 Q 43 17 50 25" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" />
        <path d="M 52 25 Q 59 17 66 25" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" />
      </g>
      <g class="pet-accessory pet-star-sparks">
        <line x1="28" y1="18" x2="31" y2="19" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        <line x1="72" y1="18" x2="69" y2="19" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      </g>
    `,
    coffee: `
      <g class="pet-eyes-group">
        <path d="M 37 19 Q 43 13 49 19" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" />
        <path d="M 53 19 Q 59 13 65 19" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" />
      </g>
      <g class="pet-accessory pet-coffee-mug">
        <path d="M 43 28 L 57 28 C 57 37, 43 37, 43 28 Z" fill="rgba(0,0,0,0.8)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M 57 29 C 61 29, 61 34, 57 34" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
      </g>
    `,
    chai: `
      <g class="pet-eyes-group">
        <path d="M 33 24 Q 39 16 45 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" />
        <path d="M 47 24 Q 53 16 59 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" />
      </g>
      <g class="pet-accessory pet-chai-cup">
        <path d="M 63 21 L 73 21 C 73 29, 63 29, 63 21 Z" fill="#ffffff" stroke="#f59e0b" stroke-width="1.4" stroke-linejoin="round" />
        <path d="M 73 23 C 76 23, 76 27, 73 27" fill="none" stroke="#f59e0b" stroke-width="1.4" stroke-linecap="round" />
        <line x1="66" y1="17" x2="66" y2="14" stroke="#f59e0b" stroke-width="1.2" stroke-linecap="round" opacity="0.8" />
        <line x1="70" y1="17" x2="70" y2="14" stroke="#f59e0b" stroke-width="1.2" stroke-linecap="round" opacity="0.8" />
      </g>
      <g class="pet-accessory pet-teapot">
        <circle cx="85" cy="24" r="5" fill="#f87171" stroke="#f87171" stroke-width="1" />
        <ellipse cx="85" cy="19" rx="3" ry="1" fill="#f87171" />
        <circle cx="85" cy="17.5" r="1" fill="#ffffff" />
        <path d="M 80 24 Q 77 22 76 20" fill="none" stroke="#f87171" stroke-width="1.4" stroke-linecap="round" />
        <path d="M 90 22 C 93 22, 93 26, 90 26" fill="none" stroke="#f87171" stroke-width="1.4" stroke-linecap="round" />
      </g>
    `,
    hydrate: `
      <g class="pet-eyes-group pet-bounce">
        <path d="M 36 24 Q 43 16 50 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" />
        <path d="M 52 24 Q 59 16 66 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" />
      </g>
      <g class="pet-accessory pet-water-glass">
        <path d="M 72 17 L 74 32 C 74 34, 84 34, 84 32 L 86 17 Z" fill="rgba(6, 182, 212, 0.25)" stroke="#06b6d4" stroke-width="1.6" stroke-linejoin="round" />
        <path d="M 74 23 Q 79 21 84 23" fill="none" stroke="#38bdf8" stroke-width="1.2" />
        <path d="M 79 10 C 79 10, 75 14, 75 16 A 4 4 0 0 0 83 16 C 83 14, 79 10, 79 10 Z" fill="#38bdf8" />
      </g>
    `,
    sleeping: `
      <g class="pet-accessory pet-bed-frame">
        <rect x="22" y="32" width="56" height="5" rx="2.5" fill="rgba(148, 163, 184, 0.35)" />
        <rect x="20" y="27" width="12" height="7" rx="3" fill="rgba(255, 255, 255, 0.35)" />
      </g>
      <g class="pet-eyes-group">
        <path d="M 37 22 Q 43 27 49 22" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" />
        <path d="M 53 22 Q 59 27 65 22" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" />
      </g>
      <g class="pet-accessory pet-crescent-moon">
        <path d="M 74 10 A 5.5 5.5 0 1 1 71 16 A 4.2 4.2 0 0 0 74 10 Z" fill="#facc15" />
      </g>
      <g class="pet-accessory pet-floating-zzz">
        <text class="pet-z1" x="78" y="22" font-size="7.5" font-family="sans-serif" font-weight="bold" fill="currentColor">z</text>
        <text class="pet-z2" x="84" y="17" font-size="9.5" font-family="sans-serif" font-weight="bold" fill="currentColor">z</text>
      </g>
    `
  };

  // State metadata with human titles matching the official reference image
  const STATES = [
    { id: 'youtube', name: 'YouTube', desc: 'Watching video' },
    { id: 'spotify', name: 'Spotify', desc: 'Listening to music' },
    { id: 'instagram', name: 'Instagram', desc: 'Browsing reels & photos' },
    { id: 'whatsapp', name: 'WhatsApp', desc: 'Chatting & messaging' },
    { id: 'discord', name: 'Discord', desc: 'Voice chat & hangout' },
    { id: 'netflix', name: 'Netflix', desc: 'Watching a show' },
    { id: 'web', name: 'Chrome / Web', desc: 'Browsing the web' },
    { id: 'gmail', name: 'Gmail', desc: 'Reading email' },
    { id: 'zoom', name: 'Zoom / Teams', desc: 'In a video meeting' },
    { id: 'vscode', name: 'VS Code', desc: 'Coding & development' },
    { id: 'gaming', name: 'Steam / Gaming', desc: 'Playing a game' },
    { id: 'explorer', name: 'File Explorer', desc: 'Organizing files & folders' }
  ];

  // 3. NotchPetController Class
  class NotchPetController {
    constructor(container, options = {}) {
      this.container = typeof container === 'string' ? document.querySelector(container) : container;
      this.options = {
        interactive: true,
        enableGaze: true,
        size: 'normal', // 'notch' (compact in bar) | 'normal' | 'preview'
        ...options
      };

      this.config = {
        eyeColor: '#FFFFFF',
        glowEnabled: true,
        glowIntensity: 60,
        brightness: 100,
        animationsEnabled: true,
        animationSpeed: 'normal',
        autoBlink: true,
        idleExpression: 'idle',
        activeState: 'idle',
        ...options.config
      };

      this.currentState = this.config.activeState || 'idle';
      this.isBlinking = false;
      this.blinkTimer = null;
      this.revertTimer = null;
      this.gaze = { x: 0, y: 0 };

      this.initDOM();
      this.applyAppearance();
      this.setState(this.currentState);
      this.startBlinkLoop();
      this.bindGaze();
    }

    initDOM() {
      if (!this.container) return;
      this.container.innerHTML = `
        <div class="notch-animated-pet size-${this.options.size}" data-state="${this.currentState}">
          <svg class="pet-svg-stage" viewBox="0 0 100 48" shape-rendering="geometricPrecision">
            <g class="pet-content-root"></g>
          </svg>
        </div>
      `;
      this.rootEl = this.container.querySelector('.notch-animated-pet');
      this.contentRoot = this.container.querySelector('.pet-content-root');
    }

    applyAppearance(cfg) {
      if (cfg) this.config = { ...this.config, ...cfg };
      if (!this.rootEl) return;

      const color = this.config.eyeColor || '#FFFFFF';
      const glowOn = this.config.glowEnabled !== false;
      const rawGlow = Number(this.config.glowIntensity);
      const intensity = Math.max(0, Math.min(100, Number.isFinite(rawGlow) ? rawGlow : 60));
      const radius = glowOn ? Math.round((intensity / 100) * 10) : 0;
      const rawBri = Number(this.config.brightness);
      const brightness = Math.max(50, Math.min(150, Number.isFinite(rawBri) ? rawBri : 100)) / 100;
      
      const speedMap = { slow: '1.4s', normal: '0.8s', fast: '0.45s' };
      const animSpeed = speedMap[this.config.animationSpeed] || '0.8s';

      this.rootEl.style.setProperty('--pet-eye-color', color);
      this.rootEl.style.setProperty('--pet-glow-radius', `${radius}px`);
      this.rootEl.style.setProperty('--pet-brightness', brightness);
      this.rootEl.style.setProperty('--pet-anim-speed', animSpeed);

      if (this.config.animationsEnabled === false) {
        this.rootEl.classList.add('animations-disabled');
      } else {
        this.rootEl.classList.remove('animations-disabled');
      }
    }

    setState(stateId, autoRevertMs = 0) {
      if (!STATE_SVGS[stateId]) {
        if (stateId === 'music') stateId = 'spotify';
        else if (stateId === 'working' || stateId === 'coding') stateId = 'vscode';
        else if (stateId === 'wave' || stateId === 'waving') stateId = 'waving';
        else if (stateId === 'workout' || stateId === 'charging' || stateId === 'exercise') stateId = 'workout';
        else if (stateId === 'study' || stateId === 'reading' || stateId === 'book') stateId = 'study';
        else if (stateId === 'sleep' || stateId === 'sleeping') stateId = 'sleeping';
        else stateId = 'idle';
      }
      this.currentState = stateId;

      if (this.rootEl) {
        this.rootEl.setAttribute('data-state', stateId);
      }
      if (this.contentRoot) {
        this.contentRoot.innerHTML = STATE_SVGS[stateId];
      }

      if (this.revertTimer) {
        clearTimeout(this.revertTimer);
        this.revertTimer = null;
      }

      if (autoRevertMs > 0) {
        this.revertTimer = setTimeout(() => {
          this.setState(this.config.idleExpression || 'idle');
        }, autoRevertMs);
      }
    }

    startBlinkLoop() {
      if (this.blinkTimer) clearTimeout(this.blinkTimer);
      if (!this.config.autoBlink || this.config.animationsEnabled === false) return;

      const scheduleNextBlink = () => {
        const delay = 3200 + Math.random() * 2800; // 3.2s to 6.0s
        this.blinkTimer = setTimeout(() => {
          if (this.currentState === 'idle' && !this.isBlinking) {
            this.triggerBlink();
          }
          scheduleNextBlink();
        }, delay);
      };
      scheduleNextBlink();
    }

    triggerBlink() {
      if (this.isBlinking || this.currentState !== 'idle') return;
      this.isBlinking = true;
      const eyes = this.contentRoot?.querySelectorAll('.pet-eye');
      if (eyes && eyes.length > 0) {
        eyes.forEach(eye => {
          eye.style.transformOrigin = '50% 50%';
          eye.style.transform = 'scaleY(0.08)';
          eye.style.transition = 'transform 0.12s ease-in';
        });
        if (this.blinkStepTimer) clearTimeout(this.blinkStepTimer);
        if (this.blinkEndTimer) clearTimeout(this.blinkEndTimer);
        this.blinkStepTimer = setTimeout(() => {
          this.blinkStepTimer = null;
          eyes.forEach(eye => {
            eye.style.transform = 'scaleY(1)';
            eye.style.transition = 'transform 0.16s ease-out';
          });
          this.blinkEndTimer = setTimeout(() => {
            this.blinkEndTimer = null;
            this.isBlinking = false;
          }, 180);
        }, 120);
      } else {
        this.isBlinking = false;
      }
    }

    bindGaze() {
      // Gaze is smoothly coordinated via renderer.js setGaze() to prevent window event listener layout thrashing
    }

    setGaze(clientX, clientY) {
      if (this.currentState !== 'idle' && this.currentState !== 'reading') return;
      if (!this.contentRoot || !this.container) return;

      const now = performance.now();
      if (!this.cachedCenterX || (now - (this.lastCenterCheck || 0)) > 2000) {
        this.lastCenterCheck = now;
        const rect = this.container.getBoundingClientRect();
        if (rect.width > 0) {
          this.cachedCenterX = rect.left + rect.width / 2;
          this.cachedCenterY = rect.top + rect.height / 2;
        }
      }
      const cx = this.cachedCenterX || 0;
      const cy = this.cachedCenterY || 0;
      const dx = Math.max(-2.5, Math.min(2.5, (clientX - cx) / 80));
      const dy = Math.max(-2.0, Math.min(2.0, (clientY - cy) / 60));

      if (!this.cachedGazeLayer || !this.cachedGazeLayer.isConnected) {
        this.cachedGazeLayer = this.contentRoot.querySelector('.gaze-layer');
      }
      if (this.cachedGazeLayer && !this.isBlinking) {
        this.cachedGazeLayer.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      }
    }

    destroy() {
      if (this.blinkTimer) { clearTimeout(this.blinkTimer); this.blinkTimer = null; }
      if (this.blinkStepTimer) { clearTimeout(this.blinkStepTimer); this.blinkStepTimer = null; }
      if (this.blinkEndTimer) { clearTimeout(this.blinkEndTimer); this.blinkEndTimer = null; }
      if (this.revertTimer) { clearTimeout(this.revertTimer); this.revertTimer = null; }
      this.isBlinking = false;
      this.cachedGazeLayer = null;
      if (this.onMouseMove) {
        window.removeEventListener('mousemove', this.onMouseMove);
        this.onMouseMove = null;
      }
    }
  }

  return {
    PREDEFINED_COLORS,
    STATES,
    STATE_SVGS,
    NotchPetController
  };
});

