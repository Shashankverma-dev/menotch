// =============================================================================
// MeNotch: Windows Custom Taskbar & Floating Dock Client Controller
// Authentic Windows Shell Window Management, Multi-Window Grouping & Previews
// Exact 1:1 Match with User Reference Images & The Three Looks Architecture
// =============================================================================

(() => {
  const wrapper = document.querySelector('.taskbar-wrapper');
  const container = document.getElementById('taskbarContainer');
  const islandStart = document.getElementById('tbIslandStart');
  const islandApps = document.getElementById('tbIslandApps');
  const islandTray = document.getElementById('tbIslandTray');
  const btnStart = document.getElementById('tbBtnStart');
  const btnSearch = document.getElementById('tbBtnSearch');
  const btnTaskView = document.getElementById('tbBtnTaskView');
  const btnWidgets = document.getElementById('tbBtnWidgets');
  const startIconWrap = document.getElementById('tbStartIconWrap');
  const pinnedAppsEl = document.getElementById('tbPinnedApps');
  const btnAppOverflow = document.getElementById('tbBtnAppOverflow');
  const overflowCountEl = document.getElementById('tbOverflowCount');
  const appOverflowFlyout = document.getElementById('tbAppOverflowFlyout');
  const appOverflowGrid = document.getElementById('tbAppOverflowGrid');
  const overflowFlyoutSub = document.getElementById('tbOverflowFlyoutSub');
  const mediaWidget = document.getElementById('tbMediaWidget');
  const mediaArtImg = document.getElementById('tbMediaArtImg');
  const mediaArtGrad = document.getElementById('tbMediaArtGrad');
  const mediaTitle = document.getElementById('tbMediaTitle');
  const btnMediaPlay = document.getElementById('tbBtnMediaPlayPause');
  const mediaPlaySvg = document.getElementById('tbMediaPlaySvg');
  const timerWidget = document.getElementById('tbTimerWidget');
  const timerDigits = document.getElementById('tbTimerDigits');
  const timerSublabel = document.getElementById('tbTimerSublabel');
  const btnTimerToggle = document.getElementById('tbBtnTimerToggle');
  const timerPlaySvg = document.getElementById('tbTimerPlaySvg');
  const weatherWidget = document.getElementById('tbWeatherWidget');
  const weatherTemp = document.getElementById('tbWeatherTemp');
  const weatherAqi = document.getElementById('tbWeatherAqi');
  const btnChevron = document.getElementById('tbBtnChevron');
  const shieldItem = document.getElementById('tbShieldItem');
  const btnCopilot = document.getElementById('tbBtnCopilot');
  const btnNightLight = document.getElementById('tbBtnNightLight');
  const btnNotif = document.getElementById('tbBtnNotif');
  const notifBadgeDot = document.getElementById('tbNotifBadgeDot');
  const btnVolume = document.getElementById('tbBtnVolume');
  const volumeSvg = document.getElementById('tbVolumeSvg');
  const tbWifiItem = document.getElementById('tbWifiItem');
  const tbClockItem = document.getElementById('tbClockItem');
  const btnTerminal = document.getElementById('tbBtnTerminal');
  const btnSettingsSliders = document.getElementById('tbBtnSettingsSliders');
  const btnStore = document.getElementById('tbBtnStore');
  const clockTime = document.getElementById('tbClockTime');
  const clockDate = document.getElementById('tbClockDate');
  const batteryItem = document.getElementById('tbBatteryItem');
  const batteryPct = document.getElementById('tbBatteryPct');
  const batteryDot = document.getElementById('tbBatteryDot');

  // Context Menu Elements (Ref 3: "Small things, done right.")
  const contextMenu = document.getElementById('tbContextMenu');
  const ctxTitle = document.getElementById('tbCtxTitle');
  const ctxWinList = document.getElementById('tbCtxWinList');
  const ctxJumpListSection = document.getElementById('tbCtxJumpListSection');
  const ctxJumpListItems = document.getElementById('tbCtxJumpListItems');
  const ctxNewWindow = document.getElementById('tbCtxNewWindow');
  const ctxAdmin = document.getElementById('tbCtxAdmin');
  const ctxOpenLocation = document.getElementById('tbCtxOpenLocation');
  const ctxPin = document.getElementById('tbCtxPin');
  const ctxPinText = document.getElementById('tbCtxPinText');
  const ctxNicerIcon = document.getElementById('tbCtxNicerIcon');
  const ctxRestore = document.getElementById('tbCtxRestore');
  const ctxMinimize = document.getElementById('tbCtxMinimize');
  const ctxMaximize = document.getElementById('tbCtxMaximize');
  const ctxClose = document.getElementById('tbCtxClose');
  const ctxCloseText = document.getElementById('tbCtxCloseText');
  const winXMenu = document.getElementById('tbWinXMenu');
  const tooltipEl = document.getElementById('tbTooltip');
  const tooltipLabel = document.getElementById('tbTooltipLabel');
  const tooltipKbd = document.getElementById('tbTooltipKbd');

  // Live Hover Preview Elements (Ref 3: "Hover for live previews")
  const hoverPreview = document.getElementById('tbHoverPreview');
  const hoverIcon = document.getElementById('tbHoverIcon');
  const hoverTitle = document.getElementById('tbHoverTitle');
  const hoverMinBtn = document.getElementById('tbHoverMinBtn');
  const hoverMaxBtn = document.getElementById('tbHoverMaxBtn');
  const hoverCloseBtn = document.getElementById('tbHoverCloseBtn');
  const hoverCard = document.getElementById('tbHoverCard');
  const hoverThumbImg = document.getElementById('tbHoverThumbImg');
  const hoverThumbPlaceholder = document.getElementById('tbHoverThumbPlaceholder');
  const hoverThumbBadge = document.getElementById('tbHoverThumbBadge');
  const hoverThumbText = document.getElementById('tbHoverThumbText');
  const hoverCardsRow = document.getElementById('tbHoverCardsRow');

  // Notification Center & Calendar Flyout
  const notifCalFlyout = document.getElementById('tbNotifCalendarFlyout');
  const notifList = document.getElementById('tbNotifList');
  const notifClearAll = document.getElementById('tbNotifClearAll');
  const calMonthLabel = document.getElementById('tbCalMonthLabel');
  const calTodayBtn = document.getElementById('tbCalTodayBtn');
  const calPrevBtn = document.getElementById('tbCalPrevBtn');
  const calNextBtn = document.getElementById('tbCalNextBtn');
  const calGrid = document.getElementById('tbCalGrid');

  // Multi-Window Acrylic Preview Flyout
  const windowFlyout = document.getElementById('tbWindowFlyout');
  const flyoutAppIcon = document.getElementById('tbFlyoutAppIcon');
  const flyoutTitle = document.getElementById('tbFlyoutTitle');
  const flyoutCount = document.getElementById('tbFlyoutCount');
  const flyoutList = document.getElementById('tbFlyoutList');

  // Quick Settings Flyout Elements (Windows 11 Action Center)
  const quickSettingsFlyout = document.getElementById('tbQuickSettingsFlyout');
  const qsWifiCard = document.getElementById('tbQsWifiCard');
  const qsWifiToggle = document.getElementById('tbQsWifiToggle');
  const qsWifiStatus = document.getElementById('tbQsWifiStatus');
  const qsWifiSettings = document.getElementById('tbQsWifiSettings');
  const qsBtCard = document.getElementById('tbQsBtCard');
  const qsBtToggle = document.getElementById('tbQsBtToggle');
  const qsBtStatus = document.getElementById('tbQsBtStatus');
  const qsBtSettings = document.getElementById('tbQsBtSettings');
  const qsAirplaneCard = document.getElementById('tbQsAirplaneCard');
  const qsAirplaneToggle = document.getElementById('tbQsAirplaneToggle');
  const qsAirplaneStatus = document.getElementById('tbQsAirplaneStatus');
  const qsNightLightCard = document.getElementById('tbQsNightLightCard');
  const qsNightLightToggle = document.getElementById('tbQsNightLightToggle');
  const qsNightLightStatus = document.getElementById('tbQsNightLightStatus');
  const qsVolumeMute = document.getElementById('tbQsVolumeMute');
  const qsVolumeRange = document.getElementById('tbQsVolumeRange');
  const qsVolumeVal = document.getElementById('tbQsVolumeVal');
  const qsAudioOutputBtn = document.getElementById('tbQsAudioOutputBtn');
  const qsBrightnessRow = document.getElementById('tbQsBrightnessRow');
  const qsBrightnessRange = document.getElementById('tbQsBrightnessRange');
  const qsBrightnessVal = document.getElementById('tbQsBrightnessVal');
  const qsBrightnessUnsupported = document.getElementById('tbQsBrightnessUnsupported');
  const qsBrightnessSettings = document.getElementById('tbQsBrightnessSettings');
  const qsHotspotCard = document.getElementById('tbQsHotspotCard');
  const qsHotspotToggle = document.getElementById('tbQsHotspotToggle');
  const qsHotspotStatus = document.getElementById('tbQsHotspotStatus');
  const qsVpnCard = document.getElementById('tbQsVpnCard');
  const qsVpnToggle = document.getElementById('tbQsVpnToggle');
  const qsVpnStatus = document.getElementById('tbQsVpnStatus');
  const qsVpnSettings = document.getElementById('tbQsVpnSettings');
  const qsFocusCard = document.getElementById('tbQsFocusCard');
  const qsFocusToggle = document.getElementById('tbQsFocusToggle');
  const qsFocusStatus = document.getElementById('tbQsFocusStatus');
  const qsA11yCard = document.getElementById('tbQsA11yCard');
  const qsA11yToggle = document.getElementById('tbQsA11yToggle');
  const qsA11ySettings = document.getElementById('tbQsA11ySettings');
  const notifDndBanner = document.getElementById('tbNotifDndBanner');
  const qsBatteryPct = document.getElementById('tbQsBatteryPct');
  const qsOpenSettings = document.getElementById('tbQsOpenSettings');

  // Icon Picker Modal Elements (Ref 3: "Get a nicer icon")
  const iconPickerModal = document.getElementById('tbIconPickerModal');
  const iconPresetsGrid = document.getElementById('tbIconPresetsGrid');
  const btnCloseIconPicker = document.getElementById('tbBtnCloseIconPicker');

  // System Tray Overflow Flyout & Show Desktop
  const promotedTrayEl = document.getElementById('tbPromotedTrayApps');
  const btnShowDesktop = document.getElementById('tbShowDesktopBtn');
  const systemTrayFlyout = document.getElementById('tbSystemTrayFlyout');
  const trayAppsGrid = document.getElementById('tbTrayAppsGrid');
  const trayFlyoutCount = document.getElementById('tbTrayFlyoutCount');
  const trayContextMenu = document.getElementById('tbTrayContextMenu');
  const trayCtxTitle = document.getElementById('tbTrayCtxTitle');
  const trayCtxOpen = document.getElementById('tbTrayCtxOpen');
  const trayCtxFolder = document.getElementById('tbTrayCtxFolder');
  const trayCtxQuit = document.getElementById('tbTrayCtxQuit');

  // Taskbar Empty Space Context Menu
  const taskbarContextMenu = document.getElementById('tbTaskbarContextMenu');
  const ctxStylePreset = document.getElementById('tbCtxStylePreset');
  const stylePickerFlyout = document.getElementById('tbStylePickerFlyout');
  const ctxTaskbarSettings = document.getElementById('tbCtxTaskbarSettings');
  const ctxTaskManager = document.getElementById('tbCtxTaskManager');

  let activeTheme = 'theme-floating-island';
  let activeSettings = null;
  let isMediaPlaying = false;
  let isTimerRunning = false;
  let isNightLightActive = false;
  let isEcoActive = false;
  let clockInterval = null;
  const tbGlassHostEl = document.getElementById('tbGlassHost');
  const tbDockMainClusterEl = document.getElementById('tbDockMainCluster');
  const tbDockMainGlassHostEl = document.getElementById('tbDockMainGlassHost');
  const tbIslandStartGlassHostEl = document.getElementById('tbIslandStartGlassHost');
  const tbIslandAppsGlassHostEl = document.getElementById('tbIslandAppsGlassHost');
  const tbIslandTrayGlassHostEl = document.getElementById('tbIslandTrayGlassHost');
  const tbQsGlassHostEl = document.getElementById('tbQsGlassHost');
  const tbHoverGlassHostEl = document.getElementById('tbHoverGlassHost');
  const tbWindowFlyoutGlassHostEl = document.getElementById('tbWindowFlyoutGlassHost');
  const tbTrayGlassHostEl = document.getElementById('tbTrayGlassHost');
  const tbNotifGlassHostEl = document.getElementById('tbNotifGlassHost');
  let tbGlassHandles = {
    bar: null,
    dockMain: null,
    islandStart: null,
    islandApps: null,
    islandTray: null,
    qs: null,
    hover: null,
    winFlyout: null,
    tray: null,
    notif: null
  };
  let lastTbGlassConfigSig = '';
  let lastTbGlassRaw = null;

  // Radio & Quick Settings State
  let currentWifiOn = true;
  let hasWifiAdapter = true;
  let currentInternetLevel = 'InternetAccess';
  let currentBtOn = true;
  let currentAirplaneOn = false;
  let currentHotspotOn = false;
  let focusDndActive = false;
  let currentVolume = 70;
  let isVolumeMuted = false;
  let currentBrightness = 100;

  // Real Window Tracking State
  let rawWindowsList = [];
  let rawTrayList = [];
  let currentFrontHwnd = null;
  let currentContextItem = null;
  let currentTrayContextItem = null;
  let activeFlyoutGroup = null;
  let activeHoverGroup = null;
  let hoverDebounceTimer = null;
  let hoverDismissTimer = null;
  let hoverState = 'HIDDEN'; // HIDDEN | HOVER_PENDING | OPENING | VISIBLE | INTERACTING | CLOSING
  let dwmLiveHwnds = new Set();
  let isMouseOverPreview = false;
  let dragHoverTimer = null;
  let dragShowDesktopTimer = null;
  let lastControlActionAt = 0;
  let hasLiveTimerData = false;
  let hasLiveMediaData = false;
  let hasRealBatteryHardware = true;
  let draggedPinIndex = -1;
  let calViewDate = new Date();
  let calSelectedKey = '';
  let cachedNotifs = [];

  const SVG_MIN = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><line x1="3" y1="8.5" x2="13" y2="8.5"/></svg>';
  const SVG_MAX = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2.5" y="2.5" width="11" height="11" rx="2"/></svg>';
  const SVG_RESTORE = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2.5" y="5" width="8.5" height="8.5" rx="1.5"/><path d="M5.5 5V3.5A1.5 1.5 0 0 1 7 2h5.5A1.5 1.5 0 0 1 14 3.5V9a1.5 1.5 0 0 1-1.5 1.5H11"/></svg>';
  const SVG_CLOSE = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><line x1="3.5" y1="3.5" x2="12.5" y2="12.5"/><line x1="12.5" y1="3.5" x2="3.5" y2="12.5"/></svg>';

  // Authentic 3D Fluent & Squircle SVGs (Matching References 1, 2, 3, 4)
  const APP_ICONS = {
    folder: `
      <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
        <defs>
          <linearGradient id="feBackGrad" x1="16" y1="5" x2="16" y2="24" gradientUnits="userSpaceOnUse">
            <stop stop-color="#EAA60B"/><stop offset="1" stop-color="#C78000"/>
          </linearGradient>
          <linearGradient id="feCardGrad" x1="16" y1="9" x2="16" y2="17" gradientUnits="userSpaceOnUse">
            <stop stop-color="#00A4EF"/><stop offset="1" stop-color="#0078D7"/>
          </linearGradient>
          <linearGradient id="feFrontGrad" x1="16" y1="12" x2="16" y2="27" gradientUnits="userSpaceOnUse">
            <stop stop-color="#FFD659"/><stop offset="0.3" stop-color="#FFC533"/><stop offset="1" stop-color="#FFA800"/>
          </linearGradient>
        </defs>
        <path d="M4 6.5C4 5.67 4.67 5 5.5 5H11.8C12.44 5 13.04 5.31 13.41 5.84L14.7 7.66C15.07 8.19 15.67 8.5 16.31 8.5H26.5C27.33 8.5 28 9.17 28 10V22.5C28 23.33 27.33 24 26.5 24H5.5C4.67 24 4 23.33 4 22.5V6.5Z" fill="url(#feBackGrad)"/>
        <rect x="7" y="9" width="18" height="8" rx="1.5" fill="url(#feCardGrad)"/>
        <path d="M3 13.5C3 12.67 3.67 12 4.5 12H27.5C28.33 12 29 12.67 29 13.5V24.5C29 25.88 27.88 27 26.5 27H5.5C4.12 27 3 25.88 3 24.5V13.5Z" fill="url(#feFrontGrad)"/>
      </svg>
    `,
    chrome: `
      <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
        <circle cx="16" cy="16" r="14" fill="#FFFFFF"/>
        <path d="M16 4C21.4 4 25.9 7.5 27.4 12.4H16V16H29.9C29.6 23.6 23.5 29.8 16 30C10.1 30 5.1 26.3 3.1 21.2L8.9 11.2C10.7 6.8 15 4 16 4Z" fill="#EA4335"/>
        <path d="M3.1 21.2C1.8 18 1.8 14.3 3.3 11.2L9.2 21.3L16 28C11.5 28 7.5 25.3 5.4 21.4L3.1 21.2Z" fill="#34A853"/>
        <path d="M29.9 16C29.9 17.5 29.6 19 29 20.4L20.2 20.4C22.4 19.3 23.9 17 23.9 14.4C23.9 13.5 23.7 12.7 23.3 12H27.4C29 13.2 29.9 14.5 29.9 16Z" fill="#FBBC05"/>
        <circle cx="16" cy="16" r="6" fill="#1A73E8"/>
        <circle cx="16" cy="16" r="4.8" fill="#FFFFFF"/>
        <circle cx="16" cy="16" r="4" fill="#1A73E8"/>
      </svg>
    `,
    edge: `
      <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
        <defs>
          <linearGradient id="edgeTealGrad" x1="16.5" y1="2" x2="29" y2="24" gradientUnits="userSpaceOnUse">
            <stop stop-color="#00F0A0"/><stop offset="0.5" stop-color="#00C9B7"/><stop offset="1" stop-color="#0078D7"/>
          </linearGradient>
          <linearGradient id="edgeBlueGrad" x1="4" y1="12" x2="25" y2="28" gradientUnits="userSpaceOnUse">
            <stop stop-color="#0078D7"/><stop offset="0.6" stop-color="#00A4EF"/><stop offset="1" stop-color="#00E5FF"/>
          </linearGradient>
          <linearGradient id="edgeDarkGrad" x1="6" y1="6" x2="18" y2="20" gradientUnits="userSpaceOnUse">
            <stop stop-color="#0B2A63"/><stop offset="0.7" stop-color="#004D99"/><stop offset="1" stop-color="#0078D7"/>
          </linearGradient>
        </defs>
        <path d="M16 3C8.82 3 3 8.82 3 16C3 20.18 4.97 23.9 8.04 26.26C7.38 24.8 7 23.18 7 21.46C7 16.55 10.98 12.57 15.89 12.57H20.5C24.64 12.57 28 9.21 28 5.07C24.7 3.77 20.65 3 16 3Z" fill="url(#edgeDarkGrad)"/>
        <path d="M8.04 26.26C10.33 28.01 13.17 29.04 16.27 28.99C23.36 28.89 29.03 23.08 28.93 15.99C28.91 14.7 28.69 13.46 28.31 12.3C27.09 13.88 25.18 14.89 23.03 14.89H16.4C12.87 14.89 10 17.76 10 21.29C10 23.17 10.82 24.86 12.13 26.03C10.72 26.02 9.34 26.11 8.04 26.26Z" fill="url(#edgeBlueGrad)"/>
        <path d="M28.31 12.3C26.96 8.35 23.23 5.48 18.78 5.1C18.67 5.1 18.55 5.09 18.43 5.09C13.22 5.09 9 9.31 9 14.52C9 15.11 9.06 15.68 9.17 16.24C10.84 14.38 13.25 13.21 15.95 13.21H20.5C24.09 13.21 27.1 15.7 27.87 19C28.58 17.27 28.96 15.37 28.93 13.38C28.89 13.01 28.84 12.65 28.77 12.3H28.31Z" fill="url(#edgeTealGrad)"/>
      </svg>
    `,
    firefox: `
      <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
        <circle cx="16" cy="16" r="13" fill="#FF7139"/>
        <circle cx="16" cy="16" r="9" fill="#0A84FF"/>
        <path d="M16 3C22 3 28 8 28 15C28 22 23 28 16 28C9 28 4 22 4 15C4 9 8 5 13 4C11 6 10 9 11 12C12 10 14 8 16 8C19 8 21 10 21 13C21 17 17 19 14 18C12 21 15 24 18 23C22 22 24 18 24 14C24 9 20 5 16 3Z" fill="#FF9400"/>
      </svg>
    `,
    browser: `
      <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
        <rect x="4" y="4" width="24" height="24" rx="7" fill="#2563EB"/>
        <ellipse cx="16" cy="16" rx="5" ry="10" stroke="#FFFFFF" stroke-width="1.6"/>
        <line x1="6" y1="16" x2="26" y2="16" stroke="#FFFFFF" stroke-width="1.6"/>
        <circle cx="16" cy="16" r="10" stroke="#93C5FD" stroke-width="1.6"/>
      </svg>
    `,
    mail: `
      <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
        <rect x="4" y="4" width="24" height="24" rx="7" fill="#3B82F6"/>
        <rect x="7" y="10" width="18" height="12" rx="2" stroke="#FFFFFF" stroke-width="1.8"/>
        <polyline points="7 11 16 17 25 11" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"/>
      </svg>
    `,
    chat: `
      <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
        <rect x="4" y="4" width="24" height="24" rx="7" fill="#22C55E"/>
        <path d="M10 12C10 10.9 10.9 10 12 10H20C21.1 10 22 10.9 22 12V17C22 18.1 21.1 19 20 19H13L10 22V12Z" fill="#FFFFFF"/>
      </svg>
    `,
    music: `
      <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
        <rect x="4" y="4" width="24" height="24" rx="7" fill="#A855F7"/>
        <circle cx="12" cy="20" r="3" fill="#FFFFFF"/>
        <circle cx="20" cy="17" r="3" fill="#FFFFFF"/>
        <polyline points="15 20 15 11 23 8 23 17" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>
      </svg>
    `,
    notes: `
      <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
        <rect x="4" y="4" width="24" height="24" rx="7" fill="#FBBF24"/>
        <line x1="9" y1="12" x2="23" y2="12" stroke="#78350F" stroke-width="2" stroke-linecap="round"/>
        <line x1="9" y1="16" x2="23" y2="16" stroke="#78350F" stroke-width="2" stroke-linecap="round"/>
        <line x1="9" y1="20" x2="17" y2="20" stroke="#78350F" stroke-width="2" stroke-linecap="round"/>
      </svg>
    `,
    calendar: `
      <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
        <rect x="4" y="4" width="24" height="24" rx="7" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1"/>
        <path d="M4 11C4 7.13 7.13 4 11 4H21C24.87 4 28 7.13 28 11V12H4V11Z" fill="#EF4444"/>
        <text x="16" y="24" font-size="12" font-weight="800" fill="#0F172A" text-anchor="middle" font-family="-apple-system, sans-serif">12</text>
      </svg>
    `,
    ai: `
      <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
        <rect x="4" y="4" width="24" height="24" rx="7" fill="#EA580C"/>
        <text x="16" y="22" font-size="13" font-weight="800" fill="#FFFFFF" text-anchor="middle" font-family="-apple-system, sans-serif">Ai</text>
      </svg>
    `,
    concentric: `
      <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
        <rect x="4" y="4" width="24" height="24" rx="7" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1"/>
        <circle cx="16" cy="16" r="9" stroke="#334155" stroke-width="1.8"/>
        <circle cx="16" cy="16" r="5.5" stroke="#334155" stroke-width="1.8"/>
        <circle cx="16" cy="16" r="2.5" fill="#334155"/>
      </svg>
    `,
    code: `
      <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
        <defs>
          <linearGradient id="vsBlueGrad" x1="6" y1="4" x2="26" y2="28" gradientUnits="userSpaceOnUse">
            <stop stop-color="#007ACC"/><stop offset="1" stop-color="#1F8AD2"/>
          </linearGradient>
        </defs>
        <path d="M23.5 3L8 15L3.5 11.5L2 12.5L7 16L2 19.5L3.5 20.5L8 17L23.5 29L30 25.5V6.5L23.5 3ZM23.5 22.5L13.5 16L23.5 9.5V22.5Z" fill="url(#vsBlueGrad)"/>
      </svg>
    `,
    notepad: `
      <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
        <rect x="5" y="5" width="22" height="24" rx="2.5" fill="#4B77BE"/>
        <rect x="7" y="7" width="18" height="21" rx="1.5" fill="#FDFDFD"/>
        <line x1="10" y1="12" x2="22" y2="12" stroke="#94A3B8" stroke-width="1.5" stroke-linecap="round"/>
        <line x1="10" y1="16" x2="22" y2="16" stroke="#94A3B8" stroke-width="1.5" stroke-linecap="round"/>
        <line x1="10" y1="20" x2="18" y2="20" stroke="#94A3B8" stroke-width="1.5" stroke-linecap="round"/>
      </svg>
    `,
    calc: `
      <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
        <defs>
          <linearGradient id="calcBodyGrad" x1="4" y1="3" x2="28" y2="29" gradientUnits="userSpaceOnUse">
            <stop stop-color="#334155"/><stop offset="1" stop-color="#1E293B"/>
          </linearGradient>
          <linearGradient id="calcScreenGrad" x1="7" y1="6" x2="25" y2="12" gradientUnits="userSpaceOnUse">
            <stop stop-color="#0EA5E9" stop-opacity="0.25"/><stop offset="1" stop-color="#0F172A"/>
          </linearGradient>
          <linearGradient id="calcEqGrad" x1="21" y1="18" x2="25" y2="25.5" gradientUnits="userSpaceOnUse">
            <stop stop-color="#60A5FA"/><stop offset="1" stop-color="#2563EB"/>
          </linearGradient>
        </defs>
        <rect x="4" y="3" width="24" height="26" rx="6" fill="url(#calcBodyGrad)" stroke="rgba(255,255,255,0.2)" stroke-width="1"/>
        <rect x="7" y="6" width="18" height="6" rx="2" fill="url(#calcScreenGrad)"/>
        <rect x="7.5" y="14.2" width="4.2" height="3" rx="1.1" fill="#64748B"/>
        <rect x="13.5" y="14.2" width="4.2" height="3" rx="1.1" fill="#64748B"/>
        <rect x="19.5" y="14.2" width="5" height="3" rx="1.1" fill="#64748B"/>
        <rect x="7.5" y="18.6" width="4.2" height="3" rx="1.1" fill="#475569"/>
        <rect x="13.5" y="18.6" width="4.2" height="3" rx="1.1" fill="#475569"/>
        <rect x="7.5" y="23" width="4.2" height="3" rx="1.1" fill="#475569"/>
        <rect x="13.5" y="23" width="4.2" height="3" rx="1.1" fill="#475569"/>
        <rect x="19.5" y="18.6" width="5" height="7.4" rx="1.3" fill="url(#calcEqGrad)"/>
      </svg>
    `,
    terminal: `
      <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
        <defs>
          <linearGradient id="wtTopGrad" x1="4" y1="4" x2="28" y2="10" gradientUnits="userSpaceOnUse">
            <stop stop-color="#475569"/><stop offset="1" stop-color="#334155"/>
          </linearGradient>
          <linearGradient id="wtBgGrad" x1="4" y1="9" x2="28" y2="28" gradientUnits="userSpaceOnUse">
            <stop stop-color="#1E293B"/><stop offset="1" stop-color="#0F172A"/>
          </linearGradient>
        </defs>
        <rect x="3.5" y="4" width="25" height="24" rx="5" fill="url(#wtBgGrad)" stroke="rgba(255,255,255,0.22)" stroke-width="1"/>
        <path d="M3.5 9C3.5 6.24 5.74 4 8.5 4H23.5C26.26 4 28.5 6.24 28.5 9V10.5H3.5V9Z" fill="url(#wtTopGrad)"/>
        <path d="M9 14.5L14 19L9 23.5" stroke="#38BDF8" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
        <line x1="16.5" y1="23.5" x2="23" y2="23.5" stroke="#F8FAFC" stroke-width="2.4" stroke-linecap="round"/>
      </svg>
    `,
    spotify: `
      <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
        <circle cx="16" cy="16" r="13" fill="#1ED760"/>
        <path d="M9 12C14 10.5 19 11 23 13.5" stroke="#121212" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M10 16C14 14.8 18 15.2 21.5 17.2" stroke="#121212" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M11 20C14 19 17.2 19.3 20 20.8" stroke="#121212" stroke-width="1.8" stroke-linecap="round"/>
      </svg>
    `,
    discord: `
      <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
        <rect x="3" y="3" width="26" height="26" rx="6" fill="#5865F2"/>
        <path d="M21.5 9.5C20.2 8.9 18.9 8.5 17.5 8.3C17.3 8.7 17.1 9.2 17 9.6C15.5 9.4 14 9.4 12.5 9.6C12.4 9.2 12.2 8.7 12 8.3C10.6 8.5 9.3 8.9 8 9.5C5.5 13.2 4.8 16.8 5.1 20.4C6.8 21.6 8.4 22.4 10 22.9C10.4 22.3 10.8 21.7 11.1 21C10.5 20.8 10 20.5 9.5 20.1C9.6 20 9.8 19.9 9.9 19.7C13.2 21.2 16.8 21.2 20.1 19.7C20.2 19.9 20.4 20 20.5 20.1C20 20.5 19.5 20.8 18.9 21C19.2 21.7 19.6 22.3 20 22.9C21.6 22.4 23.2 21.6 24.9 20.4C25.3 16.2 24.1 12.6 21.5 9.5Z" fill="#FFFFFF"/>
      </svg>
    `,
    steam: `
      <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
        <circle cx="16" cy="16" r="13" fill="#171A21"/>
        <path d="M16 4C9.5 4 4.2 9.2 4 15.7L10.4 18.3C11 17.5 12 17 13.1 17C13.2 17 13.4 17 13.5 17L17.5 11.2C17.4 10.8 17.3 10.4 17.3 10C17.3 7.8 19.1 6 21.3 6C23.5 6 25.3 7.8 25.3 10C25.3 12.2 23.5 14 21.3 14C20.8 14 20.4 13.9 20 13.7L14.3 17.7C14.3 17.8 14.3 18 14.3 18.1C14.3 19.8 12.9 21.2 11.2 21.2C10.7 21.2 10.2 21.1 9.8 20.8L4.3 22.8C6.5 26.5 10.9 29 16 29C23.2 29 29 23.2 29 16C29 8.8 23.2 4 16 4Z" fill="#66C0F4"/>
      </svg>
    `,
    settings: `
      <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
        <rect x="4" y="4" width="24" height="24" rx="5" fill="#242831" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
        <line x1="8" y1="11" x2="24" y2="11" stroke="#64748B" stroke-width="2" stroke-linecap="round"/>
        <circle cx="13" cy="11" r="3" fill="#FFFFFF" stroke="#0EA5E9" stroke-width="1.5"/>
        <line x1="8" y1="21" x2="24" y2="21" stroke="#64748B" stroke-width="2" stroke-linecap="round"/>
        <circle cx="19" cy="21" r="3" fill="#FFFFFF" stroke="#0EA5E9" stroke-width="1.5"/>
      </svg>
    `,
    generic: `
      <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
        <rect x="4" y="5" width="24" height="22" rx="5" fill="#1E293B" stroke="rgba(255,255,255,0.2)" stroke-width="1"/>
        <path d="M4 11H28" stroke="rgba(255,255,255,0.2)" stroke-width="1"/>
        <circle cx="8" cy="8" r="1.5" fill="#38BDF8"/>
        <circle cx="12" cy="8" r="1.5" fill="#94A3B8"/>
        <circle cx="16" cy="8" r="1.5" fill="#94A3B8"/>
      </svg>
    `
  };

  // Default Pinned Apps
  const DEFAULT_PINNED_APPS = [
    { id: 'explorer', title: 'File Explorer', icon: 'folder', action: 'explorer.exe' },
    { id: 'browser', title: 'Google Chrome', icon: 'chrome', action: 'chrome.exe' },
    { id: 'edge', title: 'Microsoft Edge', icon: 'edge', action: 'msedge.exe' },
    { id: 'notepad', title: 'Notepad', icon: 'notepad', action: 'notepad.exe' },
    { id: 'calc', title: 'Calculator', icon: 'calc', action: 'calc.exe' }
  ];

  // Helper alias for test runner compatibility
  function resolveIcon(procName, iconHint, iconDataUrl) {
    return renderIconHtml(procName, iconHint, iconDataUrl);
  }

  function renderIconHtml(procName, iconHint, iconDataUrl) {
    // 1. Check custom user override from Settings
    const customKey = activeSettings?.customIcons?.[procName] || activeSettings?.customIcons?.[iconHint];
    if (customKey && APP_ICONS[customKey]) {
      return `<div class="tb-app-icon-svg">${APP_ICONS[customKey]}</div>`;
    }

    // 2. High-res Data URL extracted from Windows Shell / AppxManifest (reject blank/stub PNGs < 620 chars)
    const isValidRealIcon = iconDataUrl && (
      (iconDataUrl.startsWith('data:image') && iconDataUrl.length >= 620) ||
      iconDataUrl.startsWith('http')
    );
    if (isValidRealIcon) {
      return `<img class="tb-app-icon-img" src="${iconDataUrl}" alt="${procName || 'app'}">`;
    }

    // 3. Explicit icon hint match
    if (iconHint && APP_ICONS[iconHint]) {
      return `<div class="tb-app-icon-svg">${APP_ICONS[iconHint]}</div>`;
    }

    // 4. Auto-match by process executable name
    const p = (procName || '').toLowerCase();
    if (p.includes('chrome')) return `<div class="tb-app-icon-svg">${APP_ICONS.chrome}</div>`;
    if (p.includes('edge') || p.includes('msedge')) return `<div class="tb-app-icon-svg">${APP_ICONS.edge}</div>`;
    if (p.includes('firefox')) return `<div class="tb-app-icon-svg">${APP_ICONS.firefox}</div>`;
    if (p.includes('mail') || p.includes('outlook')) return `<div class="tb-app-icon-svg">${APP_ICONS.mail}</div>`;
    if (p.includes('chat') || p.includes('slack') || p.includes('teams') || p.includes('whatsapp')) return `<div class="tb-app-icon-svg">${APP_ICONS.chat}</div>`;
    if (p.includes('music') || p.includes('itunes')) return `<div class="tb-app-icon-svg">${APP_ICONS.music}</div>`;
    if (p.includes('notes') || p.includes('onenote')) return `<div class="tb-app-icon-svg">${APP_ICONS.notes}</div>`;
    if (p.includes('calendar')) return `<div class="tb-app-icon-svg">${APP_ICONS.calendar}</div>`;
    if (p.includes('illustrator') || p.includes('photoshop')) return `<div class="tb-app-icon-svg">${APP_ICONS.ai}</div>`;
    if (p.includes('brave') || p.includes('opera') || p.includes('vivaldi')) return `<div class="tb-app-icon-svg">${APP_ICONS.browser}</div>`;
    if (p.includes('explorer')) return `<div class="tb-app-icon-svg">${APP_ICONS.folder}</div>`;
    if (p.includes('code') || p.includes('devenv') || p.includes('idea')) return `<div class="tb-app-icon-svg">${APP_ICONS.code}</div>`;
    if (p.includes('notepad')) return `<div class="tb-app-icon-svg">${APP_ICONS.notepad}</div>`;
    if (p.includes('calc')) return `<div class="tb-app-icon-svg">${APP_ICONS.calc}</div>`;
    if (p.includes('terminal') || p.includes('powershell') || p.includes('cmd') || p.includes('wt')) return `<div class="tb-app-icon-svg">${APP_ICONS.terminal}</div>`;
    if (p.includes('spotify')) return `<div class="tb-app-icon-svg">${APP_ICONS.spotify}</div>`;
    if (p.includes('discord')) return `<div class="tb-app-icon-svg">${APP_ICONS.discord}</div>`;
    if (p.includes('setting')) return `<div class="tb-app-icon-svg">${APP_ICONS.settings}</div>`;

    return `<div class="tb-app-icon-svg">${APP_ICONS.generic}</div>`;
  }

  // 1. Clock Engine (1s only when Show Seconds enabled; otherwise minute-aligned wakeup)
  function updateClock() {
    if (clockInterval) clearTimeout(clockInterval);
    const now = new Date();
    const isMilitary = activeSettings?.clockFormat === '24h' || activeSettings?.militaryTime === true;
    const showSeconds = activeSettings?.showClockSeconds === true;
    const showDate = activeSettings?.showDate !== false;
    const secStr = showSeconds ? `:${String(now.getSeconds()).padStart(2, '0')}` : '';

    if (activeTheme === 'theme-cyber-status') {
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      let hours = now.getHours();
      let ampm = '';
      if (!isMilitary) {
        ampm = hours >= 12 ? ' PM' : ' AM';
        hours = hours % 12 || 12;
      }
      const mins = String(now.getMinutes()).padStart(2, '0');
      const timeStr = `${days[now.getDay()]} ${now.getDate()} ${months[now.getMonth()]} ${hours}:${mins}${secStr}${ampm}`;
      if (clockTime) clockTime.textContent = timeStr;
      if (clockDate) clockDate.textContent = '';
    } else {
      let hours = now.getHours();
      let ampm = '';
      if (!isMilitary) {
        ampm = hours >= 12 ? ' PM' : ' AM';
        hours = hours % 12 || 12;
      }
      const mins = String(now.getMinutes()).padStart(2, '0');
      const timeStr = `${hours}:${mins}${secStr}${ampm}`;
      const dateStr = showDate ? now.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric', year: 'numeric' }) : '';
      if (clockTime) clockTime.textContent = timeStr;
      if (clockDate) {
        clockDate.textContent = dateStr;
        clockDate.style.display = showDate ? 'block' : 'none';
      }
    }
    const qsClockTimeEl = document.getElementById('tbQsClockTime');
    const qsClockDateEl = document.getElementById('tbQsClockDate');
    if (qsClockTimeEl) {
      let qh = now.getHours();
      let qampm = '';
      if (!isMilitary) { qampm = qh >= 12 ? ' PM' : ' AM'; qh = qh % 12 || 12; }
      qsClockTimeEl.textContent = `${qh}:${String(now.getMinutes()).padStart(2, '0')}${qampm}`;
    }
    if (qsClockDateEl) {
      qsClockDateEl.textContent = now.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
    }
    if (tbClockItem) {
      tbClockItem.dataset.tooltip = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    }

    const nextTick = showSeconds
      ? (1000 - (now.getMilliseconds()))
      : Math.max(1000, (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 40);
    clockInterval = setTimeout(updateClock, nextTick);
  }

  // 2. Battery & System Power Monitor
  function formatBatteryRemaining(lifeSec) {
    const sec = Number(lifeSec);
    if (!Number.isFinite(sec) || sec <= 0 || sec > 172800) return '';
    const totalMin = Math.round(sec / 60);
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  }

  function applyBatteryPayload(bat) {
    if (!bat) return;
    const pct = Math.round(Number(bat.percent ?? 100));
    const remStr = (!bat.charging && bat.lifeSec > 0) ? formatBatteryRemaining(bat.lifeSec) : '';
    const saverStr = bat.saver ? 'Battery saver' : '';
    hasRealBatteryHardware = Boolean(bat.available);
    if (batteryItem && activeSettings?.widgets?.battery !== false) {
      batteryItem.classList.toggle('hidden', !hasRealBatteryHardware);
      const parts = [`${pct}%${bat.charging ? ' (Plugged in)' : ''}`];
      if (remStr) parts.push(`${remStr} remaining`);
      if (saverStr) parts.push(saverStr);
      batteryItem.dataset.tooltip = parts.join(' · ');
    }
    if (batteryPct) batteryPct.textContent = `${pct}%`;
    if (qsBatteryPct) {
      const qsParts = [`${pct}%`];
      if (bat.charging) qsParts.push('Charging');
      else if (remStr) qsParts.push(`${remStr} left`);
      if (saverStr) qsParts.push('Saver');
      qsBatteryPct.textContent = qsParts.join(' · ');
    }
    const qsBatteryBolt = document.getElementById('tbQsBatteryBolt');
    if (qsBatteryBolt) {
      qsBatteryBolt.classList.toggle('hidden', !bat.charging);
    }
    if (batteryDot) {
      batteryDot.classList.toggle('is-charging', Boolean(bat.charging));
    }
    reportDockGeometry();
  }

  function initBattery() {
    window.taskbar?.getBatteryStatus?.().then(applyBatteryPayload).catch(() => { });
    if (navigator.getBattery) {
      navigator.getBattery().then(bat => {
        const update = () => {
          const pct = Math.round(bat.level * 100);
          const desktopNoCell = (bat.charging && pct >= 100 && bat.chargingTime === 0 && bat.dischargingTime === Infinity);
          applyBatteryPayload({ available: !desktopNoCell, percent: pct, charging: bat.charging });
        };
        update();
        bat.addEventListener('levelchange', update);
        bat.addEventListener('chargingchange', update);
      }).catch(() => { });
    }
    window.taskbar?.onPowerResumed?.(() => {
      updateClock();
      window.taskbar?.getBatteryStatus?.().then(applyBatteryPayload).catch(() => {});
      window.taskbar?.getNetState?.().catch(() => {});
    });
  }

  // 3. Multi-Window Grouping Engine (AUMID + Identity + Configurable Combine Mode)
  function isWindowOnCurrentDesktop(win) {
    if (activeSettings?.virtualDesktopFilter === 'all') return true;
    return win?.onCurrentDesktop !== false;
  }

  function resolveCanonicalIdentityKey(w) {
    let rawProc = String(w.proc || w.processName || '').trim().toLowerCase();
    if (rawProc.endsWith('.exe')) rawProc = rawProc.slice(0, -4);
    const aumid = String(w.aumid || '').trim().toLowerCase();
    if (aumid) return `aumid:${aumid}`;
    if (rawProc === 'applicationframehost') {
      return `uwp_${String(w.title || w.hwnd).slice(0, 24).toLowerCase()}`;
    }
    if (rawProc === 'explorer') return 'proc:explorer';
    if (w.path) return `path:${String(w.path).toLowerCase()}`;
    return rawProc ? `proc:${rawProc}` : `win_${w.hwnd}`;
  }

  function groupWindows(rawList) {
    const groups = new Map();
    if (!Array.isArray(rawList)) return groups;

    const combinePref = activeSettings?.combineMode || 'always'; // always | overflow | never
    const maxUncombined = Math.max(4, Math.floor((window.innerWidth - 460) / 42));
    const shouldCombine = combinePref === 'always' || (combinePref === 'overflow' && rawList.length > maxUncombined);

    rawList.forEach(w => {
      if (!w || !w.hwnd) return;
      let rawProc = String(w.proc || w.processName || '').trim().toLowerCase();
      if (rawProc.endsWith('.exe')) rawProc = rawProc.slice(0, -4);

      const key = shouldCombine ? resolveCanonicalIdentityKey(w) : `single:${w.hwnd}`;
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          proc: rawProc || String(w.title || 'App').toLowerCase(),
          title: w.title || w.proc || 'App',
          path: w.path || '',
          aumid: w.aumid || '',
          className: w.className || '',
          icon: w.icon || null,
          windows: [],
          count: 0,
          isActive: false
        });
      }

      const grp = groups.get(key);
      if (w.icon && !grp.icon) grp.icon = w.icon;
      if (w.path && !grp.path) grp.path = w.path;
      if (w.aumid && !grp.aumid) grp.aumid = w.aumid;
      grp.windows.push(w);
      grp.count++;
      const isWinActive = currentFrontHwnd ? (String(w.hwnd) === String(currentFrontHwnd)) : Boolean(w.isActive);
      if (isWinActive) {
        grp.isActive = true;
      }
    });

    return groups;
  }

  function matchPinToGroup(app, windowGroups, claimedGroupKeys) {
    const actionStr = (app.action || app.id || '').toLowerCase();
    const actionFile = actionStr.split(/[\\/]/).pop() || actionStr;
    const actionBase = actionFile.replace('.exe', '');
    const titleStr = (app.title || '').toLowerCase();

    for (const [key, grp] of windowGroups.entries()) {
      if (claimedGroupKeys.has(key)) continue;
      const procName = grp.proc.toLowerCase();
      const pathStr = (grp.path || '').toLowerCase();
      const aumidStr = (grp.aumid || '').toLowerCase();
      const winTitle = (grp.title || '').toLowerCase();
      const isAppFrame = procName === 'applicationframehost';

      if (app.aumid && aumidStr && app.aumid.toLowerCase() === aumidStr) return [key, grp];
      if (actionStr.includes('!') && aumidStr && actionStr.includes(aumidStr)) return [key, grp];

      const isGenericBrowserPin = actionStr === 'browser' || actionStr.startsWith('http://') || actionStr.startsWith('https://');
      const isChromePin = actionBase === 'chrome' || actionBase.includes('googlechrome');
      const isEdgePin = actionBase === 'msedge' || actionBase === 'microsoftedge';
      const isFirefoxPin = actionBase === 'firefox';
      const isBrowserProc = ['chrome', 'msedge', 'firefox', 'brave', 'opera', 'vivaldi'].includes(procName);

      const isCalcPin = actionStr === 'calc:' || actionBase === 'calc' || actionBase === 'calculator' || actionBase === 'calculatorapp';
      const isCalcProc = procName === 'calc' || procName === 'calculatorapp' || aumidStr.includes('windowscalculator') || (isAppFrame && winTitle === 'calculator');
      const isExplorerPin = actionBase === 'explorer' || app.id === 'explorer';
      const isExplorerProc = procName === 'explorer';
      const isTerminalPin = actionBase === 'wt' || actionBase === 'windowsterminal' || actionBase === 'terminal' || app.id === 'terminal';
      const isTerminalProc = procName === 'windowsterminal' || procName === 'wt' || aumidStr.includes('windowsterminal');
      const isNotepadPin = actionBase === 'notepad' || app.id === 'notepad';
      const isNotepadProc = procName === 'notepad' || aumidStr.includes('windowsnotepad');
      const isUwpPin = actionStr.startsWith('shell:appsfolder') || actionStr.startsWith('ms-') || actionStr.includes('!');

      const matchedExactBrowser =
        (isChromePin && procName === 'chrome') ||
        (isEdgePin && procName === 'msedge') ||
        (isFirefoxPin && procName === 'firefox') ||
        (isGenericBrowserPin && isBrowserProc);

      const matchedExactPath = Boolean(actionFile && actionFile.endsWith('.exe') && pathStr.endsWith('\\' + actionFile));
      const matchedExactProc = Boolean(actionBase && actionBase.length >= 2 && procName === actionBase);
      const matchedUwpFrame = Boolean(isAppFrame && isUwpPin && titleStr && winTitle.includes(titleStr));

      if (
        matchedExactBrowser ||
        (isCalcPin && isCalcProc) ||
        (isExplorerPin && isExplorerProc) ||
        (isTerminalPin && isTerminalProc) ||
        (isNotepadPin && isNotepadProc) ||
        matchedExactPath ||
        matchedExactProc ||
        matchedUwpFrame
      ) {
        return [key, grp];
      }
    }
    return null;
  }

  function showAppOverflowFlyout() {
    if (!appOverflowFlyout || !btnAppOverflow) return;
    closeOtherFlyouts(appOverflowFlyout);
    const rect = btnAppOverflow.getBoundingClientRect();
    const fw = 260;
    const left = Math.max(10, Math.min(window.innerWidth - fw - 10, rect.left + rect.width / 2 - fw / 2));
    const isTop = activeSettings?.position === 'top';
    const tbH = getEffectiveBarHeight();
    appOverflowFlyout.style.left = `${Math.round(left)}px`;
    if (isTop) {
      appOverflowFlyout.style.top = `${tbH + 4}px`;
      appOverflowFlyout.style.bottom = 'auto';
    } else {
      appOverflowFlyout.style.bottom = `${tbH + 4}px`;
      appOverflowFlyout.style.top = 'auto';
    }
    appOverflowFlyout.classList.remove('hidden');
    btnAppOverflow.setAttribute('aria-expanded', 'true');
    openFlyoutCanvas(520);
  }

  function hideAppOverflowFlyout() {
    if (appOverflowFlyout) appOverflowFlyout.classList.add('hidden');
    if (btnAppOverflow) btnAppOverflow.setAttribute('aria-expanded', 'false');
    setTimeout(updateMouseIgnoreState, 60);
  }

  if (btnAppOverflow) {
    btnAppOverflow.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!appOverflowFlyout) return;
      if (appOverflowFlyout.classList.contains('hidden')) showAppOverflowFlyout();
      else hideAppOverflowFlyout();
    });
  }

  function applyAdaptiveOverflow() {
    if (!pinnedAppsEl || !btnAppOverflow || !appOverflowGrid) return;
    const btns = Array.from(pinnedAppsEl.querySelectorAll('.tb-app-btn'));
    appOverflowGrid.innerHTML = '';
    btns.forEach(b => {
      b.classList.remove('is-overflowed');
      b.style.display = '';
    });
    btnAppOverflow.classList.add('hidden');
    if (overflowCountEl) overflowCountEl.textContent = '0';

    const styleLimitPx = container && container.style.maxWidth && container.style.maxWidth.endsWith('px')
      ? parseFloat(container.style.maxWidth)
      : 0;
    const cfgLimitPx = activeSettings?.barWidth ? Number(activeSettings.barWidth) : 0;
    const hardBarBudget = styleLimitPx > 0
      ? Math.min(window.innerWidth - 32, styleLimitPx)
      : (cfgLimitPx > 0 ? Math.min(window.innerWidth - 32, cfgLimitPx) : (window.innerWidth - 32));
    const startW = islandStart ? islandStart.offsetWidth : 0;
    const trayW = islandTray ? islandTray.offsetWidth : 0;
    const maxStripPx = Math.max(84, hardBarBudget - startW - trayW - 84);
    let usedPx = 0;
    const overflowed = [];
    for (const btn of btns) {
      const bw = btn.offsetWidth || 38;
      if (usedPx + bw + 4 <= maxStripPx) {
        usedPx += bw + 4;
      } else {
        btn.classList.add('is-overflowed');
        overflowed.push(btn);
      }
    }
    if (overflowed.length > 0) {
      overflowed.forEach(srcBtn => {
        srcBtn.style.display = 'none';
        const clone = srcBtn.cloneNode(true);
        clone.style.display = '';
        clone.addEventListener('click', () => {
          hideAppOverflowFlyout();
          srcBtn.click();
        });
        clone.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          e.stopPropagation();
          hideAppOverflowFlyout();
          srcBtn.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY }));
        });
        appOverflowGrid.appendChild(clone);
      });
      if (overflowCountEl) overflowCountEl.textContent = String(overflowed.length);
      if (overflowFlyoutSub) overflowFlyoutSub.textContent = `${overflowed.length} ${overflowed.length === 1 ? 'app' : 'apps'}`;
      btnAppOverflow.classList.remove('hidden');
    }
  }

  // 4. App Strip Renderer (Pinned Apps + Running Apps)
  function isWindowOnCurrentDisplay(win) {
    if (activeSettings?.multiDisplayFilter !== 'active-display' || !currentDisplayInfo?.bounds) {
      return true;
    }
    const rawCoord = (win?.screen && typeof win.screen === 'string' && !win.screen.startsWith('-32000'))
      ? win.screen
      : (win?.lastScreen || '');
    if (!rawCoord || typeof rawCoord !== 'string' || !rawCoord.includes(',')) {
      return !!currentDisplayInfo.isPrimary;
    }
    const [wl, wt] = rawCoord.split(',').map(Number);
    const { x, y, width, height } = currentDisplayInfo.bounds;
    return wl >= (x - 40) && wl < (x + width - 10) && wt >= (y - 40) && wt < (y + height - 10);
  }

  let lastStripSig = '';

  function computeStripSig(pinnedList, windowGroups) {
    const pSig = pinnedList.map(a => `${a.id}|${a.action}|${a.iconData ? a.iconData.length : 0}|${activeSettings?.customIcons?.[a.action || a.id] || ''}`).join(';');
    const wSig = [];
    for (const [k, g] of windowGroups.entries()) {
      const wins = g.windows.map(w => `${w.hwnd}:${w.isMin ? 1 : 0}${w.isMax ? 1 : 0}${w.isActive ? 1 : 0}${w.isHung ? 1 : 0}:${w.title || ''}`).join(',');
      wSig.push(`${k}=${wins}:${g.icon ? g.icon.length : 0}`);
    }
    return `${activeTheme}|${activeSettings?.combineMode || 'always'}|${activeSettings?.virtualDesktopFilter || 'current'}|${activeSettings?.showPinnedApps !== false}|${activeSettings?.showRunningApps !== false}|${currentFrontHwnd}|${pSig}||${wSig.join(';')}`;
  }

  function renderAppStrip(forceRender = false) {
    if (!pinnedAppsEl) return;

    const showPinned = activeSettings?.showPinnedApps !== false;
    const showRunning = activeSettings?.showRunningApps !== false;
    const pinnedList = showPinned
      ? ((activeSettings?.pinnedApps && Array.isArray(activeSettings.pinnedApps)) ? activeSettings.pinnedApps : DEFAULT_PINNED_APPS)
      : [];

    const filteredWindows = showRunning
      ? rawWindowsList.filter(w => isWindowOnCurrentDisplay(w) && isWindowOnCurrentDesktop(w))
      : [];
    const windowGroups = groupWindows(filteredWindows);

    const nextSig = computeStripSig(pinnedList, windowGroups);
    if (!forceRender && nextSig === lastStripSig && pinnedAppsEl.children.length > 0) {
      return;
    }
    lastStripSig = nextSig;

    pinnedAppsEl.innerHTML = '';
    const claimedGroupKeys = new Set();

    // A. Render Pinned Apps
    pinnedList.forEach((app, pinIdx) => {
      const match = showRunning ? matchPinToGroup(app, windowGroups, claimedGroupKeys) : null;
      const isRunning = Boolean(match);
      const matchedGroup = match ? match[1] : null;
      if (match) claimedGroupKeys.add(match[0]);

      const count = isRunning && matchedGroup ? matchedGroup.count : 0;
      const isActive = isRunning && matchedGroup ? matchedGroup.isActive : false;
      const isHung = Boolean(isRunning && matchedGroup && matchedGroup.windows.some(w => w.isHung));
      const effectiveIcon = (matchedGroup && matchedGroup.icon) || app.iconData || null;

      const anchorKey = 'pin:' + String(app.id || app.title || (matchedGroup && (matchedGroup.key || matchedGroup.proc)) || '').toLowerCase();
      const btn = document.createElement('button');
      btn.className = `tb-app-btn ${isRunning ? 'is-running' : ''} ${isActive ? 'is-active' : ''}${count > 1 ? ' has-multi' : ''}${isHung ? ' is-hung' : ''}`;
      btn.dataset.anchorKey = anchorKey;
      btn.setAttribute('aria-label', app.title || 'App');
      if (activeSettings?.showHoverPreviews === false) {
        btn.title = app.title || 'App';
      } else if (!isRunning) {
        btn.dataset.tooltip = app.title || 'App';
      }

      let badgeHtml = count > 1 ? `<div class="tb-app-badge">${count}</div>` : '';
      btn.innerHTML = `
        <div class="tb-app-icon">${renderIconHtml(app.action || app.id, app.icon, effectiveIcon)}</div>
        <div class="tb-app-indicator"></div>
        ${badgeHtml}
      `;

      // 1. Left-Click (Click-again-to-minimize behavior, restore minimized, & Shift-click new instance)
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        hideContextMenu();
        hideHoverPreview();

        if (e.shiftKey) {
          window.taskbar?.launchApp?.(app.action || app.id);
          return;
        }

        if (isRunning && matchedGroup) {
          if (matchedGroup.count === 1) {
            hideWindowFlyout();
            const win = matchedGroup.windows[0];
            if (win.isMin) {
              win.isMin = false;
              win.isActive = true;
              currentFrontHwnd = win.hwnd;
              renderAppStrip();
              window.taskbar?.restoreWindow?.(win.hwnd);
            } else if (isActive) {
              win.isMin = true;
              win.isActive = false;
              if (currentFrontHwnd === win.hwnd) currentFrontHwnd = null;
              renderAppStrip();
              window.taskbar?.minimizeWindow?.(win.hwnd);
            } else {
              win.isMin = false;
              win.isActive = true;
              currentFrontHwnd = win.hwnd;
              renderAppStrip();
              window.taskbar?.focusWindow?.(win.hwnd);
            }
          } else {
            toggleWindowFlyout(btn, matchedGroup);
          }
        } else {
          window.taskbar?.launchApp?.(app.action || app.id);
        }
      });

      // 2. Middle-Click: New Instance (Ref 3: "Middle click: new window")
      btn.addEventListener('auxclick', (e) => {
        if (e.button === 1) {
          e.stopPropagation();
          e.preventDefault();
          window.taskbar?.launchApp?.(app.action || app.id);
        }
      });

      // 3. Hover: 6-State Preview Trigger
      btn.addEventListener('mouseenter', () => {
        if (activeSettings?.showHoverPreviews === false) return;
        if (hoverDebounceTimer) {
          clearTimeout(hoverDebounceTimer);
          hoverDebounceTimer = null;
        }
        if (isRunning && matchedGroup) {
          if (hoverDismissTimer) {
            clearTimeout(hoverDismissTimer);
            hoverDismissTimer = null;
          }
          const alreadyShowing = (hoverState === 'VISIBLE' || hoverState === 'INTERACTING' || hoverState === 'CLOSING');
          hoverState = 'HOVER_PENDING';
          const baseDelay = Math.max(40, Math.min(500, Number(activeSettings?.hoverPreviewDelayMs ?? 250)));
          const delayMs = alreadyShowing ? Math.min(55, baseDelay) : baseDelay;
          hoverDebounceTimer = setTimeout(() => {
            hoverDebounceTimer = null;
            showHoverPreview(btn, matchedGroup, anchorKey);
          }, delayMs);
        } else {
          showQuickTooltip(btn, app.title || app.id || 'App');
        }
      });
      btn.addEventListener('mouseleave', () => {
        if (hoverDebounceTimer) {
          clearTimeout(hoverDebounceTimer);
          hoverDebounceTimer = null;
        }
        hideQuickTooltip();
        scheduleHideHoverPreview();
      });

      // 4. External File Drag-to-Activate + Reorder Drag Handling
      btn.addEventListener('dragover', (e) => {
        if (draggedPinIndex !== -1) {
          if (draggedPinIndex === pinIdx) return;
          e.preventDefault();
          btn.classList.add('is-drag-over');
          return;
        }
        if (isRunning && matchedGroup) {
          e.preventDefault();
          btn.classList.add('is-drag-target');
          if (!dragHoverTimer) {
            dragHoverTimer = setTimeout(() => {
              dragHoverTimer = null;
              if (matchedGroup.count === 1) {
                const w = matchedGroup.windows[0];
                if (w.isMin) window.taskbar?.restoreWindow?.(w.hwnd);
                else window.taskbar?.focusWindow?.(w.hwnd);
              } else {
                showHoverPreview(btn, matchedGroup);
              }
            }, 550);
          }
        }
      });
      btn.addEventListener('dragleave', () => {
        btn.classList.remove('is-drag-over', 'is-drag-target');
        if (dragHoverTimer) { clearTimeout(dragHoverTimer); dragHoverTimer = null; }
      });

      // 4. Right-Click: Context Menu (Ref 3: "Right click: pin, close")
      btn.addEventListener('contextmenu', (e) => {
        e.stopPropagation();
        e.preventDefault();
        hideWindowFlyout();
        hideHoverPreview();
        const primaryWin = isRunning ? matchedGroup.windows[0] : null;
        showContextMenu(e.clientX, e.clientY, {
          title: isRunning ? (primaryWin?.title || app.title) : app.title,
          hwnd: primaryWin?.hwnd || null,
          allHwnds: isRunning ? matchedGroup.windows.map(w => w.hwnd) : [],
          action: app.action || app.id,
          appId: app.id,
          isPinned: true,
          isRunning,
          isMax: primaryWin?.isMax || false,
          isMin: primaryWin?.isMin || false,
          count,
          iconData: effectiveIcon
        });
      });

      // 5. Drag-to-Reorder Pinned Apps
      btn.draggable = true;
      btn.addEventListener('dragstart', (e) => {
        draggedPinIndex = pinIdx;
        if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
      });
      btn.addEventListener('drop', (e) => {
        e.preventDefault();
        btn.classList.remove('is-drag-over');
        if (draggedPinIndex === -1 || draggedPinIndex === pinIdx) return;
        const nextList = [...pinnedList];
        const [moved] = nextList.splice(draggedPinIndex, 1);
        nextList.splice(pinIdx, 0, moved);
        draggedPinIndex = -1;
        if (!activeSettings) activeSettings = {};
        activeSettings.pinnedApps = nextList;
        renderAppStrip(true);
        window.taskbar?.savePinnedApps?.(nextList);
      });
      btn.addEventListener('dragend', () => {
        draggedPinIndex = -1;
        pinnedAppsEl.querySelectorAll('.is-drag-over').forEach(el => el.classList.remove('is-drag-over'));
      });

      pinnedAppsEl.appendChild(btn);
    });

    // B. Render Unpinned Active Running Window Groups
    windowGroups.forEach(grp => {
      if (claimedGroupKeys.has(grp.key)) return;
      claimedGroupKeys.add(grp.key);

      const isActive = grp.isActive;
      const count = grp.count;
      const primaryWin = grp.windows[0];
      const isHung = grp.windows.some(w => w.isHung);

      const anchorKey = 'grp:' + String(grp.key || grp.proc || primaryWin?.hwnd || primaryWin?.title || '').toLowerCase();
      const btn = document.createElement('button');
      btn.className = `tb-app-btn is-running ${isActive ? 'is-active' : ''}${count > 1 ? ' has-multi' : ''}${isHung ? ' is-hung' : ''}`;
      btn.dataset.anchorKey = anchorKey;
      btn.setAttribute('aria-label', primaryWin?.title || grp.proc || 'Application');
      if (activeSettings?.showHoverPreviews === false) {
        btn.title = primaryWin?.title || grp.proc;
      }

      let badgeHtml = count > 1 ? `<div class="tb-app-badge">${count}</div>` : '';
      btn.innerHTML = `
        <div class="tb-app-icon">${renderIconHtml(grp.proc, null, grp.icon)}</div>
        <div class="tb-app-indicator"></div>
        ${badgeHtml}
      `;

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        hideContextMenu();
        hideHoverPreview();

        if (e.shiftKey) {
          window.taskbar?.launchApp?.(grp.path || grp.proc);
          return;
        }

        if (count === 1) {
          hideWindowFlyout();
          if (primaryWin.isMin) {
            primaryWin.isMin = false;
            primaryWin.isActive = true;
            currentFrontHwnd = primaryWin.hwnd;
            renderAppStrip();
            window.taskbar?.restoreWindow?.(primaryWin.hwnd);
          } else if (isActive) {
            primaryWin.isMin = true;
            primaryWin.isActive = false;
            if (currentFrontHwnd === primaryWin.hwnd) currentFrontHwnd = null;
            renderAppStrip();
            window.taskbar?.minimizeWindow?.(primaryWin.hwnd);
          } else {
            primaryWin.isMin = false;
            primaryWin.isActive = true;
            currentFrontHwnd = primaryWin.hwnd;
            renderAppStrip();
            window.taskbar?.focusWindow?.(primaryWin.hwnd);
          }
        } else {
          toggleWindowFlyout(btn, grp);
        }
      });

      btn.addEventListener('auxclick', (e) => {
        if (e.button === 1) {
          e.stopPropagation();
          e.preventDefault();
          window.taskbar?.launchApp?.(grp.path || grp.proc);
        }
      });

      btn.addEventListener('mouseenter', () => {
        if (activeSettings?.showHoverPreviews === false) return;
        if (hoverDebounceTimer) {
          clearTimeout(hoverDebounceTimer);
          hoverDebounceTimer = null;
        }
        if (hoverDismissTimer) {
          clearTimeout(hoverDismissTimer);
          hoverDismissTimer = null;
        }
        const alreadyShowing = (hoverState === 'VISIBLE' || hoverState === 'INTERACTING' || hoverState === 'CLOSING');
        hoverState = 'HOVER_PENDING';
        const baseDelay = Math.max(40, Math.min(500, Number(activeSettings?.hoverPreviewDelayMs ?? 150)));
        const delayMs = alreadyShowing ? Math.min(55, baseDelay) : baseDelay;
        hoverDebounceTimer = setTimeout(() => {
          hoverDebounceTimer = null;
          showHoverPreview(btn, grp, anchorKey);
        }, delayMs);
      });
      btn.addEventListener('mouseleave', () => {
        if (hoverDebounceTimer) {
          clearTimeout(hoverDebounceTimer);
          hoverDebounceTimer = null;
        }
        scheduleHideHoverPreview();
      });
      btn.addEventListener('dragover', (e) => {
        e.preventDefault();
        btn.classList.add('is-drag-target');
        if (!dragHoverTimer) {
          dragHoverTimer = setTimeout(() => {
            dragHoverTimer = null;
            if (count === 1) {
              if (primaryWin.isMin) window.taskbar?.restoreWindow?.(primaryWin.hwnd);
              else window.taskbar?.focusWindow?.(primaryWin.hwnd);
            } else {
              showHoverPreview(btn, grp);
            }
          }, 550);
        }
      });
      btn.addEventListener('dragleave', () => {
        btn.classList.remove('is-drag-target');
        if (dragHoverTimer) { clearTimeout(dragHoverTimer); dragHoverTimer = null; }
      });

      btn.addEventListener('contextmenu', (e) => {
        e.stopPropagation();
        e.preventDefault();
        hideWindowFlyout();
        hideHoverPreview();
        showContextMenu(e.clientX, e.clientY, {
          title: primaryWin?.title || grp.proc,
          hwnd: primaryWin?.hwnd,
          allHwnds: grp.windows.map(w => w.hwnd),
          action: grp.path || grp.proc,
          appId: null,
          isPinned: false,
          isRunning: true,
          isMax: primaryWin?.isMax || false,
          isMin: primaryWin?.isMin || false,
          count,
          iconData: grp.icon
        });
      });

      pinnedAppsEl.appendChild(btn);
    });

    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => applyAdaptiveOverflow());
    } else {
      applyAdaptiveOverflow();
    }
  }

  // Taskbar strip keyboard navigation (ArrowLeft / ArrowRight / Home / End / Shift+F10)
  if (pinnedAppsEl) {
    pinnedAppsEl.addEventListener('keydown', (e) => {
      const target = e.target?.closest?.('.tb-app-btn');
      if (!target) return;
      const items = Array.from(pinnedAppsEl.querySelectorAll('.tb-app-btn'));
      const idx = items.indexOf(target);
      if (idx === -1) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        items[(idx + 1) % items.length]?.focus();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        items[(idx - 1 + items.length) % items.length]?.focus();
      } else if (e.key === 'Home') {
        e.preventDefault();
        items[0]?.focus();
      } else if (e.key === 'End') {
        e.preventDefault();
        items[items.length - 1]?.focus();
      } else if (e.shiftKey && e.key === 'F10') {
        e.preventDefault();
        const r = target.getBoundingClientRect();
        target.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top }));
      }
    });
  }

  function getEffectiveBarHeight() {
    const style = (activeSettings?.style || 'dock').toLowerCase();
    const theme = (activeSettings?.theme || '').toLowerCase();
    const isEdge = style === 'edge-to-edge' || style === 'full' || style === 'connected' || theme === 'win11-bar' || theme === 'cyber-status';
    const customH = Number(activeSettings?.barHeight);
    if (Number.isFinite(customH) && customH >= 38 && customH <= 64) {
      return isEdge ? customH : (customH + 16);
    }
    if (isEdge) {
      return activeSettings?.size === 'compact' ? 38 : (activeSettings?.size === 'roomy' ? 56 : 48);
    }
    return activeSettings?.size === 'compact' ? 54 : (activeSettings?.size === 'roomy' ? 72 : 64);
  }

  let isCanvasExpanded = false;
  function openFlyoutCanvas(requestedHeight = 520) {
    isCanvasExpanded = true;
    window.taskbar?.expandCanvas?.(requestedHeight);
    window.taskbar?.setPopupOpen?.(true);
    window.taskbar?.setIgnoreMouse?.(false);
    window.taskbar?.notifyHover?.(true);
  }

  const tbContourSvg = document.getElementById('tbContourSvg');
  const tbContourBgPath = document.getElementById('tbContourBgPath');
  const tbContourRimPath = document.getElementById('tbContourRimPath');

  function updateTaskbarContour() {
    if (!container || !tbContourSvg || !tbContourBgPath || !tbContourRimPath) return;
    if (!container.classList.contains('look-connected')) {
      tbContourSvg.style.display = 'none';
      return;
    }
    const w = Math.round(container.offsetWidth || 0);
    const h = Math.round(container.offsetHeight || 48);
    if (w < 20 || h < 20) return;

    tbContourSvg.style.display = 'block';
    tbContourSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const earX = 18;
    const earY = Math.min(12, Math.floor(h * 0.28));
    const r = Math.min(18, Math.max(8, Math.floor(h / 2) - 2));
    const cp1X = Math.round(earX * 0.45);
    const cp2Y = Math.round(earY * 0.55);
    const isTop = document.body?.classList.contains('position-top');

    let bgD, rimD;
    if (isTop) {
      bgD = `M ${-earX} 0 C ${-cp1X} 0, 0 ${cp2Y}, 0 ${earY} L 0 ${h - r} A ${r} ${r} 0 0 0 ${r} ${h} L ${w - r} ${h} A ${r} ${r} 0 0 0 ${w} ${h - r} L ${w} ${earY} C ${w} ${cp2Y}, ${w + cp1X} 0, ${w + earX} 0 Z`;
      rimD = `M ${-earX} 0 C ${-cp1X} 0, 0 ${cp2Y}, 0 ${earY} L 0 ${h - r} A ${r} ${r} 0 0 0 ${r} ${h} L ${w - r} ${h} A ${r} ${r} 0 0 0 ${w} ${h - r} L ${w} ${earY} C ${w} ${cp2Y}, ${w + cp1X} 0, ${w + earX} 0`;
    } else {
      bgD = `M ${-earX} ${h} C ${-cp1X} ${h}, 0 ${h - cp2Y}, 0 ${h - earY} L 0 ${r} A ${r} ${r} 0 0 1 ${r} 0 L ${w - r} 0 A ${r} ${r} 0 0 1 ${w} ${r} L ${w} ${h - earY} C ${w} ${h - cp2Y}, ${w + cp1X} ${h}, ${w + earX} ${h} Z`;
      rimD = `M ${-earX} ${h} C ${-cp1X} ${h}, 0 ${h - cp2Y}, 0 ${h - earY} L 0 ${r} A ${r} ${r} 0 0 1 ${r} 0 L ${w - r} 0 A ${r} ${r} 0 0 1 ${w} ${r} L ${w} ${h - earY} C ${w} ${h - cp2Y}, ${w + cp1X} ${h}, ${w + earX} ${h}`;
    }

    tbContourBgPath.setAttribute('d', bgD);
    tbContourRimPath.setAttribute('d', rimD);

    const fin = document.body?.dataset?.liquidFinish || activeSettings?.liquidGlass?.finish || 'clear';
    const isLight = fin === 'pearl' || document.body?.classList.contains('light-theme');
    const isWebGlActive = container.classList.contains('has-rdev-glass');
    tbContourBgPath.setAttribute('fill', isLight ? 'url(#tbContourGradPearl)' : (fin === 'tinted' ? 'url(#tbContourGradTinted)' : 'url(#tbContourGradDark)'));
    tbContourBgPath.setAttribute('fill-opacity', isWebGlActive ? '0.52' : '1');
    tbContourRimPath.setAttribute('stroke', isLight ? 'rgba(15, 23, 42, 0.16)' : 'rgba(255, 255, 255, 0.22)');
  }

  if (typeof MutationObserver !== 'undefined' && document.body) {
    const bodyThemeMo = new MutationObserver(() => updateTaskbarContour());
    bodyThemeMo.observe(document.body, { attributes: true, attributeFilter: ['data-liquid-finish', 'class', 'data-taskbar-theme'] });
  }

  let lastReportedRectsSig = '';
  let dockGeomRaf = null;
  function scheduleReportDockGeometry() {
    if (dockGeomRaf) return;
    dockGeomRaf = requestAnimationFrame(() => {
      dockGeomRaf = null;
      reportDockGeometry();
    });
  }
  function reportDockGeometry() {
    updateTaskbarContour();
    if (!window.taskbar?.reportDockRect || !container) return;
    const isIslands = container.classList.contains('look-islands');
    const isDock = container.classList.contains('look-dock');
    const targets = isIslands
      ? [islandStart, document.getElementById('tbIslandApps'), islandTray].filter(Boolean)
      : (isDock
        ? [tbDockMainClusterEl, islandTray].filter(Boolean)
        : [container]);
    const wRect = wrapper ? wrapper.getBoundingClientRect() : null;
    const rects = [];
    for (const el of targets) {
      const r = el.getBoundingClientRect();
      if (r && r.width > 4 && r.height > 4) {
        // Compute coordinates relative to un-slid wrapper bounds so .is-hidden translateY never skews hit-test rects
        const top = wRect ? (r.top - wRect.top) : r.top;
        const bottom = wRect ? (r.bottom - wRect.top) : r.bottom;
        rects.push({ left: Math.round(r.left), top: Math.round(top), right: Math.round(r.right), bottom: Math.round(bottom), width: Math.round(r.width), height: Math.round(r.height) });
      }
    }
    if (rects.length > 0) {
      const sig = JSON.stringify(rects);
      if (sig === lastReportedRectsSig) return;
      lastReportedRectsSig = sig;
      window.taskbar.reportDockRect(rects);
    }
  }

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => scheduleReportDockGeometry());
    if (container) ro.observe(container);
    if (tbDockMainClusterEl) ro.observe(tbDockMainClusterEl);
    if (islandStart) ro.observe(islandStart);
    if (islandTray) ro.observe(islandTray);
  }
  if (wrapper) {
    wrapper.addEventListener('transitionend', () => scheduleReportDockGeometry());
  }
  window.addEventListener('resize', () => {
    applyAdaptiveOverflow();
    setTimeout(scheduleReportDockGeometry, 30);
  });

  // 5. Live Hover Preview Controller (Multi-Window Real Live Thumbnails + Cache)
  const lastThumbCache = new Map();

  function populateLiveThumb(hwnd, imgEl, placeholderEl, isMin = false, badgeParent = null) {
    if (!hwnd || !imgEl) return;
    const key = String(hwnd);
    const applyThumb = (dataUrl, isCachedStale = false) => {
      if (dataUrl && dataUrl.startsWith('data:image')) {
        lastThumbCache.set(key, dataUrl);
        if (lastThumbCache.size > 32) {
          const firstKey = lastThumbCache.keys().next().value;
          lastThumbCache.delete(firstKey);
        }
        imgEl.src = dataUrl;
        imgEl.classList.remove('hidden');
        if (placeholderEl) placeholderEl.classList.add('hidden');
        if (badgeParent) {
          let pill = badgeParent.querySelector('.tb-hover-state-badge');
          if (isMin || isCachedStale) {
            if (!pill) {
              pill = document.createElement('span');
              pill.className = 'tb-hover-state-badge';
              badgeParent.appendChild(pill);
            }
            pill.textContent = isMin ? 'Minimized · Saved preview' : 'Saved preview';
          } else if (pill) {
            pill.remove();
          }
        }
      }
    };

    const cached = lastThumbCache.get(key);
    if (cached) applyThumb(cached, isMin);
    if (!window.taskbar?.getWindowThumb) return;
    window.taskbar.getWindowThumb(hwnd).then(dataUrl => {
      if (dataUrl && dataUrl.startsWith('data:image')) {
        applyThumb(dataUrl, isMin);
      }
    }).catch(() => { });
  }

  let dwmSyncRaf = null;
  let hoverCloseAnimTimer = null;
  let lastPreviewAspectKey = '';
  function syncVisibleDwmThumbnails(allowAspectReflow = true) {
    if (!hoverPreview || hoverPreview.classList.contains('hidden') || hoverPreview.classList.contains('is-closing') || !window.taskbar?.syncDwmPreviews) return;
    if (hoverPreview.classList.contains('is-compact-list')) {
      window.taskbar?.clearDwmPreviews?.();
      return;
    }
    const previewRect = hoverPreview.getBoundingClientRect();
    const targets = [];
    if (hoverPreview.classList.contains('is-single-preview')) {
      const tw = document.getElementById('tbHoverThumbnail');
      const w = activeHoverGroup?.windows?.[0];
      if (tw && w?.hwnd && !w.isMin) {
        const r = tw.getBoundingClientRect();
        if (r.width >= 24 && r.height >= 24) {
          targets.push({ el: tw, img: hoverThumbImg, ph: hoverThumbPlaceholder, hwnd: w.hwnd, x: r.left, y: r.top, w: r.width, h: r.height, radius: 7 });
        }
      }
    } else if (hoverCardsRow) {
      const miniCards = Array.from(hoverCardsRow.querySelectorAll('.tb-hover-mini-card'));
      for (const mc of miniCards) {
        if (targets.length >= 4) break;
        const hwnd = mc.dataset.hwnd;
        const isMin = mc.dataset.isMin === '1';
        const tw = mc.querySelector('.tb-hover-mini-thumb');
        if (!tw || !hwnd || isMin) continue;
        const r = tw.getBoundingClientRect();
        if (r.width >= 24 && r.height >= 24 && r.right > previewRect.left + 4 && r.left < previewRect.right - 4) {
          targets.push({ el: tw, img: tw.querySelector('img'), ph: tw.querySelector('.tb-hover-thumb-placeholder'), hwnd, x: r.left, y: r.top, w: r.width, h: r.height, radius: 7 });
        }
      }
    }
    if (targets.length === 0) {
      window.taskbar?.clearDwmPreviews?.();
      return;
    }
    window.taskbar.syncDwmPreviews(targets.map(t => ({ hwnd: t.hwnd, x: t.x, y: t.y, w: t.w, h: t.h, radius: t.radius }))).then(resList => {
      if (!Array.isArray(resList) || hoverPreview.classList.contains('hidden') || hoverPreview.classList.contains('is-closing')) return;
      for (const res of resList) {
        const slot = targets.find(t => String(t.hwnd) === String(res.hwnd));
        if (!slot) continue;
        if (res.available) {
          dwmLiveHwnds.add(String(res.hwnd));
          slot.el.classList.add('has-dwm-live');
          if (slot.img) slot.img.classList.add('hidden');
          if (slot.ph) slot.ph.classList.add('hidden');
          if (allowAspectReflow && hoverPreview.classList.contains('is-single-preview') && res.SrcW > 0 && res.SrcH > 0 && hoverCard) {
            const aspect = res.SrcW / res.SrcH;
            let tw = Math.round(Math.min(304, Math.max(200, 176 * aspect)));
            let th = Math.round(tw / aspect);
            if (th > 196) { th = 196; tw = Math.round(Math.max(200, th * aspect)); }
            if (th < 118) { th = 118; }
            const aspectKey = `${res.hwnd}:${tw}x${th}`;
            if (aspectKey !== lastPreviewAspectKey && (Math.abs(tw - slot.w) >= 4 || Math.abs(th - slot.h) >= 4)) {
              lastPreviewAspectKey = aspectKey;
              hoverCard.style.width = `${tw}px`;
              hoverCard.style.height = `${th}px`;
              hoverPreview.style.width = `${tw + 20}px`;
              const pr = hoverPreview.getBoundingClientRect();
              window.taskbar?.setHoverPreviewState?.(true, {
                left: pr.left, top: pr.top, right: pr.right, bottom: pr.bottom, width: pr.width, height: pr.height
              });
              requestAnimationFrame(() => syncVisibleDwmThumbnails(false));
              return;
            }
          }
        } else {
          slot.el.classList.remove('has-dwm-live');
        }
      }
    }).catch(() => { });
  }

  function showHoverPreview(anchorEl, grp, anchorKey = null) {
    if (!hoverPreview || !grp || !grp.windows?.length || activeSettings?.showHoverPreviews === false) return;
    let resolvedAnchor = (anchorEl && anchorEl.isConnected) ? anchorEl : null;
    if (!resolvedAnchor && anchorKey) {
      const candidates = document.querySelectorAll('.tb-app-btn[data-anchor-key]');
      for (const el of candidates) {
        if (el.dataset.anchorKey === anchorKey && el.isConnected) {
          resolvedAnchor = el;
          break;
        }
      }
    }
    if (!resolvedAnchor || !resolvedAnchor.isConnected) {
      hoverState = 'IDLE';
      return;
    }
    const initRect = resolvedAnchor.getBoundingClientRect();
    if (!initRect || initRect.width < 4) {
      hoverState = 'IDLE';
      return;
    }
    hoverPreview.dataset.anchorKey = anchorKey || '';
    hoverState = 'OPENING';
    if (hoverCloseAnimTimer) {
      clearTimeout(hoverCloseAnimTimer);
      hoverCloseAnimTimer = null;
    }
    hoverPreview.classList.remove('is-closing');
    if (hoverCard) {
      hoverCard.style.width = '';
      hoverCard.style.height = '';
    }
    hoverPreview.style.width = '';
    lastPreviewAspectKey = '';
    ensurePopupGlass('hover');
    if (hoverDismissTimer) {
      clearTimeout(hoverDismissTimer);
      hoverDismissTimer = null;
    }
    hideQuickTooltip();
    closeOtherFlyouts(hoverPreview);
    activeHoverGroup = grp;
    const totalWins = grp.windows.length;
    const isCompactList = totalWins > 8;
    const wins = isCompactList ? grp.windows.slice(0, 16) : grp.windows.slice(0, 8);
    const primaryWin = wins[0];

    const headerEl = hoverPreview.querySelector('.tb-hover-header');
    hoverPreview.classList.toggle('is-single-preview', wins.length === 1);
    hoverPreview.classList.toggle('is-compact-list', isCompactList);
    if (wins.length === 1) {
      if (headerEl) headerEl.classList.remove('hidden');
      if (hoverCard) hoverCard.classList.remove('hidden');
      if (hoverCardsRow) { hoverCardsRow.classList.add('hidden'); hoverCardsRow.innerHTML = ''; }
      if (hoverTitle) {
        hoverTitle.textContent = primaryWin.isHung
          ? `${primaryWin.title || grp.proc || 'Window'} (Not Responding)`
          : (primaryWin.title || grp.proc || 'Window');
      }
      if (hoverIcon) hoverIcon.innerHTML = renderIconHtml(grp.proc, null, grp.icon);
      if (hoverThumbBadge) hoverThumbBadge.innerHTML = renderIconHtml(grp.proc, null, grp.icon);
      if (hoverThumbText) {
        const baseName = primaryWin.title || 'Window';
        hoverThumbText.textContent = primaryWin.isHung
          ? `${baseName} (Not Responding)`
          : (primaryWin.isMin ? `${baseName} (Minimized)` : baseName);
      }
      if (hoverThumbImg) { hoverThumbImg.src = ''; hoverThumbImg.classList.add('hidden'); }
      const thumbWrap = document.getElementById('tbHoverThumbnail');
      thumbWrap?.classList.remove('has-dwm-live');
      thumbWrap?.querySelector('.tb-hover-state-badge')?.remove();
      if (hoverThumbPlaceholder) hoverThumbPlaceholder.classList.remove('hidden');
      if (primaryWin.isMin) {
        populateLiveThumb(primaryWin.hwnd, hoverThumbImg, hoverThumbPlaceholder, true, thumbWrap);
      }
      if (hoverMinBtn) {
        hoverMinBtn.innerHTML = primaryWin.isMin ? SVG_RESTORE : SVG_MIN;
        hoverMinBtn.title = primaryWin.isMin ? 'Restore window' : 'Minimize window';
      }
      if (hoverMaxBtn) {
        hoverMaxBtn.innerHTML = primaryWin.isMax ? SVG_RESTORE : SVG_MAX;
        hoverMaxBtn.title = primaryWin.isMax ? 'Restore window' : 'Maximize window';
      }
      if (hoverCloseBtn) hoverCloseBtn.innerHTML = SVG_CLOSE;
    } else {
      // Multi-window Windows 11 side-by-side live preview cards (scrollable <=8, compact list >8)
      if (headerEl) headerEl.classList.add('hidden');
      if (hoverCard) hoverCard.classList.add('hidden');
      if (hoverCardsRow) {
        hoverCardsRow.innerHTML = '';
        hoverCardsRow.classList.remove('hidden');
        hoverCardsRow.onscroll = () => {
          if (dwmSyncRaf) cancelAnimationFrame(dwmSyncRaf);
          dwmSyncRaf = requestAnimationFrame(() => syncVisibleDwmThumbnails());
        };
        wins.forEach(w => {
          const isAct = currentFrontHwnd ? (String(w.hwnd) === String(currentFrontHwnd)) : Boolean(w.isActive);
          const card = document.createElement('div');
          card.className = `tb-hover-mini-card ${isAct ? 'is-active' : ''}`;
          card.dataset.hwnd = String(w.hwnd);
          card.dataset.isMin = w.isMin ? '1' : '0';
          const wTitleEsc = escHtml(w.title || grp.proc || 'Window');
          card.innerHTML = `
            <div class="tb-hover-header">
              <div class="tb-hover-icon">${renderIconHtml(grp.proc, null, grp.icon)}</div>
              <span class="tb-hover-title">${wTitleEsc}${w.isHung ? ' <span class="tb-hover-hung-badge">(Not Responding)</span>' : ''}${w.isMin ? ' (Minimized)' : ''}</span>
              <div class="tb-hover-actions">
                <button class="tb-hover-btn tb-hover-close-btn tb-mini-close" title="Close">${SVG_CLOSE}</button>
              </div>
            </div>
            <div class="tb-hover-mini-thumb">
              <img class="hidden" src="" alt="${wTitleEsc}">
              <div class="tb-hover-thumb-placeholder">
                <div class="tb-hover-thumb-badge">${renderIconHtml(grp.proc, null, grp.icon)}</div>
              </div>
            </div>
          `;
          const miniThumbWrap = card.querySelector('.tb-hover-mini-thumb');
          const thumbImg = miniThumbWrap?.querySelector('img');
          const thumbPh = miniThumbWrap?.querySelector('.tb-hover-thumb-placeholder');
          if (!isCompactList && w.isMin) {
            populateLiveThumb(w.hwnd, thumbImg, thumbPh, true, miniThumbWrap);
          }

          card.addEventListener('click', (e) => {
            e.stopPropagation();
            lastControlActionAt = Date.now();
            window.taskbar?.focusWindow?.(w.hwnd);
            hideHoverPreview();
          });
          card.querySelector('.tb-mini-close')?.addEventListener('click', (e) => {
            e.stopPropagation();
            lastControlActionAt = Date.now();
            rawWindowsList = rawWindowsList.filter(x => x.hwnd !== w.hwnd);
            renderAppStrip(true);
            window.taskbar?.closeWindow?.(w.hwnd);
            hideHoverPreview();
          });
          hoverCardsRow.appendChild(card);
        });
      }
    }

    let liveAnchor = (resolvedAnchor && resolvedAnchor.isConnected) ? resolvedAnchor : null;
    if (!liveAnchor && anchorKey) {
      const candidates = document.querySelectorAll('.tb-app-btn[data-anchor-key]');
      for (const el of candidates) {
        if (el.dataset.anchorKey === anchorKey && el.isConnected) {
          liveAnchor = el;
          break;
        }
      }
    }
    const rect = liveAnchor ? liveAnchor.getBoundingClientRect() : null;
    if (!rect || rect.width < 4) {
      hideHoverPreview();
      return;
    }
    const previewWidth = isCompactList ? 310 : (wins.length > 1 ? Math.min(860, wins.length * 216 + 20) : 288);
    const computePosX = (anchorRect) => {
      const rawCenter = anchorRect.left + anchorRect.width / 2 - previewWidth / 2;
      return Math.round(Math.max(10, Math.min(window.innerWidth - previewWidth - 10, rawCenter)));
    };
    const posX = computePosX(rect);
    const isTop = activeSettings?.position === 'top';
    const tbH = getEffectiveBarHeight();

    hoverPreview.style.left = `${posX}px`;
    if (isTop) {
      hoverPreview.style.top = `${tbH + 4}px`;
      hoverPreview.style.bottom = 'auto';
    } else {
      hoverPreview.style.bottom = `${tbH + 4}px`;
      hoverPreview.style.top = 'auto';
    }
    hoverPreview.classList.remove('hidden');
    hoverPreview.classList.remove('is-open');
    hoverState = 'VISIBLE';
    openFlyoutCanvas(520);
    requestAnimationFrame(() => {
      if (!hoverPreview.classList.contains('hidden') && !hoverPreview.classList.contains('is-closing')) {
        hoverPreview.classList.add('is-open');
      }
    });

    const finalizePreviewBoundsAndDwm = () => {
      if (hoverPreview.classList.contains('hidden')) return;
      let curAnchor = (liveAnchor && liveAnchor.isConnected) ? liveAnchor : null;
      if (!curAnchor && anchorKey) {
        const candidates = document.querySelectorAll('.tb-app-btn[data-anchor-key]');
        for (const el of candidates) {
          if (el.dataset.anchorKey === anchorKey && el.isConnected) {
            curAnchor = el;
            break;
          }
        }
      }
      if (curAnchor) {
        const ar = curAnchor.getBoundingClientRect();
        if (ar && ar.width >= 4) {
          hoverPreview.style.left = `${computePosX(ar)}px`;
        }
      }
      const r = hoverPreview.getBoundingClientRect();
      window.taskbar?.setHoverPreviewState?.(true, {
        left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height
      });
      syncVisibleDwmThumbnails();
    };

    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        if (hoverPreview.classList.contains('hidden')) return;
        const r = hoverPreview.getBoundingClientRect();
        window.taskbar?.setHoverPreviewState?.(true, {
          left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height
        });
        if (window.innerHeight >= 260) {
          syncVisibleDwmThumbnails();
          setTimeout(() => finalizePreviewBoundsAndDwm(), 50);
        } else if (typeof window.taskbar?.onCanvasResized === 'function') {
          let synced = false;
          let fallbackTimer = null;
          let unsub = null;
          const runSync = () => {
            if (synced) return;
            synced = true;
            if (fallbackTimer) clearTimeout(fallbackTimer);
            unsub?.();
            requestAnimationFrame(() => finalizePreviewBoundsAndDwm());
          };
          unsub = window.taskbar.onCanvasResized((info) => {
            if (!info || Number(info.height || window.innerHeight) >= 260) {
              runSync();
            }
          });
          fallbackTimer = setTimeout(runSync, 180);
        } else {
          setTimeout(() => finalizePreviewBoundsAndDwm(), 80);
        }
      });
    }
  }

  function hideHoverPreview() {
    hoverState = 'CLOSING';
    if (hoverDebounceTimer) {
      clearTimeout(hoverDebounceTimer);
      hoverDebounceTimer = null;
    }
    if (hoverDismissTimer) {
      clearTimeout(hoverDismissTimer);
      hoverDismissTimer = null;
    }
    if (hoverCloseAnimTimer) {
      clearTimeout(hoverCloseAnimTimer);
      hoverCloseAnimTimer = null;
    }
    if (dwmSyncRaf) {
      cancelAnimationFrame(dwmSyncRaf);
      dwmSyncRaf = null;
    }
    isMouseOverPreview = false;
    dwmLiveHwnds.clear();
    activeHoverGroup = null;
    hoverState = 'HIDDEN';
    window.taskbar?.clearDwmPreviews?.();
    window.taskbar?.setHoverPreviewState?.(false, null);
    if (hoverPreview && !hoverPreview.classList.contains('hidden')) {
      hoverPreview.classList.remove('is-open');
      hoverPreview.classList.add('is-closing');
      hoverCloseAnimTimer = setTimeout(() => {
        hoverCloseAnimTimer = null;
        if (hoverState === 'HIDDEN' && hoverPreview) {
          hoverPreview.classList.add('hidden');
          hoverPreview.classList.remove('is-closing');
        }
        updateMouseIgnoreState();
      }, 135);
    } else {
      setTimeout(updateMouseIgnoreState, 60);
    }
  }

  function scheduleHideHoverPreview() {
    if (hoverDismissTimer) clearTimeout(hoverDismissTimer);
    hoverState = 'CLOSING';
    hoverDismissTimer = setTimeout(() => {
      hoverDismissTimer = null;
      if (!isMouseOverPreview) {
        hideHoverPreview();
      } else {
        hoverState = 'INTERACTING';
      }
    }, 200);
  }

  if (hoverPreview) {
    hoverPreview.addEventListener('mouseenter', () => {
      isMouseOverPreview = true;
      hoverState = 'INTERACTING';
      if (hoverDismissTimer) {
        clearTimeout(hoverDismissTimer);
        hoverDismissTimer = null;
      }
    });
    hoverPreview.addEventListener('mouseleave', () => {
      isMouseOverPreview = false;
      scheduleHideHoverPreview();
    });
  }

  if (hoverCard) {
    hoverCard.addEventListener('click', (e) => {
      e.stopPropagation();
      if (activeHoverGroup?.windows?.[0]?.hwnd) {
        window.taskbar?.focusWindow?.(activeHoverGroup.windows[0].hwnd);
      }
      hideHoverPreview();
    });
  }

  if (hoverMinBtn) {
    hoverMinBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      lastControlActionAt = Date.now();
      const primaryWin = activeHoverGroup?.windows?.[0];
      if (primaryWin?.hwnd) {
        if (primaryWin.isMin) {
          primaryWin.isMin = false;
          primaryWin.isActive = true;
          currentFrontHwnd = primaryWin.hwnd;
          window.taskbar?.restoreWindow?.(primaryWin.hwnd);
        } else {
          primaryWin.isMin = true;
          primaryWin.isActive = false;
          if (String(currentFrontHwnd) === String(primaryWin.hwnd)) currentFrontHwnd = null;
          window.taskbar?.minimizeWindow?.(primaryWin.hwnd);
        }
        renderAppStrip(true);
      }
      hideHoverPreview();
    });
  }

  if (hoverMaxBtn) {
    hoverMaxBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      lastControlActionAt = Date.now();
      const primaryWin = activeHoverGroup?.windows?.[0];
      if (primaryWin?.hwnd) {
        if (primaryWin.isMax) {
          primaryWin.isMax = false;
          window.taskbar?.restoreWindow?.(primaryWin.hwnd);
        } else {
          primaryWin.isMax = true;
          primaryWin.isMin = false;
          primaryWin.isActive = true;
          currentFrontHwnd = primaryWin.hwnd;
          window.taskbar?.maximizeWindow?.(primaryWin.hwnd);
        }
        renderAppStrip(true);
      }
      hideHoverPreview();
    });
  }

  if (hoverCloseBtn) {
    hoverCloseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const primaryWin = activeHoverGroup?.windows?.[0];
      if (primaryWin?.hwnd) {
        const h = primaryWin.hwnd;
        rawWindowsList = rawWindowsList.filter(x => x.hwnd !== h);
        renderAppStrip();
        window.taskbar?.closeWindow?.(h);
      }
      hideHoverPreview();
    });
  }

  // 6. Multi-Window Acrylic Preview Flyout Controller
  function toggleWindowFlyout(anchorEl, grp) {
    if (!windowFlyout) return;
    if (activeFlyoutGroup === grp && !windowFlyout.classList.contains('hidden')) {
      hideWindowFlyout();
      return;
    }
    showWindowFlyout(anchorEl, grp);
  }

  function showWindowFlyout(anchorEl, grp) {
    if (!windowFlyout || !grp) return;
    closeOtherFlyouts(windowFlyout);
    ensurePopupGlass('winFlyout');
    activeFlyoutGroup = grp;

    if (flyoutTitle) flyoutTitle.textContent = grp.proc || grp.title || 'Application';
    if (flyoutCount) flyoutCount.textContent = `${grp.count} windows`;
    if (flyoutAppIcon) flyoutAppIcon.innerHTML = renderIconHtml(grp.proc, null, grp.icon);

    if (flyoutList) {
      flyoutList.innerHTML = '';
      grp.windows.forEach(win => {
        const item = document.createElement('div');
        const isActiveWin = currentFrontHwnd ? (String(win.hwnd) === String(currentFrontHwnd)) : Boolean(win.isActive);
        item.className = `tb-flyout-item ${isActiveWin ? 'is-active' : ''}`;
        item.innerHTML = `
          <div class="tb-flyout-item-title" title="${win.title || grp.proc}">${win.title || grp.proc}</div>
          <div class="tb-flyout-controls">
            <button class="tb-flyout-btn tb-flyout-min-btn" title="${win.isMin ? 'Restore window' : 'Minimize window'}">${win.isMin ? SVG_RESTORE : SVG_MIN}</button>
            <button class="tb-flyout-btn tb-flyout-max-btn" title="${win.isMax ? 'Restore window' : 'Maximize window'}">${win.isMax ? SVG_RESTORE : SVG_MAX}</button>
            <button class="tb-flyout-btn tb-flyout-close-btn" title="Close window">${SVG_CLOSE}</button>
          </div>
        `;

        item.addEventListener('click', (e) => {
          e.stopPropagation();
          win.isMin = false;
          win.isActive = true;
          currentFrontHwnd = win.hwnd;
          renderAppStrip();
          window.taskbar?.focusWindow?.(win.hwnd);
          hideWindowFlyout();
        });

        const minBtn = item.querySelector('.tb-flyout-min-btn');
        if (minBtn) {
          minBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (win.isMin) {
              win.isMin = false;
              win.isActive = true;
              currentFrontHwnd = win.hwnd;
              renderAppStrip();
              window.taskbar?.restoreWindow?.(win.hwnd);
            } else {
              win.isMin = true;
              win.isActive = false;
              if (currentFrontHwnd === win.hwnd) currentFrontHwnd = null;
              renderAppStrip();
              window.taskbar?.minimizeWindow?.(win.hwnd);
            }
            hideWindowFlyout();
          });
        }

        const maxBtn = item.querySelector('.tb-flyout-max-btn');
        if (maxBtn) {
          maxBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (win.isMax) {
              win.isMax = false;
              renderAppStrip();
              window.taskbar?.restoreWindow?.(win.hwnd);
            } else {
              win.isMax = true;
              win.isMin = false;
              win.isActive = true;
              currentFrontHwnd = win.hwnd;
              renderAppStrip();
              window.taskbar?.maximizeWindow?.(win.hwnd);
            }
            hideWindowFlyout();
          });
        }

        const closeBtn = item.querySelector('.tb-flyout-close-btn');
        if (closeBtn) {
          closeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            rawWindowsList = rawWindowsList.filter(x => x.hwnd !== win.hwnd);
            renderAppStrip();
            window.taskbar?.closeWindow?.(win.hwnd);
            item.remove();
            grp.count--;
            if (flyoutCount) flyoutCount.textContent = `${grp.count} windows`;
            if (grp.count <= 0) hideWindowFlyout();
          });
        }

        flyoutList.appendChild(item);
      });
    }

    const rect = anchorEl.getBoundingClientRect();
    const flyoutWidth = 260;
    const posX = Math.max(10, Math.min(window.innerWidth - flyoutWidth - 10, rect.left + rect.width / 2 - flyoutWidth / 2));
    const isTop = activeSettings?.position === 'top';
    const tbH = getEffectiveBarHeight();

    windowFlyout.style.left = `${posX}px`;
    if (isTop) {
      windowFlyout.style.top = `${tbH + 4}px`;
      windowFlyout.style.bottom = 'auto';
    } else {
      windowFlyout.style.bottom = `${tbH + 4}px`;
      windowFlyout.style.top = 'auto';
    }
    windowFlyout.classList.remove('hidden');
    openFlyoutCanvas(520);
  }

  function hideWindowFlyout() {
    if (windowFlyout) windowFlyout.classList.add('hidden');
    activeFlyoutGroup = null;
    setTimeout(updateMouseIgnoreState, 60);
  }

  // 7. Context Menu Controller (Exact Match with Reference 3)
  function showContextMenu(x, y, item) {
    if (!contextMenu) return;
    closeOtherFlyouts(contextMenu);
    currentContextItem = item;

    if (ctxTitle) {
      let t = item.title || 'Application';
      if (t.length > 28) t = t.substring(0, 26) + '...';
      ctxTitle.textContent = t;
    }

    if (ctxWinList) {
      ctxWinList.innerHTML = '';
      if (item.isRunning && Array.isArray(item.allHwnds) && item.allHwnds.length > 0) {
        ctxWinList.classList.remove('hidden');
        item.allHwnds.slice(0, 5).forEach(h => {
          const wObj = rawWindowsList.find(x => String(x.hwnd) === String(h));
          const isAct = currentFrontHwnd ? String(h) === String(currentFrontHwnd) : Boolean(wObj?.isActive);
          const row = document.createElement('button');
          row.className = `tb-ctx-winitem ${isAct ? 'is-active' : ''}`;
          const wTitleSafe = escHtml(wObj?.title || item.title || 'Window');
          row.innerHTML = `<span class="tb-ctx-windot"></span><span class="tb-ctx-wintitle">${wTitleSafe}${wObj?.isHung ? ' (Not Responding)' : ''}</span>`;
          row.addEventListener('click', (e) => {
            e.stopPropagation();
            lastControlActionAt = Date.now();
            window.taskbar?.focusWindow?.(h);
            hideContextMenu();
          });
          ctxWinList.appendChild(row);
        });
      } else {
        ctxWinList.classList.add('hidden');
      }
    }

    if (ctxJumpListSection && ctxJumpListItems) {
      ctxJumpListSection.classList.add('hidden');
      ctxJumpListItems.innerHTML = '';
      if (window.taskbar?.getJumpList && item.action) {
        const ctxRef = item;
        window.taskbar.getJumpList({ exe: String(item.action).split(/[\\/]/).pop(), title: item.title || '' }).then(jItems => {
          if (currentContextItem !== ctxRef || !Array.isArray(jItems) || jItems.length === 0 || contextMenu.classList.contains('hidden')) return;
          ctxJumpListItems.innerHTML = '';
          jItems.slice(0, 5).forEach(ji => {
            const jBtn = document.createElement('button');
            jBtn.className = 'tb-ctx-jump-item';
            jBtn.title = ji.path || ji.name;
            jBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg><span class="tb-ctx-jump-name">${escHtml(ji.name || ji.path)}</span>`;
            jBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              if (ji.path) window.taskbar?.launchApp?.(ji.path);
              hideContextMenu();
            });
            ctxJumpListItems.appendChild(jBtn);
          });
          ctxJumpListSection.classList.remove('hidden');
        }).catch(() => { });
      }
    }

    if (ctxAdmin) {
      ctxAdmin.style.display = item.action ? 'flex' : 'none';
    }
    if (ctxOpenLocation) {
      const act = String(item.action || '');
      const hasFileLoc = Boolean(act && (act.includes('\\') || act.includes('/') || act.endsWith('.exe')));
      ctxOpenLocation.style.display = hasFileLoc ? 'flex' : 'none';
    }

    if (ctxPin && ctxPinText) {
      ctxPinText.textContent = item.isPinned ? 'Unpin from taskbar' : 'Pin to taskbar';
      ctxPin.style.display = 'flex';
    }

    if (ctxRestore) {
      ctxRestore.style.display = item.isRunning ? 'flex' : 'none';
      const span = ctxRestore.querySelector('span');
      if (span) span.textContent = item.count > 1 ? 'Restore all windows' : 'Restore';
    }
    if (ctxMinimize) {
      ctxMinimize.style.display = item.isRunning ? 'flex' : 'none';
      const span = ctxMinimize.querySelector('span');
      if (span) span.textContent = item.count > 1 ? 'Minimize all windows' : 'Minimize';
    }
    if (ctxMaximize) {
      ctxMaximize.style.display = item.isRunning ? 'flex' : 'none';
    }
    if (ctxCloseText) {
      ctxCloseText.textContent = item.count > 1 ? `Close all ${item.count} windows` : 'Close window';
    }

    const menuWidth = 200;
    const posX = Math.max(10, Math.min(window.innerWidth - menuWidth - 10, x - menuWidth / 2));
    const isTop = activeSettings?.position === 'top';
    const tbH = getEffectiveBarHeight();

    contextMenu.style.left = `${posX}px`;
    if (isTop) {
      contextMenu.style.top = `${tbH + 4}px`;
      contextMenu.style.bottom = 'auto';
    } else {
      contextMenu.style.bottom = `${tbH + 4}px`;
      contextMenu.style.top = 'auto';
    }
    contextMenu.classList.remove('hidden');
    openFlyoutCanvas(520);
  }

  function hideContextMenu() {
    if (contextMenu) contextMenu.classList.add('hidden');
    currentContextItem = null;
    setTimeout(updateMouseIgnoreState, 60);
  }

  // 7b. System Tray Overflow Flyout Controller (Windows 11 Authentic Overflow Grid)
  function hideTrayContextMenu() {
    if (trayContextMenu) trayContextMenu.classList.add('hidden');
    currentTrayContextItem = null;
    setTimeout(updateMouseIgnoreState, 60);
  }

  function showTrayContextMenu(x, y, trayItem) {
    if (!trayContextMenu || !trayItem) return;
    currentTrayContextItem = trayItem;
    if (trayCtxTitle) {
      let t = trayItem.title || trayItem.name || 'Tray App';
      if (t.length > 26) t = t.substring(0, 24) + '...';
      trayCtxTitle.textContent = t;
    }
    if (trayCtxFolder) {
      const p = trayItem.resolvedPath || trayItem.cleanPath || '';
      trayCtxFolder.style.display = p ? 'flex' : 'none';
    }
    const menuWidth = 185;
    const posX = Math.max(10, Math.min(window.innerWidth - menuWidth - 10, x - menuWidth / 2));
    const isTop = activeSettings?.position === 'top';
    const tbH = getEffectiveBarHeight();
    trayContextMenu.style.left = `${posX}px`;
    if (isTop) {
      trayContextMenu.style.top = `${tbH + 4}px`;
      trayContextMenu.style.bottom = 'auto';
    } else {
      trayContextMenu.style.bottom = `${tbH + 4}px`;
      trayContextMenu.style.top = 'auto';
    }
    trayContextMenu.classList.remove('hidden');
    openFlyoutCanvas(520);
  }

  function triggerTrayItemAction(trayItem) {
    if (!trayItem) return;
    const pKey = (trayItem.name || '').toLowerCase();
    const openWin = rawWindowsList.find(w => {
      const wp = (w.proc || w.processName || '').toLowerCase();
      return wp === pKey || (pKey.includes('whatsapp') && wp.includes('whatsapp')) || (pKey.includes('copilot') && wp.includes('copilot'));
    });
    if (openWin && openWin.hwnd) {
      lastControlActionAt = Date.now();
      if (openWin.isMin) {
        window.taskbar?.restoreWindow?.(openWin.hwnd);
      } else {
        window.taskbar?.focusWindow?.(openWin.hwnd);
      }
      return;
    }
    if (window.taskbar?.activateTrayApp) {
      window.taskbar.activateTrayApp(trayItem);
      return;
    }
    const launchTarget = trayItem.aumid
      ? `shell:AppsFolder\\${trayItem.aumid}`
      : (trayItem.resolvedPath || trayItem.cleanPath || trayItem.path || trayItem.name);
    if (launchTarget) {
      window.taskbar?.launchApp?.(launchTarget);
    }
  }

  function renderPromotedTrayApps() {
    if (!promotedTrayEl) return;
    promotedTrayEl.innerHTML = '';
    const limit = activeSettings?.promotedTrayLimit !== undefined ? Math.max(0, Math.min(8, Number(activeSettings.promotedTrayLimit))) : 0;
    if (limit === 0 || !Array.isArray(rawTrayList) || rawTrayList.length === 0) return;
    // Surface up to N most useful tray apps inline (promoted first, then real PNG items)
    const ranked = [...rawTrayList].sort((a, b) => {
      const aScore = (a.isPromoted ? 2 : 0) + ((a.icon && a.icon.length >= 220) ? 1 : 0);
      const bScore = (b.isPromoted ? 2 : 0) + ((b.icon && b.icon.length >= 220) ? 1 : 0);
      return bScore - aScore;
    }).slice(0, limit);

    ranked.forEach(trayItem => {
      const btn = document.createElement('button');
      btn.className = 'tb-promoted-tray-btn';
      const displayLabel = (trayItem.title || trayItem.name || 'Tray App').trim();
      btn.title = displayLabel;
      const hasRealIcon = trayItem.icon && trayItem.icon.startsWith('data:image') && trayItem.icon.length >= 220;
      btn.innerHTML = hasRealIcon
        ? `<img src="${trayItem.icon}" alt="${displayLabel}">`
        : `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="3"/></svg>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerTrayItemAction(trayItem);
      });
      btn.addEventListener('contextmenu', (e) => {
        e.stopPropagation();
        e.preventDefault();
        hideSystemTrayFlyout();
        showTrayContextMenu(e.clientX, e.clientY, trayItem);
      });
      promotedTrayEl.appendChild(btn);
    });
  }

  if (trayCtxOpen) {
    trayCtxOpen.addEventListener('click', (e) => {
      e.stopPropagation();
      const target = currentTrayContextItem;
      hideTrayContextMenu();
      triggerTrayItemAction(target);
    });
  }
  if (trayCtxFolder) {
    trayCtxFolder.addEventListener('click', (e) => {
      e.stopPropagation();
      const p = currentTrayContextItem?.resolvedPath || currentTrayContextItem?.cleanPath || '';
      hideTrayContextMenu();
      if (p) window.taskbar?.openFileLocation?.(p);
    });
  }
  if (trayCtxQuit) {
    trayCtxQuit.addEventListener('click', (e) => {
      e.stopPropagation();
      const pName = currentTrayContextItem?.name;
      hideTrayContextMenu();
      if (pName) {
        rawTrayList = rawTrayList.filter(x => (x.name || '').toLowerCase() !== pName.toLowerCase());
        renderTrayFlyout();
        window.taskbar?.quitTrayApp?.(pName);
      }
    });
  }

  const trayHoverName = document.getElementById('tbTrayHoverName');
  const trayRefreshBtn = document.getElementById('tbTrayRefreshBtn');
  const TRAY_DEFAULT_HINT = 'Click icon to open • Right-click for options';

  if (trayRefreshBtn) {
    trayRefreshBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (window.taskbar?.getTrayApps) {
        window.taskbar.getTrayApps().then(list => {
          if (Array.isArray(list)) {
            rawTrayList = list;
            renderTrayFlyout();
          }
        }).catch(() => { });
      }
    });
  }

  function renderTrayFlyout() {
    if (!trayAppsGrid) return;
    trayAppsGrid.innerHTML = '';
    if (trayFlyoutCount) trayFlyoutCount.textContent = rawTrayList.length;
    if (trayHoverName) trayHoverName.textContent = TRAY_DEFAULT_HINT;

    if (!rawTrayList.length) {
      trayAppsGrid.innerHTML = '<div class="tb-tray-app-empty">No hidden tray apps active</div>';
      return;
    }

    rawTrayList.forEach(trayItem => {
      const itemBtn = document.createElement('button');
      itemBtn.className = 'tb-tray-app-item';
      const displayLabel = (trayItem.title || trayItem.name || 'App').trim();
      itemBtn.title = displayLabel;
      itemBtn.setAttribute('aria-label', displayLabel);

      const hasRealIcon = trayItem.icon && trayItem.icon.startsWith('data:image') && trayItem.icon.length >= 220;
      const iconHtml = hasRealIcon
        ? `<img src="${trayItem.icon}" alt="${displayLabel}">`
        : `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="3"/></svg>`;
      itemBtn.innerHTML = iconHtml;

      itemBtn.addEventListener('mouseenter', () => {
        if (trayHoverName) trayHoverName.textContent = displayLabel;
      });
      itemBtn.addEventListener('mouseleave', () => {
        if (trayHoverName) trayHoverName.textContent = TRAY_DEFAULT_HINT;
      });

      itemBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        hideSystemTrayFlyout();
        triggerTrayItemAction(trayItem);
      });

      itemBtn.addEventListener('contextmenu', (e) => {
        e.stopPropagation();
        e.preventDefault();
        hideSystemTrayFlyout();
        showTrayContextMenu(e.clientX, e.clientY, trayItem);
      });

      trayAppsGrid.appendChild(itemBtn);
    });
  }

  function toggleSystemTrayFlyout(anchorEl) {
    if (!systemTrayFlyout) return;
    if (systemTrayFlyout.classList.contains('hidden')) {
      showSystemTrayFlyout(anchorEl);
    } else {
      hideSystemTrayFlyout();
    }
  }

  function showSystemTrayFlyout(anchorEl) {
    if (!systemTrayFlyout) return;
    closeOtherFlyouts(systemTrayFlyout);
    ensurePopupGlass('tray');
    renderTrayFlyout();
    systemTrayFlyout.classList.remove('hidden');

    const target = anchorEl || btnChevron;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    const flyoutWidth = 244;

    let left = rect.left + (rect.width / 2) - (flyoutWidth / 2);
    if (left + flyoutWidth > window.innerWidth - 10) left = window.innerWidth - flyoutWidth - 10;
    if (left < 10) left = 10;

    const isTop = activeSettings?.position === 'top';
    const tbH = getEffectiveBarHeight();

    systemTrayFlyout.style.left = `${Math.round(left)}px`;
    if (isTop) {
      systemTrayFlyout.style.top = `${tbH + 4}px`;
      systemTrayFlyout.style.bottom = 'auto';
    } else {
      systemTrayFlyout.style.bottom = `${tbH + 4}px`;
      systemTrayFlyout.style.top = 'auto';
    }
    openFlyoutCanvas(520);
  }

  function hideSystemTrayFlyout() {
    if (systemTrayFlyout) systemTrayFlyout.classList.add('hidden');
    setTimeout(updateMouseIgnoreState, 60);
  }

  // 7c. Taskbar Empty-Space Context Menu
  function showTaskbarContextMenu(x, y) {
    if (!taskbarContextMenu) return;
    closeOtherFlyouts(taskbarContextMenu);
    const menuWidth = 180;
    const posX = Math.max(10, Math.min(window.innerWidth - menuWidth - 10, x - menuWidth / 2));
    const isTop = activeSettings?.position === 'top';
    const tbH = getEffectiveBarHeight();

    taskbarContextMenu.style.left = `${posX}px`;
    if (isTop) {
      taskbarContextMenu.style.top = `${tbH + 4}px`;
      taskbarContextMenu.style.bottom = 'auto';
    } else {
      taskbarContextMenu.style.bottom = `${tbH + 4}px`;
      taskbarContextMenu.style.top = 'auto';
    }
    taskbarContextMenu.classList.remove('hidden');
    openFlyoutCanvas(520);
  }

  function hideTaskbarContextMenu() {
    if (taskbarContextMenu) taskbarContextMenu.classList.add('hidden');
    setTimeout(updateMouseIgnoreState, 60);
  }

  document.addEventListener('click', () => {
    hideContextMenu();
    hideWindowFlyout();
    hideHoverPreview();
    hideSystemTrayFlyout();
    hideTrayContextMenu();
    hideTaskbarContextMenu();
    hideStylePicker();
    hideQuickSettings();
    hideNotifCalendar();
    hideWinXMenu();
    hideQuickTooltip();
  });

  // Action 1: + New Window
  if (ctxNewWindow) {
    ctxNewWindow.addEventListener('click', (e) => {
      e.stopPropagation();
      if (currentContextItem?.action) {
        window.taskbar?.launchApp?.(currentContextItem.action);
      }
      hideContextMenu();
    });
  }

  if (ctxAdmin) {
    ctxAdmin.addEventListener('click', (e) => {
      e.stopPropagation();
      if (currentContextItem?.action) {
        window.taskbar?.launchAdmin?.(currentContextItem.action);
      }
      hideContextMenu();
    });
  }

  if (ctxOpenLocation) {
    ctxOpenLocation.addEventListener('click', (e) => {
      e.stopPropagation();
      if (currentContextItem?.action) {
        window.taskbar?.openFileLocation?.(currentContextItem.action);
      }
      hideContextMenu();
    });
  }

  // Action 2: Pin / Unpin
  if (ctxPin) {
    ctxPin.addEventListener('click', (e) => {
      e.stopPropagation();
      if (currentContextItem) {
        if (currentContextItem.isPinned) {
          window.taskbar?.unpinApp?.(currentContextItem.appId || currentContextItem.action);
        } else {
          window.taskbar?.pinApp?.({
            id: currentContextItem.action?.replace(/[^a-zA-Z0-9]/g, '_') || `pin-${Date.now()}`,
            title: currentContextItem.title,
            action: currentContextItem.action,
            icon: 'generic',
            iconData: currentContextItem.iconData || null
          });
        }
      }
      hideContextMenu();
    });
  }

  // Action 3: ⤓ Get a nicer icon
  if (ctxNicerIcon) {
    ctxNicerIcon.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetItem = currentContextItem;
      hideContextMenu();
      openIconPicker(targetItem);
    });
  }

  // Restore Window
  if (ctxRestore) {
    ctxRestore.addEventListener('click', (e) => {
      e.stopPropagation();
      if (currentContextItem?.allHwnds?.length > 1) {
        currentContextItem.allHwnds.forEach(h => {
          const w = rawWindowsList.find(x => x.hwnd === h);
          if (w) { w.isMin = false; w.isMax = false; w.isActive = true; }
          window.taskbar?.restoreWindow?.(h);
        });
        currentFrontHwnd = currentContextItem.allHwnds[0];
        renderAppStrip();
      } else if (currentContextItem?.hwnd) {
        const h = currentContextItem.hwnd;
        const w = rawWindowsList.find(x => x.hwnd === h);
        if (w) { w.isMin = false; w.isMax = false; w.isActive = true; currentFrontHwnd = h; renderAppStrip(); }
        window.taskbar?.restoreWindow?.(currentContextItem.hwnd);
      }
      hideContextMenu();
    });
  }

  // Action 4: Minimize Window
  if (ctxMinimize) {
    ctxMinimize.addEventListener('click', (e) => {
      e.stopPropagation();
      if (currentContextItem?.allHwnds?.length > 1) {
        currentContextItem.allHwnds.forEach(h => {
          const w = rawWindowsList.find(x => x.hwnd === h);
          if (w) { w.isMin = true; w.isActive = false; }
          window.taskbar?.minimizeWindow?.(h);
        });
        currentFrontHwnd = null;
        renderAppStrip();
      } else if (currentContextItem?.hwnd) {
        const h = currentContextItem.hwnd;
        const w = rawWindowsList.find(x => x.hwnd === h);
        if (w) { w.isMin = true; w.isActive = false; if (currentFrontHwnd === h) currentFrontHwnd = null; renderAppStrip(); }
        window.taskbar?.minimizeWindow?.(currentContextItem.hwnd);
      }
      hideContextMenu();
    });
  }

  // Maximize Window
  if (ctxMaximize) {
    ctxMaximize.addEventListener('click', (e) => {
      e.stopPropagation();
      if (currentContextItem?.allHwnds?.length > 1) {
        currentContextItem.allHwnds.forEach(h => {
          const w = rawWindowsList.find(x => x.hwnd === h);
          if (w) { w.isMax = true; w.isMin = false; w.isActive = true; }
          window.taskbar?.maximizeWindow?.(h);
        });
        currentFrontHwnd = currentContextItem.allHwnds[0];
        renderAppStrip(true);
      } else if (currentContextItem?.hwnd) {
        const h = currentContextItem.hwnd;
        const w = rawWindowsList.find(x => x.hwnd === h);
        if (w) { w.isMax = true; w.isMin = false; w.isActive = true; currentFrontHwnd = h; renderAppStrip(true); }
        window.taskbar?.maximizeWindow?.(currentContextItem.hwnd);
      }
      hideContextMenu();
    });
  }

  // Action 5: ✕ Close Window
  if (ctxClose) {
    ctxClose.addEventListener('click', (e) => {
      e.stopPropagation();
      if (currentContextItem?.allHwnds?.length > 0) {
        const closedSet = new Set(currentContextItem.allHwnds);
        rawWindowsList = rawWindowsList.filter(x => !closedSet.has(x.hwnd));
        renderAppStrip();
        currentContextItem.allHwnds.forEach(h => window.taskbar?.closeWindow?.(h));
      } else if (currentContextItem?.hwnd) {
        const h = currentContextItem.hwnd;
        rawWindowsList = rawWindowsList.filter(x => x.hwnd !== h);
        renderAppStrip();
        window.taskbar?.closeWindow?.(h);
      }
      hideContextMenu();
    });
  }

  // 8. Custom Icon Picker Modal Controller (Ref 3: "⤓ Get a nicer icon")
  const ICON_PRESETS = [
    { key: 'folder', label: 'Files' },
    { key: 'chrome', label: 'Chrome' },
    { key: 'edge', label: 'Edge' },
    { key: 'firefox', label: 'Firefox' },
    { key: 'browser', label: 'Globe' },
    { key: 'mail', label: 'Mail' },
    { key: 'chat', label: 'Chat' },
    { key: 'music', label: 'Music' },
    { key: 'notes', label: 'Notes' },
    { key: 'calendar', label: 'Calendar' },
    { key: 'ai', label: 'Illustrator' },
    { key: 'concentric', label: 'Target' },
    { key: 'code', label: 'VS Code' },
    { key: 'notepad', label: 'Notepad' },
    { key: 'calc', label: 'Calculator' },
    { key: 'terminal', label: 'Terminal' },
    { key: 'spotify', label: 'Spotify' },
    { key: 'discord', label: 'Discord' },
    { key: 'settings', label: 'Settings' }
  ];

  function openIconPicker(item) {
    if (!iconPickerModal || !iconPresetsGrid || !item) return;
    iconPresetsGrid.innerHTML = '';

    ICON_PRESETS.forEach(preset => {
      const card = document.createElement('div');
      card.className = 'tb-icon-preset-card';
      card.innerHTML = `
        <div class="tb-icon-preset-svg">${APP_ICONS[preset.key] || ''}</div>
        <span class="tb-icon-preset-label">${preset.label}</span>
      `;

      card.addEventListener('click', (e) => {
        e.stopPropagation();
        const targetId = item.action || item.appId || item.title;
        window.taskbar?.setCustomAppIcon?.(targetId, preset.key);
        if (!activeSettings) activeSettings = {};
        if (!activeSettings.customIcons) activeSettings.customIcons = {};
        activeSettings.customIcons[targetId] = preset.key;
        renderAppStrip();
        closeIconPicker();
      });

      iconPresetsGrid.appendChild(card);
    });

    iconPickerModal.classList.remove('hidden');
    window.taskbar?.setIgnoreMouse?.(false);
    window.taskbar?.notifyHover?.(true);
  }

  function closeIconPicker() {
    if (iconPickerModal) iconPickerModal.classList.add('hidden');
    setTimeout(updateMouseIgnoreState, 60);
  }

  if (btnCloseIconPicker) {
    btnCloseIconPicker.addEventListener('click', (e) => {
      e.stopPropagation();
      closeIconPicker();
    });
  }

  // 9. Start Button, Search Button, Task View & Win+X Menu
  function showWinXMenu() {
    if (!winXMenu || !btnStart) return;
    closeOtherFlyouts(winXMenu);
    const rect = btnStart.getBoundingClientRect();
    const isTop = activeSettings?.position === 'top';
    const tbH = getEffectiveBarHeight();
    const posX = Math.max(8, Math.min(window.innerWidth - 224, rect.left));
    winXMenu.style.left = `${Math.round(posX)}px`;
    if (isTop) {
      winXMenu.style.top = `${tbH + 4}px`;
      winXMenu.style.bottom = 'auto';
    } else {
      winXMenu.style.bottom = `${tbH + 4}px`;
      winXMenu.style.top = 'auto';
    }
    winXMenu.classList.remove('hidden');
    openFlyoutCanvas(520);
  }

  function hideWinXMenu() {
    if (winXMenu) winXMenu.classList.add('hidden');
    setTimeout(updateMouseIgnoreState, 60);
  }

  if (winXMenu) {
    winXMenu.querySelectorAll('[data-winx]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const act = btn.dataset.winx;
        hideWinXMenu();
        if (act) window.taskbar?.runSystemAction?.(act);
      });
    });
    winXMenu.querySelectorAll('[data-winx-chord]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const chord = btn.dataset.winxChord;
        hideWinXMenu();
        if (chord === 'clipboard') window.taskbar?.triggerClipboard?.();
        else if (chord === 'emoji') window.taskbar?.triggerEmoji?.();
        else if (chord === 'touchkb') window.taskbar?.openTouchKeyboard?.();
      });
    });
  }

  if (btnStart) {
    btnStart.addEventListener('click', (e) => {
      e.stopPropagation();
      hideContextMenu();
      hideWindowFlyout();
      hideHoverPreview();
      hideWinXMenu();
      window.taskbar?.triggerStartMenu?.();
    });
    btnStart.addEventListener('contextmenu', (e) => {
      e.stopPropagation();
      e.preventDefault();
      hideContextMenu();
      hideWindowFlyout();
      hideHoverPreview();
      if (winXMenu && winXMenu.classList.contains('hidden')) {
        showWinXMenu();
      } else {
        hideWinXMenu();
      }
    });
  }

  if (btnSearch) {
    btnSearch.addEventListener('click', (e) => {
      e.stopPropagation();
      hideContextMenu();
      hideWindowFlyout();
      hideHoverPreview();
      hideWinXMenu();
      window.taskbar?.triggerSearch?.();
    });
  }

  if (btnTaskView) {
    btnTaskView.addEventListener('click', (e) => {
      e.stopPropagation();
      hideContextMenu();
      hideWindowFlyout();
      hideHoverPreview();
      hideWinXMenu();
      window.taskbar?.triggerTaskView?.();
    });
  }

  if (btnWidgets) {
    btnWidgets.addEventListener('click', (e) => {
      e.stopPropagation();
      hideContextMenu();
      hideWindowFlyout();
      hideHoverPreview();
      hideWinXMenu();
      window.taskbar?.openWidgets?.();
    });
  }

  // 10. Media Widget Handler
  function formatMediaDurationMs(ms) {
    const sec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  let lastMediaDurationMs = 0;
  function handleMediaUpdate(media) {
    if (!mediaWidget) return;
    hasLiveMediaData = Boolean(media && media.active && media.title);
    const qsMediaCard = document.getElementById('tbQsMediaCard');
    if (hasLiveMediaData) {
      if (activeSettings?.widgets?.media !== false) {
        mediaWidget.classList.remove('hidden');
      }
      isMediaPlaying = !!media.playing;
      if (mediaTitle) mediaTitle.textContent = media.title;

      if (media.art && mediaArtImg) {
        mediaArtImg.src = media.art;
        mediaArtImg.classList.remove('hidden');
        if (mediaArtGrad) mediaArtGrad.classList.add('hidden');
      } else {
        if (mediaArtImg) mediaArtImg.classList.add('hidden');
        if (mediaArtGrad) mediaArtGrad.classList.remove('hidden');
      }

      if (mediaPlaySvg) {
        mediaPlaySvg.innerHTML = isMediaPlaying ?
          '<rect x="6" y="4" width="3.5" height="16" rx="1"/><rect x="14.5" y="4" width="3.5" height="16" rx="1"/>' :
          '<polygon points="5 3 19 12 5 21 5 3"/>';
      }

      if (qsMediaCard) {
        qsMediaCard.classList.remove('hidden');
        const qt = document.getElementById('tbQsMediaTitle');
        const qa = document.getElementById('tbQsMediaArtist');
        const qImg = document.getElementById('tbQsMediaArtImg');
        const qFb = document.getElementById('tbQsMediaArtFallback');
        const qPlaySvg = document.getElementById('tbQsMediaPlaySvg');
        const qCur = document.getElementById('tbQsMediaTimeCur');
        const qDur = document.getElementById('tbQsMediaTimeDur');
        const qSeek = document.getElementById('tbQsMediaSeek');
        if (qt) qt.textContent = media.title || 'Playing';
        if (qa) qa.textContent = media.artist || media.album || 'Media session';
        if (media.art && qImg) {
          qImg.src = media.art;
          qImg.classList.remove('hidden');
          if (qFb) qFb.classList.add('hidden');
        } else {
          if (qImg) qImg.classList.add('hidden');
          if (qFb) qFb.classList.remove('hidden');
        }
        if (qPlaySvg) {
          qPlaySvg.innerHTML = isMediaPlaying
            ? '<rect x="6" y="4" width="3.5" height="16" rx="1"/><rect x="14.5" y="4" width="3.5" height="16" rx="1"/>'
            : '<polygon points="5 3 19 12 5 21 5 3"/>';
        }
        const posMs = Number(media.position) || 0;
        const durMs = Number(media.duration) || 0;
        lastMediaDurationMs = durMs;
        if (qCur) qCur.textContent = formatMediaDurationMs(posMs);
        if (qDur) qDur.textContent = formatMediaDurationMs(durMs);
        const pct = durMs > 0 ? Math.min(100, Math.round((posMs / durMs) * 100)) : 0;
        if (qSeek) {
          qSeek.value = String(pct);
          qSeek.disabled = !(durMs > 0);
          qSeek.style.setProperty('--seek-pct', `${pct}%`);
        }
      }
    } else {
      lastMediaDurationMs = 0;
      mediaWidget.classList.add('hidden');
      if (qsMediaCard) qsMediaCard.classList.add('hidden');
    }
  }

  document.getElementById('tbQsHeaderProfile')?.addEventListener('click', (e) => {
    e.stopPropagation();
    window.taskbar?.openSystemTool?.('ms-settings:yourinfo');
    hideQuickSettings();
  });
  document.getElementById('tbQsHeaderSettings')?.addEventListener('click', (e) => {
    e.stopPropagation();
    window.taskbar?.openSettings?.();
    hideQuickSettings();
  });
  document.getElementById('tbQsMediaSeek')?.addEventListener('input', (e) => {
    const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
    e.target.style.setProperty('--seek-pct', `${val}%`);
    const qCur = document.getElementById('tbQsMediaTimeCur');
    if (qCur && lastMediaDurationMs > 0) {
      qCur.textContent = formatMediaDurationMs(Math.round((val / 100) * lastMediaDurationMs));
    }
  });
  document.getElementById('tbQsMediaSeek')?.addEventListener('change', (e) => {
    const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
    if (lastMediaDurationMs > 0) {
      window.taskbar?.mediaSeek?.(Math.round((val / 100) * lastMediaDurationMs));
    }
  });

  document.getElementById('tbQsHeaderPower')?.addEventListener('click', (e) => {
    e.stopPropagation();
    window.taskbar?.triggerPowerMenu?.();
    hideQuickSettings();
  });
  document.getElementById('tbQsMediaPrev')?.addEventListener('click', (e) => {
    e.stopPropagation();
    window.taskbar?.mediaPrev?.();
  });
  document.getElementById('tbQsMediaPlay')?.addEventListener('click', (e) => {
    e.stopPropagation();
    window.taskbar?.mediaToggle?.();
  });
  document.getElementById('tbQsMediaNext')?.addEventListener('click', (e) => {
    e.stopPropagation();
    window.taskbar?.mediaNext?.();
  });

  if (btnMediaPlay) {
    btnMediaPlay.addEventListener('click', (e) => {
      e.stopPropagation();
      window.taskbar?.mediaToggle?.();
    });
  }
  if (mediaWidget) {
    mediaWidget.addEventListener('click', () => {
      window.taskbar?.mediaToggle?.();
    });
  }

  // 11. Timer / Stopwatch Widget Handler
  function handleTimerUpdate(timer) {
    if (!timerWidget) return;
    const focusRunning = !!(timer?.focus && timer.focus.running);
    const swRunning = !!(timer?.stopwatch && timer.stopwatch.running);
    const swActive = !!(timer?.stopwatch && timer.stopwatch.elapsed > 0);
    hasLiveTimerData = focusRunning || swRunning || swActive;
    const isPastelTheme = activeSettings?.theme === 'pastel-dock' || activeSettings?.theme === 'pastel-light';

    if (timer && (timer.focus || timer.stopwatch) && (hasLiveTimerData || isPastelTheme)) {
      if (activeSettings?.widgets?.stopwatch !== false) {
        timerWidget.classList.remove('hidden');
      }
      const activeObj = swRunning ? timer.stopwatch : (timer.focus || timer.stopwatch);
      isTimerRunning = !!activeObj?.running;

      let formatted = activeObj?.formatted || '24:12';
      if (formatted.includes('.')) {
        formatted = formatted.split('.')[0];
      }
      if (timerDigits) timerDigits.textContent = formatted;

      if (timerPlaySvg) {
        timerPlaySvg.innerHTML = isTimerRunning ?
          '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>' :
          '<polygon points="5 3 19 12 5 21 5 3"/>';
      }
    }
  }

  if (btnTimerToggle) {
    btnTimerToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isTimerRunning) {
        window.taskbar?.pauseStopwatch?.();
      } else {
        window.taskbar?.startStopwatch?.();
      }
    });
  }

  // 12. System Tray & Flyout Triggers
  if (batteryItem) {
    batteryItem.addEventListener('click', (e) => {
      e.stopPropagation();
      window.taskbar?.launchApp?.('ms-settings:powersleep');
    });
  }

  if (btnChevron) {
    btnChevron.addEventListener('click', (e) => {
      e.stopPropagation();
      hideContextMenu();
      hideWindowFlyout();
      hideHoverPreview();
      hideTaskbarContextMenu();
      toggleSystemTrayFlyout(btnChevron);
    });
  }

  if (btnShowDesktop) {
    btnShowDesktop.addEventListener('click', (e) => {
      e.stopPropagation();
      window.taskbar?.toggleShowDesktop?.();
    });
    btnShowDesktop.addEventListener('dragover', (e) => {
      e.preventDefault();
      if (!dragShowDesktopTimer) {
        dragShowDesktopTimer = setTimeout(() => {
          dragShowDesktopTimer = null;
          window.taskbar?.toggleShowDesktop?.();
        }, 650);
      }
    });
    btnShowDesktop.addEventListener('dragleave', () => {
      if (dragShowDesktopTimer) {
        clearTimeout(dragShowDesktopTimer);
        dragShowDesktopTimer = null;
      }
    });
  }

  if (container) {
    container.addEventListener('contextmenu', (e) => {
      if (e.target.closest('.tb-app-btn') || e.target.closest('.tb-tray-btn') || e.target.closest('.tb-tray-item') || e.target.closest('.tb-widget') || e.target.closest('.tb-start-btn') || e.target.closest('.tb-search-btn')) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      hideContextMenu();
      hideWindowFlyout();
      hideHoverPreview();
      hideSystemTrayFlyout();
      showTaskbarContextMenu(e.clientX, e.clientY);
    });
  }

  function showStylePicker(x, y) {
    if (!stylePickerFlyout) return;
    const flyoutWidth = 260;
    const posX = Math.max(10, Math.min(window.innerWidth - flyoutWidth - 10, x - flyoutWidth / 2));
    const isTop = activeSettings?.position === 'top';
    const tbH = getEffectiveBarHeight();

    stylePickerFlyout.style.left = `${posX}px`;
    if (isTop) {
      stylePickerFlyout.style.top = `${tbH + 4}px`;
      stylePickerFlyout.style.bottom = 'auto';
    } else {
      stylePickerFlyout.style.bottom = `${tbH + 4}px`;
      stylePickerFlyout.style.top = 'auto';
    }

    const currentTheme = (activeTheme || '').replace('theme-', '');
    stylePickerFlyout.querySelectorAll('.tb-style-card').forEach(card => {
      const isActive = card.dataset.theme === currentTheme;
      card.classList.toggle('is-active', isActive);
      const check = card.querySelector('.tb-style-check');
      if (check) check.classList.toggle('hidden', !isActive);
    });

    stylePickerFlyout.classList.remove('hidden');
    openFlyoutCanvas(520);
  }

  function hideStylePicker() {
    if (stylePickerFlyout) stylePickerFlyout.classList.add('hidden');
    setTimeout(updateMouseIgnoreState, 60);
  }

  if (ctxStylePreset) {
    ctxStylePreset.addEventListener('click', (e) => {
      e.stopPropagation();
      hideTaskbarContextMenu();
      showStylePicker(e.clientX, e.clientY);
    });
  }

  const styleOpenSettings = document.getElementById('tbStyleOpenSettings');
  if (styleOpenSettings) {
    styleOpenSettings.addEventListener('click', (e) => {
      e.stopPropagation();
      hideStylePicker();
      window.taskbar?.openSettings?.();
    });
  }

  stylePickerFlyout?.querySelectorAll('.tb-style-card').forEach(card => {
    card.addEventListener('click', (e) => {
      e.stopPropagation();
      const newTheme = card.dataset.theme;
      const newStyle = card.dataset.style || 'dock';
      hideStylePicker();
      applyTheme(newTheme);
      if (activeSettings) {
        activeSettings.theme = newTheme;
        activeSettings.style = newStyle;
        applySettings(activeSettings);
      } else {
        applySettings({ theme: newTheme, style: newStyle });
      }
      window.taskbar?.saveSettings?.({ theme: newTheme, style: newStyle });
    });
  });

  if (ctxTaskbarSettings) {
    ctxTaskbarSettings.addEventListener('click', (e) => {
      e.stopPropagation();
      hideTaskbarContextMenu();
      window.taskbar?.openSettings?.();
    });
  }

  if (ctxTaskManager) {
    ctxTaskManager.addEventListener('click', (e) => {
      e.stopPropagation();
      hideTaskbarContextMenu();
      window.taskbar?.openTaskManager?.();
    });
  }

  if (shieldItem) {
    shieldItem.addEventListener('click', (e) => {
      e.stopPropagation();
      window.taskbar?.launchApp?.('windowsdefender:');
    });
  }

  if (btnCopilot) {
    btnCopilot.addEventListener('click', (e) => {
      e.stopPropagation();
      window.taskbar?.launchApp?.('ms-copilot:');
    });
  }

  if (weatherWidget) {
    weatherWidget.addEventListener('click', (e) => {
      e.stopPropagation();
      window.taskbar?.launchApp?.('msnweather:');
    });
  }

  // 7d. Quick Settings Flyout Controller (Windows 11 Action Center)
  function toggleQuickSettings(anchorEl) {
    if (!quickSettingsFlyout) return;
    if (quickSettingsFlyout.classList.contains('hidden')) {
      showQuickSettings(anchorEl);
    } else {
      hideQuickSettings();
    }
  }

  const qsMainView = document.getElementById('qsMainView');
  const qsWifiView = document.getElementById('qsWifiView');
  const qsBtView = document.getElementById('qsBtView');
  const qsAudioView = document.getElementById('qsAudioView');
  const qsVpnView = document.getElementById('qsVpnView');
  const qsA11yView = document.getElementById('qsA11yView');
  const qsWifiBack = document.getElementById('tbQsWifiBack');
  const qsWifiRefresh = document.getElementById('tbQsWifiRefresh');
  const qsWifiSubToggle = document.getElementById('tbQsWifiSubToggle');
  const qsWifiList = document.getElementById('tbQsWifiList');
  const qsWifiWinPanel = document.getElementById('tbQsWifiWinPanel');
  const qsWifiMoreSettings = document.getElementById('tbQsWifiMoreSettings');
  const qsWifiAuthBox = document.getElementById('qsWifiAuthBox');
  const qsWifiAuthSsid = document.getElementById('qsWifiAuthSsid');
  const qsWifiAuthSecurity = document.getElementById('qsWifiAuthSecurity');
  const qsWifiPassInput = document.getElementById('qsWifiPassInput');
  const qsWifiPassToggle = document.getElementById('qsWifiPassToggle');
  const qsWifiAutoConnect = document.getElementById('qsWifiAutoConnect');
  const qsWifiAuthError = document.getElementById('qsWifiAuthError');
  const qsWifiAuthConnect = document.getElementById('qsWifiAuthConnect');
  const qsWifiAuthCancel = document.getElementById('qsWifiAuthCancel');
  const qsWifiAuthWinPanel = document.getElementById('qsWifiAuthWinPanel');
  const qsBtBack = document.getElementById('tbQsBtBack');
  const qsBtRefresh = document.getElementById('tbQsBtRefresh');
  const qsBtSubToggle = document.getElementById('tbQsBtSubToggle');
  const qsBtList = document.getElementById('tbQsBtList');
  const qsBtMoreSettings = document.getElementById('tbQsBtMoreSettings');
  const qsAudioBack = document.getElementById('tbQsAudioBack');
  const qsAudioRefresh = document.getElementById('tbQsAudioRefresh');
  const qsAudioList = document.getElementById('tbQsAudioList');
  const qsAudioMoreSettings = document.getElementById('tbQsAudioMoreSettings');
  const qsVpnBack = document.getElementById('tbQsVpnBack');
  const qsVpnRefresh = document.getElementById('tbQsVpnRefresh');
  const qsVpnList = document.getElementById('tbQsVpnList');
  const qsVpnMoreSettings = document.getElementById('tbQsVpnMoreSettings');
  const qsA11yBack = document.getElementById('tbQsA11yBack');
  const qsA11yList = document.getElementById('tbQsA11yList');
  const qsA11yMoreSettings = document.getElementById('tbQsA11yMoreSettings');
  const qsUtilProject = document.getElementById('tbQsUtilProject');
  const qsUtilCast = document.getElementById('tbQsUtilCast');
  const qsUtilNearby = document.getElementById('tbQsUtilNearby');
  const qsUtilLocation = document.getElementById('tbQsUtilLocation');

  let pendingWifiAuthNet = null;
  let cachedAudioDevices = { playback: [], capture: [] };

  function closeWifiAuthDrawer() {
    pendingWifiAuthNet = null;
    if (qsWifiPassInput) {
      qsWifiPassInput.value = '';
      qsWifiPassInput.type = 'password';
    }
    if (qsWifiAuthError) {
      qsWifiAuthError.textContent = '';
      qsWifiAuthError.classList.add('hidden');
    }
    if (qsWifiAuthBox) qsWifiAuthBox.classList.add('hidden');
    if (qsWifiAuthConnect) {
      qsWifiAuthConnect.disabled = false;
      qsWifiAuthConnect.textContent = 'Connect';
    }
    window.taskbar?.setFocusable?.(false);
  }

  function openWifiAuthDrawer(net, errorMessage = '') {
    if (!qsWifiAuthBox || !net) return;
    pendingWifiAuthNet = net;
    if (qsWifiAuthSsid) qsWifiAuthSsid.textContent = net.ssid || 'Wi-Fi Network';
    if (qsWifiAuthSecurity) qsWifiAuthSecurity.textContent = net.auth || (net.secured ? 'WPA2-Personal' : 'Open');
    if (qsWifiPassInput) {
      qsWifiPassInput.value = '';
      qsWifiPassInput.type = 'password';
    }
    if (qsWifiAuthError) {
      if (errorMessage) {
        qsWifiAuthError.textContent = errorMessage;
        qsWifiAuthError.classList.remove('hidden');
      } else {
        qsWifiAuthError.textContent = '';
        qsWifiAuthError.classList.add('hidden');
      }
    }
    if (qsWifiAuthConnect) {
      qsWifiAuthConnect.disabled = false;
      qsWifiAuthConnect.textContent = 'Connect';
    }
    qsWifiAuthBox.classList.remove('hidden');
    window.taskbar?.setFocusable?.(true)?.then?.(() => {
      setTimeout(() => qsWifiPassInput?.focus(), 30);
    }).catch?.(() => { });
  }

  function submitWifiCredentials() {
    if (!pendingWifiAuthNet || !qsWifiPassInput) return;
    const key = qsWifiPassInput.value || '';
    if (!key) {
      if (qsWifiAuthError) {
        qsWifiAuthError.textContent = 'Enter a network security key.';
        qsWifiAuthError.classList.remove('hidden');
      }
      qsWifiPassInput.focus();
      return;
    }
    if (qsWifiAuthError) qsWifiAuthError.classList.add('hidden');
    if (qsWifiAuthConnect) {
      qsWifiAuthConnect.disabled = true;
      qsWifiAuthConnect.textContent = 'Connecting...';
    }
    const payload = {
      ssid: pendingWifiAuthNet.ssid,
      password: key,
      auth: pendingWifiAuthNet.auth || '',
      cipher: pendingWifiAuthNet.cipher || '',
      autoConnect: qsWifiAutoConnect ? qsWifiAutoConnect.checked : true
    };
    window.taskbar?.connectWifi?.(payload).then(res => {
      if (res?.ok) {
        closeWifiAuthDrawer();
        setTimeout(() => {
          syncNetState();
          loadWifiNetworksList();
        }, 400);
      } else if (res?.enterprise) {
        closeWifiAuthDrawer();
        hideQuickSettings();
        window.taskbar?.openWindowsWifiPanel?.();
      } else {
        if (qsWifiAuthConnect) {
          qsWifiAuthConnect.disabled = false;
          qsWifiAuthConnect.textContent = 'Connect';
        }
        if (qsWifiAuthError) {
          qsWifiAuthError.textContent = res?.why === 'auth_failed'
            ? "Can't connect with this security key. Check your password and try again."
            : (res?.why || 'Unable to connect to this network.');
          qsWifiAuthError.classList.remove('hidden');
        }
        qsWifiPassInput.focus();
        qsWifiPassInput.select();
      }
    }).catch(() => {
      if (qsWifiAuthConnect) {
        qsWifiAuthConnect.disabled = false;
        qsWifiAuthConnect.textContent = 'Connect';
      }
      if (qsWifiAuthError) {
        qsWifiAuthError.textContent = 'Connection request failed. Try Windows Wi-Fi panel below.';
        qsWifiAuthError.classList.remove('hidden');
      }
    });
  }

  function setQsSubView(viewName) {
    if (viewName !== 'wifi') closeWifiAuthDrawer();
    if (qsMainView) qsMainView.classList.toggle('hidden', viewName !== 'main');
    if (qsWifiView) qsWifiView.classList.toggle('hidden', viewName !== 'wifi');
    if (qsBtView) qsBtView.classList.toggle('hidden', viewName !== 'bt');
    if (qsAudioView) qsAudioView.classList.toggle('hidden', viewName !== 'audio');
    if (qsVpnView) qsVpnView.classList.toggle('hidden', viewName !== 'vpn');
    if (qsA11yView) qsA11yView.classList.toggle('hidden', viewName !== 'a11y');
  }

  function applyNetStatePayload(net) {
    if (!net || net.none) return;
    if (net.internetLevel) currentInternetLevel = net.internetLevel;
    if (net.wifi) {
      hasWifiAdapter = net.wifi.hasAdapter !== false;
      currentWifiOn = hasWifiAdapter && (net.wifi.on !== false);
      const hasSsid = Boolean(net.wifi.connected && net.wifi.ssid);
      const limitedInternet = (net.internetLevel && net.internetLevel !== 'InternetAccess' && net.internetLevel !== 'Unknown');
      if (qsWifiCard) qsWifiCard.classList.toggle('is-active', currentWifiOn);
      if (qsWifiSubToggle) {
        qsWifiSubToggle.classList.toggle('is-on', currentWifiOn);
        qsWifiSubToggle.setAttribute('aria-checked', String(currentWifiOn));
        qsWifiSubToggle.disabled = !hasWifiAdapter;
      }
      if (qsWifiStatus) {
        qsWifiStatus.textContent = !hasWifiAdapter
          ? 'No adapter'
          : (!currentWifiOn
            ? 'Off'
            : (hasSsid
              ? (limitedInternet ? `${net.wifi.ssid} · No internet` : net.wifi.ssid)
              : (net.wired ? 'Ethernet' : 'Not connected')));
      }
      if (tbWifiItem) {
        const iconSvg = tbWifiItem.querySelector('svg');
        if (!hasWifiAdapter) {
          tbWifiItem.dataset.tooltip = net.wired ? 'Ethernet · Connected' : 'No Wi-Fi adapter';
          if (iconSvg) iconSvg.innerHTML = '<path d="M5 12.55a11 11 0 0 1 14.08 0" opacity="0.35"/><line x1="2" y1="2" x2="22" y2="22" stroke-width="2"/>';
        } else if (!currentWifiOn) {
          tbWifiItem.dataset.tooltip = 'Wi-Fi Off';
          if (iconSvg) iconSvg.innerHTML = '<path d="M5 12.55a11 11 0 0 1 14.08 0" opacity="0.35"/><line x1="2" y1="2" x2="22" y2="22" stroke-width="2"/>';
        } else if (hasSsid) {
          tbWifiItem.dataset.tooltip = limitedInternet ? `${net.wifi.ssid} · No internet access` : `${net.wifi.ssid} · Connected`;
          if (iconSvg) iconSvg.innerHTML = '<path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20" stroke-width="3"/>';
        } else {
          tbWifiItem.dataset.tooltip = 'Wi-Fi Disconnected';
          if (iconSvg) iconSvg.innerHTML = '<path d="M5 12.55a11 11 0 0 1 14.08 0" opacity="0.45"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0" opacity="0.45"/><circle cx="12" cy="19.5" r="1.2" fill="currentColor" stroke="none"/>';
        }
      }
    }
    if (net.bt) {
      currentBtOn = net.bt.on !== false;
      const btDevices = Array.isArray(net.bt.devices) ? net.bt.devices : [];
      if (qsBtCard) qsBtCard.classList.toggle('is-active', currentBtOn);
      if (qsBtSubToggle) {
        qsBtSubToggle.classList.toggle('is-on', currentBtOn);
        qsBtSubToggle.setAttribute('aria-checked', String(currentBtOn));
      }
      if (qsBtStatus) {
        qsBtStatus.textContent = !currentBtOn
          ? 'Off'
          : (btDevices.length > 0 ? btDevices[0] : 'On');
      }
    }
    currentAirplaneOn = (typeof net.airplaneOn === 'boolean') ? net.airplaneOn : (!currentWifiOn && !currentBtOn);
    if (qsAirplaneCard) qsAirplaneCard.classList.toggle('is-active', currentAirplaneOn);
    if (qsAirplaneStatus) qsAirplaneStatus.textContent = currentAirplaneOn ? 'On' : 'Off';
  }

  function syncNetState() {
    if (window.taskbar?.getNetState) {
      window.taskbar.getNetState().then(applyNetStatePayload).catch(() => { });
    }
  }

  function renderSignalBarsSvg(bars, secured) {
    const b = Math.max(1, Math.min(4, Number(bars) || 2));
    return `
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round">
        <line x1="12" y1="20" x2="12.01" y2="20" stroke-width="3"/>
        <path d="M8.53 16.11a6 6 0 0 1 6.95 0" opacity="${b >= 2 ? '1' : '0.25'}"/>
        <path d="M5 12.55a11 11 0 0 1 14.08 0" opacity="${b >= 3 ? '1' : '0.25'}"/>
        <path d="M1.42 9a16 16 0 0 1 21.16 0" opacity="${b >= 4 ? '1' : '0.25'}"/>
        ${secured ? '<circle cx="19" cy="18" r="2.2" fill="currentColor" stroke="none"/>' : ''}
      </svg>
    `;
  }

  function loadWifiNetworksList() {
    if (!qsWifiList) return;
    if (qsWifiRefresh) qsWifiRefresh.classList.add('is-spinning');
    qsWifiList.innerHTML = '<div class="tb-qs-subempty">Scanning nearby Wi-Fi networks...</div>';
    window.taskbar?.scanWifi?.().then(data => {
      if (qsWifiRefresh) qsWifiRefresh.classList.remove('is-spinning');
      if (data?.hasAdapter === false) {
        hasWifiAdapter = false;
        if (qsWifiSubToggle) {
          qsWifiSubToggle.classList.remove('is-on');
          qsWifiSubToggle.disabled = true;
        }
        qsWifiList.innerHTML = '<div class="tb-qs-subempty">No wireless adapter detected on this PC.</div>';
        return;
      }
      hasWifiAdapter = true;
      const isOn = data?.on !== false;
      if (qsWifiSubToggle) {
        qsWifiSubToggle.disabled = false;
        qsWifiSubToggle.classList.toggle('is-on', isOn);
      }
      if (!isOn) {
        qsWifiList.innerHTML = '<div class="tb-qs-subempty">Wi-Fi is turned off. Turn it on above to view nearby networks.</div>';
        return;
      }
      const list = Array.isArray(data?.networks) ? data.networks : [];
      if (list.length === 0) {
        qsWifiList.innerHTML = '<div class="tb-qs-subempty">No Wi-Fi networks found nearby.</div>';
        return;
      }
      qsWifiList.innerHTML = '';
      list.forEach(net => {
        const row = document.createElement('div');
        row.className = `tb-qs-subrow ${net.connected ? 'is-connected' : ''}`;
        const bandTag = net.band ? ` \u2022 ${net.band}` : '';
        const metaText = net.connected
          ? `Connected${bandTag} \u2022 ${net.signal}%`
          : `${net.secured ? 'Secured' : 'Open'}${bandTag} \u2022 ${net.signal}%${net.saved ? ' \u2022 Saved' : ''}`;
        const showForgetBtn = Boolean(net.saved && net.secured && !net.connected && !net.enterprise);
        row.innerHTML = `
          <div class="tb-qs-subrow-icon">${renderSignalBarsSvg(net.bars, net.secured)}</div>
          <div class="tb-qs-subrow-info">
            <span class="tb-qs-subrow-name">${escHtml(net.ssid)}</span>
            <span class="tb-qs-subrow-meta">${escHtml(metaText)}</span>
          </div>
          ${showForgetBtn ? '<button type="button" class="tb-qs-sub-action tb-qs-sub-btn-forget" title="Forget saved key & enter new password">Key</button>' : ''}
          <button type="button" class="tb-qs-sub-action ${net.connected ? '' : 'is-primary'}">${net.connected ? 'Disconnect' : 'Connect'}</button>
        `;
        const forgetBtn = row.querySelector('.tb-qs-sub-btn-forget');
        forgetBtn?.addEventListener('click', (e) => {
          e.stopPropagation();
          forgetBtn.disabled = true;
          Promise.resolve(window.taskbar?.forgetWifi?.(net.ssid)).then(() => {
            openWifiAuthDrawer(net, '');
          }).catch(() => {
            forgetBtn.disabled = false;
            openWifiAuthDrawer(net, '');
          });
        });
        const actBtn = row.querySelector('.tb-qs-sub-action:not(.tb-qs-sub-btn-forget)');
        actBtn?.addEventListener('click', (e) => {
          e.stopPropagation();
          if (!net.connected && net.secured && !net.saved) {
            if (net.enterprise) {
              hideQuickSettings();
              window.taskbar?.openWindowsWifiPanel?.();
            } else {
              openWifiAuthDrawer(net);
            }
            return;
          }
          actBtn.disabled = true;
          actBtn.textContent = net.connected ? 'Disconnecting...' : 'Connecting...';
          const op = net.connected
            ? window.taskbar?.disconnectWifi?.()
            : window.taskbar?.connectWifi?.({ ssid: net.ssid, auth: net.auth || '', cipher: net.cipher || '' });
          Promise.resolve(op).then(res => {
            if (res?.enterprise) {
              hideQuickSettings();
              window.taskbar?.openWindowsWifiPanel?.();
            } else if (res?.needsCredentials) {
              actBtn.disabled = false;
              actBtn.textContent = 'Connect';
              openWifiAuthDrawer(net, '');
            } else {
              setTimeout(() => {
                syncNetState();
                loadWifiNetworksList();
              }, 350);
            }
          }).catch(() => {
            actBtn.disabled = false;
            actBtn.textContent = net.connected ? 'Disconnect' : 'Connect';
          });
        });
        qsWifiList.appendChild(row);
      });
    }).catch(() => {
      if (qsWifiRefresh) qsWifiRefresh.classList.remove('is-spinning');
      qsWifiList.innerHTML = '<div class="tb-qs-subempty">Unable to scan Wi-Fi right now.</div>';
    });
  }

  function loadBtDevicesList() {
    if (!qsBtList) return;
    if (qsBtRefresh) qsBtRefresh.classList.add('is-spinning');
    qsBtList.innerHTML = '<div class="tb-qs-subempty">Loading paired Bluetooth devices...</div>';
    window.taskbar?.getBtDevices?.().then(data => {
      if (qsBtRefresh) qsBtRefresh.classList.remove('is-spinning');
      const isOn = data?.on !== false;
      if (qsBtSubToggle) qsBtSubToggle.classList.toggle('is-on', isOn);
      if (!isOn) {
        qsBtList.innerHTML = '<div class="tb-qs-subempty">Bluetooth is turned off. Turn it on above to connect devices.</div>';
        return;
      }
      const list = Array.isArray(data?.devices) ? data.devices : [];
      if (list.length === 0) {
        qsBtList.innerHTML = '<div class="tb-qs-subempty">No paired Bluetooth devices found.</div>';
        return;
      }
      qsBtList.innerHTML = '';
      list.forEach(dev => {
        const row = document.createElement('div');
        row.className = `tb-qs-subrow ${dev.connected ? 'is-connected' : ''}`;
        const iconSvg = dev.kind === 'audio'
          ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>'
          : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6.5 6.5 17.5 17.5 12 23 12 1 17.5 6.5 6.5 17.5"/></svg>';
        row.innerHTML = `
          <div class="tb-qs-subrow-icon">${iconSvg}</div>
          <div class="tb-qs-subrow-info">
            <span class="tb-qs-subrow-name">${dev.name}</span>
            <span class="tb-qs-subrow-meta">${dev.connected ? 'Connected' : 'Paired'}</span>
          </div>
          <button class="tb-qs-sub-action ${dev.connected ? '' : 'is-primary'}">${dev.connected ? 'Disconnect' : 'Connect'}</button>
        `;
        const actBtn = row.querySelector('.tb-qs-sub-action');
        actBtn?.addEventListener('click', (e) => {
          e.stopPropagation();
          actBtn.disabled = true;
          actBtn.textContent = dev.connected ? 'Disconnecting...' : 'Connecting...';
          window.taskbar?.toggleBtDevice?.(dev.id, !dev.connected).then(res => {
            if (res?.fallbackSettings) {
              hideQuickSettings();
            } else {
              setTimeout(() => {
                syncNetState();
                loadBtDevicesList();
              }, 400);
            }
          }).catch(() => {
            actBtn.disabled = false;
            actBtn.textContent = dev.connected ? 'Disconnect' : 'Connect';
          });
        });
        qsBtList.appendChild(row);
      });
    }).catch(() => {
      if (qsBtRefresh) qsBtRefresh.classList.remove('is-spinning');
      qsBtList.innerHTML = '<div class="tb-qs-subempty">Unable to list Bluetooth devices.</div>';
    });
  }

  function syncVolumeState(vol) {
    if (!vol) return;
    if (typeof vol.level === 'number') {
      currentVolume = Math.max(0, Math.min(100, Math.round(vol.level)));
    }
    if (typeof vol.muted === 'boolean') {
      isVolumeMuted = vol.muted;
    }
    const effective = isVolumeMuted ? 0 : currentVolume;
    if (qsVolumeRange) {
      qsVolumeRange.value = effective;
      qsVolumeRange.style.setProperty('--slider-pct', `${effective}%`);
    }
    if (qsVolumeVal) qsVolumeVal.textContent = `${effective}%`;
    if (btnVolume) {
      btnVolume.dataset.tooltip = (isVolumeMuted || effective === 0) ? 'Speakers: Muted' : `Speakers: ${effective}%`;
    }
    if (volumeSvg) {
      if (isVolumeMuted || effective === 0) {
        volumeSvg.innerHTML = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>';
      } else if (effective < 50) {
        volumeSvg.innerHTML = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>';
      } else {
        volumeSvg.innerHTML = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>';
      }
    }
  }

  function syncNightLightState(active) {
    isNightLightActive = !!active;
    if (qsNightLightCard) qsNightLightCard.classList.toggle('is-active', isNightLightActive);
    if (qsNightLightStatus) qsNightLightStatus.textContent = isNightLightActive ? 'On' : 'Off';
    if (btnNightLight) btnNightLight.style.color = isNightLightActive ? '#f59e0b' : '';
    document.body?.classList.toggle('night-light-mode', isNightLightActive);
  }

  let hasLiveWeatherData = false;
  if (weatherWidget) weatherWidget.classList.add('hidden');

  function syncWeatherState() {
    if (!window.taskbar?.getWeather) return;
    window.taskbar.getWeather().then(w => {
      if (!w || w.tempC === null || w.tempC === undefined) {
        hasLiveWeatherData = false;
        if (weatherWidget) weatherWidget.classList.add('hidden');
        return;
      }
      hasLiveWeatherData = true;
      if (weatherTemp) {
        weatherTemp.textContent = `${w.tempC}°`;
      }
      if (weatherAqi && w.aqi) {
        weatherAqi.textContent = String(w.aqi).startsWith('AQI') ? w.aqi : `AQI ${w.aqi}`;
      }
      if (weatherWidget && activeSettings?.widgets?.weather !== false) {
        weatherWidget.classList.remove('hidden');
      }
    }).catch(() => { });
  }

  function syncBrightnessInfo(info) {
    const supported = info ? (info.supported !== false) : true;
    const val = Number(info?.level ?? currentBrightness ?? 100);
    if (qsBrightnessRow) qsBrightnessRow.classList.toggle('is-unsupported', !supported);
    if (qsBrightnessUnsupported) qsBrightnessUnsupported.classList.toggle('hidden', supported);
    if (qsBrightnessRange) qsBrightnessRange.disabled = !supported;
    if (!supported) {
      if (qsBrightnessVal) qsBrightnessVal.textContent = 'N/A';
      return;
    }
    if (Number.isFinite(val)) {
      currentBrightness = Math.max(0, Math.min(100, Math.round(val)));
      if (qsBrightnessRange) {
        qsBrightnessRange.value = currentBrightness;
        qsBrightnessRange.style.setProperty('--slider-pct', `${currentBrightness}%`);
      }
      if (qsBrightnessVal) qsBrightnessVal.textContent = `${currentBrightness}%`;
    }
  }

  function applyHotspotState(res) {
    currentHotspotOn = Boolean(res?.on);
    if (qsHotspotCard) qsHotspotCard.classList.toggle('is-active', currentHotspotOn);
    if (qsHotspotStatus) {
      if (res && res.available === false) qsHotspotStatus.textContent = 'Unavailable';
      else qsHotspotStatus.textContent = currentHotspotOn ? 'On' : 'Off';
    }
  }

  function applyVpnSummary(res) {
    const conns = Array.isArray(res?.connections) ? res.connections : [];
    const active = conns.find(c => c.connected);
    if (qsVpnCard) qsVpnCard.classList.toggle('is-active', Boolean(active));
    if (qsVpnStatus) {
      if (active) qsVpnStatus.textContent = active.name;
      else qsVpnStatus.textContent = conns.length > 0 ? `${conns.length} ready` : 'Not configured';
    }
  }

  function loadVpnList() {
    if (!qsVpnList) return;
    if (qsVpnRefresh) qsVpnRefresh.classList.add('is-spinning');
    qsVpnList.innerHTML = '<div class="tb-qs-subempty">Checking VPN connections...</div>';
    window.taskbar?.getVpnList?.().then(res => {
      if (qsVpnRefresh) qsVpnRefresh.classList.remove('is-spinning');
      applyVpnSummary(res);
      const list = Array.isArray(res?.connections) ? res.connections : [];
      if (list.length === 0) {
        qsVpnList.innerHTML = `
          <div class="tb-qs-subempty">
            No VPN connections configured.<br>
            <button type="button" class="tb-qs-more-btn" id="tbQsAddVpnInline" style="margin-top:8px;">Add a VPN connection</button>
          </div>
        `;
        qsVpnList.querySelector('#tbQsAddVpnInline')?.addEventListener('click', (e) => {
          e.stopPropagation();
          hideQuickSettings();
          window.taskbar?.openSystemTool?.('vpn-settings');
        });
        return;
      }
      qsVpnList.innerHTML = '';
      list.forEach(vpn => {
        const row = document.createElement('div');
        row.className = `tb-qs-subrow ${vpn.connected ? 'is-connected' : ''}`;
        row.innerHTML = `
          <div class="tb-qs-subrow-icon">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          </div>
          <div class="tb-qs-subrow-info">
            <span class="tb-qs-subrow-name">${escHtml(vpn.name)}</span>
            <span class="tb-qs-subrow-meta">${vpn.connected ? 'Connected' : escHtml(vpn.status || 'Disconnected')}</span>
          </div>
          <button type="button" class="tb-qs-sub-action ${vpn.connected ? '' : 'is-primary'}">${vpn.connected ? 'Disconnect' : 'Connect'}</button>
        `;
        const actBtn = row.querySelector('.tb-qs-sub-action');
        actBtn?.addEventListener('click', (e) => {
          e.stopPropagation();
          actBtn.disabled = true;
          actBtn.textContent = vpn.connected ? 'Disconnecting...' : 'Connecting...';
          window.taskbar?.toggleVpn?.(vpn.name, !vpn.connected).then(r => {
            if (r?.fallbackSettings) hideQuickSettings();
            else setTimeout(loadVpnList, 400);
          }).catch(() => {
            actBtn.disabled = false;
            actBtn.textContent = vpn.connected ? 'Disconnect' : 'Connect';
          });
        });
        qsVpnList.appendChild(row);
      });
    }).catch(() => {
      if (qsVpnRefresh) qsVpnRefresh.classList.remove('is-spinning');
      qsVpnList.innerHTML = '<div class="tb-qs-subempty">Unable to read VPN status.</div>';
    });
  }

  function applyFocusDnd(dndOn) {
    focusDndActive = Boolean(dndOn);
    if (qsFocusCard) qsFocusCard.classList.toggle('is-active', focusDndActive);
    if (qsFocusStatus) qsFocusStatus.textContent = focusDndActive ? 'On' : 'Off';
    if (notifDndBanner) notifDndBanner.classList.toggle('hidden', !focusDndActive);
    renderNotifBadge();
  }

  function showQuickSettings(anchorEl) {
    if (!quickSettingsFlyout) return;
    closeOtherFlyouts(quickSettingsFlyout);
    ensurePopupGlass('qs');
    setQsSubView('main');
    syncNetState();
    window.taskbar?.getVolume?.().then(syncVolumeState).catch(() => { });
    if (window.taskbar?.getBrightnessInfo) {
      window.taskbar.getBrightnessInfo().then(syncBrightnessInfo).catch(() => { });
    } else {
      window.taskbar?.getBrightness?.().then(val => {
        if (typeof val === 'number') syncBrightnessInfo({ supported: true, level: val });
      }).catch(() => { });
    }
    window.taskbar?.getNightLight?.().then(res => syncNightLightState(res?.active)).catch(() => { });
    window.taskbar?.getHotspot?.().then(applyHotspotState).catch(() => { });
    window.taskbar?.getVpnList?.().then(applyVpnSummary).catch(() => { });
    window.taskbar?.getBatteryStatus?.().then(applyBatteryPayload).catch(() => { });
    quickSettingsFlyout.classList.remove('hidden');

    const target = anchorEl || btnVolume || tbWifiItem;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    const flyoutWidth = 376;

    let left = rect.left + (rect.width / 2) - (flyoutWidth / 2);
    if (left + flyoutWidth > window.innerWidth - 10) left = window.innerWidth - flyoutWidth - 10;
    if (left < 10) left = 10;

    const isTop = activeSettings?.position === 'top';
    const tbH = getEffectiveBarHeight();

    quickSettingsFlyout.style.left = `${Math.round(left)}px`;
    if (isTop) {
      quickSettingsFlyout.style.top = `${tbH + 4}px`;
      quickSettingsFlyout.style.bottom = 'auto';
    } else {
      quickSettingsFlyout.style.bottom = `${tbH + 4}px`;
      quickSettingsFlyout.style.top = 'auto';
    }
    openFlyoutCanvas(640);
  }

  function escHtml(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderAudioDevicesList(devicesData) {
    if (devicesData) cachedAudioDevices = devicesData;
    if (!qsAudioList) return;
    const list = Array.isArray(cachedAudioDevices?.playback) ? cachedAudioDevices.playback : [];
    if (qsAudioRefresh) qsAudioRefresh.classList.remove('is-spinning');
    if (list.length === 0) {
      qsAudioList.innerHTML = '<div class="tb-qs-subempty">No audio output devices found.</div>';
      return;
    }
    qsAudioList.innerHTML = '';
    list.forEach(dev => {
      const row = document.createElement('div');
      row.className = `tb-qs-subrow ${dev.isDefault ? 'is-connected' : ''}`;
      const iconSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>';
      row.innerHTML = `
        <div class="tb-qs-subrow-icon">${iconSvg}</div>
        <div class="tb-qs-subrow-info">
          <span class="tb-qs-subrow-name">${escHtml(dev.name || 'Speakers')}</span>
          <span class="tb-qs-subrow-meta">${escHtml(dev.sub || (dev.isDefault ? 'Default output' : 'Playback device'))}${typeof dev.volume === 'number' ? ` \u2022 ${dev.volume}%` : ''}</span>
        </div>
        <button class="tb-qs-sub-action ${dev.isDefault ? '' : 'is-primary'}">${dev.isDefault ? 'Active' : 'Use'}</button>
      `;
      row.addEventListener('click', (e) => {
        e.stopPropagation();
        if (dev.id) {
          window.taskbar?.setAudioDevice?.(dev.id);
          if (cachedAudioDevices?.playback) {
            cachedAudioDevices.playback.forEach(d => { d.isDefault = (d.id === dev.id); });
          }
          renderAudioDevicesList();
        }
      });
      qsAudioList.appendChild(row);
    });
  }

  function loadAudioDevicesList() {
    if (!qsAudioList) return;
    if (qsAudioRefresh) qsAudioRefresh.classList.add('is-spinning');
    window.taskbar?.getAudioDevices?.().then(data => {
      renderAudioDevicesList(data);
    }).catch(() => {
      if (qsAudioRefresh) qsAudioRefresh.classList.remove('is-spinning');
    });
  }

  function hideQuickSettings() {
    closeWifiAuthDrawer();
    if (quickSettingsFlyout) quickSettingsFlyout.classList.add('hidden');
    setQsSubView('main');
    setTimeout(updateMouseIgnoreState, 60);
  }

  function handleRadioToggle(kind, targetState, reloadSubView) {
    window.taskbar?.setRadio?.(kind, targetState).then(res => {
      if (res?.net) applyNetStatePayload(res.net);
      else syncNetState();
      if (reloadSubView === 'wifi') loadWifiNetworksList();
      if (reloadSubView === 'bt') loadBtDevicesList();
    }).catch(() => syncNetState());
  }

  // Quick Settings Interactions
  if (qsWifiToggle) {
    qsWifiToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      currentWifiOn = !currentWifiOn;
      if (qsWifiCard) qsWifiCard.classList.toggle('is-active', currentWifiOn);
      if (qsWifiStatus) qsWifiStatus.textContent = currentWifiOn ? 'Turning on...' : 'Off';
      handleRadioToggle('wifi', currentWifiOn, null);
    });
  }

  if (qsWifiSettings) {
    qsWifiSettings.addEventListener('click', (e) => {
      e.stopPropagation();
      setQsSubView('wifi');
      loadWifiNetworksList();
    });
  }

  if (qsWifiBack) qsWifiBack.addEventListener('click', (e) => { e.stopPropagation(); setQsSubView('main'); syncNetState(); });
  if (qsWifiRefresh) qsWifiRefresh.addEventListener('click', (e) => { e.stopPropagation(); loadWifiNetworksList(); });
  if (qsWifiSubToggle) {
    qsWifiSubToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      currentWifiOn = !currentWifiOn;
      qsWifiSubToggle.classList.toggle('is-on', currentWifiOn);
      handleRadioToggle('wifi', currentWifiOn, 'wifi');
    });
  }
  if (qsWifiMoreSettings) {
    qsWifiMoreSettings.addEventListener('click', (e) => {
      e.stopPropagation();
      window.taskbar?.launchApp?.('ms-settings:network-wifi');
      hideQuickSettings();
    });
  }
  if (qsWifiWinPanel) {
    qsWifiWinPanel.addEventListener('click', (e) => {
      e.stopPropagation();
      closeWifiAuthDrawer();
      hideQuickSettings();
      window.taskbar?.openWindowsWifiPanel?.();
    });
  }
  if (qsWifiAuthWinPanel) {
    qsWifiAuthWinPanel.addEventListener('click', (e) => {
      e.stopPropagation();
      closeWifiAuthDrawer();
      hideQuickSettings();
      window.taskbar?.openWindowsWifiPanel?.();
    });
  }
  if (qsWifiAuthCancel) {
    qsWifiAuthCancel.addEventListener('click', (e) => {
      e.stopPropagation();
      closeWifiAuthDrawer();
    });
  }
  if (qsWifiAuthConnect) {
    qsWifiAuthConnect.addEventListener('click', (e) => {
      e.stopPropagation();
      submitWifiCredentials();
    });
  }
  if (qsWifiPassToggle && qsWifiPassInput) {
    qsWifiPassToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      qsWifiPassInput.type = qsWifiPassInput.type === 'password' ? 'text' : 'password';
      qsWifiPassInput.focus();
    });
  }
  if (qsWifiPassInput) {
    qsWifiPassInput.addEventListener('click', (e) => e.stopPropagation());
    qsWifiPassInput.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        submitWifiCredentials();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeWifiAuthDrawer();
      }
    });
  }

  if (qsAudioOutputBtn) {
    qsAudioOutputBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setQsSubView('audio');
      loadAudioDevicesList();
    });
  }
  if (qsAudioBack) qsAudioBack.addEventListener('click', (e) => { e.stopPropagation(); setQsSubView('main'); });
  if (qsAudioRefresh) qsAudioRefresh.addEventListener('click', (e) => { e.stopPropagation(); loadAudioDevicesList(); });
  if (qsAudioMoreSettings) {
    qsAudioMoreSettings.addEventListener('click', (e) => {
      e.stopPropagation();
      window.taskbar?.launchApp?.('ms-settings:sound');
      hideQuickSettings();
    });
  }

  if (qsBtToggle) {
    qsBtToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      currentBtOn = !currentBtOn;
      if (qsBtCard) qsBtCard.classList.toggle('is-active', currentBtOn);
      if (qsBtStatus) qsBtStatus.textContent = currentBtOn ? 'On' : 'Off';
      handleRadioToggle('bluetooth', currentBtOn, null);
    });
  }

  if (qsBtSettings) {
    qsBtSettings.addEventListener('click', (e) => {
      e.stopPropagation();
      setQsSubView('bt');
      loadBtDevicesList();
    });
  }

  if (qsBtBack) qsBtBack.addEventListener('click', (e) => { e.stopPropagation(); setQsSubView('main'); syncNetState(); });
  if (qsBtRefresh) qsBtRefresh.addEventListener('click', (e) => { e.stopPropagation(); loadBtDevicesList(); });
  if (qsBtSubToggle) {
    qsBtSubToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      currentBtOn = !currentBtOn;
      qsBtSubToggle.classList.toggle('is-on', currentBtOn);
      handleRadioToggle('bluetooth', currentBtOn, 'bt');
    });
  }
  if (qsBtMoreSettings) {
    qsBtMoreSettings.addEventListener('click', (e) => {
      e.stopPropagation();
      window.taskbar?.launchApp?.('ms-settings:bluetooth');
      hideQuickSettings();
    });
  }

  if (qsAirplaneToggle) {
    qsAirplaneToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const prevAir = currentAirplaneOn;
      const nextAir = !currentAirplaneOn;
      const targetRadio = !nextAir;
      currentAirplaneOn = nextAir;
      if (qsAirplaneCard) qsAirplaneCard.classList.toggle('is-active', nextAir);
      if (qsAirplaneStatus) qsAirplaneStatus.textContent = nextAir ? 'Applying...' : 'Off';
      Promise.all([
        window.taskbar?.setRadio?.('wifi', targetRadio),
        window.taskbar?.setRadio?.('bluetooth', targetRadio)
      ]).then(([wRes, bRes]) => {
        if (!wRes?.ok && !bRes?.ok) {
          currentAirplaneOn = prevAir;
          if (qsAirplaneCard) qsAirplaneCard.classList.toggle('is-active', prevAir);
          if (qsAirplaneStatus) qsAirplaneStatus.textContent = prevAir ? 'On' : 'Off';
          hideQuickSettings();
          window.taskbar?.launchApp?.('ms-settings:network-airplanemode');
        } else {
          setTimeout(syncNetState, 250);
        }
      }).catch(() => {
        currentAirplaneOn = prevAir;
        if (qsAirplaneCard) qsAirplaneCard.classList.toggle('is-active', prevAir);
        if (qsAirplaneStatus) qsAirplaneStatus.textContent = prevAir ? 'On' : 'Off';
      });
    });
  }

  if (qsNightLightToggle) {
    qsNightLightToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const prev = isNightLightActive;
      const target = !prev;
      syncNightLightState(target);
      window.taskbar?.toggleNightLight?.(target).then(res => {
        if (res && res.ok === false) {
          syncNightLightState(typeof res.active === 'boolean' ? res.active : prev);
          hideQuickSettings();
          return;
        }
        if (res && typeof res.active === 'boolean') syncNightLightState(res.active);
      }).catch(() => syncNightLightState(prev));
    });
  }

  if (qsHotspotToggle) {
    qsHotspotToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const target = !currentHotspotOn;
      if (qsHotspotStatus) qsHotspotStatus.textContent = target ? 'Starting...' : 'Turning off...';
      window.taskbar?.toggleHotspot?.(target).then(res => {
        if (res?.fallbackSettings || !res?.ok) {
          hideQuickSettings();
          window.taskbar?.getHotspot?.().then(applyHotspotState).catch(() => { });
        } else {
          applyHotspotState({ available: true, on: Boolean(res.on) });
        }
      }).catch(() => window.taskbar?.getHotspot?.().then(applyHotspotState).catch(() => { }));
    });
  }

  if (qsVpnToggle) {
    qsVpnToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      setQsSubView('vpn');
      loadVpnList();
    });
  }
  if (qsVpnSettings) {
    qsVpnSettings.addEventListener('click', (e) => {
      e.stopPropagation();
      setQsSubView('vpn');
      loadVpnList();
    });
  }
  if (qsVpnBack) qsVpnBack.addEventListener('click', (e) => { e.stopPropagation(); setQsSubView('main'); });
  if (qsVpnRefresh) qsVpnRefresh.addEventListener('click', (e) => { e.stopPropagation(); loadVpnList(); });
  if (qsVpnMoreSettings) {
    qsVpnMoreSettings.addEventListener('click', (e) => {
      e.stopPropagation();
      hideQuickSettings();
      window.taskbar?.openSystemTool?.('vpn-settings');
    });
  }

  if (qsFocusToggle) {
    qsFocusToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const next = !focusDndActive;
      applyFocusDnd(next);
      if (activeSettings) activeSettings.focusAssistDnd = next;
      window.taskbar?.saveSettings?.({ focusAssistDnd: next });
    });
  }

  const openA11ySub = (e) => { e.stopPropagation(); setQsSubView('a11y'); };
  if (qsA11yToggle) qsA11yToggle.addEventListener('click', openA11ySub);
  if (qsA11ySettings) qsA11ySettings.addEventListener('click', openA11ySub);
  if (qsA11yBack) qsA11yBack.addEventListener('click', (e) => { e.stopPropagation(); setQsSubView('main'); });
  if (qsA11yList) {
    qsA11yList.querySelectorAll('[data-a11y]').forEach(row => {
      row.addEventListener('click', (e) => {
        e.stopPropagation();
        const key = row.dataset.a11y;
        hideQuickSettings();
        if (key === 'touchkb') window.taskbar?.openTouchKeyboard?.();
        else if (key) window.taskbar?.openSystemTool?.(key);
      });
    });
  }
  if (qsA11yMoreSettings) {
    qsA11yMoreSettings.addEventListener('click', (e) => {
      e.stopPropagation();
      hideQuickSettings();
      window.taskbar?.openSystemTool?.('a11y');
    });
  }

  if (qsUtilProject) qsUtilProject.addEventListener('click', (e) => { e.stopPropagation(); hideQuickSettings(); window.taskbar?.openSystemTool?.('project'); });
  if (qsUtilCast) qsUtilCast.addEventListener('click', (e) => { e.stopPropagation(); hideQuickSettings(); window.taskbar?.triggerCast?.(); });
  if (qsUtilNearby) qsUtilNearby.addEventListener('click', (e) => { e.stopPropagation(); hideQuickSettings(); window.taskbar?.openSystemTool?.('nearby'); });
  if (qsUtilLocation) qsUtilLocation.addEventListener('click', (e) => { e.stopPropagation(); hideQuickSettings(); window.taskbar?.openSystemTool?.('location'); });
  if (qsBrightnessSettings) {
    qsBrightnessSettings.addEventListener('click', (e) => {
      e.stopPropagation();
      hideQuickSettings();
      window.taskbar?.openSystemTool?.('display');
    });
  }

  if (qsVolumeRange) {
    qsVolumeRange.addEventListener('input', (e) => {
      e.stopPropagation();
      const val = parseInt(e.target.value, 10);
      syncVolumeState({ level: val, muted: val === 0 });
      window.taskbar?.setVolume?.(val);
    });
  }

  if (qsVolumeMute) {
    qsVolumeMute.addEventListener('click', (e) => {
      e.stopPropagation();
      const nextMuted = !isVolumeMuted;
      const targetVal = nextMuted ? 0 : (currentVolume > 0 ? currentVolume : 70);
      syncVolumeState({ level: targetVal, muted: nextMuted });
      window.taskbar?.setVolume?.(targetVal);
    });
    qsVolumeMute.addEventListener('contextmenu', (e) => {
      e.stopPropagation();
      e.preventDefault();
      if (window.taskbar?.openSoundSettings) {
        window.taskbar.openSoundSettings();
      } else {
        window.taskbar?.launchApp?.('ms-settings:sound');
      }
      hideQuickSettings();
    });
  }

  if (qsBrightnessRange) {
    qsBrightnessRange.style.setProperty('--slider-pct', `${currentBrightness}%`);
    qsBrightnessRange.addEventListener('input', (e) => {
      e.stopPropagation();
      const val = parseInt(e.target.value, 10);
      currentBrightness = val;
      qsBrightnessRange.style.setProperty('--slider-pct', `${val}%`);
      if (qsBrightnessVal) qsBrightnessVal.textContent = `${val}%`;
      window.taskbar?.setBrightness?.(val);
    });
  }

  if (qsOpenSettings) {
    qsOpenSettings.addEventListener('click', (e) => {
      e.stopPropagation();
      window.taskbar?.launchApp?.('ms-settings:');
      hideQuickSettings();
    });
  }

  if (tbWifiItem) {
    tbWifiItem.addEventListener('click', (e) => {
      e.stopPropagation();
      hideContextMenu();
      hideWindowFlyout();
      hideHoverPreview();
      hideSystemTrayFlyout();
      hideTaskbarContextMenu();
      toggleQuickSettings(tbWifiItem);
    });
  }

  if (btnVolume) {
    btnVolume.addEventListener('click', (e) => {
      e.stopPropagation();
      hideContextMenu();
      hideWindowFlyout();
      hideHoverPreview();
      hideSystemTrayFlyout();
      hideTaskbarContextMenu();
      toggleQuickSettings(btnVolume);
    });
    btnVolume.addEventListener('wheel', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const step = e.deltaY < 0 ? 2 : -2;
      const base = isVolumeMuted ? 0 : currentVolume;
      const next = Math.max(0, Math.min(100, base + step));
      syncVolumeState({ level: next, muted: next === 0 });
      window.taskbar?.setVolume?.(next);
      if (tooltipEl && !tooltipEl.classList.contains('hidden') && tooltipLabel) {
        tooltipLabel.textContent = next === 0 ? 'Speakers: Muted' : `Speakers: ${next}%`;
      }
    }, { passive: false });
  }

  // 7e. Notification Center & Interactive Month Calendar Flyout
  function renderNotifBadge() {
    if (!notifBadgeDot) return;
    if (focusDndActive) {
      notifBadgeDot.classList.remove('hidden');
      notifBadgeDot.classList.add('is-dnd');
      return;
    }
    notifBadgeDot.classList.remove('is-dnd');
    notifBadgeDot.classList.toggle('hidden', !Array.isArray(cachedNotifs) || cachedNotifs.length === 0);
  }

  function renderNotifList() {
    if (!notifList) return;
    notifList.innerHTML = '';
    if (!Array.isArray(cachedNotifs) || cachedNotifs.length === 0) {
      notifList.innerHTML = '<div class="tb-nc-empty">No new notifications</div>';
      return;
    }
    cachedNotifs.slice(0, 6).forEach(n => {
      const row = document.createElement('div');
      row.className = 'tb-nc-notif-item';
      row.innerHTML = `
        <div style="min-width:0;flex:1;">
          <div class="tb-nc-notif-app">${escHtml(n.app || 'Windows')}</div>
          <div class="tb-nc-notif-title">${escHtml(n.title || 'Notification')}</div>
          ${n.body ? `<div class="tb-nc-notif-body">${escHtml(n.body)}</div>` : ''}
        </div>
        <button class="tb-nc-clear-btn tb-nc-notif-dismiss" title="Dismiss" aria-label="Dismiss notification">${SVG_CLOSE}</button>
      `;
      row.querySelector('button')?.addEventListener('click', (e) => {
        e.stopPropagation();
        cachedNotifs = cachedNotifs.filter(x => String(x.id) !== String(n.id));
        renderNotifBadge();
        renderNotifList();
        window.taskbar?.removeNotification?.(n.id);
      });
      notifList.appendChild(row);
    });
  }

  function renderCalendarGrid() {
    if (!calGrid || !calMonthLabel) return;
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const y = calViewDate.getFullYear();
    const m = calViewDate.getMonth();
    calMonthLabel.textContent = `${months[m]} ${y}`;

    const today = new Date();
    if (calTodayBtn) {
      const isCurrentMonth = y === today.getFullYear() && m === today.getMonth();
      calTodayBtn.classList.toggle('hidden', isCurrentMonth && !calSelectedKey);
    }

    calGrid.innerHTML = '';
    const firstDay = new Date(y, m, 1).getDay();
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const daysPrev = new Date(y, m, 0).getDate();

    for (let i = firstDay - 1; i >= 0; i--) {
      const cell = document.createElement('div');
      cell.className = 'tb-nc-day is-muted';
      cell.textContent = String(daysPrev - i);
      calGrid.appendChild(cell);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const cell = document.createElement('div');
      const isToday = y === today.getFullYear() && m === today.getMonth() && d === today.getDate();
      const key = `${y}-${m}-${d}`;
      const isSelected = calSelectedKey === key && !isToday;
      cell.className = `tb-nc-day${isToday ? ' is-today' : ''}${isSelected ? ' is-selected' : ''}`;
      cell.textContent = String(d);
      cell.addEventListener('click', (e) => {
        e.stopPropagation();
        calSelectedKey = isToday ? '' : key;
        renderCalendarGrid();
      });
      calGrid.appendChild(cell);
    }
    const rem = (firstDay + daysInMonth) % 7;
    if (rem > 0) {
      for (let d = 1; d <= (7 - rem); d++) {
        const cell = document.createElement('div');
        cell.className = 'tb-nc-day is-muted';
        cell.textContent = String(d);
        calGrid.appendChild(cell);
      }
    }
  }

  function hideNotifCalendar() {
    if (notifCalFlyout) notifCalFlyout.classList.add('hidden');
    setTimeout(updateMouseIgnoreState, 60);
  }

  function showNotifCalendar(anchorEl) {
    if (!notifCalFlyout) {
      window.taskbar?.openNotifications?.();
      return;
    }
    ensurePopupGlass('notif');
    closeOtherFlyouts(notifCalFlyout);
    calViewDate = new Date();
    calSelectedKey = '';
    renderCalendarGrid();
    renderNotifList();
    window.taskbar?.getNotifications?.().then(list => {
      cachedNotifs = Array.isArray(list) ? list : [];
      renderNotifBadge();
      renderNotifList();
    }).catch(() => { });

    notifCalFlyout.classList.remove('hidden');
    const target = anchorEl || tbClockItem || btnNotif;
    const rect = target ? target.getBoundingClientRect() : { left: window.innerWidth - 360, width: 40 };
    const flyW = 344;
    let left = rect.left + (rect.width / 2) - (flyW / 2);
    if (left + flyW > window.innerWidth - 10) left = window.innerWidth - flyW - 10;
    if (left < 10) left = 10;
    const isTop = activeSettings?.position === 'top';
    const tbH = getEffectiveBarHeight();
    notifCalFlyout.style.left = `${Math.round(left)}px`;
    if (isTop) {
      notifCalFlyout.style.top = `${tbH + 4}px`;
      notifCalFlyout.style.bottom = 'auto';
    } else {
      notifCalFlyout.style.bottom = `${tbH + 4}px`;
      notifCalFlyout.style.top = 'auto';
    }
    openFlyoutCanvas(520);
  }

  function toggleNotifCalendar(anchorEl) {
    if (!notifCalFlyout) return;
    if (notifCalFlyout.classList.contains('hidden')) {
      showNotifCalendar(anchorEl);
    } else {
      hideNotifCalendar();
    }
  }

  if (notifClearAll) {
    notifClearAll.addEventListener('click', (e) => {
      e.stopPropagation();
      cachedNotifs = [];
      renderNotifBadge();
      renderNotifList();
      window.taskbar?.clearNotifications?.();
    });
  }
  if (calTodayBtn) {
    calTodayBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      calViewDate = new Date();
      calSelectedKey = '';
      renderCalendarGrid();
    });
  }
  if (calPrevBtn) {
    calPrevBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      calViewDate = new Date(calViewDate.getFullYear(), calViewDate.getMonth() - 1, 1);
      renderCalendarGrid();
    });
  }
  if (calNextBtn) {
    calNextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      calViewDate = new Date(calViewDate.getFullYear(), calViewDate.getMonth() + 1, 1);
      renderCalendarGrid();
    });
  }

  if (tbClockItem) {
    tbClockItem.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleNotifCalendar(tbClockItem);
    });
  }

  if (btnNotif) {
    btnNotif.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleNotifCalendar(btnNotif);
    });
  }

  if (btnNightLight) {
    btnNightLight.addEventListener('click', (e) => {
      e.stopPropagation();
      const prev = isNightLightActive;
      const target = !prev;
      syncNightLightState(target);
      window.taskbar?.toggleNightLight?.(target).then(res => {
        if (res && res.ok === false) {
          syncNightLightState(typeof res.active === 'boolean' ? res.active : prev);
          return;
        }
        if (res && typeof res.active === 'boolean') syncNightLightState(res.active);
      }).catch(() => syncNightLightState(prev));
    });
  }

  if (btnTerminal) {
    btnTerminal.addEventListener('click', (e) => {
      e.stopPropagation();
      window.taskbar?.launchApp?.('wt.exe');
    });
  }

  if (btnSettingsSliders) {
    btnSettingsSliders.addEventListener('click', (e) => {
      e.stopPropagation();
      window.taskbar?.openSettings?.();
    });
  }

  if (btnStore) {
    btnStore.addEventListener('click', (e) => {
      e.stopPropagation();
      window.taskbar?.launchApp?.('ms-windows-store:');
    });
  }

  // 13. Settings & Theme Application
  function applyTheme(themeName) {
    if (!container) return;
    container.classList.remove(
      'theme-floating-island',
      'theme-liquid-glass',
      'theme-pastel-light',
      'theme-cyber-status',
      'theme-cupertino',
      'theme-fluent',
      'theme-amoled',
      'theme-retrobar',
      'theme-win11-bar',
      'theme-pastel-dock',
      'theme-menotch-dark'
    );
    const resolvedTheme = themeName || 'floating-island';
    activeTheme = `theme-${resolvedTheme}`;
    container.classList.add(activeTheme);
    if (document.body) {
      document.body.dataset.taskbarTheme = resolvedTheme;
      const lg = activeSettings?.liquidGlass || {};
      const lgFinish = lg.finish || 'adaptive';
      document.body.dataset.liquidFinish = lgFinish;
      const isLight = (resolvedTheme === 'pastel-dock' || resolvedTheme === 'pastel-light' || (resolvedTheme === 'liquid-glass' && lgFinish === 'pearl'));
      document.body.classList.toggle('light-theme', isLight);
    }

    // Image 2 (pastel-dock / pastel-light) places Focus Timer inside Left Island next to Start
    if (timerWidget) {
      if ((themeName === 'pastel-dock' || themeName === 'pastel-light') && islandStart) {
        if (timerWidget.parentElement !== islandStart) {
          islandStart.appendChild(timerWidget);
        }
      } else if (islandTray && timerWidget.parentElement !== islandTray) {
        islandTray.insertBefore(timerWidget, islandTray.firstChild);
      }
    }

    if (startIconWrap) {
      const iconPref = activeSettings?.startIconStyle || 'windows11';
      const useDarkInk = (themeName === 'pastel-light' || themeName === 'pastel-dock' || (themeName === 'liquid-glass' && activeSettings?.liquidGlass?.finish === 'pearl'));
      if (themeName === 'cyber-status') {
        startIconWrap.innerHTML = `
          <svg class="tb-icon tb-start-icon" width="22" height="22" viewBox="0 0 28 28" fill="none">
            <circle cx="6" cy="20" r="2.2" fill="#FFFFFF"/>
            <circle cx="9" cy="14" r="2.2" fill="#FFFFFF"/>
            <circle cx="12" cy="8" r="2.2" fill="#FFFFFF"/>
            <path d="M15 8L21 14L15 20" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        `;
      } else if (iconPref === 'minimal' || (iconPref === 'auto' && (themeName === 'pastel-light' || themeName === 'pastel-dock'))) {
        const fill = useDarkInk ? '#0f172a' : '#f8fafc';
        startIconWrap.innerHTML = `
          <svg class="tb-icon tb-start-icon" width="20" height="20" viewBox="0 0 24 24" fill="none">
            <rect x="3" y="3" width="7.5" height="7.5" rx="3" fill="${fill}"/>
            <rect x="13.5" y="3" width="7.5" height="7.5" rx="3" fill="${fill}"/>
            <rect x="3" y="13.5" width="7.5" height="7.5" rx="3" fill="${fill}"/>
            <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="3" fill="${fill}"/>
          </svg>
        `;
      } else if (iconPref === 'monochrome') {
        const fill = useDarkInk ? '#0f172a' : '#FFFFFF';
        startIconWrap.innerHTML = `
          <svg class="tb-icon tb-start-icon" width="20" height="20" viewBox="0 0 24 24" fill="none">
            <rect x="2.5" y="2.5" width="8.7" height="8.7" rx="1.2" fill="${fill}"/>
            <rect x="12.8" y="2.5" width="8.7" height="8.7" rx="1.2" fill="${fill}"/>
            <rect x="2.5" y="12.8" width="8.7" height="8.7" rx="1.2" fill="${fill}"/>
            <rect x="12.8" y="12.8" width="8.7" height="8.7" rx="1.2" fill="${fill}"/>
          </svg>
        `;
      } else {
        startIconWrap.innerHTML = `
          <svg class="tb-icon tb-start-icon" width="20" height="20" viewBox="0 0 24 24" fill="none">
            <defs>
              <linearGradient id="win11StartGrad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#74D8FF"/>
                <stop offset="50%" stop-color="#28A8EA"/>
                <stop offset="100%" stop-color="#0078D4"/>
              </linearGradient>
            </defs>
            <rect x="2.5" y="2.5" width="8.7" height="8.7" rx="1.2" fill="url(#win11StartGrad)"/>
            <rect x="12.8" y="2.5" width="8.7" height="8.7" rx="1.2" fill="url(#win11StartGrad)"/>
            <rect x="2.5" y="12.8" width="8.7" height="8.7" rx="1.2" fill="url(#win11StartGrad)"/>
            <rect x="12.8" y="12.8" width="8.7" height="8.7" rx="1.2" fill="url(#win11StartGrad)"/>
          </svg>
        `;
      }
    }
  }

  function applySettings(cfg) {
    if (!cfg) return;
    activeSettings = cfg;
    applyTheme(cfg.theme || 'floating-island');

    if (document.documentElement?.style) {
      const alphaPct = cfg.dockOpacity !== undefined ? Math.max(45, Math.min(100, Number(cfg.dockOpacity))) : 90;
      document.documentElement.style.setProperty('--tb-glass-alpha', (alphaPct / 100).toFixed(2));
      const lg = cfg.liquidGlass || {};
      const lgBlur = Number(lg.blur !== undefined ? lg.blur : 38);
      const lgRim = Math.max(0, Math.min(1, Number(lg.rimIntensity !== undefined ? lg.rimIntensity : 80) / 100));
      const lgAlpha = Math.max(0.25, Math.min(0.95, Number(lg.opacity !== undefined ? lg.opacity : 64) / 100));
      document.documentElement.style.setProperty('--lg-tb-blur', `${lgBlur}px`);
      document.documentElement.style.setProperty('--lg-rim-top', Math.min(0.95, 0.25 + lgRim * 0.55).toFixed(2));
      document.documentElement.style.setProperty('--lg-rim-bot', (lgRim * 0.28).toFixed(2));
      document.documentElement.style.setProperty('--lg-tb-alpha', lgAlpha.toFixed(2));
    }

    if (document.body) {
      const sdMode = cfg.showDesktopMode || 'auto';
      document.body.classList.toggle('show-desktop-always', sdMode === 'always');
      document.body.classList.toggle('show-desktop-hidden', sdMode === 'hidden');
    }
    applyFocusDnd(Boolean(cfg.focusAssistDnd));

    // The Three Looks (Islands, Dock, Full) + Optional Bottom-Connected Mode
    let resolvedStyle = (cfg.style || 'dock').toLowerCase();
    if (resolvedStyle === 'floating') resolvedStyle = 'dock';
    if (resolvedStyle === 'edge-to-edge' || (cfg.theme || '') === 'win11-bar') resolvedStyle = 'full';
    if (container) {
      container.classList.remove('look-islands', 'look-dock', 'look-full', 'look-connected');
      if (resolvedStyle === 'islands') {
        container.classList.add('look-islands');
      } else if (resolvedStyle === 'full') {
        container.classList.add('look-full');
      } else if (resolvedStyle === 'connected') {
        container.classList.add('look-connected');
      } else {
        container.classList.add('look-dock');
      }
    }

    if (document.documentElement?.style) {
      if (cfg.iconSize || cfg.iconSizePx) {
        const ico = Math.max(16, Math.min(30, Number(cfg.iconSize ?? cfg.iconSizePx)));
        document.documentElement.style.setProperty('--tb-icon-size', `${ico}px`);
        document.documentElement.style.setProperty('--tb-btn-size', `${ico + 14}px`);
      }
      const rad = cfg.cornerRadiusPx !== undefined ? cfg.cornerRadiusPx : cfg.liquidGlass?.cornerRadius;
      if (rad !== undefined) {
        document.documentElement.style.setProperty('--tb-radius', `${Math.max(0, Math.min(28, Number(rad)))}px`);
      }
      if (cfg.barHeight) {
        const bh = Math.max(38, Math.min(64, Number(cfg.barHeight)));
        document.documentElement.style.setProperty('--tb-height', `${bh}px`);
      }
    }

    // Sizing
    if (container) {
      container.classList.remove('size-compact', 'size-standard', 'size-roomy');
      container.classList.add(`size-${cfg.size || 'standard'}`);
    }

    // Position (top vs bottom)
    if (document.body) {
      document.body.classList.toggle('position-top', cfg.position === 'top');
    }

    // Alignment (center vs left)
    if (wrapper) {
      wrapper.classList.remove('align-center', 'align-left');
      wrapper.classList.add(cfg.alignment === 'left' ? 'align-left' : 'align-center');

      if (cfg.autoHide === false) {
        wrapper.classList.remove('is-hidden');
        wrapper.classList.add('is-revealed');
      }
    }

    syncTaskbarGlassEngine({ ...cfg, style: resolvedStyle });

    // System Widgets reactive toggling (Reference 1 connected mode keeps the primary bar clean & uncluttered)
    const w = cfg.widgets || {};
    const isPastel = cfg.theme === 'pastel-dock' || cfg.theme === 'pastel-light';
    const isConnected = resolvedStyle === 'connected';
    if (mediaWidget) mediaWidget.classList.toggle('hidden', w.media === false || !hasLiveMediaData);
    if (timerWidget) timerWidget.classList.toggle('hidden', w.stopwatch === false || (!hasLiveTimerData && !isPastel));
    if (weatherWidget) weatherWidget.classList.toggle('hidden', isConnected ? (w.weather !== true || !hasLiveWeatherData) : (w.weather === false || !hasLiveWeatherData));
    if (tbWifiItem) tbWifiItem.classList.toggle('hidden', w.wifi === false);
    if (btnVolume) btnVolume.classList.toggle('hidden', w.volume === false);
    if (document.getElementById('tbBatteryItem')) document.getElementById('tbBatteryItem').classList.toggle('hidden', w.battery === false || !hasRealBatteryHardware);
    if (btnNotif) btnNotif.classList.toggle('hidden', w.notifications === false);
    if (tbClockItem) tbClockItem.classList.toggle('hidden', w.clock === false);
    if (btnTerminal) btnTerminal.classList.toggle('hidden', isConnected ? (w.terminal !== true) : (w.terminal === false));
    if (btnNightLight) btnNightLight.classList.toggle('hidden', isConnected ? (w.nightlight !== true) : (w.nightlight === false));
    if (btnTaskView) btnTaskView.classList.toggle('hidden', isConnected ? (w.taskview !== true) : (w.taskview === false));
    if (btnSearch) btnSearch.classList.toggle('hidden', isConnected ? (w.search !== true) : (w.search === false));
    if (btnWidgets) btnWidgets.classList.toggle('hidden', w.widgets !== true);
    if (shieldItem) shieldItem.classList.toggle('hidden', isConnected && w.shield !== true);
    if (btnCopilot) btnCopilot.classList.toggle('hidden', isConnected && w.copilot !== true);

    updateClock();
    renderAppStrip();
    renderPromotedTrayApps();
    updateTaskbarContour();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => reportDockGeometry());
    }
  }

  let liveBackdropTone = { tone: 'dark', luma: 0.25, variance: 0 };
  if (window.taskbar?.onBackdropToneUpdated) {
    window.taskbar.onBackdropToneUpdated((bt) => {
      if (!bt || typeof bt.tone !== 'string') return;
      const next = {
        tone: bt.tone === 'light' || bt.tone === 'busy' ? bt.tone : 'dark',
        luma: Number.isFinite(Number(bt.luma)) ? Number(bt.luma) : 0.25,
        variance: Number.isFinite(Number(bt.variance)) ? Number(bt.variance) : 0,
      };
      if (next.tone === liveBackdropTone.tone && Math.abs(next.luma - liveBackdropTone.luma) < 0.05) return;
      liveBackdropTone = next;
      if (document.body) document.body.dataset.backdropTone = next.tone;
      if (activeSettings) syncTaskbarGlassEngine(activeSettings);
    });
  }

  function ensurePopupGlass(key) {
    const api = window.MeNotchGlass;
    const cfg = lastTbGlassRaw || activeSettings?.customTaskbar?.liquidGlass || {};
    const glassActive = Boolean(api && (activeSettings?.customTaskbar?.theme === 'liquid-glass' || cfg.enabled === true) && cfg.enabled !== false);
    if (!api || !glassActive) return;

    const hostMap = {
      qs: { el: tbQsGlassHostEl, r: 24 },
      hover: { el: tbHoverGlassHostEl, r: 14 },
      winFlyout: { el: tbWindowFlyoutGlassHostEl, r: 16 },
      tray: { el: tbTrayGlassHostEl, r: 16 },
      notif: { el: tbNotifGlassHostEl, r: 16 }
    };
    const spec = hostMap[key];
    if (!spec?.el) return;
    const nextCfg = {
      ...cfg,
      enabled: true,
      cornerRadius: spec.r,
      backdropTone: liveBackdropTone.tone,
      backdropLuma: liveBackdropTone.luma,
      backdropVariance: liveBackdropTone.variance,
    };
    if (!tbGlassHandles[key]) {
      tbGlassHandles[key] = api.mountSurface(spec.el, nextCfg, { role: 'popup' });
    } else {
      tbGlassHandles[key].update(nextCfg);
    }
  }

  function syncTaskbarGlassEngine(cfg) {
    const api = window.MeNotchGlass;
    const lgInput = cfg?.liquidGlass || {};
    const glassActive = Boolean(api && (cfg?.theme === 'liquid-glass' || lgInput.enabled === true) && lgInput.enabled !== false);
    if (!api) return;

    // Strip any legacy motion/aberration/elasticity values from saved settings
    const lgRaw = {
      ...lgInput,
      displacementScale: 0,
      aberrationIntensity: 0,
      elasticity: 0,
      mode: 'standard',
      backdropTone: liveBackdropTone.tone,
      backdropLuma: liveBackdropTone.luma,
      backdropVariance: liveBackdropTone.variance,
    };

    const styleLower = String(cfg?.style || 'dock').toLowerCase();
    const isIslands = styleLower === 'islands';
    const isFull = (styleLower === 'full' || styleLower === 'edge-to-edge' || cfg?.theme === 'win11-bar');
    const isConnected = styleLower === 'connected';
    const isDock = !isIslands && !isFull && !isConnected;
    const cr = Number(lgRaw.cornerRadius !== undefined ? lgRaw.cornerRadius : 22);
    const sig = JSON.stringify({
      glassActive, isIslands, isDock, isFull, isConnected, cr,
      theme: cfg?.theme, style: styleLower,
      barHeight: cfg?.barHeight, barWidth: cfg?.barWidth,
      iconSize: cfg?.iconSize, iconSizePx: cfg?.iconSizePx, iconGap: cfg?.iconGap,
      alignment: cfg?.alignment, dockOpacity: cfg?.dockOpacity,
      lg: lgRaw
    });
    if (sig === lastTbGlassConfigSig) return;
    lastTbGlassConfigSig = sig;
    lastTbGlassRaw = { ...lgRaw };

    if (glassActive && isIslands) {
      ['bar', 'dockMain'].forEach((k) => {
        if (tbGlassHandles[k]) { tbGlassHandles[k].unmount(); tbGlassHandles[k] = null; }
      });
      const islCfg = { ...lgRaw, enabled: true, cornerRadius: cr };
      const islMap = { islandStart: tbIslandStartGlassHostEl, islandApps: tbIslandAppsGlassHostEl, islandTray: tbIslandTrayGlassHostEl };
      Object.entries(islMap).forEach(([k, el]) => {
        if (!el) return;
        if (!tbGlassHandles[k]) tbGlassHandles[k] = api.mountSurface(el, islCfg, { role: 'taskbar' });
        else tbGlassHandles[k].update(islCfg);
      });
    } else if (glassActive && isDock) {
      ['bar', 'islandStart', 'islandApps'].forEach((k) => {
        if (tbGlassHandles[k]) { tbGlassHandles[k].unmount(); tbGlassHandles[k] = null; }
      });
      const dockCfg = { ...lgRaw, enabled: true, cornerRadius: cr };
      const dockMap = { dockMain: tbDockMainGlassHostEl, islandTray: tbIslandTrayGlassHostEl };
      Object.entries(dockMap).forEach(([k, el]) => {
        if (!el) return;
        if (!tbGlassHandles[k]) tbGlassHandles[k] = api.mountSurface(el, dockCfg, { role: 'taskbar' });
        else tbGlassHandles[k].update(dockCfg);
      });
    } else if (glassActive) {
      ['dockMain', 'islandStart', 'islandApps', 'islandTray'].forEach((k) => {
        if (tbGlassHandles[k]) { tbGlassHandles[k].unmount(); tbGlassHandles[k] = null; }
      });
      const barCfg = { ...lgRaw, enabled: true, cornerRadius: isFull ? 0 : cr };
      if (!tbGlassHandles.bar) {
        tbGlassHandles.bar = api.mountSurface(tbGlassHostEl, barCfg, { role: 'taskbar' });
      } else {
        tbGlassHandles.bar.update(barCfg);
      }
    } else {
      ['bar', 'dockMain', 'islandStart', 'islandApps', 'islandTray'].forEach((k) => {
        if (tbGlassHandles[k]) { tbGlassHandles[k].unmount(); tbGlassHandles[k] = null; }
      });
    }

    // Update only already-mounted popup surfaces; closed popups unmount or lazy-mount on open
    const popSpecs = { qs: 16, hover: 14, winFlyout: 16, tray: 16, notif: 16 };
    Object.entries(popSpecs).forEach(([k, r]) => {
      if (tbGlassHandles[k]) {
        if (!glassActive) {
          tbGlassHandles[k].unmount();
          tbGlassHandles[k] = null;
        } else {
          tbGlassHandles[k].update({ ...lgRaw, enabled: true, cornerRadius: r });
        }
      }
    });

    if (container) {
      const h = cfg?.barHeight ? Math.max(38, Math.min(64, Number(cfg.barHeight))) : null;
      if (isFull || isConnected) {
        container.style.borderRadius = isFull ? '0px' : (glassActive ? `${cr}px` : '');
        container.style.height = h ? `${h}px` : '';
      } else {
        container.style.borderRadius = '';
        container.style.height = '';
      }
      if (cfg?.barWidth && Number(cfg.barWidth) > 0 && !isFull && !isIslands) {
        const w = Math.max(520, Math.min(1800, Number(cfg.barWidth)));
        container.style.setProperty('--tb-max-width', `${w}px`);
      } else {
        container.style.removeProperty('--tb-max-width');
      }
      const iszRaw = cfg?.iconSize ?? cfg?.iconSizePx;
      if (iszRaw) {
        const isz = Math.max(16, Math.min(30, Number(iszRaw)));
        container.style.setProperty('--tb-icon-size', `${isz}px`);
        container.style.setProperty('--tb-btn-size', `${isz + 14}px`);
      } else {
        container.style.removeProperty('--tb-icon-size');
        container.style.removeProperty('--tb-btn-size');
      }
      if (cfg?.iconGap !== undefined) {
        const ig = Math.max(2, Math.min(16, Number(cfg.iconGap)));
        container.style.setProperty('--tb-icon-gap', `${ig}px`);
      } else {
        container.style.removeProperty('--tb-icon-gap');
      }
      if (lgRaw.padding && lgRaw.padding !== '0px') {
        container.style.setProperty('--tb-inner-padding', lgRaw.padding);
      } else {
        container.style.removeProperty('--tb-inner-padding');
      }
      container.classList.toggle('has-rdev-glass', glassActive);
    }
    const barHVal = cfg?.barHeight ? `${Math.max(38, Math.min(64, Number(cfg.barHeight)))}px` : '';
    if (tbDockMainClusterEl) {
      tbDockMainClusterEl.style.borderRadius = (isDock) ? `${cr}px` : '';
      tbDockMainClusterEl.style.height = (isDock && barHVal) ? barHVal : '';
    }
    [islandStart, islandApps, islandTray].forEach((isl) => {
      if (!isl) return;
      const pillOwned = isIslands || (isDock && isl === islandTray);
      isl.style.borderRadius = pillOwned ? `${cr}px` : '';
      isl.style.height = (pillOwned && barHVal) ? barHVal : '';
    });
    if (document.body) {
      document.body.classList.toggle('has-rdev-glass', glassActive);
      const resolvedLg = api.resolveConfig({ ...lgRaw, enabled: glassActive }, 'taskbar');
      const useDarkInk = Boolean(glassActive && (resolvedLg.overLight || resolvedLg.finish === 'pearl'));
      document.body.classList.toggle('light-theme', useDarkInk || cfg?.theme === 'pastel-dock' || cfg?.theme === 'pastel-light');
    }
  }

  // 14. Initialization & Listeners
  updateClock();
  initBattery();
  syncNetState();
  renderAppStrip();

  // Mouse pass-through & hover notify with Popup & Flyout Guards
  let isMouseOverAnyPopup = false;

  // Fluent Quick Tooltip Engine
  let tooltipTimer = null;

  function showQuickTooltip(anchorEl, text, shortcut = '') {
    if (!tooltipEl || !anchorEl || !text || activeSettings?.showCustomTooltips === false) return;
    if (isAnyPopupOpen()) return;
    if (tooltipTimer) clearTimeout(tooltipTimer);
    tooltipTimer = setTimeout(() => {
      if (isAnyPopupOpen() || !anchorEl.isConnected) return;
      if (tooltipLabel) tooltipLabel.textContent = text;
      if (tooltipKbd) {
        if (shortcut) {
          tooltipKbd.textContent = shortcut;
          tooltipKbd.classList.remove('hidden');
        } else {
          tooltipKbd.textContent = '';
          tooltipKbd.classList.add('hidden');
        }
      }
      // Do NOT call expandCanvas on tooltips — resizing BrowserWindow on icon hover causes DirectComposition flicker
      const rect = anchorEl.getBoundingClientRect();
      const tbH = getEffectiveBarHeight();
      if (window.innerHeight < tbH + 34) return;
      const isTop = activeSettings?.position === 'top';
      tooltipEl.classList.remove('hidden');
      const tipW = tooltipEl.offsetWidth || 96;
      const posX = Math.max(8, Math.min(window.innerWidth - tipW - 8, rect.left + (rect.width / 2) - (tipW / 2)));
      tooltipEl.style.left = `${Math.round(posX)}px`;
      if (isTop) {
        tooltipEl.style.top = `${tbH + 4}px`;
        tooltipEl.style.bottom = 'auto';
      } else {
        tooltipEl.style.bottom = `${tbH + 4}px`;
        tooltipEl.style.top = 'auto';
      }
    }, 360);
  }

  function hideQuickTooltip() {
    if (tooltipTimer) {
      clearTimeout(tooltipTimer);
      tooltipTimer = null;
    }
    if (tooltipEl && !tooltipEl.classList.contains('hidden')) {
      tooltipEl.classList.add('hidden');
    }
  }

  if (wrapper) {
    wrapper.addEventListener('mouseover', (e) => {
      const target = e.target?.closest?.('[data-tooltip]');
      if (!target || target.classList.contains('is-running')) return;
      showQuickTooltip(target, target.dataset.tooltip || '', target.dataset.shortcut || '');
    });
    wrapper.addEventListener('mouseout', (e) => {
      const target = e.target?.closest?.('[data-tooltip]');
      if (!target) return;
      const related = e.relatedTarget;
      if (related && target.contains(related)) return;
      hideQuickTooltip();
    });
    wrapper.addEventListener('pointerdown', () => {
      hideQuickTooltip();
    });
  }

  [quickSettingsFlyout, notifCalFlyout, winXMenu, contextMenu, trayContextMenu, systemTrayFlyout].forEach(flyoutEl => {
    if (flyoutEl) {
      flyoutEl.addEventListener('click', (e) => {
        e.stopPropagation();
      });
    }
  });

  function closeOtherFlyouts(exceptEl) {
    const pairs = [
      [contextMenu, hideContextMenu],
      [winXMenu, hideWinXMenu],
      [trayContextMenu, hideTrayContextMenu],
      [windowFlyout, hideWindowFlyout],
      [hoverPreview, hideHoverPreview],
      [systemTrayFlyout, hideSystemTrayFlyout],
      [taskbarContextMenu, hideTaskbarContextMenu],
      [stylePickerFlyout, hideStylePicker],
      [quickSettingsFlyout, hideQuickSettings],
      [notifCalFlyout, hideNotifCalendar],
      [appOverflowFlyout, hideAppOverflowFlyout]
    ];
    for (const [el, fn] of pairs) {
      if (el && el !== exceptEl && !el.classList.contains('hidden')) {
        fn();
      }
    }
  }

  function isAnyPopupOpen() {
    const popups = [
      contextMenu,
      winXMenu,
      trayContextMenu,
      taskbarContextMenu,
      stylePickerFlyout,
      hoverPreview,
      windowFlyout,
      systemTrayFlyout,
      quickSettingsFlyout,
      notifCalFlyout,
      appOverflowFlyout,
      iconPickerModal
    ];
    return popups.some(p => p && !p.classList.contains('hidden') && p.style.display !== 'none');
  }

  function hideAllPopups() {
    isMouseOverAnyPopup = false;
    hideQuickTooltip();
    hideContextMenu();
    hideWinXMenu();
    hideTrayContextMenu();
    hideWindowFlyout();
    hideHoverPreview();
    hideSystemTrayFlyout();
    hideTaskbarContextMenu();
    hideStylePicker();
    hideQuickSettings();
    hideNotifCalendar();
    hideAppOverflowFlyout();
    window.taskbar?.setPopupOpen?.(false);
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isAnyPopupOpen()) {
      hideAllPopups();
      updateMouseIgnoreState();
    }
  });

  function updateMouseIgnoreState() {
    if (!isAnyPopupOpen()) {
      isMouseOverAnyPopup = false;
      window.taskbar?.setPopupOpen?.(false);
      if (isCanvasExpanded) {
        isCanvasExpanded = false;
        window.taskbar?.collapseCanvas?.();
      }
    } else {
      window.taskbar?.setPopupOpen?.(true);
    }
    if (isMouseOverAnyPopup || isAnyPopupOpen() || (container && container.matches(':hover'))) {
      window.taskbar?.setIgnoreMouse?.(false);
      window.taskbar?.notifyHover?.(true);
    } else {
      window.taskbar?.setIgnoreMouse?.(true);
      window.taskbar?.notifyHover?.(false);
    }
  }

  if (container) {
    container.addEventListener('mouseenter', () => {
      window.taskbar?.setIgnoreMouse?.(false);
      window.taskbar?.notifyHover?.(true);
    });
    container.addEventListener('mouseleave', () => {
      setTimeout(() => {
        updateMouseIgnoreState();
      }, 60);
    });
  }

  const allFlyoutElements = [
    contextMenu,
    winXMenu,
    trayContextMenu,
    taskbarContextMenu,
    stylePickerFlyout,
    hoverPreview,
    windowFlyout,
    systemTrayFlyout,
    quickSettingsFlyout,
    notifCalFlyout,
    appOverflowFlyout,
    iconPickerModal
  ];
  allFlyoutElements.forEach(p => {
    if (!p) return;
    p.addEventListener('mouseenter', () => {
      isMouseOverAnyPopup = true;
      window.taskbar?.setIgnoreMouse?.(false);
      window.taskbar?.notifyHover?.(true);
    });
    p.addEventListener('mouseleave', () => {
      isMouseOverAnyPopup = false;
      setTimeout(() => {
        updateMouseIgnoreState();
      }, 60);
    });
  });

  // Window list & focus state update listeners
  if (window.taskbar?.onWindowsUpdated) {
    window.taskbar.onWindowsUpdated((windows) => {
      rawWindowsList = Array.isArray(windows) ? windows : [];
      renderAppStrip();
    });
  }

  if (window.taskbar?.onFrontWindowUpdated) {
    window.taskbar.onFrontWindowUpdated((front) => {
      const nextHwnd = front?.hwnd || null;
      const frontProc = String(front?.proc || front?.processName || '').toLowerCase();
      const isSelfFocus = frontProc === 'menotch' || frontProc === 'electron';
      const isWifiAuthTyping = Boolean(pendingWifiAuthNet) || Boolean(qsWifiAuthBox && !qsWifiAuthBox.classList.contains('hidden'));
      const inGrace = (Date.now() - lastControlActionAt) < 250;
      if (nextHwnd && !isSelfFocus && !isWifiAuthTyping && String(nextHwnd) !== String(currentFrontHwnd) && !inGrace && !isMouseOverAnyPopup && isAnyPopupOpen()) {
        hideAllPopups();
        updateMouseIgnoreState();
      }
      if (!isSelfFocus) {
        currentFrontHwnd = nextHwnd;
        renderAppStrip();
      }
    });
  }

  if (window.taskbar?.onCanvasResized) {
    window.taskbar.onCanvasResized(() => {
      if (hoverPreview && !hoverPreview.classList.contains('hidden')) {
        requestAnimationFrame(() => {
          if (!hoverPreview.classList.contains('hidden')) {
            const r = hoverPreview.getBoundingClientRect();
            window.taskbar?.setHoverPreviewState?.(true, {
              left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height
            });
            syncVisibleDwmThumbnails();
          }
        });
      }
    });
  }

  if (window.taskbar?.onRevealedState) {
    window.taskbar.onRevealedState((revealed) => {
      if (wrapper) {
        if (revealed) {
          wrapper.classList.remove('is-hidden');
          wrapper.classList.add('is-revealed');
          reportDockGeometry();
        } else {
          wrapper.classList.remove('is-revealed');
          wrapper.classList.add('is-hidden');
          hideContextMenu();
          hideTrayContextMenu();
          hideWindowFlyout();
          hideHoverPreview();
          hideSystemTrayFlyout();
          hideTaskbarContextMenu();
          hideStylePicker();
          hideQuickSettings();
          hideNotifCalendar();
        }
      }
    });
  }

  let currentDisplayInfo = null;
  if (window.taskbar?.onDisplayInfo) {
    window.taskbar.onDisplayInfo((info) => {
      currentDisplayInfo = info;
    });
  }
  if (window.taskbar?.onOsTransparencyChanged) {
    window.taskbar.onOsTransparencyChanged((enabled) => {
      document.body.dataset.osTransparency = enabled === false ? 'off' : 'on';
    });
  }

  if (window.taskbar?.onSettingsUpdated) {
    window.taskbar.onSettingsUpdated(applySettings);
  }
  if (window.taskbar?.onMediaUpdated) {
    window.taskbar.onMediaUpdated(handleMediaUpdate);
  }
  if (window.taskbar?.onTimerUpdated) {
    window.taskbar.onTimerUpdated(handleTimerUpdate);
  }
  if (window.taskbar?.onVolumeUpdated) {
    window.taskbar.onVolumeUpdated(syncVolumeState);
  }
  if (window.taskbar?.onNightLightUpdated) {
    window.taskbar.onNightLightUpdated((res) => syncNightLightState(res?.active));
  }
  if (window.taskbar?.onAudioDevicesUpdated) {
    window.taskbar.onAudioDevicesUpdated((devices) => {
      cachedAudioDevices = devices || { playback: [], capture: [] };
      if (qsAudioView && !qsAudioView.classList.contains('hidden')) {
        renderAudioDevicesList(cachedAudioDevices);
      }
    });
  }
  if (window.taskbar?.onBatteryUpdated) {
    window.taskbar.onBatteryUpdated(applyBatteryPayload);
  }
  if (window.taskbar?.onNotificationsUpdated) {
    window.taskbar.onNotificationsUpdated((list) => {
      cachedNotifs = Array.isArray(list) ? list : [];
      renderNotifBadge();
      if (notifCalFlyout && !notifCalFlyout.classList.contains('hidden')) {
        renderNotifList();
      }
    });
  }
  if (window.taskbar?.getNotifications) {
    window.taskbar.getNotifications().then((list) => {
      cachedNotifs = Array.isArray(list) ? list : [];
      renderNotifBadge();
    }).catch(() => { });
  }

  if (window.taskbar?.onTrayAppsUpdated) {
    window.taskbar.onTrayAppsUpdated((trayApps) => {
      rawTrayList = Array.isArray(trayApps) ? trayApps : [];
      renderPromotedTrayApps();
      if (systemTrayFlyout && !systemTrayFlyout.classList.contains('hidden')) {
        renderTrayFlyout();
      }
      reportDockGeometry();
    });
  }

  if (window.taskbar?.onRequestGeometry) {
    window.taskbar.onRequestGeometry(() => {
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => reportDockGeometry());
      } else {
        reportDockGeometry();
      }
    });
  }

  if (window.taskbar?.getSettings) {
    window.taskbar.getSettings().then(applySettings).catch(() => { });
  }
  if (window.taskbar?.getVolume) {
    window.taskbar.getVolume().then(syncVolumeState).catch(() => { });
  }
  if (window.taskbar?.getNightLight) {
    window.taskbar.getNightLight().then((res) => syncNightLightState(res?.active)).catch(() => { });
  }
  syncWeatherState();
  setInterval(syncWeatherState, 10 * 60 * 1000);
  if (window.taskbar?.getWindows) {
    window.taskbar.getWindows().then((windows) => {
      rawWindowsList = Array.isArray(windows) ? windows : [];
      renderAppStrip();
    }).catch(() => { });
  }
  if (window.taskbar?.getTrayApps) {
    window.taskbar.getTrayApps().then((trayApps) => {
      rawTrayList = Array.isArray(trayApps) ? trayApps : [];
      renderPromotedTrayApps();
      if (systemTrayFlyout && !systemTrayFlyout.classList.contains('hidden')) {
        renderTrayFlyout();
      }
      reportDockGeometry();
    }).catch(() => { });
  }
  if (window.taskbar?.notifyRendererReady) {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => window.taskbar.notifyRendererReady());
    } else {
      window.taskbar.notifyRendererReady();
    }
  }
})();
