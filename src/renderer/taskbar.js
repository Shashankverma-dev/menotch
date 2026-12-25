// =============================================================================
// MeNotch: Windows Custom Taskbar & Floating Dock Client Controller
// Authentic Windows Shell Window Management, Multi-Window Grouping & Previews
// Exact 1:1 Match with User Reference Images & The Three Looks Architecture
// =============================================================================

(() => {
  const urlParams = new URLSearchParams(window.location.search || '');
  const rawWindowRole = urlParams.get('role');
  const WINDOW_ROLE = rawWindowRole === 'popup' ? 'popup' : (rawWindowRole === 'mac-dock' ? 'mac-dock' : 'bar');
  const IS_POPUP_ROLE = (WINDOW_ROLE === 'popup');
  const IS_MAC_DOCK_ROLE = (WINDOW_ROLE === 'mac-dock');
  if (document.body) {
    document.body.classList.add(IS_POPUP_ROLE ? 'role-popup' : (IS_MAC_DOCK_ROLE ? 'role-mac-dock' : 'role-bar'));
  }
  const MAC_CONTROL_CENTER_WIDTH = 372;
  const MAC_CONTROL_CENTER_MAIN_HEIGHT = 452;
  const MAC_CONTROL_CENTER_SUB_HEIGHT = 472;
  function getQsTargetWidth() {
    return document.body?.classList.contains('mac-desktop-enabled') ? MAC_CONTROL_CENTER_WIDTH : 376;
  }

  let barRemotePopupState = { open: false, kind: '', ownerKey: '', subView: '', popupId: null, clientReqId: '' };
  let barRemotePopupHovered = false;
  let suppressRemoteCloseDepth = 0;
  let tooltipRemoteActive = false;
  let tooltipRemotePopupId = null;
  let tooltipRemoteClientReqId = '';
  let remoteOpenSeq = 0;
  let lastOverflowSnapshot = [];
  let popupFitTimer = null;
  let lastPopupFitSig = '';
  let popupCommand = null;
  let popupResizeCount = 0;
  let lastPopupResizeHistory = [];
  let lastHoverOwnerKey = '';
  let lastHoverSignature = '';

  const wrapper = document.querySelector('.taskbar-wrapper');
  const container = document.getElementById('taskbarContainer');
  const islandStart = document.getElementById('tbIslandStart');
  const islandApps = document.getElementById('tbIslandApps');
  const islandTray = document.getElementById('tbIslandTray');
  const btnStart = document.getElementById('tbBtnStart');
  const btnSearch = document.getElementById('tbBtnSearch');
  const searchFlyout = document.getElementById('tbSearchFlyout');
  const searchInput = document.getElementById('tbSearchInput');
  const searchClear = document.getElementById('tbSearchClear');
  const searchTabs = document.getElementById('tbSearchTabs');
  const searchResults = document.getElementById('tbSearchResults');
  const btnTaskView = document.getElementById('tbBtnTaskView');
  const btnWidgets = document.getElementById('tbBtnWidgets');
  const startIconWrap = document.getElementById('tbStartIconWrap');
  const pinnedAppsEl = document.getElementById('tbPinnedApps');
  const btnAppOverflow = document.getElementById('tbBtnAppOverflow');
  const overflowCountEl = document.getElementById('tbOverflowCount');
  const macRecentSep = document.getElementById('tbMacRecentSep');
  const recentAppsEl = document.getElementById('tbRecentApps');
  const macTrashSep = document.getElementById('tbMacTrashSep');
  const btnTrash = document.getElementById('tbBtnTrash');
  const trashIconWrap = document.getElementById('tbTrashIconWrap');
  const trashCountBadge = document.getElementById('tbTrashCountBadge');
  const trashContextMenu = document.getElementById('tbTrashContextMenu');
  const trashCtxTitle = document.getElementById('tbTrashCtxTitle');
  const trashCtxOpen = document.getElementById('tbTrashCtxOpen');
  const trashCtxEmpty = document.getElementById('tbTrashCtxEmpty');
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
  const tahoeMenu = document.getElementById('tbTahoeMenu');
  const tahoeMenuApp = document.getElementById('tbTahoeMenuApp');
  const tahoeMenuFile = document.getElementById('tbTahoeMenuFile');
  const tahoeMenuEdit = document.getElementById('tbTahoeMenuEdit');
  const tahoeMenuView = document.getElementById('tbTahoeMenuView');
  const tahoeMenuWindow = document.getElementById('tbTahoeMenuWindow');
  const tahoeMenuHelp = document.getElementById('tbTahoeMenuHelp');
  const macMenu = document.getElementById('tbMacMenu');
  const macMenuItems = document.getElementById('tbMacMenuItems');
  const tbMacMenuGlassHostEl = document.getElementById('tbMacMenuGlassHost');
  const macActivityBay = document.getElementById('tbMacActivityBay');
  const macActTrigger = document.getElementById('tbMacActTrigger');
  const btnMacSearch = document.getElementById('tbBtnMacSearch');
  const btnMacTaskView = document.getElementById('tbBtnMacTaskView');
  const btnMacOverflow = document.getElementById('tbBtnMacOverflow');
  const btnMacBt = document.getElementById('tbBtnMacBt');
  const btnMacControlCenter = document.getElementById('tbBtnMacControlCenter');
  const macActivityFlyout = document.getElementById('tbMacActivityFlyout');
  const macActivityGlassHost = document.getElementById('tbMacActivityGlassHost');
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
  const notificationSection = notifList?.closest('.tb-nc-section');
  const notificationHome = notificationSection?.parentElement;
  const notifClearAll = document.getElementById('tbNotifClearAll');
  const notifShowAllBtn = document.getElementById('tbNotifShowAll');
  function getNotifListSig(list) {
    if (!Array.isArray(list)) return '';
    return JSON.stringify(list.map(n => [
      n?.id ?? '',
      n?.app || '',
      n?.aumid || n?.appId || '',
      n?.title || '',
      n?.body || '',
      n?.time || n?.timestamp || n?.ts || '',
      getIconFingerprint(n?.iconData || '')
    ]));
  }

  let macNotifsExpanded = false;
  let notifFetchSeq = 0;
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
  const qsDarkModeCard = document.getElementById('tbQsDarkModeCard');
  const qsDarkModeToggle = document.getElementById('tbQsDarkModeToggle');
  const qsDarkModeStatus = document.getElementById('tbQsDarkModeStatus');
  const qsBatterySaverCard = document.getElementById('tbQsBatterySaverCard');
  const qsBatterySaverToggle = document.getElementById('tbQsBatterySaverToggle');
  const qsBatterySaverStatus = document.getElementById('tbQsBatterySaverStatus');
  const qsMacTileSettings = document.getElementById('tbQsMacTileSettings');
  const notifDndBanner = document.getElementById('tbNotifDndBanner');
  const qsBattery = document.getElementById('tbQsBattery');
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
  let isDarkModeActive = true;
  let isBatterySaverActive = false;
  let isEcoActive = false;
  let latestMediaPayload = null;
  let latestTimerPayload = null;
  let liveActivityState = { notification: null, download: null, toast: null, timer: null };
  let clockInterval = null;
  let isWindowSuspended = false;
  let weatherSyncTimer = null;
  let lastWeatherSyncAt = 0;
  const LAST_THUMB_MAX = 12;
  const LAST_THUMB_TTL_MS = 60 * 1000;
  const tbGlassHostEl = document.getElementById('tbGlassHost');
  const tbDockMainClusterEl = document.getElementById('tbDockMainCluster');
  const tbDockMainGlassHostEl = document.getElementById('tbDockMainGlassHost');
  const tbIslandStartGlassHostEl = document.getElementById('tbIslandStartGlassHost');
  const tbIslandAppsGlassHostEl = document.getElementById('tbIslandAppsGlassHost');
  const tbIslandTrayGlassHostEl = document.getElementById('tbIslandTrayGlassHost');
  const tbQsGlassHostEl = document.getElementById('tbQsGlassHost');
  const tbMacCcGlassHostEl = document.getElementById('tbMacCcGlassHost');
  const tbMacWifiGlassHostEl = document.getElementById('tbMacWifiGlassHost');
  const tbMacBtGlassHostEl = document.getElementById('tbMacBtGlassHost');
  const tbMacAudioGlassHostEl = document.getElementById('tbMacAudioGlassHost');
  const tbMacVpnGlassHostEl = document.getElementById('tbMacVpnGlassHost');
  const tbMacA11yGlassHostEl = document.getElementById('tbMacA11yGlassHost');
  const tbNcCardGlassHostEl = document.getElementById('tbNcCardGlassHost');
  const tbHoverGlassHostEl = document.getElementById('tbHoverGlassHost');
  const tbWindowFlyoutGlassHostEl = document.getElementById('tbWindowFlyoutGlassHost');
  const tbTrayGlassHostEl = document.getElementById('tbTrayGlassHost');
  const tbNotifGlassHostEl = document.getElementById('tbNotifGlassHost');
  const tbContextMenuGlassHostEl = document.getElementById('tbContextMenuGlassHost');
  const tbTrayContextMenuGlassHostEl = document.getElementById('tbTrayContextMenuGlassHost');
  const tbTrashContextMenuGlassHostEl = document.getElementById('tbTrashContextMenuGlassHost');
  const tbTaskbarContextMenuGlassHostEl = document.getElementById('tbTaskbarContextMenuGlassHost');
  const tbStylePickerGlassHostEl = document.getElementById('tbStylePickerGlassHost');
  const tbAppOverflowGlassHostEl = document.getElementById('tbAppOverflowGlassHost');
  const tbWinXGlassHostEl = document.getElementById('tbWinXGlassHost');
  let tbGlassHandles = {
    bar: null,
    dockMain: null,
    islandStart: null,
    islandApps: null,
    islandTray: null,
    qs: null,
    ccMain: null,
    qsWifi: null,
    qsBt: null,
    qsAudio: null,
    qsVpn: null,
    qsA11y: null,
    ncCard: null,
    hover: null,
    winFlyout: null,
    tray: null,
    notif: null,
    macMenu: null,
    ctx: null,
    trayCtx: null,
    trashCtx: null,
    tbCtx: null,
    stylePicker: null,
    appOverflow: null,
    winX: null,
    search: null,
    activity: null
  };
  let lastTbGlassConfigSig = '';
  let lastTbGlassRaw = null;
  let macDockWallpaperBackdrop = { dataUrl: '', key: '' };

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
  let dwmSyncGeneration = 0;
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

  function isValidRenderedIconUrl(url) {
    if (!url || typeof url !== 'string') return false;
    const raw = url.trim();
    if (raw.length < 24) return false;
    return /^data:image\/(?:png|jpeg|jpg|webp|bmp|x-icon|vnd\.microsoft\.icon|svg\+xml)/i.test(raw) ||
      /^https?:\/\//i.test(raw);
  }

  function getIconFingerprint(url, fallbackTag = '') {
    const tag = String(fallbackTag || '');
    if (!isValidRenderedIconUrl(url)) return `${tag}|empty`;
    const s = String(url);
    return `${tag}|${s.length}:${s.slice(0, 32)}:${s.slice(-24)}`;
  }

  // Fallback handler for broken decoded image URLs so icons degrade to generic cleanly
  document.addEventListener('error', (ev) => {
    const img = ev.target;
    if (!(img instanceof HTMLImageElement)) return;
    if (img.classList.contains('tb-app-icon-img')) {
      const btn = img.closest('.tb-app-btn');
      if (btn && btn._renderedIconFp && !String(btn._renderedIconFp).startsWith('err:')) {
        btn._renderedIconFp = `err:${btn._renderedIconFp}`;
      }
      const wrap = img.closest('.tb-app-icon');
      if (wrap) wrap.innerHTML = `<div class="tb-app-icon-svg">${APP_ICONS.generic}</div>`;
    } else if (img.closest('.tb-search-item-icon')) {
      const wrap = img.closest('.tb-search-item-icon');
      if (wrap) wrap.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="4"/></svg>';
    } else if (img.closest('.tb-promoted-tray-btn, .tb-tray-app-item')) {
      img.outerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="3"/></svg>';
    } else if (img.classList.contains('tb-nc-app-img')) {
      const span = document.createElement('span');
      span.className = 'tb-nc-badge is-neutral';
      span.setAttribute('aria-hidden', 'true');
      span.innerHTML = NEUTRAL_NOTIF_SVG;
      img.replaceWith(span);
    }
  }, true);

  // Helper alias for test runner compatibility
  function resolveIcon(procName, iconHint, iconDataUrl, altText) {
    return renderIconHtml(procName, iconHint, iconDataUrl, altText);
  }

  function renderIconHtml(procName, iconHint, iconDataUrl, altText = '') {
    // 1. Explicit user override from Settings
    const customKey = activeSettings?.customIcons?.[procName] || activeSettings?.customIcons?.[iconHint];
    if (customKey && APP_ICONS[customKey]) {
      return `<div class="tb-app-icon-svg">${APP_ICONS[customKey]}</div>`;
    }

    // 2. Genuine Windows Shell / AppxManifest / user-uploaded icon Data URL
    if (isValidRenderedIconUrl(iconDataUrl)) {
      return `<img class="tb-app-icon-img" src="${escHtml(iconDataUrl)}" alt="${escHtml(altText || procName || 'app')}">`;
    }

    // 3. Explicit preset hint only when native icon is pending or unavailable
    if (iconHint && APP_ICONS[iconHint]) {
      return `<div class="tb-app-icon-svg">${APP_ICONS[iconHint]}</div>`;
    }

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

    if (document.body?.classList.contains('mac-desktop-enabled') && !IS_MAC_DOCK_ROLE) {
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      let hours = now.getHours();
      let ampm = '';
      if (!isMilitary) {
        ampm = hours >= 12 ? ' PM' : ' AM';
        hours = hours % 12 || 12;
      }
      const mins = String(now.getMinutes()).padStart(2, '0');
      const compactLevel = Number(document.body?.dataset?.macBarCompact || 0);
      const datePrefix = (showDate && compactLevel === 0 && (container?.clientWidth || window.innerWidth) >= 1120)
        ? `${days[now.getDay()]}, ${months[now.getMonth()]} ${now.getDate()}  ` : '';
      const timeStr = `${datePrefix}${hours}:${mins}${secStr}${ampm}`;
      if (clockTime) clockTime.textContent = timeStr;
      if (clockDate) {
        clockDate.textContent = '';
        clockDate.style.display = 'none';
      }
    } else if (activeTheme === 'theme-cyber-status') {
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
    const calTimeLiveEl = document.getElementById('tbCalTimeLive');
    const calFullDateEl = document.getElementById('tbCalFullDate');
    let panelTimeText = '';
    {
      let qh = now.getHours();
      let qampm = '';
      if (!isMilitary) { qampm = qh >= 12 ? ' PM' : ' AM'; qh = qh % 12 || 12; }
      panelTimeText = `${qh}:${String(now.getMinutes()).padStart(2, '0')}${qampm}`;
    }
    if (qsClockTimeEl) qsClockTimeEl.textContent = panelTimeText;
    if (calTimeLiveEl) calTimeLiveEl.textContent = panelTimeText;
    if (qsClockDateEl) {
      qsClockDateEl.textContent = now.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
    }
    if (calFullDateEl) {
      calFullDateEl.textContent = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    }
    if (tbClockItem) {
      tbClockItem.dataset.tooltip = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    }

    if (isWindowSuspended) return;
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
    if (qsBattery) {
      qsBattery.classList.toggle('hidden', !hasRealBatteryHardware);
    }
    if (qsBatteryPct) {
      const qsParts = [`${pct}%`];
      if (bat.charging) qsParts.push('Charging');
      else if (remStr) qsParts.push(`${remStr} left`);
      if (saverStr) qsParts.push('Saver');
      qsBatteryPct.textContent = qsParts.join(' · ');
    }
    if (typeof bat.saver === 'boolean') {
      isBatterySaverActive = bat.saver;
      if (qsBatterySaverCard) qsBatterySaverCard.classList.toggle('is-active', isBatterySaverActive);
      if (qsBatterySaverStatus) qsBatterySaverStatus.textContent = isBatterySaverActive ? 'On' : 'Off';
    }
    const qsBatteryBolt = document.getElementById('tbQsBatteryBolt');
    if (qsBatteryBolt) {
      qsBatteryBolt.classList.toggle('hidden', !bat.charging);
    }
    if (batteryDot) {
      batteryDot.classList.toggle('is-charging', Boolean(bat.charging));
    }
    reportDockGeometry();
    if (IS_POPUP_ROLE && quickSettingsFlyout && !quickSettingsFlyout.classList.contains('hidden')) {
      popupResizeCount = 0;
      lastPopupFitSig = '';
      schedulePopupResize(quickSettingsFlyout, getQsTargetWidth());
    }
  }

  function initBattery() {
    window.taskbar?.getBatteryStatus?.().then(applyBatteryPayload).catch((err) => { console.warn('[Taskbar UI] getBatteryStatus failed:', err?.message || err); });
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
      }).catch((err) => { console.warn('[Taskbar UI] navigator.getBattery failed:', err?.message || err); });
    }
    window.taskbar?.onPowerResumed?.(() => {
      updateClock();
      window.taskbar?.getBatteryStatus?.().then(applyBatteryPayload).catch((err) => { console.warn('[Taskbar UI] resume getBatteryStatus failed:', err?.message || err); });
      window.taskbar?.getNetState?.().then(applyNetStatePayload).catch((err) => { console.warn('[Taskbar UI] resume getNetState failed:', err?.message || err); });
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
    const relaunchCmd = String(w.relaunchCmd || '').trim().toLowerCase();
    if (relaunchCmd) return `rel:${relaunchCmd}`;
    if (rawProc === 'applicationframehost') {
      return `uwp:${String(w.title || w.hwnd || '').trim().toLowerCase()}`;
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
    const seenHwnds = new Set();

    rawList.forEach(w => {
      if (!w || !w.hwnd) return;
      const hwndKey = String(w.hwnd);
      if (seenHwnds.has(hwndKey)) return;
      seenHwnds.add(hwndKey);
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
          relaunchCmd: w.relaunchCmd || '',
          relaunchIcon: w.relaunchIcon || '',
          className: w.className || '',
          icon: isValidRenderedIconUrl(w.icon) ? w.icon : null,
          iconRev: Number(w.iconRev || 0),
          windows: [],
          count: 0,
          isActive: false
        });
      }

      const grp = groups.get(key);
      const wRev = Number(w.iconRev || 0);
      if (isValidRenderedIconUrl(w.icon) && (!isValidRenderedIconUrl(grp.icon) || wRev > (grp.iconRev || 0))) {
        grp.icon = w.icon;
        grp.iconRev = wRev;
      }
      if (w.path && !grp.path) grp.path = w.path;
      if (w.aumid && !grp.aumid) grp.aumid = w.aumid;
      if (w.relaunchCmd && !grp.relaunchCmd) grp.relaunchCmd = w.relaunchCmd;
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
    const actionBase = actionFile.replace(/\.exe$/, '');
    const resolvedStr = (app.resolvedTarget || '').toLowerCase();
    const resolvedFile = resolvedStr.split(/[\\/]/).pop() || '';
    const resolvedBase = resolvedFile.replace(/\.exe$/, '');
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
      if (resolvedStr && pathStr && resolvedStr === pathStr) return [key, grp];
      if (actionStr && pathStr && actionStr === pathStr) return [key, grp];

      const isGenericBrowserPin = actionStr === 'browser' || actionStr.startsWith('http://') || actionStr.startsWith('https://');
      const isChromePin = actionBase === 'chrome' || resolvedBase === 'chrome' || actionBase.includes('googlechrome');
      const isEdgePin = actionBase === 'msedge' || resolvedBase === 'msedge' || actionBase === 'microsoftedge';
      const isFirefoxPin = actionBase === 'firefox' || resolvedBase === 'firefox';
      const isBrowserProc = ['chrome', 'msedge', 'firefox', 'brave', 'opera', 'vivaldi'].includes(procName);

      const isCalcPin = actionStr === 'calc:' || actionBase === 'calc' || actionBase === 'calculator' || actionBase === 'calculatorapp';
      const isCalcProc = procName === 'calc' || procName === 'calculatorapp' || aumidStr.includes('windowscalculator') || (isAppFrame && winTitle === 'calculator');
      const isExplorerPin = actionBase === 'explorer' || resolvedBase === 'explorer' || app.id === 'explorer';
      const isExplorerProc = procName === 'explorer';
      const isTerminalPin = actionBase === 'wt' || resolvedBase === 'wt' || actionBase === 'windowsterminal' || actionBase === 'terminal' || app.id === 'terminal';
      const isTerminalProc = procName === 'windowsterminal' || procName === 'wt' || aumidStr.includes('windowsterminal');
      const isNotepadPin = actionBase === 'notepad' || resolvedBase === 'notepad' || app.id === 'notepad';
      const isNotepadProc = procName === 'notepad' || aumidStr.includes('windowsnotepad');
      const isUwpPin = actionStr.startsWith('shell:appsfolder') || actionStr.startsWith('ms-') || actionStr.includes('!');

      const matchedExactBrowser =
        (isChromePin && procName === 'chrome') ||
        (isEdgePin && procName === 'msedge') ||
        (isFirefoxPin && procName === 'firefox') ||
        (isGenericBrowserPin && isBrowserProc);

      const matchedExactPath = Boolean(
        (actionFile && actionFile.endsWith('.exe') && pathStr.endsWith('\\' + actionFile)) ||
        (resolvedFile && resolvedFile.endsWith('.exe') && pathStr.endsWith('\\' + resolvedFile))
      );
      const matchedExactProc = Boolean(
        (actionBase && actionBase.length >= 2 && procName === actionBase) ||
        (resolvedBase && resolvedBase.length >= 2 && procName === resolvedBase)
      );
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

  function populateOverflowGridFromSnapshot(items = []) {
    if (!appOverflowGrid) return;
    appOverflowGrid.innerHTML = '';
    items.forEach(item => {
      const btn = document.createElement('button');
      btn.className = `tb-app-btn ${item.isRunning ? 'is-running' : ''} ${item.isActive ? 'is-active' : ''}`;
      btn.innerHTML = `<div class="tb-app-icon">${item.iconHtml || ''}</div>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        hideAppOverflowFlyout();
        if (item.isRunning && item.hwnd) {
          reconcileWindowControl(item.isMin ? window.taskbar?.restoreWindow?.(item.hwnd) : window.taskbar?.focusWindow?.(item.hwnd));
        } else if (item.action) {
          window.taskbar?.launchApp?.(item.action);
        }
      });
      appOverflowGrid.appendChild(btn);
    });
    if (overflowFlyoutSub) overflowFlyoutSub.textContent = `${items.length} ${items.length === 1 ? 'app' : 'apps'}`;
  }

  function showAppOverflowFlyout(payload = null) {
    if (IS_POPUP_ROLE && !appOverflowFlyout) return;
    if (!IS_POPUP_ROLE) {
      if (barRemotePopupState.open && barRemotePopupState.kind === 'app-overflow') {
        hideAppOverflowFlyout();
        return;
      }
      requestRemotePopup('app-overflow', btnAppOverflow, {
        width: 264,
        height: Math.min(360, 88 + Math.ceil(Math.max(1, lastOverflowSnapshot.length) / 5) * 48),
        align: 'center',
        ownerKey: 'app-overflow',
        payload: { overflowItems: lastOverflowSnapshot }
      });
      if (btnAppOverflow) btnAppOverflow.setAttribute('aria-expanded', 'true');
      return;
    }
    if (Array.isArray(payload?.overflowItems)) {
      populateOverflowGridFromSnapshot(payload.overflowItems);
    }
    closeOtherFlyouts(appOverflowFlyout);
    ensurePopupGlass('appOverflow');
    appOverflowFlyout.classList.remove('hidden');
    if (btnAppOverflow) btnAppOverflow.setAttribute('aria-expanded', 'true');
    openFlyoutCanvas(appOverflowFlyout);
  }

  function hideAppOverflowFlyout() {
    if (appOverflowFlyout) appOverflowFlyout.classList.add('hidden');
    if (btnAppOverflow) btnAppOverflow.setAttribute('aria-expanded', 'false');
    if (!IS_POPUP_ROLE && barRemotePopupState.kind === 'app-overflow') {
      closeRemotePopup();
    } else if (IS_POPUP_ROLE) {
      notifyPopupClosedIfNeeded();
    }
  }

  if (btnAppOverflow) {
    btnAppOverflow.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!IS_POPUP_ROLE) {
        if (barRemotePopupState.open && barRemotePopupState.kind === 'app-overflow') hideAppOverflowFlyout();
        else showAppOverflowFlyout();
        return;
      }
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
    const viewportW = (IS_MAC_DOCK_ROLE && currentDisplayInfo?.bounds?.width > 120)
      ? Number(currentDisplayInfo.bounds.width)
      : (window.innerWidth || 1280);
    const hardBarBudget = styleLimitPx > 0
      ? Math.min(viewportW - 32, styleLimitPx)
      : (cfgLimitPx > 0 ? Math.min(viewportW - 32, cfgLimitPx) : (viewportW - 32));
    const startW = islandStart ? islandStart.offsetWidth : 0;
    const trayW = islandTray ? islandTray.offsetWidth : 0;
    const extraW = IS_MAC_DOCK_ROLE
      ? [recentAppsEl, macRecentSep, macTrashSep, btnTrash].reduce((sum, el) => sum + (el?.offsetWidth || 0), 0)
      : 0;
    const maxStripPx = Math.max(48, hardBarBudget - startW - trayW - extraW - 84);
    const gap = parseFloat(getComputedStyle(pinnedAppsEl).columnGap) || 4;
    let usedPx = 0;
    const overflowed = [];
    for (const btn of btns) {
      const bw = btn.offsetWidth || 38;
      if (usedPx + bw + gap <= maxStripPx) {
        usedPx += bw + gap;
      } else {
        btn.classList.add('is-overflowed');
        overflowed.push(btn);
      }
    }
    if (overflowed.length > 0) {
      overflowed.forEach(srcBtn => {
        srcBtn.style.display = 'none';
        const clone = srcBtn.cloneNode(true);
        clone.classList.remove('is-overflowed');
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
      lastOverflowSnapshot = overflowed.map(b => ({
        iconHtml: b.querySelector('.tb-app-icon')?.innerHTML || '',
        isRunning: b.classList.contains('is-running'),
        isActive: b.classList.contains('is-active'),
        hwnd: b.dataset.hwnd || '',
        isMin: b.dataset.isMin === '1',
        action: b.dataset.action || b.dataset.appId || ''
      }));
      if (overflowCountEl) overflowCountEl.textContent = String(overflowed.length);
      if (overflowFlyoutSub) overflowFlyoutSub.textContent = `${overflowed.length} ${overflowed.length === 1 ? 'app' : 'apps'}`;
      btnAppOverflow.classList.remove('hidden');
    }
  }

  // 4. App Strip Renderer (Pinned Apps + Running Apps)
  let currentDisplayInfo = null;
  let lastAuthoritativeDisplayId = null;
  let lastAuthoritativeDisplayFilterKey = '';
  let lastAuthoritativeHwndSet = null;
  let nativeFallbackActive = false;

  function updateNativeFallbackLayout(force = false) {
    if (!wrapper) return;
    const isTop = getEffectiveTaskbarPosition() === 'top';
    const b = currentDisplayInfo?.bounds;
    const wa = currentDisplayInfo?.workArea;
    const gapBottom = (b && wa) ? Math.max(0, (b.y + b.height) - (wa.y + wa.height)) : 0;
    const gapTop = (b && wa) ? Math.max(0, wa.y - b.y) : 0;
    const keepNative = activeSettings?.nativeTaskbar === 'keep';
    const isFallback = Boolean(nativeFallbackActive) || (keepNative && (!isTop || gapTop > 8));
    wrapper.classList.toggle('native-fallback-overlay', isFallback);
    // In dual-window small-bar architecture, TaskbarWindowController.computeBarBounds() already
    // positions barWindow above/below the native Windows taskbar edge; keep CSS padding 0px so the bar never clips.
    document.documentElement?.style?.setProperty('--tb-native-bottom-inset', '0px');
    document.documentElement?.style?.setProperty('--tb-native-top-inset', '0px');
    if (force || isFallback) {
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => reportDockGeometry());
      }
    }
  }
  function isWindowOnCurrentDisplay(win) {
    if (activeSettings?.allDisplays === false || activeSettings?.multiDisplayFilter !== 'active-display' || !currentDisplayInfo?.bounds) {
      return true;
    }
    const rawCoord = win?.isMin && win.lastScreen ? win.lastScreen : (win?.screen && typeof win.screen === 'string' && !win.screen.startsWith('-32000'))
      ? win.screen
      : (win?.lastScreen || '');
    if (!rawCoord || typeof rawCoord !== 'string' || !rawCoord.includes(',')) {
      return !!currentDisplayInfo.isPrimary;
    }
    const [wl, wt, ww, wh] = rawCoord.split(',').map(Number);
    if (!Number.isFinite(wl) || !Number.isFinite(wt)) {
      return !!currentDisplayInfo.isPrimary;
    }
    const pb = currentDisplayInfo.physicalBounds;
    if (!pb || currentDisplayInfo.physicalBoundsReliable === false ||
        !Number.isFinite(pb.x) || !Number.isFinite(pb.y) || !(pb.width > 0) || !(pb.height > 0)) {
      return false;
    }
    const cx = wl + (ww > 0 ? ww / 2 : 0);
    const cy = wt + (wh > 0 ? wh / 2 : 0);
    return cx >= pb.x && cx < pb.x + pb.width && cy >= pb.y && cy < pb.y + pb.height;
  }

  let lastStripSig = '';
  let lastStructuralSig = '';

  let windowActionRevision = 0;
  let previewActivationGen = 0;
  let popupRevealedId = null;
  let lastStartClickAt = 0;

  function reconcileWindowControl(actionPromise) {
    if (!actionPromise?.then) return;
    const revision = ++windowActionRevision;
    actionPromise.then(res => {
      if (res?.ok === false) console.warn('[Taskbar UI] Window action rejected:', res.reason);
    }).catch(err => console.warn('[Taskbar UI] Window action failed:', err)).then(async () => {
      if (revision !== windowActionRevision || isWindowSuspended) return;
      const windows = await window.taskbar?.getWindows?.();
      if (revision !== windowActionRevision || !Array.isArray(windows)) return;
      rawWindowsList = windows;
      if (!IS_POPUP_ROLE) renderAppStrip(false);
    }).catch(err => console.warn('[Taskbar UI] Window refresh failed:', err));
  }

  let isActivatingPreview = false;
  let pendingPreviewActivations = 0;
  function activatePreviewWindow(hwnd, targetEl, dismissFn) {
    const hwndStr = String(hwnd || '').trim();
    if (!/^\d+$/.test(hwndStr)) return;
    const actGen = ++previewActivationGen;
    const cmdAtClick = popupCommand;
    lastControlActionAt = Date.now();
    pendingPreviewActivations += 1;
    isActivatingPreview = true;
    if (hoverDismissTimer) {
      clearTimeout(hoverDismissTimer);
      hoverDismissTimer = null;
    }
    if (targetEl) {
      targetEl.classList.remove('is-activation-blocked');
      targetEl.classList.add('is-activating');
    }
    const focusPromise = window.taskbar?.focusWindow?.(hwndStr);
    if (!focusPromise?.then) {
      pendingPreviewActivations = Math.max(0, pendingPreviewActivations - 1);
      isActivatingPreview = pendingPreviewActivations > 0;
      if (targetEl) targetEl.classList.remove('is-activating');
      return;
    }
    focusPromise.then(async (res) => {
      if (targetEl) targetEl.classList.remove('is-activating');
      if (actGen !== previewActivationGen || cmdAtClick !== popupCommand || isWindowSuspended) return;
      const confirmed = Boolean(res?.ok && (res?.data?.isForeground === true || res?.reason === 'restored_focus_restricted' || res?.data?.reason === 'restored_focus_restricted'));
      if (confirmed) {
        if (typeof dismissFn === 'function') dismissFn();
        if (!IS_POPUP_ROLE) {
          const windows = await window.taskbar?.getWindows?.();
          if (Array.isArray(windows) && !isWindowSuspended) {
            rawWindowsList = windows;
            renderAppStrip(false);
          }
        }
      } else {
        console.warn('[Taskbar UI] Preview activation unconfirmed:', res?.reason || 'focus_blocked');
        if (targetEl && targetEl.isConnected) {
          targetEl.classList.add('is-activation-blocked');
          const reasonMsg = res?.reason === 'target_not_responding'
            ? 'Window is not responding'
            : (res?.reason === 'restored_focus_restricted'
              ? 'Window restored; Windows restricted foreground switch'
              : 'Windows restricted switching focus to this window');
          targetEl.setAttribute('title', reasonMsg);
          setTimeout(() => {
            if (targetEl.isConnected) {
              targetEl.classList.remove('is-activation-blocked');
              targetEl.removeAttribute('title');
            }
          }, 1600);
        }
      }
    }).catch((err) => {
      if (targetEl) targetEl.classList.remove('is-activating');
      if (actGen !== previewActivationGen || cmdAtClick !== popupCommand) return;
      console.warn('[Taskbar UI] Preview activation failed:', err?.message || err);
    }).finally(() => {
      if (targetEl) targetEl.classList.remove('is-activating');
      pendingPreviewActivations = Math.max(0, pendingPreviewActivations - 1);
      if (actGen === previewActivationGen || pendingPreviewActivations === 0) {
        isActivatingPreview = false;
      }
    });
  }

  function activateTaskbarWindow(item, _active) {
    const win = rawWindowsList.find(w => String(w.hwnd) === String(item.hwnd)) || item;
    if (typeof window.taskbar?.activateOrToggleWindow === 'function') {
      reconcileWindowControl(window.taskbar.activateOrToggleWindow(win.hwnd));
      return;
    }
    const action = win.isMin ? 'restoreWindow' : _active ? 'minimizeWindow' : 'focusWindow';
    reconcileWindowControl(window.taskbar?.[action]?.(win.hwnd));
  }

  function invokeWithFallback(actionPromise, label = 'action') {
    if (!actionPromise || typeof actionPromise.then !== 'function') return;
    actionPromise.then((res) => {
      if (res && res.ok === false) {
        console.warn(`[Taskbar UI] ${label} failed:`, res.reason || 'unknown');
        if (res.fallback) {
          window.taskbar?.launchApp?.(res.fallback);
        }
      }
    }).catch((err) => console.warn(`[Taskbar UI] ${label} IPC failed:`, err?.message || err));
  }

  function computeStripSig(pinnedList, windowGroups) {
    const pSig = pinnedList.map(a => `${a.id}|${a.action}|${a.resolvedTarget || ''}|${a.aumid || ''}|${getIconFingerprint(a.iconData, a.icon)}|${activeSettings?.customIcons?.[a.action || a.id] || activeSettings?.customIcons?.[a.icon] || ''}`).join(';');
    const wSig = [];
    for (const [k, g] of windowGroups.entries()) {
      const wins = g.windows.map(w => `${w.hwnd}:${w.isMin ? 1 : 0}${w.isMax ? 1 : 0}${w.isActive ? 1 : 0}${w.isHung ? 1 : 0}:${w.title || ''}`).join(',');
      wSig.push(`${k}=${wins}:${getIconFingerprint(g.icon)}:${g.iconRev || 0}`);
    }
    return `${activeTheme}|${activeSettings?.combineMode || 'always'}|${activeSettings?.virtualDesktopFilter || 'current'}|${activeSettings?.multiDisplayFilter || 'all'}|${currentDisplayInfo?.id ?? ''}:${currentDisplayInfo?.isPrimary ? 1 : 0}|${activeSettings?.showPinnedApps !== false}|${activeSettings?.showRunningApps !== false}|${currentFrontHwnd}|${pSig}||${wSig.join(';')}`;
  }

  function isMacTahoeDock(cfg = activeSettings) {
    const s = String(cfg?.style || '').toLowerCase();
    return s === 'macos-tahoe-dock';
  }

  // Keep all renderer-side edge calculations in sync with the native window
  // controller. The macOS dock has its own position setting.
  function getEffectiveTaskbarPosition(cfg = activeSettings) {
    if (IS_MAC_DOCK_ROLE) return 'bottom';
    if (isMacTahoeDock(cfg)) {
      return 'top';
    }
    return cfg?.position === 'top' ? 'top' : 'bottom';
  }

  const MAC_RECENT_STORAGE_KEY = 'menotch_mac_recent_apps';
  const MAX_MAC_RECENT_APPS = 4;
  let macRecentApps = (() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(MAC_RECENT_STORAGE_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.slice(0, MAX_MAC_RECENT_APPS) : [];
    } catch (_) {
      return [];
    }
  })();
  let prevWindowGroupsMap = new Map();
  let lastTrashState = { itemCount: 0, totalBytes: 0, empty: true };
  let lastTrashFetchAt = 0;

  function buildMacTrashSvg(isEmpty) {
    const uid = isEmpty ? 'te' : 'tf';
    const papers = isEmpty ? '' : `
      <g opacity="0.98">
        <path d="M12.4 12.1L14.5 6.9L19.1 8.4L17.9 13.2Z" fill="#e2e8f0" stroke="#94a3b8" stroke-width="0.5"/>
        <path d="M16.2 12.6L19.6 6.2L25.4 8.2L23.2 13.6Z" fill="#ffffff" stroke="#cbd5e1" stroke-width="0.5"/>
        <path d="M21.4 13.0L24.5 7.9L28.1 10.3L26.2 13.5Z" fill="#dbeafe" stroke="#94a3b8" stroke-width="0.5"/>
        <path d="M11.8 11.4C14.8 9.2 25.0 9.4 27.6 11.6C25.2 13.5 14.8 13.6 11.8 11.4Z" fill="#f8fafc" opacity="0.92"/>
      </g>`;
    return `<svg width="34" height="34" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="${uid}Rim" x1="8" y1="8" x2="32" y2="15" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95"/>
          <stop offset="48%" stop-color="#cbd5e1" stop-opacity="0.72"/>
          <stop offset="100%" stop-color="#64748b" stop-opacity="0.86"/>
        </linearGradient>
        <linearGradient id="${uid}Body" x1="10" y1="11" x2="31" y2="35" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#f8fafc" stop-opacity="${isEmpty ? '0.58' : '0.68'}"/>
          <stop offset="32%" stop-color="#cbd5e1" stop-opacity="${isEmpty ? '0.36' : '0.46'}"/>
          <stop offset="72%" stop-color="#64748b" stop-opacity="${isEmpty ? '0.42' : '0.52'}"/>
          <stop offset="100%" stop-color="#1e293b" stop-opacity="0.58"/>
        </linearGradient>
        <linearGradient id="${uid}Well" x1="20" y1="8" x2="20" y2="15" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#0f172a" stop-opacity="0.55"/>
          <stop offset="100%" stop-color="#475569" stop-opacity="0.24"/>
        </linearGradient>
        <linearGradient id="${uid}Gloss" x1="12" y1="14" x2="18" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.56"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0.04"/>
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="35.1" rx="9.4" ry="2.2" fill="rgba(0,0,0,0.34)"/>
      <ellipse cx="20" cy="11.3" rx="10.2" ry="3.05" fill="url(#${uid}Well)"/>
      ${papers}
      <path d="M9.8 11.4L12.3 32.5C12.5 34.2 15.9 35.4 20 35.4C24.1 35.4 27.5 34.2 27.7 32.5L30.2 11.4C27.9 13.3 24.2 14.2 20 14.2C15.8 14.2 12.1 13.3 9.8 11.4Z" fill="url(#${uid}Body)" stroke="rgba(255,255,255,0.52)" stroke-width="0.9"/>
      <path d="M12.1 14.2L14.0 32.2C14.7 32.7 15.8 33.1 16.9 33.3L15.6 15.0C14.3 14.9 13.1 14.6 12.1 14.2Z" fill="url(#${uid}Gloss)"/>
      <path d="M17.2 15.6L17.9 33.6M20 15.8V33.8M22.8 15.6L22.1 33.6M25.6 15.1L24.5 32.8M14.4 15.1L15.5 32.8" stroke="rgba(255,255,255,0.22)" stroke-width="0.85" stroke-linecap="round"/>
      <ellipse cx="20" cy="11.3" rx="10.2" ry="3.05" fill="none" stroke="url(#${uid}Rim)" stroke-width="1.35"/>
      <path d="M11.6 12.7C13.9 13.9 16.8 14.4 20 14.4C23.2 14.4 26.1 13.9 28.4 12.7" stroke="rgba(255,255,255,0.68)" stroke-width="0.8" stroke-linecap="round"/>
    </svg>`;
  }

  let lastTrashSvgEmpty = null;
  function updateTrashUi(info) {
    const itemCount = Number(info?.itemCount || 0);
    const totalBytes = Number(info?.totalBytes || 0);
    const isEmpty = info ? (info.empty !== false && itemCount <= 0) : true;
    lastTrashState = { itemCount, totalBytes, empty: isEmpty };
    if (trashIconWrap && lastTrashSvgEmpty !== isEmpty) {
      lastTrashSvgEmpty = isEmpty;
      trashIconWrap.innerHTML = buildMacTrashSvg(isEmpty);
    }
    if (trashCountBadge) {
      trashCountBadge.textContent = '';
      trashCountBadge.classList.add('hidden');
    }
    if (btnTrash) {
      btnTrash.dataset.tooltip = itemCount > 0
        ? `Recycle Bin (${itemCount} ${itemCount === 1 ? 'item' : 'items'})`
        : 'Recycle Bin';
      btnTrash.classList.toggle('has-trash-items', !isEmpty);
    }
  }

  function syncRecycleBinState(force = false) {
    if (IS_POPUP_ROLE || isWindowSuspended || !isMacTahoeDock() || activeSettings?.macDockTrashEnabled === false) return;
    if (!window.taskbar?.getRecycleBin) return;
    const now = Date.now();
    if (!force && (now - lastTrashFetchAt) < 15000) return;
    lastTrashFetchAt = now;
    window.taskbar.getRecycleBin().then((res) => {
      if (res?.data) updateTrashUi(res.data);
    }).catch(() => {});
  }

  function saveMacRecentApps(list) {
    macRecentApps = Array.isArray(list) ? list.slice(0, MAX_MAC_RECENT_APPS) : [];
    try {
      localStorage.setItem(MAC_RECENT_STORAGE_KEY, JSON.stringify(macRecentApps));
    } catch (_) {}
  }

  function trackClosedWindowsForRecentApps(nextWindows = []) {
    const nextGroups = groupWindows(nextWindows);
    if (prevWindowGroupsMap.size > 0) {
      let changed = false;
      for (const [k, prevGrp] of prevWindowGroupsMap.entries()) {
        if (!nextGroups.has(k)) {
          const procLow = String(prevGrp.proc || '').toLowerCase();
          if (procLow === 'explorer') continue;
          const aumid = String(prevGrp.aumid || '').trim();
          if (procLow === 'applicationframehost' && !aumid) continue;
          const action = aumid
            ? `shell:AppsFolder\\${aumid}`
            : (prevGrp.path || prevGrp.proc || '');
          const title = prevGrp.title || prevGrp.proc || '';
          if (action && !/^shell:recyclebin/i.test(action)) {
            const keyLower = String(aumid || prevGrp.proc || k).toLowerCase();
            const filtered = macRecentApps.filter(r =>
              r.key !== keyLower &&
              (r.action || '').toLowerCase() !== action.toLowerCase() &&
              (!aumid || (r.aumid || '').toLowerCase() !== aumid.toLowerCase())
            );
            filtered.unshift({
              key: keyLower,
              id: `recent-${keyLower}`,
              title: title.slice(0, 48),
              action,
              aumid,
              proc: prevGrp.proc || '',
              iconData: (isValidRenderedIconUrl(prevGrp.icon) && prevGrp.icon.length < 65536) ? prevGrp.icon : null
            });
            macRecentApps = filtered.slice(0, MAX_MAC_RECENT_APPS);
            changed = true;
          }
        }
      }
      if (changed) saveMacRecentApps(macRecentApps);
    }
    prevWindowGroupsMap = nextGroups;
  }

  let lastRecentRenderSig = '';
  function renderMacDockExtras(windowGroups, claimedGroupKeys, pinnedList) {
    const isMac = isMacTahoeDock();
    const showRecent = isMac && activeSettings?.macDockRecentAppsEnabled !== false;
    const showTrash = isMac && activeSettings?.macDockTrashEnabled !== false;

    if (recentAppsEl && macRecentSep) {
      if (showRecent) {
        const visibleRecents = macRecentApps.filter((r) => {
          const rAct = String(r.action || '').toLowerCase();
          const rProc = String(r.proc || '').toLowerCase();
          const rAumid = String(r.aumid || '').toLowerCase();
          const isPinned = pinnedList.some(p => {
            const pa = String(p.action || p.id || '').toLowerCase();
            const pAumid = String(p.aumid || '').toLowerCase();
            return (pa && pa === rAct) || (rAumid && (pAumid === rAumid || pa.includes(rAumid))) || (rProc && pa.includes(rProc));
          });
          if (isPinned) return false;
          for (const [gk, grp] of windowGroups.entries()) {
            const gAumid = String(grp.aumid || '').toLowerCase();
            if (claimedGroupKeys.has(gk) ||
                (rAumid && gAumid && gAumid === rAumid) ||
                (rProc && grp.proc?.toLowerCase() === rProc) ||
                (grp.path && grp.path.toLowerCase() === rAct)) {
              return false;
            }
          }
          return true;
        }).slice(0, 3);

        const recSig = visibleRecents.map(r => `${r.key}|${r.action}|${getIconFingerprint(r.iconData)}`).join(';');
        if (recSig !== lastRecentRenderSig) {
          lastRecentRenderSig = recSig;
          recentAppsEl.innerHTML = '';
          if (visibleRecents.length > 0) {
            macRecentSep.classList.remove('hidden');
            recentAppsEl.classList.remove('hidden');
            visibleRecents.forEach((rec) => {
              const btn = document.createElement('button');
              btn.className = 'tb-app-btn tb-mac-recent-btn';
              btn.setAttribute('aria-label', rec.title || rec.proc || 'Recent App');
              btn.dataset.tooltip = rec.title || rec.proc || 'Recent App';
              btn.innerHTML = `<div class="tb-app-visual"><div class="tb-app-icon">${renderIconHtml(rec.proc || rec.action, null, rec.iconData)}</div></div><div class="tb-app-indicator"></div>`;
              btn.addEventListener('click', (e) => {
                e.stopPropagation();
                hideContextMenu();
                hideHoverPreview();
                window.taskbar?.launchApp?.(rec.action);
              });
              btn.addEventListener('contextmenu', (e) => {
                e.stopPropagation();
                e.preventDefault();
                showContextMenu(e.clientX, e.clientY, {
                  title: rec.title || rec.proc || 'Recent App',
                  hwnd: null,
                  allHwnds: [],
                  action: rec.action,
                  aumid: rec.aumid || '',
                  appId: rec.id,
                  isPinned: false,
                  isRunning: false,
                  count: 0,
                  iconData: rec.iconData
                });
              });
              recentAppsEl.appendChild(btn);
            });
          } else {
            macRecentSep.classList.add('hidden');
            recentAppsEl.classList.add('hidden');
          }
        }
      } else {
        if (lastRecentRenderSig !== 'off') {
          lastRecentRenderSig = 'off';
          recentAppsEl.innerHTML = '';
        }
        macRecentSep.classList.add('hidden');
        recentAppsEl.classList.add('hidden');
      }
    }

    if (macTrashSep && btnTrash) {
      macTrashSep.classList.toggle('hidden', !showTrash);
      btnTrash.classList.toggle('hidden', !showTrash);
      if (showTrash) syncRecycleBinState(false);
    }
  }

  function renderAppStrip(forceRender = false) {
    if (!pinnedAppsEl || IS_POPUP_ROLE) return;
    if (WINDOW_ROLE === 'bar' && document.body?.classList?.contains('mac-desktop-enabled')) return;

    const showPinned = activeSettings?.showPinnedApps !== false;
    const showRunning = activeSettings?.showRunningApps !== false;
    const pinnedList = showPinned
      ? ((activeSettings?.pinnedApps && Array.isArray(activeSettings.pinnedApps)) ? activeSettings.pinnedApps : DEFAULT_PINNED_APPS)
      : [];

    const globalDesktopWindows = showRunning ? rawWindowsList.filter(w => isWindowOnCurrentDesktop(w)) : [];
    const globalWindowGroups = showRunning ? groupWindows(globalDesktopWindows) : new Map();
    let filteredWindows = [];
    let geometryPendingRecovery = false;
    if (showRunning) {
      const wantsPerDisplayFilter = activeSettings?.allDisplays !== false && activeSettings?.multiDisplayFilter === 'active-display';
      const dispGeomKey = currentDisplayInfo?.bounds
        ? `${currentDisplayInfo.id ?? ''}:${currentDisplayInfo.bounds.x},${currentDisplayInfo.bounds.y},${currentDisplayInfo.bounds.width},${currentDisplayInfo.bounds.height}@${currentDisplayInfo.scaleFactor || 1}`
        : '';
      const hasReliablePhys = Boolean(
        currentDisplayInfo?.physicalBounds &&
        currentDisplayInfo?.physicalBoundsReliable !== false &&
        Number.isFinite(currentDisplayInfo.physicalBounds.x) &&
        Number.isFinite(currentDisplayInfo.physicalBounds.y) &&
        currentDisplayInfo.physicalBounds.width > 0 &&
        currentDisplayInfo.physicalBounds.height > 0
      );
      if (wantsPerDisplayFilter && !hasReliablePhys) {
        geometryPendingRecovery = true;
        if (lastAuthoritativeHwndSet && currentDisplayInfo?.id != null &&
            (dispGeomKey === lastAuthoritativeDisplayFilterKey || lastAuthoritativeDisplayId === currentDisplayInfo.id)) {
          filteredWindows = globalDesktopWindows.filter(w => lastAuthoritativeHwndSet.has(String(w.hwnd || '')));
        } else {
          filteredWindows = globalDesktopWindows;
        }
      } else {
        filteredWindows = globalDesktopWindows.filter(w => isWindowOnCurrentDisplay(w));
        if (wantsPerDisplayFilter && hasReliablePhys && dispGeomKey) {
          lastAuthoritativeDisplayId = currentDisplayInfo?.id ?? null;
          lastAuthoritativeDisplayFilterKey = dispGeomKey;
          lastAuthoritativeHwndSet = new Set(filteredWindows.map(w => String(w.hwnd || '')).filter(Boolean));
        } else if (!wantsPerDisplayFilter) {
          lastAuthoritativeDisplayId = null;
          lastAuthoritativeDisplayFilterKey = '';
          lastAuthoritativeHwndSet = null;
        }
      }
    }
    const windowGroups = groupWindows(filteredWindows);

    const nextSig = `${computeStripSig(pinnedList, windowGroups)}|mac:${isMacTahoeDock() ? 1 : 0}:${activeSettings?.macDockRecentAppsEnabled !== false ? 1 : 0}:${activeSettings?.macDockTrashEnabled !== false ? 1 : 0}:${macRecentApps.map(r => r.key).join(',')}`;
    if (!forceRender && nextSig === lastStripSig && pinnedAppsEl.children.length > 0) {
      return;
    }
    lastStripSig = nextSig;

    // Build item specs cleanly first so structural comparisons can update active/badge states in place
    // without wiping base64 <img> icons and re-attaching listeners on every Alt+Tab.
    const claimedGroupKeys = new Set();
    const globalClaimed = new Set();
    const specs = [];
    pinnedList.forEach((app, pinIdx) => {
      const match = showRunning ? matchPinToGroup(app, windowGroups, claimedGroupKeys) : null;
      const globalMatch = showRunning ? (match || matchPinToGroup(app, globalWindowGroups, globalClaimed)) : null;
      if (globalMatch) globalClaimed.add(globalMatch[0]);
      const isRunning = Boolean(match);
      const matchedGroup = match ? match[1] : null;
      if (match) claimedGroupKeys.add(match[0]);

      const count = isRunning && matchedGroup ? matchedGroup.count : 0;
      const isActive = isRunning && matchedGroup ? matchedGroup.isActive : false;
      const isAllMin = Boolean(isRunning && matchedGroup && matchedGroup.windows.length > 0 && matchedGroup.windows.every(w => w.isMin));
      const isHung = Boolean(isRunning && matchedGroup && matchedGroup.windows.some(w => w.isHung));
      const effectiveIcon = (app.iconSource === 'custom' && isValidRenderedIconUrl(app.iconData))
        ? app.iconData
        : ((isValidRenderedIconUrl(matchedGroup?.icon) && matchedGroup.icon) ||
          (isValidRenderedIconUrl(globalMatch?.[1]?.icon) && globalMatch[1].icon) ||
          app.iconData ||
          null);
      const customPinIconKey = activeSettings?.customIcons?.[app.action || app.id] || activeSettings?.customIcons?.[app.icon] || '';
      const anchorKey = 'pin:' + String(app.id || app.action || app.title || pinIdx).toLowerCase();
      specs.push({
        kind: 'pin',
        pinIdx,
        app,
        isRunning,
        globalGroup: globalMatch ? globalMatch[1] : null,
        geometryPendingRecovery,
        matchedGroup,
        count,
        isActive,
        isAllMin,
        isHung,
        effectiveIcon,
        iconFp: getIconFingerprint(effectiveIcon, customPinIconKey ? `cust:${customPinIconKey}` : (app.icon || 'generic')),
        anchorKey,
        pinnedList
      });
    });

    windowGroups.forEach(grp => {
      if (claimedGroupKeys.has(grp.key)) return;
      claimedGroupKeys.add(grp.key);
      const isActive = grp.isActive;
      const count = grp.count;
      const primaryWin = grp.windows[0];
      const isAllMin = grp.windows.length > 0 && grp.windows.every(w => w.isMin);
      const isHung = grp.windows.some(w => w.isHung);
      const customGrpIconKey = activeSettings?.customIcons?.[grp.proc] || '';
      const anchorKey = 'grp:' + String(grp.key || grp.proc || primaryWin?.hwnd || primaryWin?.title || '').toLowerCase();
      specs.push({
        kind: 'grp',
        grp,
        primaryWin,
        isRunning: true,
        count,
        isActive,
        isAllMin,
        isHung,
        iconFp: getIconFingerprint(grp.icon, customGrpIconKey ? `cust:${customGrpIconKey}` : 'generic'),
        anchorKey
      });
    });

    const getLaunchTargetForSpec = (st) => {
      if (!st) return '';
      if (st.kind === 'pin') return st.app.action || st.app.id || '';
      if (st.grp?.aumid) return `shell:AppsFolder\\${st.grp.aumid}`;
      return st.grp?.path || st.grp?.relaunchCmd || st.grp?.proc || '';
    };

    const orderSig = `${activeTheme}|${activeSettings?.combineMode || 'always'}|${activeSettings?.virtualDesktopFilter || 'current'}|${activeSettings?.multiDisplayFilter || 'all'}|${currentDisplayInfo?.id ?? ''}:${activeSettings?.showHoverPreviews === false ? 0 : 1}|${specs.map(s => `${s.kind}:${s.anchorKey}`).join(';')}`;

    const syncButtonState = (btn, s) => {
      btn._tbState = s;
      const nextCls = `tb-app-btn ${s.isRunning ? 'is-running' : ''} ${s.isActive ? 'is-active' : ''}${s.isAllMin ? ' is-all-minimized' : ''}${s.count > 1 ? ' has-multi' : ''}${s.isHung ? ' is-hung' : ''}`.trim();
      if (btn.className !== nextCls) btn.className = nextCls;

      const label = s.kind === 'pin' ? (s.app.title || 'App') : (s.primaryWin?.title || s.grp.proc || 'Application');
      if (btn.getAttribute('aria-label') !== label) btn.setAttribute('aria-label', label);
      if (activeSettings?.showHoverPreviews === false) {
        btn.title = label;
        delete btn.dataset.tooltip;
      } else {
        btn.removeAttribute('title');
        if (s.kind === 'pin' && !s.isRunning) btn.dataset.tooltip = label;
        else delete btn.dataset.tooltip;
      }

      if (btn._renderedIconFp !== s.iconFp) {
        const iconWrap = btn.querySelector('.tb-app-icon');
        const nextHtml = s.kind === 'pin'
          ? renderIconHtml(s.app.action || s.app.id, s.app.icon, s.effectiveIcon, label)
          : renderIconHtml(s.grp.proc, null, s.grp.icon, label);
        if (iconWrap) {
          iconWrap.innerHTML = nextHtml;
        }
        btn._renderedIconFp = s.iconFp;
      }

      let badge = btn.querySelector('.tb-app-badge');
      if (s.count > 1) {
        if (!badge) {
          badge = document.createElement('div');
          badge.className = 'tb-app-badge';
          btn.appendChild(badge);
        }
        const txt = String(s.count);
        if (badge.textContent !== txt) badge.textContent = txt;
      } else if (badge) {
        badge.remove();
      }
    };

    const createTaskbarAppButton = (spec) => {
      const btn = document.createElement('button');
      btn.dataset.anchorKey = spec.anchorKey;
      btn.innerHTML = `<div class="tb-app-visual"><div class="tb-app-icon"></div></div><div class="tb-app-indicator"></div>`;
      syncButtonState(btn, spec);

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const st = btn._tbState;
        if (!st) return;
        hideContextMenu();
        hideHoverPreview();
        if (st.kind === 'pin') {
          if (e.shiftKey) {
            window.taskbar?.launchApp?.(getLaunchTargetForSpec(st), { displayId: currentDisplayInfo?.id, newInstance: true });
            return;
          }
          if (st.isRunning && st.matchedGroup) {
            if (st.matchedGroup.count === 1) {
              hideWindowFlyout();
              activateTaskbarWindow(st.matchedGroup.windows[0], st.isActive);
            } else {
              toggleWindowFlyout(btn, st.matchedGroup);
            }
          } else if (st.geometryPendingRecovery && st.globalGroup?.windows?.length > 0) {
            // Avoid accidental duplicate launches while monitor bounds are resolving
            activateTaskbarWindow(st.globalGroup.windows[0], st.globalGroup.isActive);
          } else {
            window.taskbar?.launchApp?.(getLaunchTargetForSpec(st), { displayId: currentDisplayInfo?.id });
          }
        } else {
          if (e.shiftKey) {
            window.taskbar?.launchApp?.(getLaunchTargetForSpec(st), { displayId: currentDisplayInfo?.id, newInstance: true });
            return;
          }
          if (st.count === 1) {
            hideWindowFlyout();
            activateTaskbarWindow(st.primaryWin, st.isActive);
          } else {
            toggleWindowFlyout(btn, st.grp);
          }
        }
      });

      btn.addEventListener('auxclick', (e) => {
        if (e.button === 1) {
          e.stopPropagation();
          e.preventDefault();
          const st = btn._tbState;
          if (!st) return;
          window.taskbar?.launchApp?.(
            getLaunchTargetForSpec(st),
            { displayId: currentDisplayInfo?.id, newInstance: true }
          );
        }
      });

      btn.addEventListener('mouseenter', () => {
        const st = btn._tbState;
        if (!st || activeSettings?.showHoverPreviews === false) return;
        if (hoverDebounceTimer) {
          clearTimeout(hoverDebounceTimer);
          hoverDebounceTimer = null;
        }
        const grpTarget = st.kind === 'pin' ? (st.isRunning ? st.matchedGroup : null) : st.grp;
        if (grpTarget) {
          if (hoverDismissTimer) {
            clearTimeout(hoverDismissTimer);
            hoverDismissTimer = null;
          }
          const alreadyShowing = (hoverState === 'VISIBLE' || hoverState === 'INTERACTING' || hoverState === 'CLOSING');
          hoverState = 'HOVER_PENDING';
          const baseDelay = Math.max(40, Math.min(500, Number(activeSettings?.hoverPreviewDelayMs ?? (st.kind === 'pin' ? 250 : 150))));
          const delayMs = alreadyShowing ? Math.min(55, baseDelay) : baseDelay;
          hoverDebounceTimer = setTimeout(() => {
            hoverDebounceTimer = null;
            if (!btn.isConnected || !btn.matches(':hover')) {
              if (!isMouseOverPreview && !barRemotePopupHovered) hoverState = 'HIDDEN';
              return;
            }
            const cur = btn._tbState;
            const curGrp = cur?.kind === 'pin' ? (cur.isRunning ? cur.matchedGroup : null) : cur?.grp;
            if (curGrp) showHoverPreview(btn, curGrp, cur.anchorKey);
          }, delayMs);
        } else if (st.kind === 'pin') {
          showQuickTooltip(btn, st.app.title || st.app.id || 'App');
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

      btn.addEventListener('dragover', (e) => {
        const st = btn._tbState;
        if (!st) return;
        if (st.kind === 'pin' && draggedPinIndex !== -1) {
          if (draggedPinIndex === st.pinIdx) return;
          e.preventDefault();
          btn.classList.add('is-drag-over');
          return;
        }
        const grpTarget = st.kind === 'pin' ? (st.isRunning ? st.matchedGroup : null) : st.grp;
        if (grpTarget) {
          e.preventDefault();
          btn.classList.add('is-drag-target');
          if (!dragHoverTimer) {
            dragHoverTimer = setTimeout(() => {
              dragHoverTimer = null;
              if (grpTarget.count === 1) {
                const w = grpTarget.windows[0];
                if (w.isMin) reconcileWindowControl(window.taskbar?.restoreWindow?.(w.hwnd));
                else reconcileWindowControl(window.taskbar?.focusWindow?.(w.hwnd));
              } else {
                showHoverPreview(btn, grpTarget);
              }
            }, 550);
          }
        }
      });

      btn.addEventListener('dragleave', () => {
        btn.classList.remove('is-drag-over', 'is-drag-target');
        if (dragHoverTimer) { clearTimeout(dragHoverTimer); dragHoverTimer = null; }
      });

      btn.addEventListener('contextmenu', (e) => {
        e.stopPropagation();
        e.preventDefault();
        const st = btn._tbState;
        if (!st) return;
        hideWindowFlyout();
        hideHoverPreview();
        if (st.kind === 'pin') {
          const primaryWin = st.isRunning ? st.matchedGroup.windows[0] : null;
          showContextMenu(e.clientX, e.clientY, {
            title: st.isRunning ? (primaryWin?.title || st.app.title) : st.app.title,
            hwnd: primaryWin?.hwnd || null,
            allHwnds: st.isRunning ? st.matchedGroup.windows.map(w => w.hwnd) : [],
            action: st.app.action || st.app.id,
            aumid: primaryWin?.aumid || st.app.aumid || '',
            appId: st.app.id,
            isPinned: true,
            isRunning: st.isRunning,
            isMax: primaryWin?.isMax || false,
            isMin: primaryWin?.isMin || false,
            count: st.count,
            iconData: st.effectiveIcon
          });
        } else {
          showContextMenu(e.clientX, e.clientY, {
            title: st.primaryWin?.title || st.grp.proc,
            hwnd: st.primaryWin?.hwnd,
            allHwnds: st.grp.windows.map(w => w.hwnd),
            action: getLaunchTargetForSpec(st),
            aumid: st.primaryWin?.aumid || st.grp.aumid || '',
            appId: null,
            isPinned: false,
            isRunning: true,
            isMax: st.primaryWin?.isMax || false,
            isMin: st.primaryWin?.isMin || false,
            count: st.count,
            iconData: st.grp.icon
          });
        }
      });

      if (spec.kind === 'pin') {
        btn.draggable = true;
        btn.addEventListener('dragstart', (e) => {
          const st = btn._tbState;
          if (!st) return;
          draggedPinIndex = st.pinIdx;
          if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
        });
        btn.addEventListener('drop', (e) => {
          e.preventDefault();
          btn.classList.remove('is-drag-over');
          const st = btn._tbState;
          if (!st || draggedPinIndex === -1 || draggedPinIndex === st.pinIdx) return;
          const nextList = [...st.pinnedList];
          const [moved] = nextList.splice(draggedPinIndex, 1);
          nextList.splice(st.pinIdx, 0, moved);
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
      }

      return btn;
    };

    if (!forceRender && orderSig === lastStructuralSig && pinnedAppsEl.children.length === specs.length) {
      for (let i = 0; i < specs.length; i++) {
        syncButtonState(pinnedAppsEl.children[i], specs[i]);
      }
      renderMacDockExtras(windowGroups, claimedGroupKeys, pinnedList);
      return;
    }

    lastStructuralSig = orderSig;
    if (forceRender) {
      pinnedAppsEl.innerHTML = '';
      for (const spec of specs) {
        pinnedAppsEl.appendChild(createTaskbarAppButton(spec));
      }
    } else {
      const existingByAnchor = new Map();
      for (const child of Array.from(pinnedAppsEl.children)) {
        const ak = child.dataset?.anchorKey;
        if (ak && !existingByAnchor.has(ak)) existingByAnchor.set(ak, child);
        else child.remove();
      }
      let cursor = pinnedAppsEl.firstElementChild;
      for (const spec of specs) {
        let btn = existingByAnchor.get(spec.anchorKey);
        if (btn) {
          existingByAnchor.delete(spec.anchorKey);
          syncButtonState(btn, spec);
        } else {
          btn = createTaskbarAppButton(spec);
        }
        if (btn !== cursor) {
          pinnedAppsEl.insertBefore(btn, cursor);
        } else {
          cursor = cursor.nextElementSibling;
        }
      }
      for (const staleBtn of existingByAnchor.values()) {
        staleBtn.remove();
      }
    }

    renderMacDockExtras(windowGroups, claimedGroupKeys, pinnedList);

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
    // Popup placement must follow the rendered dock, not a style-derived
    // estimate. The dock has margins and can be resized from Settings.
    const rect = container?.getBoundingClientRect?.();
    if (rect && rect.height > 0) {
      return getEffectiveTaskbarPosition() === 'top'
        ? Math.max(0, Math.round(rect.bottom))
        : Math.max(0, Math.round((window.innerHeight || 0) - rect.top));
    }
    const style = (activeSettings?.style || 'dock').toLowerCase();
    const theme = (activeSettings?.theme || '').toLowerCase();
    const isEdge = style === 'edge-to-edge' || style === 'full' || style === 'connected';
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

  function computeAnchorScreenX(anchorElOrPt) {
    const winX = Number(currentDisplayInfo?.windowBounds?.x);
    const dbX = Number.isFinite(winX)
      ? winX
      : (Number.isFinite(window.screenX) ? window.screenX : Number(currentDisplayInfo?.bounds?.x || 0));
    if (anchorElOrPt && typeof anchorElOrPt.getBoundingClientRect === 'function') {
      const rect = anchorElOrPt.getBoundingClientRect();
      return Math.round(dbX + rect.left + (rect.width / 2));
    }
    if (anchorElOrPt && Number.isFinite(anchorElOrPt.anchorScreenX)) {
      return Math.round(anchorElOrPt.anchorScreenX);
    }
    if (anchorElOrPt && Number.isFinite(anchorElOrPt.x)) {
      return Math.round(dbX + anchorElOrPt.x);
    }
    return Math.round(dbX + ((window.innerWidth || 1280) / 2));
  }

  function requestRemotePopup(kind, anchorElOrPt, opts = {}) {
    if (IS_POPUP_ROLE) return Promise.resolve({ ok: false });
    if (!opts.asTooltip) {
      hideQuickTooltip({ skipRemoteClose: true });
    }
    const reqSeq = ++remoteOpenSeq;
    const mySurface = IS_MAC_DOCK_ROLE ? 'mac-dock' : 'bar';
    const clientReqId = `${mySurface}:${reqSeq}`;
    const ownerKey = String(opts.ownerKey || kind);
    tooltipRemoteActive = Boolean(opts.asTooltip);
    if (opts.asTooltip) {
      tooltipRemotePopupId = null;
      tooltipRemoteClientReqId = clientReqId;
    } else {
      tooltipRemotePopupId = null;
      tooltipRemoteClientReqId = '';
      barRemotePopupState = {
        open: true,
        kind,
        ownerKey,
        subView: String(opts.payload?.subView || 'main'),
        popupId: null,
        clientReqId
      };
    }
    const padX = opts.asTooltip ? 0 : (document.body?.classList?.contains('mac-desktop-enabled') ? 24 : 16);
    const padY = opts.asTooltip ? 0 : (document.body?.classList?.contains('mac-desktop-enabled') ? 28 : 16);
    const reqPromise = window.taskbar?.openPopup?.({
      kind,
      ownerKey,
      clientReqId,
      anchorSurface: mySurface,
      anchorScreenX: computeAnchorScreenX(anchorElOrPt),
      width: Math.max(opts.asTooltip ? 48 : 110, Math.round((Number(opts.width) || 360) + padX)),
      height: Math.max(opts.asTooltip ? 24 : 28, Math.round((Number(opts.height) || 320) + padY)),
      align: opts.align || 'center',
      gapY: Number.isFinite(opts.gapY) ? opts.gapY : 6,
      focusable: Boolean(opts.focusable),
      asModal: Boolean(opts.asModal),
      asTooltip: Boolean(opts.asTooltip),
      payload: opts.payload || {}
    });
    if (!reqPromise || typeof reqPromise.then !== 'function') {
      return Promise.resolve({ ok: false });
    }
    return reqPromise.then((res) => {
      if (opts.asTooltip) {
        const stillSameTooltip = tooltipRemoteActive && tooltipRemoteClientReqId === clientReqId && reqSeq === remoteOpenSeq;
        if (res?.ok && res?.popupId != null) {
          if (stillSameTooltip) {
            tooltipRemotePopupId = res.popupId;
          } else {
            window.taskbar?.closePopup?.({
              silentConceal: true,
              expectedPopupId: res.popupId,
              expectedClientReqId: clientReqId,
              callerSurface: mySurface
            });
          }
        }
        return res;
      }
      const stillSamePopup = barRemotePopupState.open && barRemotePopupState.clientReqId === clientReqId;
      if (res?.ok && res?.popupId != null) {
        if (stillSamePopup && reqSeq === remoteOpenSeq) {
          barRemotePopupState.popupId = res.popupId;
        } else if (!stillSamePopup) {
          window.taskbar?.closePopup?.({
            silentConceal: true,
            expectedPopupId: res.popupId,
            expectedClientReqId: clientReqId,
            callerSurface: mySurface
          });
        }
      } else if (stillSamePopup && res && res.ok === false) {
        barRemotePopupState = { open: false, kind: '', ownerKey: '', subView: '', popupId: null, clientReqId: '' };
      }
      return res;
    });
  }

  function closeRemotePopup(opts = {}) {
    const payload = (opts && typeof opts === 'object') ? { ...opts } : {};
    const mySurface = IS_MAC_DOCK_ROLE ? 'mac-dock' : 'bar';
    const isTooltipClose = Boolean(payload.targetTooltip);
    if (IS_POPUP_ROLE) {
      if (payload.expectedPopupId == null && popupCommand?.popupId != null) {
        payload.expectedPopupId = popupCommand.popupId;
      }
      if (!payload.expectedClientReqId && popupCommand?.clientReqId) {
        payload.expectedClientReqId = popupCommand.clientReqId;
      }
      if (!payload.callerSurface && popupCommand?.anchorSurface) {
        payload.callerSurface = popupCommand.anchorSurface;
      }
    } else {
      if (!payload.callerSurface) payload.callerSurface = mySurface;
      if (isTooltipClose) {
        if (payload.expectedPopupId == null && tooltipRemotePopupId != null) payload.expectedPopupId = tooltipRemotePopupId;
        if (!payload.expectedClientReqId && tooltipRemoteClientReqId) payload.expectedClientReqId = tooltipRemoteClientReqId;
      } else {
        if (payload.expectedPopupId == null && barRemotePopupState.popupId != null) {
          payload.expectedPopupId = barRemotePopupState.popupId;
        }
        if (!payload.expectedClientReqId && barRemotePopupState.clientReqId) {
          payload.expectedClientReqId = barRemotePopupState.clientReqId;
        }
        if (!payload.keepRemoteState && barRemotePopupState.open &&
            (!payload.expectedClientReqId || payload.expectedClientReqId === barRemotePopupState.clientReqId)) {
          barRemotePopupHovered = false;
          barRemotePopupState = { open: false, kind: '', ownerKey: '', subView: '', popupId: null, clientReqId: '' };
        }
      }
    }
    delete payload.targetTooltip;
    delete payload.keepRemoteState;
    if (!payload.force && payload.expectedPopupId == null && !payload.expectedClientReqId) {
      return Promise.resolve({ ok: true, skippedAmbiguous: true });
    }
    return window.taskbar?.closePopup?.(payload);
  }

  function schedulePopupResize(el, widthOverride = null, opts = {}) {
    if (!IS_POPUP_ROLE || !el || el.classList.contains('hidden')) return;
    // A preview gets one fixed size at open; ResizeObserver must never stretch it.
    if (el === hoverPreview || !popupCommand || popupCommand.kind === 'hover-preview') return;
    if (opts?.reset) {
      popupResizeCount = 0;
      lastPopupFitSig = '';
      lastPopupResizeHistory = [];
    }
    if (popupResizeCount >= 6) return;
    const command = popupCommand;
    if (popupFitTimer) cancelAnimationFrame(popupFitTimer);
    popupFitTimer = requestAnimationFrame(() => {
      popupFitTimer = null;
      if (command !== popupCommand || el.classList.contains('hidden')) return;
      const maxViewportH = Number(command?.displayBounds?.height) > 160
        ? Math.max(140, Math.round(command.displayBounds.height - 64))
        : 720;
      document.documentElement?.style?.setProperty('--popup-max-h', `${maxViewportH}px`);
      const bodyCS = getComputedStyle(document.body);
      const bodyPadX = Math.round((parseFloat(bodyCS.paddingLeft) || 0) + (parseFloat(bodyCS.paddingRight) || 0));
      const bodyPadY = Math.round((parseFloat(bodyCS.paddingTop) || 0) + (parseFloat(bodyCS.paddingBottom) || 0));
      const prevH = el.style.height;
      const prevMinH = el.style.minHeight;
      el.style.height = 'auto';
      el.style.minHeight = '0px';
      const innerQs = (el === quickSettingsFlyout) ? el.querySelector('.tb-qs-view:not(.hidden)') : null;
      const isMacSubView = Boolean(innerQs && innerQs.classList.contains('tb-qs-subview'));
      const elCS = getComputedStyle(el);
      const elBorderY = Math.ceil((parseFloat(elCS.borderTopWidth) || 0) + (parseFloat(elCS.borderBottomWidth) || 0));
      const rawContentH = Math.max(
        el.scrollHeight || 0,
        innerQs ? ((innerQs.scrollHeight || 0) + (isMacSubView ? 4 : 26)) : 0
      ) + elBorderY;
      el.style.height = prevH;
      el.style.minHeight = prevMinH;

      const isTooltip = Boolean(command?.asTooltip || el === tooltipEl);
      let measuredW = widthOverride ? Math.round(widthOverride + bodyPadX) : command.width;
      if (isTooltip && !widthOverride) {
        const tipRectW = Math.ceil(el.getBoundingClientRect().width || el.scrollWidth || 0);
        if (tipRectW > 0) measuredW = Math.max(48, Math.min(360, tipRectW + 4 + bodyPadX));
      }
      const measuredH = Math.min(maxViewportH, Math.max(isTooltip ? 24 : 44, Math.ceil(rawContentH + bodyPadY)));
      if (el === windowFlyout && flyoutList) {
        const needsScroll = Math.ceil(rawContentH + bodyPadY) > maxViewportH;
        flyoutList.classList.toggle('is-scrollable', needsScroll);
        if (needsScroll) {
          const headerEl = el.querySelector('.tb-flyout-header');
          const headerH = headerEl ? Math.ceil(headerEl.getBoundingClientRect().height || 30) : 30;
          const availListH = Math.max(80, maxViewportH - bodyPadY - elBorderY - headerH - 28);
          flyoutList.style.maxHeight = `${availListH}px`;
        } else {
          flyoutList.style.maxHeight = '';
        }
      }
      const curW = Math.round(window.innerWidth || 0);
      const curH = Math.round(window.innerHeight || 0);
      if (curW > 0 && curH > 0 && Math.abs(measuredW - curW) <= 2 && Math.abs(measuredH - curH) <= 2) {
        return;
      }
      const sig = `${measuredW}x${measuredH}`;
      if (sig === lastPopupFitSig || lastPopupResizeHistory.includes(sig)) return;
      lastPopupFitSig = sig;
      lastPopupResizeHistory.push(sig);
      if (lastPopupResizeHistory.length > 4) lastPopupResizeHistory.shift();
      popupResizeCount += 1;
      window.taskbar?.resizePopup?.({
        width: measuredW,
        height: measuredH,
        popupId: command.popupId,
        clientReqId: command.clientReqId || ''
      });
    });
  }

  function requestQsFitAfterAsync() {
    if (IS_POPUP_ROLE && quickSettingsFlyout && !quickSettingsFlyout.classList.contains('hidden')) {
      schedulePopupResize(quickSettingsFlyout, getQsTargetWidth(), { reset: true });
    }
  }

  function notifyPopupClosedIfNeeded(keepHover = false) {
    if (!IS_POPUP_ROLE || suppressRemoteCloseDepth > 0) return;
    if (!isAnyLocalPopupOpen()) {
      lastPopupFitSig = '';
      closeRemotePopup({
        silentConceal: Boolean(keepHover),
        expectedPopupId: popupCommand?.popupId ?? null,
        expectedClientReqId: popupCommand?.clientReqId || undefined
      });
    }
  }

  function openFlyoutCanvas(elOrHeight = 520) {
    if (!IS_POPUP_ROLE) return;
    isCanvasExpanded = true;
    const targetEl = (elOrHeight && typeof elOrHeight === 'object' && elOrHeight.nodeType === 1) ? elOrHeight : null;
    if (targetEl) schedulePopupResize(targetEl);
  }

  function positionFlyout(flyoutEl, anchorEl, { width = 340, align = 'center', gap = 4, margin = 10 } = {}) {
    if (!flyoutEl) return;
    if (IS_POPUP_ROLE) {
      flyoutEl.style.left = '';
      flyoutEl.style.top = '';
      flyoutEl.style.bottom = '';
      flyoutEl.style.width = '';
      flyoutEl.style.maxHeight = '';
      return;
    }
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 780;
    const clampedW = Math.min(width, Math.max(200, vw - margin * 2));
    if (flyoutEl.style.width !== `${clampedW}px` && clampedW < width) {
      flyoutEl.style.width = `${clampedW}px`;
    } else if (flyoutEl.style.width && clampedW >= width) {
      flyoutEl.style.width = '';
    }
    const rect = (anchorEl && typeof anchorEl.getBoundingClientRect === 'function')
      ? anchorEl.getBoundingClientRect()
      : (anchorEl && Number.isFinite(anchorEl.x) ? { left: anchorEl.x, width: 0 } : { left: (vw - clampedW) / 2, width: 0 });
    let left = align === 'left'
      ? rect.left
      : (align === 'right'
        ? (rect.left + (rect.width || 0) - clampedW)
        : (rect.left + ((rect.width || 0) / 2) - (clampedW / 2)));
    if (left + clampedW > vw - margin) left = vw - clampedW - margin;
    if (left < margin) left = margin;

    const isTop = getEffectiveTaskbarPosition() === 'top';
    const tbH = getEffectiveBarHeight();
    flyoutEl.style.left = `${Math.round(left)}px`;
    flyoutEl.style.maxHeight = `${Math.max(220, vh - tbH - gap - 14)}px`;
    if (isTop) {
      flyoutEl.style.top = `${tbH + gap}px`;
      flyoutEl.style.bottom = 'auto';
    } else {
      flyoutEl.style.bottom = `${tbH + gap}px`;
      flyoutEl.style.top = 'auto';
    }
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
    const isHidden = Boolean(wrapper?.classList?.contains('is-hidden'));
    if (isHidden && !IS_MAC_DOCK_ROLE) return;
    const isIslands = container.classList.contains('look-islands');
    const isDock = container.classList.contains('look-dock') || container.classList.contains('look-macos-tahoe-dock');
    const targets = isIslands
      ? [islandStart, document.getElementById('tbIslandApps'), islandTray].filter(Boolean)
      : (isDock
        ? [tbDockMainClusterEl, islandTray].filter(Boolean)
        : [container]);
    const wRect = wrapper ? wrapper.getBoundingClientRect() : null;
    const isTop = getEffectiveTaskbarPosition() === 'top';
    const vh = window.innerHeight || 72;
    const rects = [];
    for (const el of targets) {
      const r = el.getBoundingClientRect();
      if (r && r.width > 4 && r.height > 4) {
        if (IS_MAC_DOCK_ROLE && el === tbDockMainClusterEl) {
          // Always compute resting un-translated capsule geometry flush at dock bottom (0px bottom clearance)
          const restBottom = Math.max(40, vh);
          const restTop = Math.max(0, restBottom - r.height);
          rects.push({ left: Math.round(r.left), top: Math.round(restTop), right: Math.round(r.right), bottom: Math.round(restBottom), width: Math.round(r.width), height: Math.round(r.height) });
        } else if (!isHidden) {
          const top = wRect
            ? (isTop ? (r.top - wRect.top) : (vh - (wRect.bottom - r.top)))
            : r.top;
          const bottom = wRect
            ? (isTop ? (r.bottom - wRect.top) : (vh - (wRect.bottom - r.bottom)))
            : r.bottom;
          rects.push({ left: Math.round(r.left), top: Math.round(top), right: Math.round(r.right), bottom: Math.round(bottom), width: Math.round(r.width), height: Math.round(r.height) });
        }
      }
    }
    if (rects.length > 0) {
      const sig = JSON.stringify(rects);
      if (sig !== lastReportedRectsSig) {
        lastReportedRectsSig = sig;
        window.taskbar.reportDockRect(rects);
      }
    }
    if (!IS_MAC_DOCK_ROLE && !IS_POPUP_ROLE && window.taskbar?.reportMacActivityRect) {
      const macBarActive = Boolean(document.body?.classList?.contains('mac-desktop-enabled') && macActivityBay && !macActivityBay.classList.contains('hidden'));
      const rAct = macBarActive ? (macActivityBay || macActTrigger).getBoundingClientRect() : null;
      if (rAct && rAct.width > 4 && rAct.height > 4) {
        const actPayload = {
          left: Math.round(rAct.left),
          top: Math.round(rAct.top),
          width: Math.round(rAct.width),
          height: Math.round(rAct.height)
        };
        const actSig = `${actPayload.left},${actPayload.top},${actPayload.width},${actPayload.height}`;
        if (actSig !== lastReportedMacActSig) {
          lastReportedMacActSig = actSig;
          window.taskbar.reportMacActivityRect(actPayload);
        }
      } else if (lastReportedMacActSig !== 'none') {
        lastReportedMacActSig = 'none';
        window.taskbar.reportMacActivityRect(null);
      }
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
    if (WINDOW_ROLE === 'bar' && isMacTahoeDock()) updateClock();
    if (IS_POPUP_ROLE) {
      if (popupCommand?.kind === 'hover-preview') {
        if (dwmSyncRaf) cancelAnimationFrame(dwmSyncRaf);
        dwmSyncRaf = requestAnimationFrame(syncVisibleDwmThumbnails);
      }
      return;
    }
    applyAdaptiveOverflow();
    setTimeout(scheduleReportDockGeometry, 30);
  });

  // 5. Live Hover Preview Controller (Multi-Window Real Live Thumbnails + Bounded LRU/TTL Cache)
  const lastThumbCache = new Map();
  let hoverThumbGen = 0;

  function pruneLastThumbCache() {
    const now = Date.now();
    for (const [k, rec] of lastThumbCache.entries()) {
      if (!rec || (now - rec.ts) > LAST_THUMB_TTL_MS) lastThumbCache.delete(k);
    }
    while (lastThumbCache.size > LAST_THUMB_MAX) {
      const oldest = lastThumbCache.keys().next().value;
      if (oldest === undefined) break;
      lastThumbCache.delete(oldest);
    }
  }

  function getCachedThumb(key) {
    const rec = lastThumbCache.get(key);
    if (!rec) return null;
    if ((Date.now() - rec.ts) > LAST_THUMB_TTL_MS) {
      lastThumbCache.delete(key);
      return null;
    }
    lastThumbCache.delete(key);
    lastThumbCache.set(key, rec);
    return rec.dataUrl;
  }

  function setCachedThumb(key, dataUrl) {
    if (!key || !dataUrl) return;
    if (lastThumbCache.has(key)) lastThumbCache.delete(key);
    lastThumbCache.set(key, { dataUrl, ts: Date.now() });
    pruneLastThumbCache();
  }

  function clearRendererThumbCaches(clearMap = true) {
    if (clearMap) lastThumbCache.clear();
    if (hoverThumbImg) {
      hoverThumbImg.removeAttribute('src');
      hoverThumbImg.src = '';
      hoverThumbImg.classList.add('hidden');
    }
    if (typeof hoverCardsRow !== 'undefined' && hoverCardsRow) {
      hoverCardsRow.querySelectorAll('img').forEach((img) => {
        img.removeAttribute('src');
        img.src = '';
      });
      hoverCardsRow.innerHTML = '';
    }
  }

  function populateLiveThumb(hwnd, imgEl, placeholderEl, isMin = false, badgeParent = null, genAtCall = hoverThumbGen) {
    if (!hwnd || !imgEl || isWindowSuspended) return;
    const key = String(hwnd);
    const applyThumb = (dataUrl, isCachedStale = false) => {
      if (genAtCall !== hoverThumbGen || !hoverPreview || hoverPreview.classList.contains('hidden')) return;
      if (dataUrl && dataUrl.startsWith('data:image')) {
        setCachedThumb(key, dataUrl);
        imgEl.src = dataUrl;
        imgEl.classList.toggle('hidden', !!badgeParent?.classList.contains('has-dwm-live'));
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

    const cached = getCachedThumb(key);
    if (cached) applyThumb(cached, isMin);
    if (!window.taskbar?.getWindowThumb) return;
    window.taskbar.getWindowThumb(hwnd).then(dataUrl => {
      if (dataUrl && dataUrl.startsWith('data:image')) {
        applyThumb(dataUrl, isMin);
      }
    }).catch((err) => { console.warn('[Taskbar UI] getWindowThumb failed:', err?.message || err); });
  }

  let dwmSyncRaf = null;
  let hoverCloseAnimTimer = null;
  function syncVisibleDwmThumbnails() {
    const command = popupCommand;
    if (command?.kind !== 'hover-preview') return;
    if (!hoverPreview || hoverPreview.classList.contains('hidden') || hoverPreview.classList.contains('is-closing') || !window.taskbar?.syncDwmPreviews) return;
    // Wait until the main process reveals the popup HWND so media-session never sees !IsWindowVisible(ownerHwnd)
    if (popupRevealedId == null || popupRevealedId !== command.popupId) return;
    const generation = ++dwmSyncGeneration;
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
          targets.push({ el: tw, img: hoverThumbImg, ph: hoverThumbPlaceholder, hwnd: w.hwnd, x: r.left, y: r.top, w: r.width, h: r.height, radius: 6 });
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
        if (r.width >= 24 && r.height >= 24 && Math.floor(r.left) >= Math.floor(previewRect.left) - 2 && Math.ceil(r.right) <= Math.ceil(previewRect.right) + 2) {
          targets.push({ el: tw, img: tw.querySelector('img'), ph: tw.querySelector('.tb-hover-thumb-placeholder'), hwnd, x: r.left, y: r.top, w: r.width, h: r.height, radius: 6 });
        }
      }
    }
    for (const el of hoverPreview.querySelectorAll('.has-dwm-live')) {
      if (!targets.some(t => t.el === el)) el.classList.remove('has-dwm-live');
    }
    if (!targets.length) {
      window.taskbar?.clearDwmPreviews?.();
      return;
    }
    const apply = results => {
      if (generation !== dwmSyncGeneration || command !== popupCommand ||
          hoverState === 'CLOSING' || hoverState === 'HIDDEN' ||
          hoverPreview.classList.contains('hidden') || hoverPreview.classList.contains('is-closing')) return;
      for (const slot of targets) {
        const live = Array.isArray(results) && results.some(r => r.available && String(r.hwnd) === String(slot.hwnd));
        slot.el.classList.toggle('has-dwm-live', live);
        const hasSnapshot = slot.img?.getAttribute('src')?.startsWith('data:image');
        slot.img?.classList.toggle('hidden', live || !hasSnapshot);
        slot.ph?.classList.toggle('hidden', live || !!hasSnapshot);
        if (!live && !hasSnapshot && slot.el.dataset.capture !== String(hoverThumbGen)) {
          slot.el.dataset.capture = String(hoverThumbGen);
          populateLiveThumb(slot.hwnd, slot.img, slot.ph, false, slot.el, hoverThumbGen);
        }
      }
    };
    window.taskbar.syncDwmPreviews(targets.map(({ hwnd, x, y, w, h, radius }) =>
      ({ hwnd, x, y, w, h, radius }))).then(apply, () => apply([]));
  }

  function computeHoverPreviewSize(totalWins) {
    const isMacPop = Boolean(document.body?.classList?.contains('mac-desktop-enabled'));
    const macPadX = isMacPop ? 24 : 0;
    const macPadY = isMacPop ? 28 : 0;
    const isCompactList = totalWins > 8;
    const winsCount = isCompactList ? Math.min(totalWins, 16) : Math.min(totalWins, 8);
    if (isCompactList) {
      const listH = winsCount * 32 + Math.max(0, winsCount - 1) * 3;
      return {
        isCompactList: true,
        width: 302 + macPadX,
        height: Math.min(368, 18 + listH + (totalWins > 16 ? 20 : 0) + macPadY)
      };
    }
    if (winsCount <= 1) {
      return {
        isCompactList: false,
        width: 266 + macPadX,
        height: 194 + macPadY
      };
    }
    const cardW = 196;
    const gap = 8;
    const visibleCards = Math.min(4, winsCount);
    const scrollExtra = winsCount > 4 ? 10 : 0;
    // +4px width / +2px height rounding buffer prevents phantom scrollbars at 125%/150% DPI
    return {
      isCompactList: false,
      width: Math.min(868, visibleCards * cardW + (visibleCards - 1) * gap + 22 + macPadX),
      height: 170 + scrollExtra + macPadY
    };
  }

  function showHoverPreview(anchorEl, grp, anchorKey = null) {
    if ((IS_POPUP_ROLE && !hoverPreview) || !grp || !grp.windows?.length || activeSettings?.showHoverPreviews === false) return;
    if (!IS_POPUP_ROLE) {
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
        hoverState = 'HIDDEN';
        return;
      }
      const ownerKey = anchorKey || grp.key || grp.proc || 'hover-preview';
      const totalWins = grp.windows.length;
      const signature = JSON.stringify(grp.windows.map(w => [w.hwnd, w.title, w.isMin, w.isMax]));
      if (barRemotePopupState.open && barRemotePopupState.kind === 'hover-preview' &&
          barRemotePopupState.ownerKey === ownerKey && lastHoverSignature === signature) {
        hoverState = 'VISIBLE';
        return;
      }
      lastHoverOwnerKey = ownerKey;
      lastHoverSignature = signature;
      const sized = computeHoverPreviewSize(totalWins);
      const previewWidth = sized.width;
      const previewHeight = sized.height;
      hoverState = 'REQUESTED';
      requestRemotePopup('hover-preview', resolvedAnchor, {
        ownerKey,
        width: previewWidth,
        height: previewHeight,
        align: 'center',
        payload: { grp, anchorKey }
      }).then((res) => {
        if (res?.ok && barRemotePopupState.open && barRemotePopupState.kind === 'hover-preview' && barRemotePopupState.ownerKey === ownerKey) {
          hoverState = 'VISIBLE';
        } else if (!barRemotePopupState.open || barRemotePopupState.kind !== 'hover-preview') {
          hoverState = 'HIDDEN';
          if (lastHoverOwnerKey === ownerKey) {
            lastHoverOwnerKey = '';
            lastHoverSignature = '';
          }
        }
      }).catch(() => {
        if (!barRemotePopupState.open) {
          hoverState = 'HIDDEN';
          if (lastHoverOwnerKey === ownerKey) {
            lastHoverOwnerKey = '';
            lastHoverSignature = '';
          }
        }
      });
      return;
    }

    hoverPreview.dataset.anchorKey = anchorKey || '';
    hoverThumbGen += 1;
    previewActivationGen += 1;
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
    ensurePopupGlass('hover');
    if (hoverDismissTimer) {
      clearTimeout(hoverDismissTimer);
      hoverDismissTimer = null;
    }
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
        hoverCardsRow.classList.toggle('has-scroll', !isCompactList && wins.length > 4);
        hoverCardsRow.onwheel = (we) => {
          if (hoverCardsRow.scrollWidth > hoverCardsRow.clientWidth + 2 && Math.abs(we.deltaY) > Math.abs(we.deltaX)) {
            we.preventDefault();
            hoverCardsRow.scrollLeft += we.deltaY;
          }
        };
        hoverCardsRow.onscroll = () => {
          if (dwmSyncRaf) cancelAnimationFrame(dwmSyncRaf);
          dwmSyncRaf = requestAnimationFrame(() => syncVisibleDwmThumbnails());
        };
        wins.forEach(w => {
          const isAct = currentFrontHwnd ? (String(w.hwnd) === String(currentFrontHwnd)) : Boolean(w.isActive);
          const card = document.createElement('div');
          card.className = `tb-hover-mini-card ${isAct ? 'is-active' : ''}`;
          card.setAttribute('role', 'button');
          card.setAttribute('tabindex', '0');
          card.setAttribute('aria-label', `${w.title || grp.proc || 'Window'}${w.isMin ? ' (Minimized)' : ''}`);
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

          card.addEventListener('pointerdown', (e) => {
            if (e.target?.closest?.('.tb-hover-actions')) return;
            e.stopPropagation();
            isActivatingPreview = true;
            if (hoverDismissTimer) {
              clearTimeout(hoverDismissTimer);
              hoverDismissTimer = null;
            }
          });
          card.addEventListener('mousedown', (e) => {
            if (e.target?.closest?.('.tb-hover-actions')) return;
            e.stopPropagation();
          });
          const releaseMiniCardGuard = () => {
            if (pendingPreviewActivations === 0) isActivatingPreview = false;
          };
          card.addEventListener('pointercancel', releaseMiniCardGuard);
          card.addEventListener('pointerleave', (e) => {
            if (e.buttons === 0) releaseMiniCardGuard();
          });
          card.addEventListener('click', (e) => {
            if (e.target?.closest?.('.tb-hover-actions')) return;
            e.stopPropagation();
            activatePreviewWindow(w.hwnd, card, hideHoverPreview);
          });
          card.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              activatePreviewWindow(w.hwnd, card, hideHoverPreview);
            } else if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              hideHoverPreview();
            } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
              e.preventDefault();
              e.stopPropagation();
              const allCards = Array.from(hoverCardsRow.querySelectorAll('.tb-hover-mini-card'));
              const idx = allCards.indexOf(card);
              if (idx >= 0 && allCards.length > 1) {
                const nextIdx = (idx + (e.key === 'ArrowRight' ? 1 : -1) + allCards.length) % allCards.length;
                allCards[nextIdx]?.focus?.();
                allCards[nextIdx]?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
              }
            }
          });
          const miniCloseBtn = card.querySelector('.tb-mini-close');
          miniCloseBtn?.addEventListener('pointerdown', (e) => e.stopPropagation());
          miniCloseBtn?.addEventListener('mousedown', (e) => e.stopPropagation());
          miniCloseBtn?.addEventListener('click', (e) => {
            e.stopPropagation();
            lastControlActionAt = Date.now();
            rawWindowsList = rawWindowsList.filter(x => x.hwnd !== w.hwnd);
            renderAppStrip(true);
            reconcileWindowControl(window.taskbar?.closeWindow?.(w.hwnd));
            hideHoverPreview();
          });
          hoverCardsRow.appendChild(card);
        });
      }
    }

    hoverPreview.classList.remove('hidden');
    hoverPreview.classList.add('is-open');
    hoverState = 'VISIBLE';
    openFlyoutCanvas(hoverPreview);
    const command = popupCommand;

    const finalizePreviewBoundsAndDwm = () => {
      if (command !== popupCommand || hoverPreview.classList.contains('hidden')) return;
      syncVisibleDwmThumbnails();
    };

    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        if (hoverPreview.classList.contains('hidden')) return;
        syncVisibleDwmThumbnails();
      });
    } else {
      finalizePreviewBoundsAndDwm();
    }
  }

  function hideHoverPreview() {
    hoverState = 'CLOSING';
    hoverThumbGen += 1;
    previewActivationGen += 1;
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
    ++dwmSyncGeneration;
    activeHoverGroup = null;
    lastHoverOwnerKey = '';
    lastHoverSignature = '';
    hoverState = 'HIDDEN';
    if (!IS_POPUP_ROLE) {
      if (barRemotePopupState.open && barRemotePopupState.kind === 'hover-preview') {
        closeRemotePopup({ silentConceal: false });
      }
      return;
    }
    window.taskbar?.clearDwmPreviews?.();
    clearRendererThumbCaches(false);
    if (hoverPreview) {
      hoverPreview.classList.remove('is-open');
      hoverPreview.classList.remove('is-closing');
      hoverPreview.classList.add('hidden');
      hoverPreview.style.removeProperty('--preview-width');
      hoverPreview.style.removeProperty('--preview-height');
    }
    notifyPopupClosedIfNeeded();
  }

  function scheduleHideHoverPreview() {
    if (isActivatingPreview) return;
    if (hoverDismissTimer) clearTimeout(hoverDismissTimer);
    if (!IS_POPUP_ROLE && (!barRemotePopupState.open || barRemotePopupState.kind !== 'hover-preview')) {
      hoverState = 'HIDDEN';
      return;
    }
    hoverState = 'CLOSING';
    hoverDismissTimer = setTimeout(() => {
      hoverDismissTimer = null;
      const stillHovered = IS_POPUP_ROLE
        ? isMouseOverPreview
        : (barRemotePopupHovered && barRemotePopupState.open && barRemotePopupState.kind === 'hover-preview') ||
          Boolean(pinnedAppsEl?.matches?.(':hover'));
      if (!stillHovered) {
        hideHoverPreview();
      } else {
        hoverState = 'INTERACTING';
      }
    }, 220);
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
      const targetWin = activeHoverGroup?.windows?.[0];
      if (targetWin?.hwnd) {
        activatePreviewWindow(targetWin.hwnd, hoverCard, hideHoverPreview);
      }
    });
  }

  if (hoverMinBtn) {
    hoverMinBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      lastControlActionAt = Date.now();
      const primaryWin = activeHoverGroup?.windows?.[0];
      if (primaryWin?.hwnd) {
        const liveWin = rawWindowsList.find(w => String(w.hwnd) === String(primaryWin.hwnd)) || primaryWin;
        reconcileWindowControl(liveWin.isMin
          ? window.taskbar?.restoreWindow?.(liveWin.hwnd)
          : window.taskbar?.minimizeWindow?.(liveWin.hwnd));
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
        const liveWin = rawWindowsList.find(w => String(w.hwnd) === String(primaryWin.hwnd)) || primaryWin;
        reconcileWindowControl(liveWin.isMax
          ? window.taskbar?.restoreWindow?.(liveWin.hwnd)
          : window.taskbar?.maximizeWindow?.(liveWin.hwnd));
      }
      hideHoverPreview();
    });
  }

  if (hoverCloseBtn) {
    hoverCloseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const primaryWin = activeHoverGroup?.windows?.[0];
      if (primaryWin?.hwnd) {
        reconcileWindowControl(window.taskbar?.closeWindow?.(primaryWin.hwnd));
      }
      hideHoverPreview();
    });
  }

  // 6. Multi-Window Acrylic Preview Flyout Controller
  function toggleWindowFlyout(anchorEl, grp) {
    if ((IS_POPUP_ROLE && !windowFlyout) || !grp) return;
    const ownerKey = String(grp.key || grp.proc || 'win-flyout');
    if (!IS_POPUP_ROLE) {
      if (barRemotePopupState.open && barRemotePopupState.kind === 'window-flyout' && barRemotePopupState.ownerKey === ownerKey) {
        hideWindowFlyout();
      } else {
        showWindowFlyout(anchorEl, grp);
      }
      return;
    }
    if (activeFlyoutGroup === grp && !windowFlyout.classList.contains('hidden')) {
      hideWindowFlyout();
      return;
    }
    showWindowFlyout(anchorEl, grp);
  }

  function showWindowFlyout(anchorEl, grp) {
    if ((IS_POPUP_ROLE && !windowFlyout) || !grp) return;
    const ownerKey = String(grp.key || grp.proc || 'win-flyout');
    const isMacPop = Boolean(document.body?.classList?.contains('mac-desktop-enabled'));
    const macPadX = isMacPop ? 24 : 0;
    const macPadY = isMacPop ? 28 : 0;
    const seenFlyoutHwnds = new Set();
    const uniqueWins = (Array.isArray(grp.windows) ? grp.windows : []).filter(w => {
      if (!w || !w.hwnd) return false;
      const k = String(w.hwnd);
      if (seenFlyoutHwnds.has(k)) return false;
      seenFlyoutHwnds.add(k);
      return true;
    });
    const displayCount = uniqueWins.length;
    if (!IS_POPUP_ROLE) {
      const rowCount = Math.max(1, displayCount);
      requestRemotePopup('window-flyout', anchorEl, {
        ownerKey,
        width: 276 + macPadX,
        height: Math.min(400, 62 + rowCount * 40 + macPadY),
        align: 'center',
        payload: { grp: { ...grp, windows: uniqueWins, count: displayCount } }
      });
      return;
    }
    closeOtherFlyouts(windowFlyout);
    ensurePopupGlass('winFlyout');
    activeFlyoutGroup = { ...grp, windows: uniqueWins, count: displayCount };

    if (flyoutTitle) flyoutTitle.textContent = grp.title || grp.proc || 'Application';
    if (flyoutCount) flyoutCount.textContent = `${displayCount} ${displayCount === 1 ? 'window' : 'windows'}`;
    if (flyoutAppIcon) flyoutAppIcon.innerHTML = renderIconHtml(grp.proc, null, grp.icon);

    if (flyoutList) {
      flyoutList.innerHTML = '';
      flyoutList.classList.remove('is-scrollable');
      uniqueWins.forEach(win => {
        const item = document.createElement('div');
        const isActiveWin = currentFrontHwnd ? (String(win.hwnd) === String(currentFrontHwnd)) : Boolean(win.isActive);
        const safeWinTitle = escHtml(win.title || grp.proc || 'Window');
        item.className = `tb-flyout-item ${isActiveWin ? 'is-active' : ''}`;
        item.dataset.hwnd = String(win.hwnd);
        item.innerHTML = `
          <div class="tb-flyout-item-title" title="${safeWinTitle}">${safeWinTitle}</div>
          <div class="tb-flyout-controls">
            <button class="tb-flyout-btn tb-flyout-min-btn" title="${win.isMin ? 'Restore window' : 'Minimize window'}">${win.isMin ? SVG_RESTORE : SVG_MIN}</button>
            <button class="tb-flyout-btn tb-flyout-max-btn" title="${win.isMax ? 'Restore window' : 'Maximize window'}">${win.isMax ? SVG_RESTORE : SVG_MAX}</button>
            <button class="tb-flyout-btn tb-flyout-close-btn" title="Close window">${SVG_CLOSE}</button>
          </div>
        `;

        item.addEventListener('pointerdown', (e) => {
          if (e.target?.closest?.('.tb-flyout-controls')) return;
          e.stopPropagation();
          isActivatingPreview = true;
          if (hoverDismissTimer) {
            clearTimeout(hoverDismissTimer);
            hoverDismissTimer = null;
          }
        });
        const releaseCancelledGuard = () => {
          if (pendingPreviewActivations === 0) isActivatingPreview = false;
        };
        item.addEventListener('pointercancel', releaseCancelledGuard);
        item.addEventListener('pointerleave', (e) => {
          if (e.buttons === 0) releaseCancelledGuard();
        });
        item.addEventListener('click', (e) => {
          if (e.target?.closest?.('.tb-flyout-controls')) return;
          e.stopPropagation();
          activatePreviewWindow(win.hwnd, item, hideWindowFlyout);
        });

        const minBtn = item.querySelector('.tb-flyout-min-btn');
        if (minBtn) {
          minBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
          minBtn.addEventListener('mousedown', (e) => e.stopPropagation());
          minBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const liveWin = rawWindowsList.find(w => String(w.hwnd) === String(win.hwnd)) || win;
            reconcileWindowControl(liveWin.isMin
              ? window.taskbar?.restoreWindow?.(liveWin.hwnd)
              : window.taskbar?.minimizeWindow?.(liveWin.hwnd));
            hideWindowFlyout();
          });
        }

        const maxBtn = item.querySelector('.tb-flyout-max-btn');
        if (maxBtn) {
          maxBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
          maxBtn.addEventListener('mousedown', (e) => e.stopPropagation());
          maxBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const liveWin = rawWindowsList.find(w => String(w.hwnd) === String(win.hwnd)) || win;
            reconcileWindowControl(liveWin.isMax
              ? window.taskbar?.restoreWindow?.(liveWin.hwnd)
              : window.taskbar?.maximizeWindow?.(liveWin.hwnd));
            hideWindowFlyout();
          });
        }

        const closeBtn = item.querySelector('.tb-flyout-close-btn');
        if (closeBtn) {
          closeBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
          closeBtn.addEventListener('mousedown', (e) => e.stopPropagation());
          closeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            reconcileWindowControl(window.taskbar?.closeWindow?.(win.hwnd));
            hideWindowFlyout();
          });
        }

        flyoutList.appendChild(item);
      });
    }

    positionFlyout(windowFlyout, anchorEl, { width: 276, align: 'center', gap: 4, margin: 10 });
    windowFlyout.classList.remove('hidden');
    openFlyoutCanvas(windowFlyout);
    schedulePopupResize(windowFlyout, 276, { reset: true });
  }

  function hideWindowFlyout() {
    if (windowFlyout) windowFlyout.classList.add('hidden');
    activeFlyoutGroup = null;
    if (!IS_POPUP_ROLE && barRemotePopupState.kind === 'window-flyout') {
      closeRemotePopup();
    } else if (IS_POPUP_ROLE) {
      notifyPopupClosedIfNeeded();
    }
  }

  // 7. Context Menu Controller
  function showContextMenu(x, y, item) {
    if (IS_POPUP_ROLE && !contextMenu) return;
    if (!IS_POPUP_ROLE) {
      const allHwnds = (item?.isRunning && Array.isArray(item.allHwnds)) ? item.allHwnds : [];
      const liveWins = allHwnds.map(h => rawWindowsList.find(w => String(w.hwnd) === String(h))).filter(Boolean);
      const anyMin = liveWins.length ? liveWins.some(w => w.isMin) : Boolean(item?.isMin);
      const anyMax = liveWins.length ? liveWins.some(w => w.isMax) : Boolean(item?.isMax);
      const anyNotMin = liveWins.length ? liveWins.some(w => !w.isMin) : !Boolean(item?.isMin);
      const anyNotMax = liveWins.length ? liveWins.some(w => !w.isMax) : !Boolean(item?.isMax);
      const actStr = String(item?.action || '');
      const hasFileLoc = Boolean(actStr && (actStr.includes('\\') || actStr.includes('/') || actStr.endsWith('.exe')));
      const winListH = allHwnds.length > 0 ? Math.min(180, allHwnds.length * 30 + 6) : 0;
      const actionRows = 3 /* New, Pin, Nicer icon */
        + (item?.action ? 1 : 0) /* Admin */
        + (hasFileLoc ? 1 : 0) /* Open file location */
        + (item?.isRunning ? ((anyMin || anyMax ? 1 : 0) + (anyNotMin ? 1 : 0) + (anyNotMax ? 1 : 0) + 1) : 1);
      const estHeight = Math.min(540, 14 /* pad+border */ + 28 /* header */ + winListH + actionRows * 30 + 18 /* dividers */);
      requestRemotePopup('context-menu', { x }, {
        ownerKey: 'context-menu',
        width: 228,
        height: estHeight,
        align: 'center',
        focusable: true,
        payload: { item }
      });
      return;
    }
    closeOtherFlyouts(contextMenu);
    ensurePopupGlass('ctx');
    currentContextItem = item;

    if (ctxTitle) {
      ctxTitle.textContent = item.title || 'Application';
      ctxTitle.title = item.title || 'Application';
    }

    const hwList = (item.isRunning && Array.isArray(item.allHwnds)) ? item.allHwnds : [];
    const liveWins = hwList.map(h => ({ hwnd: h, win: rawWindowsList.find(x => String(x.hwnd) === String(h)) }));
    const anyMin = liveWins.length ? liveWins.some(x => x.win ? x.win.isMin : Boolean(item.isMin)) : Boolean(item.isMin);
    const anyMax = liveWins.length ? liveWins.some(x => x.win ? x.win.isMax : Boolean(item.isMax)) : Boolean(item.isMax);
    const anyNotMin = liveWins.length ? liveWins.some(x => x.win ? !x.win.isMin : !Boolean(item.isMin)) : !Boolean(item.isMin);
    const anyNotMax = liveWins.length ? liveWins.some(x => x.win ? !x.win.isMax : !Boolean(item.isMax)) : !Boolean(item.isMax);

    if (ctxWinList) {
      ctxWinList.innerHTML = '';
      if (hwList.length > 0) {
        ctxWinList.classList.remove('hidden');
        liveWins.forEach(({ hwnd: h, win: wObj }) => {
          const isAct = currentFrontHwnd ? String(h) === String(currentFrontHwnd) : Boolean(wObj?.isActive);
          const row = document.createElement('button');
          row.type = 'button';
          row.className = `tb-ctx-winitem ${isAct ? 'is-active' : ''}`;
          row.dataset.hwnd = String(h);
          const wTitle = wObj?.title || item.title || 'Window';
          row.title = wTitle;
          row.innerHTML = `<span class="tb-ctx-windot"></span><span class="tb-ctx-wintitle">${escHtml(wTitle)}${wObj?.isHung ? ' (Not Responding)' : ''}${wObj?.isMin ? ' · Minimized' : ''}</span>`;
          row.addEventListener('click', (e) => {
            e.stopPropagation();
            activatePreviewWindow(h, row, hideContextMenu);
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
            jBtn.type = 'button';
            jBtn.className = 'tb-ctx-jump-item';
            jBtn.title = ji.path || ji.name;
            jBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg><span class="tb-ctx-jump-name">${escHtml(ji.name || ji.path)}</span>`;
            jBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              if (ji.path) window.taskbar?.launchApp?.(ji.path);
              hideContextMenu();
            });
            ctxJumpListItems.appendChild(jBtn);
          });
          ctxJumpListSection.classList.remove('hidden');
          schedulePopupResize(contextMenu, 228, { reset: true });
        }).catch((err) => { console.warn('[Taskbar UI] getJumpList failed:', err?.message || err); });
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

    const isMulti = hwList.length > 1 || item.count > 1;
    if (ctxRestore) {
      ctxRestore.style.display = (item.isRunning && (anyMin || anyMax)) ? 'flex' : 'none';
      const span = ctxRestore.querySelector('span');
      if (span) span.textContent = isMulti ? 'Restore all windows' : 'Restore';
    }
    if (ctxMinimize) {
      ctxMinimize.style.display = (item.isRunning && anyNotMin) ? 'flex' : 'none';
      const span = ctxMinimize.querySelector('span');
      if (span) span.textContent = isMulti ? 'Minimize all windows' : 'Minimize';
    }
    if (ctxMaximize) {
      ctxMaximize.style.display = (item.isRunning && anyNotMax) ? 'flex' : 'none';
      const span = ctxMaximize.querySelector('span');
      if (span) span.textContent = isMulti ? 'Maximize all windows' : 'Maximize';
    }
    if (ctxClose) {
      ctxClose.style.display = item.isRunning ? 'flex' : 'none';
      const closeDivider = ctxClose.previousElementSibling;
      if (closeDivider?.classList?.contains('tb-ctx-divider')) {
        closeDivider.style.display = item.isRunning ? '' : 'none';
      }
    }
    if (ctxCloseText) {
      const winCount = Math.max(hwList.length, Number(item.count) || 0);
      ctxCloseText.textContent = winCount > 1 ? `Close all ${winCount} windows` : 'Close window';
    }

    positionFlyout(contextMenu, { x }, { width: 228, align: 'center', gap: 4, margin: 10 });
    contextMenu.classList.remove('hidden');
    openFlyoutCanvas(contextMenu);
    schedulePopupResize(contextMenu, 228, { reset: true });
    const firstBtn = Array.from(contextMenu.querySelectorAll('button')).find(b => b.offsetParent !== null && !b.disabled);
    firstBtn?.focus?.({ preventScroll: true });
  }

  if (contextMenu) {
    contextMenu.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        hideContextMenu();
        return;
      }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
      const items = Array.from(contextMenu.querySelectorAll('button')).filter(b => b.offsetParent !== null && !b.disabled);
      if (!items.length) return;
      e.preventDefault();
      const idx = items.indexOf(document.activeElement);
      let nextIdx = 0;
      if (e.key === 'End') nextIdx = items.length - 1;
      else if (e.key === 'ArrowUp') nextIdx = idx <= 0 ? items.length - 1 : idx - 1;
      else if (e.key === 'ArrowDown') nextIdx = idx < 0 || idx >= items.length - 1 ? 0 : idx + 1;
      items[nextIdx]?.focus?.({ preventScroll: true });
    });
  }

  function hideContextMenu() {
    previewActivationGen += 1;
    if (contextMenu) contextMenu.classList.add('hidden');
    currentContextItem = null;
    if (!IS_POPUP_ROLE && barRemotePopupState.kind === 'context-menu') {
      closeRemotePopup();
    } else if (IS_POPUP_ROLE) {
      notifyPopupClosedIfNeeded();
    }
  }

  // 7b. System Tray Overflow Flyout Controller (Windows 11 Authentic Overflow Grid)
  function hideTrayContextMenu() {
    if (trayContextMenu) trayContextMenu.classList.add('hidden');
    currentTrayContextItem = null;
    if (!IS_POPUP_ROLE && barRemotePopupState.kind === 'tray-context-menu') {
      closeRemotePopup();
    } else if (IS_POPUP_ROLE) {
      notifyPopupClosedIfNeeded();
    }
  }

  function showTrayContextMenu(x, y, trayItem) {
    if ((IS_POPUP_ROLE && !trayContextMenu) || !trayItem) return;
    if (!IS_POPUP_ROLE) {
      requestRemotePopup('tray-context-menu', { x }, {
        ownerKey: 'tray-context-menu',
        width: 190,
        height: 150,
        align: 'center',
        payload: { trayItem }
      });
      return;
    }
    closeOtherFlyouts(trayContextMenu);
    ensurePopupGlass('trayCtx');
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
    positionFlyout(trayContextMenu, { x }, { width: 196, align: 'center', gap: 4, margin: 10 });
    trayContextMenu.classList.remove('hidden');
    popupResizeCount = 0;
    lastPopupFitSig = '';
    openFlyoutCanvas(trayContextMenu);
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
      reconcileWindowControl(window.taskbar?.focusWindow?.(openWin.hwnd));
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
    // Surface up to N most useful tray apps inline (promoted first, then valid PNG/image items)
    const ranked = [...rawTrayList].sort((a, b) => {
      const aScore = (a.isPromoted ? 2 : 0) + (isValidRenderedIconUrl(a.icon) ? 1 : 0);
      const bScore = (b.isPromoted ? 2 : 0) + (isValidRenderedIconUrl(b.icon) ? 1 : 0);
      return bScore - aScore;
    }).slice(0, limit);

    ranked.forEach(trayItem => {
      const btn = document.createElement('button');
      btn.className = 'tb-promoted-tray-btn';
      const displayLabel = (trayItem.title || trayItem.name || 'Tray App').trim();
      btn.title = displayLabel;
      const hasRealIcon = isValidRenderedIconUrl(trayItem.icon);
      btn.innerHTML = hasRealIcon
        ? `<img src="${escHtml(trayItem.icon)}" alt="${escHtml(displayLabel)}">`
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
        Promise.resolve(window.taskbar?.quitTrayApp?.(pName)).then((res) => {
          if (res?.ok) {
            rawTrayList = rawTrayList.filter(x => (x.name || '').toLowerCase() !== pName.toLowerCase());
            if (!IS_POPUP_ROLE) renderPromotedTrayApps();
          }
        }).catch(() => {});
      }
    });
  }

  const trayHoverName = document.getElementById('tbTrayHoverName');
  const trayRefreshBtn = document.getElementById('tbTrayRefreshBtn');
  const TRAY_DEFAULT_HINT = 'Click to open · Right-click for options';

  if (trayRefreshBtn) {
    trayRefreshBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (trayRefreshBtn.classList.contains('is-spinning')) return;
      if (window.taskbar?.getTrayApps) {
        trayRefreshBtn.classList.add('is-spinning');
        Promise.resolve(window.taskbar.getTrayApps(true)).then(list => {
          if (Array.isArray(list)) {
            rawTrayList = list;
            renderTrayFlyout();
            if (IS_POPUP_ROLE && systemTrayFlyout && !systemTrayFlyout.classList.contains('hidden')) {
              const trayW = rawTrayList.length > 12 ? 272 : 256;
              schedulePopupResize(systemTrayFlyout, trayW);
            }
          }
        }).catch((err) => {
          console.warn('[Taskbar UI] refresh tray apps failed:', err?.message || err);
        }).finally(() => {
          trayRefreshBtn.classList.remove('is-spinning');
        });
      }
    });
  }

  function renderTrayFlyout() {
    if (!trayAppsGrid) return;
    trayAppsGrid.innerHTML = '';
    const useFiveCols = rawTrayList.length > 12;
    trayAppsGrid.classList.toggle('is-5col', useFiveCols);
    if (systemTrayFlyout) systemTrayFlyout.classList.toggle('is-5col', useFiveCols);
    if (trayFlyoutCount) trayFlyoutCount.textContent = rawTrayList.length;
    if (trayHoverName) trayHoverName.textContent = TRAY_DEFAULT_HINT;

    if (!rawTrayList.length) {
      trayAppsGrid.innerHTML = '<div class="tb-tray-app-empty">No hidden tray apps active</div>';
      return;
    }

    rawTrayList.forEach(trayItem => {
      const itemBtn = document.createElement('button');
      itemBtn.type = 'button';
      itemBtn.className = 'tb-tray-app-item';
      const displayLabel = (trayItem.title || trayItem.name || 'App').trim();
      itemBtn.setAttribute('aria-label', displayLabel);

      const hasRealIcon = isValidRenderedIconUrl(trayItem.icon);
      const iconHtml = hasRealIcon
        ? `<img src="${escHtml(trayItem.icon)}" alt="${escHtml(displayLabel)}">`
        : `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="3"/></svg>`;
      itemBtn.innerHTML = iconHtml;

      itemBtn.addEventListener('mouseenter', () => {
        if (trayHoverName) trayHoverName.textContent = displayLabel;
      });
      itemBtn.addEventListener('mouseleave', () => {
        if (trayHoverName) trayHoverName.textContent = TRAY_DEFAULT_HINT;
      });
      itemBtn.addEventListener('focus', () => {
        if (trayHoverName) trayHoverName.textContent = displayLabel;
      });
      itemBtn.addEventListener('blur', () => {
        if (trayHoverName) trayHoverName.textContent = TRAY_DEFAULT_HINT;
      });

      itemBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        hideSystemTrayFlyout();
        triggerTrayItemAction(trayItem);
      });

      itemBtn.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        hideSystemTrayFlyout();
        triggerTrayItemAction(trayItem);
      });

      itemBtn.addEventListener('contextmenu', (e) => {
        e.stopPropagation();
        e.preventDefault();
        if (IS_POPUP_ROLE) {
          window.taskbar?.openPopup?.({
            kind: 'tray-context-menu',
            ownerKey: 'tray-context-menu',
            anchorScreenX: e.screenX || (popupCommand?.anchorScreenX ?? (window.screenX + window.innerWidth / 2)),
            width: 210,
            height: 156,
            align: 'center',
            gapY: 4,
            payload: { trayItem }
          });
          return;
        }
        suppressRemoteCloseDepth += 1;
        try {
          hideSystemTrayFlyout();
          showTrayContextMenu(e.clientX, e.clientY, trayItem);
        } finally {
          suppressRemoteCloseDepth = Math.max(0, suppressRemoteCloseDepth - 1);
        }
      });

      trayAppsGrid.appendChild(itemBtn);
    });
  }

  function toggleSystemTrayFlyout(anchorEl) {
    if (IS_POPUP_ROLE && !systemTrayFlyout) return;
    if (!IS_POPUP_ROLE) {
      if (barRemotePopupState.open && barRemotePopupState.kind === 'system-tray') {
        hideSystemTrayFlyout();
      } else {
        showSystemTrayFlyout(anchorEl);
      }
      return;
    }
    if (systemTrayFlyout.classList.contains('hidden')) {
      showSystemTrayFlyout(anchorEl);
    } else {
      hideSystemTrayFlyout();
    }
  }

  function showSystemTrayFlyout(anchorEl) {
    if (IS_POPUP_ROLE && !systemTrayFlyout) return;
    const target = anchorEl || btnChevron;
    if (!IS_POPUP_ROLE) {
      hideQuickTooltip({ skipRemoteClose: true });
      if (window.taskbar?.getTrayApps) {
        Promise.resolve(window.taskbar.getTrayApps()).then((apps) => {
          if (Array.isArray(apps)) rawTrayList = apps;
        }).catch(() => {});
      }
      const useFive = rawTrayList.length > 12;
      const trayCols = useFive ? 5 : 4;
      const trayW = useFive ? 272 : 256;
      const trayRows = Math.min(4, Math.ceil(Math.max(1, rawTrayList.length) / trayCols));
      requestRemotePopup('system-tray', target, {
        ownerKey: 'system-tray',
        width: trayW,
        height: Math.min(340, 86 + trayRows * 48),
        align: 'center',
        gapY: 4
      });
      return;
    }
    const trayW = rawTrayList.length > 12 ? 272 : 256;
    systemTrayFlyout.classList.remove('hidden');
    closeOtherFlyouts(systemTrayFlyout);
    ensurePopupGlass('tray');
    renderTrayFlyout();
    positionFlyout(systemTrayFlyout, target, { width: trayW, align: 'center', gap: 4, margin: 10 });
    openFlyoutCanvas(systemTrayFlyout);
    if (window.taskbar?.getTrayApps) {
      window.taskbar.getTrayApps(true).then((list) => {
        if (!Array.isArray(list) || !systemTrayFlyout || systemTrayFlyout.classList.contains('hidden')) return;
        const prevSig = JSON.stringify(rawTrayList.map(x => `${x.name}:${x.title}:${Boolean(x.icon)}`));
        const nextSig = JSON.stringify(list.map(x => `${x.name}:${x.title}:${Boolean(x.icon)}`));
        if (nextSig !== prevSig || rawTrayList.length === 0) {
          rawTrayList = list;
          renderTrayFlyout();
          popupResizeCount = 0;
          lastPopupFitSig = '';
          schedulePopupResize(systemTrayFlyout, rawTrayList.length > 12 ? 272 : 256);
        }
      }).catch(() => {});
    }
  }

  function hideSystemTrayFlyout() {
    if (systemTrayFlyout) systemTrayFlyout.classList.add('hidden');
    if (!IS_POPUP_ROLE && barRemotePopupState.kind === 'system-tray') {
      closeRemotePopup();
    } else if (IS_POPUP_ROLE) {
      notifyPopupClosedIfNeeded();
    }
  }

  function showTrashContextMenu(x, y) {
    if (IS_POPUP_ROLE && !trashContextMenu) return;
    if (!IS_POPUP_ROLE) {
      requestRemotePopup('trash-context-menu', { x }, {
        ownerKey: 'trash-context-menu',
        width: 196,
        height: 128,
        align: 'center'
      });
      return;
    }
    closeOtherFlyouts(trashContextMenu);
    ensurePopupGlass('trashCtx');
    if (trashCtxTitle) {
      trashCtxTitle.textContent = lastTrashState.itemCount > 0 ? `Recycle Bin (${lastTrashState.itemCount})` : 'Recycle Bin (Empty)';
    }
    if (trashCtxEmpty) {
      trashCtxEmpty.disabled = lastTrashState.empty && lastTrashState.itemCount <= 0;
      trashCtxEmpty.style.opacity = trashCtxEmpty.disabled ? '0.45' : '1';
    }
    positionFlyout(trashContextMenu, { x }, { width: 190, align: 'center', gap: 4, margin: 10 });
    trashContextMenu.classList.remove('hidden');
    openFlyoutCanvas(trashContextMenu);
  }

  function hideTrashContextMenu() {
    if (trashContextMenu) trashContextMenu.classList.add('hidden');
    if (!IS_POPUP_ROLE && barRemotePopupState.kind === 'trash-context-menu') {
      closeRemotePopup();
    } else if (IS_POPUP_ROLE) {
      notifyPopupClosedIfNeeded();
    }
  }

  if (btnTrash) {
    btnTrash.addEventListener('click', (e) => {
      e.stopPropagation();
      hideContextMenu();
      hideHoverPreview();
      window.taskbar?.launchApp?.('shell:RecycleBinFolder');
      setTimeout(() => syncRecycleBinState(true), 1200);
    });
    btnTrash.addEventListener('contextmenu', (e) => {
      e.stopPropagation();
      e.preventDefault();
      showTrashContextMenu(e.clientX, e.clientY);
    });
  }
  if (trashCtxOpen) {
    trashCtxOpen.addEventListener('click', (e) => {
      e.stopPropagation();
      hideTrashContextMenu();
      window.taskbar?.launchApp?.('shell:RecycleBinFolder');
    });
  }
  if (trashCtxEmpty) {
    trashCtxEmpty.addEventListener('click', (e) => {
      e.stopPropagation();
      hideTrashContextMenu();
      window.taskbar?.emptyRecycleBin?.().then((res) => {
        if (res?.data) updateTrashUi(res.data);
      }).catch(() => {});
    });
  }

  // The Tahoe labels are genuine menus, not shortcut buttons.  Keeping this
  // menu intentionally small makes every command explicit and backed by an
  // existing Windows action instead of pretending to expose macOS commands.
  const MAC_MENU_ORDER = ['app', 'file', 'edit', 'view', 'window', 'help'];
  const FRONT_APP_LABEL_MAP = Object.freeze({
    explorer: 'File Explorer',
    msedge: 'Microsoft Edge',
    chrome: 'Google Chrome',
    firefox: 'Firefox',
    code: 'Visual Studio Code',
    notepad: 'Notepad',
    windowsterminal: 'Terminal',
    wt: 'Terminal',
    powershell: 'PowerShell',
    pwsh: 'PowerShell',
    spotify: 'Spotify',
    discord: 'Discord',
    slack: 'Slack',
    winword: 'Word',
    excel: 'Excel',
    powerpnt: 'PowerPoint',
    outlook: 'Outlook'
  });

  function formatAppDisplayName(procName, winTitle = '') {
    const raw = String(procName || '').replace(/\.exe$/i, '').trim();
    const low = raw.toLowerCase();
    if (!low) {
      const t = String(winTitle || '').trim();
      return t ? t.slice(0, 28) : 'Desktop';
    }
    if (FRONT_APP_LABEL_MAP[low]) return FRONT_APP_LABEL_MAP[low];
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }

  function buildDynamicMacMenuModel(menuId, payload = {}, inspected = null) {
    const activeHwnd = String(inspected?.hwnd || payload?.activeTargetHwnd || pickExternalTargetHwnd(rawWindowsList, false) || '');
    const restoreHwnd = String(payload?.restoreTargetHwnd || pickExternalTargetHwnd(rawWindowsList, true) || '');
    const wins = Array.isArray(rawWindowsList) ? rawWindowsList : [];
    const targetWin = activeHwnd ? wins.find(w => String(w.hwnd) === activeHwnd) : null;
    const caps = inspected?.capabilities || {};
    const hasTarget = Boolean(activeHwnd && (inspected ? inspected.hasTarget !== false : true));
    const isMin = typeof caps.isMinimized === 'boolean' ? caps.isMinimized : Boolean(targetWin?.isMin);
    const isMax = typeof caps.isMaximized === 'boolean' ? caps.isMaximized : Boolean(targetWin?.isMax);
    const canMin = typeof caps.canMinimize === 'boolean' ? caps.canMinimize : hasTarget;
    const canMax = typeof caps.canMaximize === 'boolean' ? caps.canMaximize : hasTarget;
    const canClose = typeof caps.canClose === 'boolean' ? caps.canClose : hasTarget;
    const canKeys = typeof caps.canReceiveShortcuts === 'boolean'
      ? caps.canReceiveShortcuts
      : Boolean(hasTarget && !isMin);
    const procName = String(inspected?.processName || targetWin?.proc || '');
    const appTitle = formatAppDisplayName(procName, inspected?.title || targetWin?.title || '');
    const nativeMenu = inspected?.nativeMenus?.[menuId];

    const keyItem = (label, shortcut, vks, enabled = canKeys) => ({
      label,
      shortcut,
      action: 'target-keys',
      targetHwnd: activeHwnd,
      vks,
      disabled: !enabled
    });

    if (Array.isArray(nativeMenu) && nativeMenu.length > 0 && ['file', 'edit', 'view', 'help'].includes(menuId)) {
      const items = nativeMenu.map((ni) => ni.separator
        ? { separator: true }
        : {
          label: ni.label,
          shortcut: ni.shortcut || '',
          action: 'native-cmd',
          targetHwnd: activeHwnd,
          cmdId: ni.cmdId,
          disabled: Boolean(ni.disabled || !hasTarget),
          checked: Boolean(ni.checked)
        });
      if (menuId === 'edit') {
        items.push({ separator: true });
        items.push({ label: 'Clipboard History', shortcut: 'Win+V', action: 'clipboard' });
        items.push({ label: 'Emoji & Symbols', shortcut: 'Win+.', action: 'emoji' });
      } else if (menuId === 'view') {
        items.push({ separator: true });
        items.push({ label: 'Appearance & Glass…', action: 'appearance' });
        items.push({ label: 'Control Center', action: 'control-center' });
      } else if (menuId === 'help') {
        items.push({ separator: true });
        items.push({ label: 'MeNotch Settings…', action: 'settings' });
      }
      return { title: menuId.charAt(0).toUpperCase() + menuId.slice(1), items };
    }

    switch (menuId) {
      case 'app':
        return {
          title: 'MeNotch',
          items: [
            { label: 'About & Settings…', action: 'settings' },
            { label: 'Appearance & Glass…', action: 'appearance' },
            { label: 'Open MeNotch Notch', action: 'notch-open' },
            { separator: true },
            { label: hasTarget ? `Hide ${appTitle}` : 'Hide Active Window', action: 'win-min', disabled: !(hasTarget && canMin && !isMin) },
            { label: hasTarget ? `Close ${appTitle}` : 'Close Active Window', shortcut: 'Alt+F4', action: 'win-close', disabled: !(hasTarget && canClose) },
            { separator: true },
            { label: 'Task Manager', shortcut: 'Ctrl+Shift+Esc', action: 'taskmgr' },
            { label: 'Show Desktop', shortcut: 'Win+D', action: 'desktop' }
          ]
        };
      case 'file':
        return {
          title: 'File',
          items: [
            keyItem('New Window', 'Ctrl+N', [0x11, 0x4E]),
            keyItem('New Tab', 'Ctrl+T', [0x11, 0x54]),
            keyItem('Open…', 'Ctrl+O', [0x11, 0x4F]),
            keyItem('Save', 'Ctrl+S', [0x11, 0x53]),
            keyItem('Print…', 'Ctrl+P', [0x11, 0x50]),
            { separator: true },
            keyItem('Close Tab', 'Ctrl+W', [0x11, 0x57]),
            { label: 'Close Window', shortcut: 'Alt+F4', action: 'win-close', disabled: !(hasTarget && canClose) },
            { separator: true },
            { label: 'New Explorer Window', shortcut: 'Win+E', action: 'explorer' },
            { label: 'Run Command…', shortcut: 'Win+R', action: 'run' }
          ]
        };
      case 'edit':
        return {
          title: 'Edit',
          items: [
            keyItem('Undo', 'Ctrl+Z', [0x11, 0x5A]),
            keyItem('Redo', 'Ctrl+Y', [0x11, 0x59]),
            { separator: true },
            keyItem('Cut', 'Ctrl+X', [0x11, 0x58]),
            keyItem('Copy', 'Ctrl+C', [0x11, 0x43]),
            keyItem('Paste', 'Ctrl+V', [0x11, 0x56]),
            keyItem('Select All', 'Ctrl+A', [0x11, 0x41]),
            { separator: true },
            keyItem('Find…', 'Ctrl+F', [0x11, 0x46]),
            { separator: true },
            { label: 'Clipboard History', shortcut: 'Win+V', action: 'clipboard' },
            { label: 'Emoji & Symbols', shortcut: 'Win+.', action: 'emoji' }
          ]
        };
      case 'view':
        return {
          title: 'View',
          items: [
            keyItem('Toggle Full Screen', 'F11', [0x7A]),
            keyItem('Zoom In', 'Ctrl++', [0x11, 0xBB]),
            keyItem('Zoom Out', 'Ctrl+-', [0x11, 0xBD]),
            keyItem('Actual Size', 'Ctrl+0', [0x11, 0x30]),
            keyItem('Reload / Refresh', 'F5', [0x74]),
            { separator: true },
            { label: 'Appearance & Glass…', action: 'appearance' },
            { label: 'Control Center', action: 'control-center' },
            { label: 'Notification Center', action: 'notif-center' },
            { label: 'Show Desktop', shortcut: 'Win+D', action: 'desktop' }
          ]
        };
      case 'window': {
        const items = [
          { label: 'Minimize', action: 'win-min', disabled: !(hasTarget && canMin && !isMin) },
          { label: isMax ? 'Restore' : 'Zoom / Maximize', action: isMax ? 'win-restore' : 'win-max', disabled: isMax ? !restoreHwnd : !(hasTarget && canMax) },
          { separator: true },
          keyItem('Tile Left', 'Win+←', [0x5B, 0x25], Boolean(hasTarget && !isMin)),
          keyItem('Tile Right', 'Win+→', [0x5B, 0x27], Boolean(hasTarget && !isMin)),
          keyItem('Move to Next Monitor', 'Win+Shift+→', [0x5B, 0x10, 0x27], Boolean(hasTarget && !isMin)),
          { separator: true },
          { label: 'Close Window', shortcut: 'Alt+F4', action: 'win-close', disabled: !(hasTarget && canClose) },
          { separator: true },
          { label: 'Task View', shortcut: 'Win+Tab', action: 'task-view' },
          { label: 'Show Desktop', shortcut: 'Win+D', action: 'desktop' }
        ];
        if (procName) {
          const sameAppWins = wins.filter(w =>
            w && w.hwnd && isExternalCandidateWindow(w, true) &&
            String(w.proc || '').toLowerCase() === procName.toLowerCase()
          ).slice(0, 6);
          if (sameAppWins.length > 0) {
            items.push({ separator: true });
            for (const w of sameAppWins) {
              const isCur = String(w.hwnd) === activeHwnd;
              const label = String(w.title || appTitle).slice(0, 34);
              items.push({
                label,
                action: 'focus-hwnd',
                targetHwnd: String(w.hwnd),
                checked: isCur
              });
            }
          }
        }
        return { title: 'Window', items };
      }
      case 'help':
        return {
          title: 'Help',
          items: [
            keyItem(`${hasTarget ? appTitle : 'Active App'} Help`, 'F1', [0x70]),
            { separator: true },
            { label: 'Spotlight Search', shortcut: 'Win+S', action: 'search' },
            { label: 'Open MeNotch Notch', action: 'notch-open' },
            { label: 'MeNotch Settings…', action: 'settings' },
            { separator: true },
            { label: 'Wi-Fi Settings…', action: 'wifi-settings' },
            { label: 'Bluetooth Settings…', action: 'bt-settings' },
            { label: 'Sound Settings…', action: 'sound-settings' }
          ]
        };
      case 'bar-overflow':
      default:
        return {
          title: 'Menu Bar Controls',
          items: [
            { label: 'Search Windows', shortcut: 'Win+S', action: 'search' },
            { label: 'Task View', shortcut: 'Win+Tab', action: 'task-view' },
            { separator: true },
            { label: 'Wi-Fi Settings…', action: 'wifi-settings' },
            { label: 'Bluetooth Devices…', action: 'bt-settings' },
            { label: 'Sound Settings…', action: 'sound-settings' },
            { label: 'Power & Battery…', action: 'power-settings' },
            { separator: true },
            { label: 'Toggle Desktop Widgets', action: 'toggle-widgets' },
            { label: 'Show Desktop', shortcut: 'Win+D', action: 'desktop' },
            { label: 'MeNotch Settings…', action: 'settings' }
          ]
        };
    }
  }

  function hideMacMenu({ keepPopup = false } = {}) {
    if (macMenu) macMenu.classList.add('hidden');
    if (keepPopup) return;
    if (!IS_POPUP_ROLE && barRemotePopupState.kind === 'mac-menu') {
      closeRemotePopup();
    } else if (IS_POPUP_ROLE) {
      notifyPopupClosedIfNeeded();
    }
  }

  function isExternalCandidateWindow(w, allowMinimized = false) {
    if (!w || !w.hwnd || w.onCurrentDesktop === false) return false;
    if (!allowMinimized && w.isMin) return false;
    const proc = String(w.proc || w.processName || '').toLowerCase();
    return proc !== 'menotch' && proc !== 'electron' && !/^menotch/i.test(String(w.title || ''));
  }

  function pickExternalTargetHwnd(wins = [], allowMinimized = false) {
    if (!Array.isArray(wins) || wins.length === 0) return '';
    const valid = wins.filter((w) => isExternalCandidateWindow(w, allowMinimized));
    if (valid.length === 0) return '';
    if (allowMinimized) {
      const minWin = valid.find(w => w.isMin);
      if (minWin) return String(minWin.hwnd);
      const maxWin = valid.find(w => w.isMax && w.isActive) || valid.find(w => w.isMax);
      if (maxWin) return String(maxWin.hwnd);
    }
    const frontMatch = currentFrontHwnd
      ? valid.find(w => String(w.hwnd) === String(currentFrontHwnd) && (!w.isMin || allowMinimized))
      : null;
    const chosen = frontMatch || valid.find(w => w.isActive) || valid[0];
    return chosen?.hwnd ? String(chosen.hwnd) : '';
  }

  async function resolveTargetWindowForMenu(allowMinimized = false) {
    let wins = Array.isArray(rawWindowsList) ? rawWindowsList : [];
    if (!wins.length && window.taskbar?.getWindows) {
      try {
        const fetched = await window.taskbar.getWindows();
        if (Array.isArray(fetched)) wins = fetched;
      } catch { }
    }
    const hwnd = pickExternalTargetHwnd(wins, allowMinimized);
    return hwnd ? (wins.find(w => String(w.hwnd) === hwnd) || { hwnd }) : null;
  }

  function runMacMenuAction(actionOrItem) {
    const itemObj = (actionOrItem && typeof actionOrItem === 'object') ? actionOrItem : { action: String(actionOrItem || '') };
    const action = itemObj.action;
    if (IS_POPUP_ROLE && (action === 'appearance' ||
        action === 'control-center' ||
        action === 'notif-center' ||
        (action === 'search' && activeSettings?.searchMode !== 'native'))) {
      const anchorX = popupCommand?.anchorScreenX ?? (window.screenX + window.innerWidth / 2);
      if (action === 'control-center') {
        window.taskbar?.openPopup?.({
          kind: 'quick-settings', ownerKey: 'quick-settings',
          anchorScreenX: window.screen.availLeft + window.screen.availWidth - 20,
          width: 392, height: 472, align: 'right', gapY: 4,
          payload: { subView: 'main' }
        });
        return;
      }
      if (action === 'notif-center') {
        window.taskbar?.openPopup?.({
          kind: 'notif-calendar', ownerKey: 'notif-calendar',
          anchorScreenX: window.screen.availLeft + window.screen.availWidth - 16,
          width: 376, height: 460, align: 'right', gapY: 4
        });
        return;
      }
      const search = action === 'search';
      const kind = search ? 'search' : 'style-picker';
      window.taskbar?.openPopup?.({
        kind, ownerKey: kind, anchorScreenX: anchorX,
        width: search ? 456 : 332, height: search ? 516 : 520,
        align: 'center', focusable: search, asModal: search
      });
      return;
    }
    if (action === 'appearance') {
      if (macMenu) macMenu.classList.add('hidden');
      showStylePicker(0, 0);
      return;
    }
    const preCapturedActive = itemObj.targetHwnd || popupCommand?.payload?.activeTargetHwnd || '';
    const preCapturedRestore = popupCommand?.payload?.restoreTargetHwnd || '';
    hideMacMenu();
    if (action === 'native-cmd' && itemObj.targetHwnd && itemObj.cmdId) {
      window.taskbar?.invokeFrontMenuCmd?.(itemObj.targetHwnd, itemObj.cmdId);
      return;
    }
    if (action === 'target-keys' && itemObj.targetHwnd && Array.isArray(itemObj.vks)) {
      window.taskbar?.sendTargetKeys?.(itemObj.targetHwnd, itemObj.vks);
      return;
    }
    if (action === 'focus-hwnd' && itemObj.targetHwnd) {
      reconcileWindowControl(window.taskbar?.focusWindow?.(itemObj.targetHwnd));
      return;
    }
    switch (action) {
      case 'notch-open':
        window.taskbar?.openNotch?.({ explicit: true, fromHover: false });
        break;
      case 'settings':
        window.taskbar?.openSettings?.();
        break;
      case 'desktop':
        window.taskbar?.toggleShowDesktop?.();
        break;
      case 'explorer':
        window.taskbar?.launchApp?.('explorer.exe');
        break;
      case 'taskmgr':
        window.taskbar?.runSystemAction?.('taskmgr');
        break;
      case 'run':
        window.taskbar?.runSystemAction?.('run');
        break;
      case 'search':
        if (activeSettings?.searchMode === 'native') {
          window.taskbar?.triggerSearch?.();
        } else {
          toggleSearchFlyout(btnMacSearch || tahoeMenu || macActivityBay);
        }
        break;
      case 'clipboard':
        window.taskbar?.triggerClipboard?.();
        break;
      case 'emoji':
        window.taskbar?.triggerEmoji?.();
        break;
      case 'task-view':
        window.taskbar?.triggerTaskView?.();
        break;
      case 'win-min':
      case 'win-max':
      case 'win-restore':
      case 'win-close': {
        const allowMin = action === 'win-restore';
        const capturedHwnd = allowMin ? preCapturedRestore : preCapturedActive;
        const targetPromise = capturedHwnd
          ? Promise.resolve({ hwnd: capturedHwnd })
          : resolveTargetWindowForMenu(allowMin);
        targetPromise.then((targetWin) => {
          if (!targetWin?.hwnd) return;
          if (action === 'win-min') reconcileWindowControl(window.taskbar?.minimizeWindow?.(targetWin.hwnd));
          else if (action === 'win-max') reconcileWindowControl(window.taskbar?.maximizeWindow?.(targetWin.hwnd));
          else if (action === 'win-restore') reconcileWindowControl(window.taskbar?.restoreWindow?.(targetWin.hwnd));
          else if (action === 'win-close') reconcileWindowControl(window.taskbar?.closeWindow?.(targetWin.hwnd));
        }).catch(() => {});
        break;
      }
      case 'wifi-settings':
        window.taskbar?.launchApp?.('ms-settings:network-wifi');
        break;
      case 'bt-settings':
        window.taskbar?.launchApp?.('ms-settings:bluetooth');
        break;
      case 'sound-settings':
        window.taskbar?.launchApp?.('ms-settings:sound');
        break;
      case 'power-settings':
        window.taskbar?.launchApp?.('ms-settings:powersleep');
        break;
      case 'toggle-widgets': {
        const curDw = activeSettings?.desktopWidgets || {};
        window.taskbar?.saveSettings?.({ desktopWidgets: { enabled: !Boolean(curDw.enabled) } });
        break;
      }
      default:
        break;
    }
  }

  let activeMacMenuRenderGen = 0;

  function renderMacMenu(menuId, payload = {}, inspected = null) {
    if (!macMenu) return false;
    const host = macMenuItems || macMenu;
    const definition = buildDynamicMacMenuModel(menuId, payload, inspected);
    host.replaceChildren();
    if (menuId === 'bar-overflow') {
      const header = document.createElement('div');
      header.className = 'tb-mac-menu-title';
      header.textContent = definition.title;
      host.appendChild(header);
    }
    for (const item of definition.items) {
      if (item.separator) {
        const separator = document.createElement('div');
        separator.className = 'tb-mac-menu-separator';
        separator.setAttribute('role', 'separator');
        host.appendChild(separator);
        continue;
      }
      const isDisabled = Boolean(item.disabled);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `tb-mac-menu-item${isDisabled ? ' is-disabled' : ''}${item.checked ? ' is-checked' : ''}`;
      button.setAttribute('role', 'menuitem');
      button.dataset.action = item.action || '';
      button.disabled = isDisabled;
      if (isDisabled) button.setAttribute('aria-disabled', 'true');
      const label = document.createElement('span');
      label.textContent = `${item.checked ? '✓ ' : ''}${item.label}`;
      button.appendChild(label);
      if (item.shortcut) {
        const shortcut = document.createElement('kbd');
        shortcut.textContent = item.shortcut;
        button.appendChild(shortcut);
      }
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        if (isDisabled) return;
        runMacMenuAction(item);
      });
      host.appendChild(button);
    }
    return true;
  }

  let lastCapturedMenuTargets = { activeTargetHwnd: '', restoreTargetHwnd: '' };

  function showMacMenu(menuId, anchorEl, opts = {}) {
    if (IS_POPUP_ROLE && !macMenu) return;
    const resolvedId = (MAC_MENU_ORDER.includes(menuId) || menuId === 'bar-overflow') ? menuId : 'app';
    if (!IS_POPUP_ROLE) {
      const ownerKey = `mac-menu:${resolvedId}`;
      if (barRemotePopupState.open && barRemotePopupState.ownerKey === ownerKey) {
        if (!opts.switchOnly) closeRemotePopup();
        return;
      }
      const alignRight = (resolvedId === 'bar-overflow');
      const rect = anchorEl.getBoundingClientRect();
      const keepingMenuOpen = Boolean(opts.switchOnly && barRemotePopupState.open && barRemotePopupState.kind === 'mac-menu');
      const activeTargetHwnd = (keepingMenuOpen && lastCapturedMenuTargets.activeTargetHwnd)
        ? lastCapturedMenuTargets.activeTargetHwnd
        : pickExternalTargetHwnd(rawWindowsList, false);
      const restoreTargetHwnd = (keepingMenuOpen && lastCapturedMenuTargets.restoreTargetHwnd)
        ? lastCapturedMenuTargets.restoreTargetHwnd
        : pickExternalTargetHwnd(rawWindowsList, true);
      lastCapturedMenuTargets = { activeTargetHwnd, restoreTargetHwnd };
      const barMenuAnchors = {};
      for (const [entryId, entryEl] of macMenuEntries) {
        if (!entryEl) continue;
        const r = entryEl.getBoundingClientRect();
        barMenuAnchors[entryId] = { x: Math.round(window.screenX + r.left - 6) };
      }
      const initialModel = buildDynamicMacMenuModel(resolvedId, { activeTargetHwnd, restoreTargetHwnd }, null);
      const isMacPop = Boolean(document.body?.classList?.contains('mac-desktop-enabled'));
      const macPadY = isMacPop ? 28 : 0;
      const showHeaderOffset = (resolvedId === 'bar-overflow' ? 32 : 12) + macPadY;
      requestRemotePopup('mac-menu', { x: alignRight ? rect.right : (rect.left - 6) }, {
        ownerKey,
        width: 256 + (isMacPop ? 24 : 0),
        height: Math.min(500, showHeaderOffset + initialModel.items.reduce((h, item) => h + (item.separator ? 10 : 30), 0)),
        align: alignRight ? 'right' : 'left',
        gapY: 3,
        focusable: true,
        payload: { menuId: resolvedId, alignRight, activeTargetHwnd, restoreTargetHwnd, barMenuAnchors }
      });
      return;
    }
    closeOtherFlyouts(macMenu);
    ensurePopupGlass('macMenu');
    const renderGen = ++activeMacMenuRenderGen;
    const cmdPayload = popupCommand?.payload || {};
    if (!renderMacMenu(resolvedId, cmdPayload, null)) return;
    positionFlyout(macMenu, { x: 0 }, { width: 252, align: cmdPayload?.alignRight ? 'right' : 'left', gap: 3, margin: 10 });
    macMenu.classList.remove('hidden');
    openFlyoutCanvas(macMenu);
    const firstItem = macMenu.querySelector('.tb-mac-menu-item:not(:disabled)');
    firstItem?.focus?.({ preventScroll: true });

    const reqHwnd = cmdPayload?.activeTargetHwnd || pickExternalTargetHwnd(rawWindowsList, false) || 0;
    if (resolvedId !== 'bar-overflow' && reqHwnd && window.taskbar?.inspectFrontMenu) {
      window.taskbar.inspectFrontMenu(reqHwnd).then((inspected) => {
        if (renderGen !== activeMacMenuRenderGen || macMenu.classList.contains('hidden')) return;
        if (!popupCommand || popupCommand.kind !== 'mac-menu' || (popupCommand.payload?.menuId || 'app') !== resolvedId) return;
        renderMacMenu(resolvedId, cmdPayload, inspected);
        schedulePopupResize(macMenu, 256, { reset: true });
      }).catch(() => {});
    }
  }

  function switchMacMenuByOffset(delta) {
    if (!IS_POPUP_ROLE || !popupCommand || popupCommand.kind !== 'mac-menu') return;
    const curId = popupCommand.payload?.menuId || 'app';
    const curIdx = MAC_MENU_ORDER.indexOf(curId);
    if (curIdx < 0) return;
    const nextIdx = (curIdx + delta + MAC_MENU_ORDER.length) % MAC_MENU_ORDER.length;
    const nextId = MAC_MENU_ORDER[nextIdx];
    const anchors = popupCommand.payload?.barMenuAnchors || {};
    const anchorX = anchors[nextId]?.x ?? popupCommand.anchorScreenX ?? 12;
    const nextModel = buildDynamicMacMenuModel(nextId, popupCommand.payload || {}, null);
    window.taskbar?.openPopup?.({
      kind: 'mac-menu',
      ownerKey: `mac-menu:${nextId}`,
      anchorScreenX: anchorX,
      width: 256,
      height: Math.min(476, 12 + nextModel.items.reduce((h, item) => h + (item.separator ? 10 : 30), 0)),
      align: 'left',
      gapY: 3,
      focusable: true,
      payload: {
        ...popupCommand.payload,
        menuId: nextId,
        alignRight: false
      }
    });
  }

  if (macMenu) {
    macMenu.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        hideMacMenu();
        return;
      }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        event.stopPropagation();
        switchMacMenuByOffset(event.key === 'ArrowRight' ? 1 : -1);
        return;
      }
      const items = Array.from(macMenu.querySelectorAll('.tb-mac-menu-item:not(:disabled)'));
      if (!items.length) return;
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') return;
      event.preventDefault();
      const current = items.indexOf(document.activeElement);
      let nextIndex = 0;
      if (event.key === 'End') nextIndex = items.length - 1;
      else if (event.key === 'ArrowUp') nextIndex = current <= 0 ? items.length - 1 : current - 1;
      else if (event.key === 'ArrowDown') nextIndex = current < 0 || current >= items.length - 1 ? 0 : current + 1;
      else nextIndex = 0;
      items[nextIndex]?.focus({ preventScroll: true });
    });
  }

  // 7c. Taskbar Empty-Space Context Menu
  function showTaskbarContextMenu(x, y) {
    if (IS_POPUP_ROLE && !taskbarContextMenu) return;
    if (!IS_POPUP_ROLE) {
      requestRemotePopup('taskbar-context-menu', { x }, {
        ownerKey: 'taskbar-context-menu',
        width: 185,
        height: 170,
        align: 'center'
      });
      return;
    }
    closeOtherFlyouts(taskbarContextMenu);
    ensurePopupGlass('tbCtx');
    positionFlyout(taskbarContextMenu, { x }, { width: 180, align: 'center', gap: 4, margin: 10 });
    taskbarContextMenu.classList.remove('hidden');
    openFlyoutCanvas(taskbarContextMenu);
  }

  function hideTaskbarContextMenu() {
    if (taskbarContextMenu) taskbarContextMenu.classList.add('hidden');
    if (!IS_POPUP_ROLE && barRemotePopupState.kind === 'taskbar-context-menu') {
      closeRemotePopup();
    } else if (IS_POPUP_ROLE) {
      notifyPopupClosedIfNeeded();
    }
  }

  document.addEventListener('click', () => {
    hideAllPopups();
  });

  // Action 1: + New Window
  if (ctxNewWindow) {
    ctxNewWindow.addEventListener('click', (e) => {
      e.stopPropagation();
      if (currentContextItem?.action) {
        window.taskbar?.launchApp?.(currentContextItem.action, { displayId: currentDisplayInfo?.id, newInstance: true });
      }
      hideContextMenu();
    });
  }

  if (ctxAdmin) {
    ctxAdmin.addEventListener('click', (e) => {
      e.stopPropagation();
      if (currentContextItem?.action) {
        window.taskbar?.launchAdmin?.(currentContextItem.action, { displayId: currentDisplayInfo?.id });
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
          const validPinIcon = isValidRenderedIconUrl(currentContextItem.iconData);
          window.taskbar?.pinApp?.({
            id: currentContextItem.action?.replace(/[^a-zA-Z0-9]/g, '_') || `pin-${Date.now()}`,
            title: currentContextItem.title,
            action: currentContextItem.action,
            aumid: currentContextItem.aumid || '',
            icon: 'generic',
            iconData: validPinIcon ? currentContextItem.iconData : null,
            ...(validPinIcon ? { iconSource: 'native' } : {})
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
        currentContextItem.allHwnds.forEach(h => reconcileWindowControl(window.taskbar?.restoreWindow?.(h)));
      } else if (currentContextItem?.hwnd) {
        reconcileWindowControl(window.taskbar?.restoreWindow?.(currentContextItem.hwnd));
      }
      hideContextMenu();
    });
  }

  // Action 4: Minimize Window
  if (ctxMinimize) {
    ctxMinimize.addEventListener('click', (e) => {
      e.stopPropagation();
      if (currentContextItem?.allHwnds?.length > 1) {
        currentContextItem.allHwnds.forEach(h => reconcileWindowControl(window.taskbar?.minimizeWindow?.(h)));
      } else if (currentContextItem?.hwnd) {
        reconcileWindowControl(window.taskbar?.minimizeWindow?.(currentContextItem.hwnd));
      }
      hideContextMenu();
    });
  }

  // Maximize / Unmaximize Window
  if (ctxMaximize) {
    ctxMaximize.addEventListener('click', (e) => {
      e.stopPropagation();
      if (currentContextItem?.allHwnds?.length > 1) {
        currentContextItem.allHwnds.forEach(h => reconcileWindowControl(window.taskbar?.maximizeWindow?.(h)));
      } else if (currentContextItem?.hwnd) {
        const h = currentContextItem.hwnd;
        const w = rawWindowsList.find(x => String(x.hwnd) === String(h));
        reconcileWindowControl(w?.isMax
          ? window.taskbar?.restoreWindow?.(h)
          : window.taskbar?.maximizeWindow?.(h));
      }
      hideContextMenu();
    });
  }

  // Action 5: ✕ Close Window
  if (ctxClose) {
    ctxClose.addEventListener('click', (e) => {
      e.stopPropagation();
      if (currentContextItem?.allHwnds?.length > 0) {
        currentContextItem.allHwnds.forEach(h => reconcileWindowControl(window.taskbar?.closeWindow?.(h)));
      } else if (currentContextItem?.hwnd) {
        reconcileWindowControl(window.taskbar?.closeWindow?.(currentContextItem.hwnd));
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
    if ((IS_POPUP_ROLE && (!iconPickerModal || !iconPresetsGrid)) || !item) return;
    if (!IS_POPUP_ROLE) {
      requestRemotePopup('icon-picker', null, {
        ownerKey: 'icon-picker',
        width: 440,
        height: 420,
        align: 'center',
        asModal: true,
        focusable: true,
        payload: { item }
      });
      return;
    }
    closeOtherFlyouts(iconPickerModal);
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
    openFlyoutCanvas(iconPickerModal);
  }

  function closeIconPicker() {
    if (iconPickerModal) iconPickerModal.classList.add('hidden');
    if (!IS_POPUP_ROLE && barRemotePopupState.kind === 'icon-picker') {
      closeRemotePopup();
    } else if (IS_POPUP_ROLE) {
      notifyPopupClosedIfNeeded();
    }
  }

  if (btnCloseIconPicker) {
    btnCloseIconPicker.addEventListener('click', (e) => {
      e.stopPropagation();
      closeIconPicker();
    });
  }

  // 9. Start Button, Search Button, Task View & Win+X Menu
  function showWinXMenu() {
    if ((IS_POPUP_ROLE && !winXMenu) || !btnStart) return;
    if (!IS_POPUP_ROLE) {
      if (barRemotePopupState.open && barRemotePopupState.kind === 'winx-menu') {
        hideWinXMenu();
        return;
      }
      requestRemotePopup('winx-menu', btnStart, {
        ownerKey: 'winx-menu',
        width: 220,
        height: 420,
        align: 'left'
      });
      return;
    }
    closeOtherFlyouts(winXMenu);
    ensurePopupGlass('winX');
    positionFlyout(winXMenu, btnStart, { width: 216, align: 'left', gap: 4, margin: 8 });
    winXMenu.classList.remove('hidden');
    openFlyoutCanvas(winXMenu);
  }

  function hideWinXMenu() {
    if (winXMenu) winXMenu.classList.add('hidden');
    if (!IS_POPUP_ROLE && barRemotePopupState.kind === 'winx-menu') {
      closeRemotePopup();
    } else if (IS_POPUP_ROLE) {
      notifyPopupClosedIfNeeded();
    }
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
      const now = Date.now();
      if (now - lastStartClickAt < 260) return;
      lastStartClickAt = now;
      btnStart.blur?.();
      hideQuickTooltip();
      closeOtherFlyouts(null);
      invokeWithFallback(window.taskbar?.triggerStartMenu?.(), 'triggerStartMenu');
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
      btnSearch.blur?.();
      hideContextMenu();
      hideWindowFlyout();
      hideHoverPreview();
      hideWinXMenu();
      if (activeSettings?.searchMode === 'native') {
        window.taskbar?.triggerSearch?.();
      } else {
        toggleSearchFlyout(btnSearch);
      }
    });
  }

  let searchCategory = 'all';
  let searchSelectedIdx = -1;
  let searchFlatItems = [];
  let searchDebounceTimer = null;
  let searchReqSeq = 0;

  function cleanSearchDisplayText(raw) {
    const s = String(raw || '').replace(/\.lnk$/i, '').trim();
    if (!s || /^ms-resource:/i.test(s) || /^@\{/.test(s)) return '';
    if (/\{[0-9a-f]{8}-[0-9a-f]{4}-/i.test(s) || /^\{[0-9a-f-]{8,}\}$/i.test(s)) return '';
    if (/^[a-z0-9_.-]+![a-z0-9_.-]+$/i.test(s) || /_[a-z0-9]{13}(?:![a-z0-9_.-]+)?$/i.test(s)) return '';
    return s;
  }

  function getRecentSearches() {
    try {
      const raw = JSON.parse(localStorage.getItem('menotch_recent_searches') || '[]');
      if (!Array.isArray(raw)) return [];
      return raw.filter(x => x && x.target && cleanSearchDisplayText(x.title)).slice(0, 6);
    } catch (_) {
      return [];
    }
  }

  function pushRecentSearch(item) {
    if (!item || !item.target) return;
    const cleanTitle = cleanSearchDisplayText(item.title);
    if (!cleanTitle) return;
    try {
      const list = getRecentSearches().filter(x => x.target !== item.target);
      list.unshift({ title: cleanTitle, subtitle: item.subtitle || '', kind: item.kind, target: item.target });
      localStorage.setItem('menotch_recent_searches', JSON.stringify(list.slice(0, 6)));
    } catch (err) {
      console.warn('[Taskbar UI] Failed to persist recent search:', err?.message || err);
    }
  }

  function renderSearchItems(data, queryStr) {
    if (!searchResults) return;
    searchResults.innerHTML = '';
    searchFlatItems = [];
    searchSelectedIdx = -1;

    const filterClean = (arr) => (Array.isArray(arr) ? arr.filter(x => x && cleanSearchDisplayText(x.title)) : []);
    const q = String(queryStr || '').trim();
    const sections = [];
    if (!q) {
      const recent = getRecentSearches();
      const apps = filterClean(data?.apps);
      const settings = filterClean(data?.settings);
      if (recent.length > 0) sections.push({ label: 'Recent', items: recent });
      if (apps.length > 0) sections.push({ label: 'Suggested Apps', items: apps.slice(0, 5) });
      if (settings.length > 0) sections.push({ label: 'Quick Settings', items: settings.slice(0, 4) });
    } else {
      const best = filterClean(data?.bestMatch);
      const apps = filterClean(data?.apps);
      const settings = filterClean(data?.settings);
      const files = filterClean(data?.files);
      if (best.length > 0) sections.push({ label: 'Best Match', items: best.slice(0, 1) });
      if (apps.length > 0) sections.push({ label: 'Apps', items: apps });
      if (files.length > 0) sections.push({ label: 'Files', items: files });
      if (settings.length > 0) sections.push({ label: 'Windows Settings', items: settings });
    }

    if (sections.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'tb-search-empty';
      empty.textContent = q ? `No results for "${q}"` : 'Type to search installed apps, files, and Windows settings';
      searchResults.appendChild(empty);
      return;
    }

    const kindGlyph = (kind) => {
      if (kind === 'setting') return '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
      if (kind === 'file') return '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>';
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';
    };

    for (const sec of sections) {
      const hdr = document.createElement('div');
      hdr.className = 'tb-search-section-label';
      hdr.textContent = sec.label;
      searchResults.appendChild(hdr);

      for (const item of sec.items) {
        const idx = searchFlatItems.length;
        searchFlatItems.push(item);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tb-search-item';
        btn.dataset.idx = String(idx);
        btn.setAttribute('role', 'option');

        const iconWrap = document.createElement('div');
        iconWrap.className = 'tb-search-item-icon';
        if (item.icon) {
          const img = document.createElement('img');
          img.src = item.icon;
          img.alt = '';
          iconWrap.appendChild(img);
        } else {
          iconWrap.innerHTML = kindGlyph(item.kind);
        }

        const txt = document.createElement('div');
        txt.className = 'tb-search-item-text';
        const titleEl = document.createElement('div');
        titleEl.className = 'tb-search-item-title';
        titleEl.textContent = item.title || '';
        const subEl = document.createElement('div');
        subEl.className = 'tb-search-item-sub';
        subEl.textContent = item.subtitle || '';
        txt.appendChild(titleEl);
        txt.appendChild(subEl);

        btn.appendChild(iconWrap);
        btn.appendChild(txt);
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          launchSearchSelection(idx);
        });
        searchResults.appendChild(btn);
      }
    }
    if (searchFlatItems.length > 0) setSearchSelection(0);
    if (IS_POPUP_ROLE && searchFlyout && !searchFlyout.classList.contains('hidden')) {
      schedulePopupResize(searchFlyout, 440);
    }
  }

  function setSearchSelection(nextIdx) {
    if (!searchResults || searchFlatItems.length === 0) return;
    const clamped = ((nextIdx % searchFlatItems.length) + searchFlatItems.length) % searchFlatItems.length;
    searchSelectedIdx = clamped;
    const nodes = searchResults.querySelectorAll('.tb-search-item');
    nodes.forEach((n, i) => {
      const sel = i === clamped;
      n.classList.toggle('is-selected', sel);
      if (sel) n.scrollIntoView({ block: 'nearest' });
    });
  }

  function launchSearchSelection(idx) {
    const item = searchFlatItems[idx];
    if (!item) return;
    pushRecentSearch(item);
    hideSearchFlyout();
    window.taskbar?.openSearchResult?.(item);
  }

  function focusSearchInputSafe() {
    if (!searchInput || !searchFlyout || searchFlyout.classList.contains('hidden')) return;
    try {
      searchInput.focus({ preventScroll: true });
      if (searchInput.value) searchInput.setSelectionRange(searchInput.value.length, searchInput.value.length);
    } catch (err) {
      console.warn('[Taskbar UI] searchInput focus warning:', err?.message || err);
    }
  }

  async function runIntegratedSearchQuery() {
    const q = searchInput ? searchInput.value : '';
    if (searchClear) searchClear.classList.toggle('hidden', !q);
    const seq = ++searchReqSeq;
    let loadTimer = null;
    if (searchResults && searchResults.childElementCount === 0) {
      searchResults.innerHTML = '<div class="tb-search-loading-pill">Searching...</div>';
    } else if (searchResults) {
      loadTimer = setTimeout(() => {
        if (seq === searchReqSeq && searchResults && !searchResults.querySelector('.tb-search-loading-pill')) {
          const pill = document.createElement('div');
          pill.className = 'tb-search-loading-pill';
          pill.textContent = 'Updating results...';
          searchResults.prepend(pill);
        }
      }, 95);
    }
    try {
      const res = await window.taskbar?.searchQuery?.({ query: q, category: searchCategory, seq });
      if (loadTimer) clearTimeout(loadTimer);
      if (seq !== searchReqSeq || res?.stale) return;
      renderSearchItems(res || { apps: [], files: [], settings: [] }, q);
    } catch (err) {
      if (loadTimer) clearTimeout(loadTimer);
      if (seq !== searchReqSeq) return;
      console.warn('[Taskbar UI] searchQuery failed:', err?.message || err);
      const listHost = document.getElementById('tbSearchResults');
      if (listHost) listHost.innerHTML = '<div class="tb-search-empty">Search temporarily unavailable. Try typing again.</div>';
    }
  }

  function showSearchFlyout(anchorEl) {
    if (IS_POPUP_ROLE && !searchFlyout) return;
    if (!IS_POPUP_ROLE) {
      requestRemotePopup('search', anchorEl || btnSearch || btnStart, {
        ownerKey: 'search',
        width: 440,
        height: 500,
        align: 'center',
        focusable: true,
        asModal: true
      });
      return;
    }
    closeOtherFlyouts(searchFlyout);
    if (!searchFlyout.querySelector('.mn-lg-mount')) {
      const host = document.createElement('div');
      host.className = 'mn-lg-mount';
      host.id = 'tbSearchGlassHost';
      searchFlyout.prepend(host);
    }
    ensurePopupGlass('search');
    searchFlyout.classList.remove('hidden');
    positionFlyout(searchFlyout, anchorEl || btnSearch || btnStart, { width: 440, align: 'center', gap: 4, margin: 10 });
    window.taskbar?.setFocusable?.(true)?.then?.(() => {
      focusSearchInputSafe();
    }).catch?.(() => {});
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => focusSearchInputSafe());
    }
    runIntegratedSearchQuery();
  }

  function hideSearchFlyout() {
    if (IS_POPUP_ROLE && !searchFlyout) return;
    if (searchDebounceTimer) {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = null;
    }
    const wasOpen = searchFlyout ? !searchFlyout.classList.contains('hidden') : false;
    if (searchFlyout) searchFlyout.classList.add('hidden');
    if (!IS_POPUP_ROLE && barRemotePopupState.kind === 'search') {
      closeRemotePopup();
    } else if (IS_POPUP_ROLE && wasOpen) {
      window.taskbar?.setFocusable?.(false);
      notifyPopupClosedIfNeeded();
    }
  }

  function toggleSearchFlyout(anchorEl) {
    if (IS_POPUP_ROLE && !searchFlyout) return;
    if (!IS_POPUP_ROLE) {
      if (barRemotePopupState.open && barRemotePopupState.kind === 'search') hideSearchFlyout();
      else showSearchFlyout(anchorEl);
      return;
    }
    if (searchFlyout.classList.contains('hidden')) {
      showSearchFlyout(anchorEl);
    } else {
      hideSearchFlyout();
    }
  }

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
      searchDebounceTimer = setTimeout(runIntegratedSearchQuery, 110);
    });
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSearchSelection(searchSelectedIdx + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSearchSelection(searchSelectedIdx - 1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (searchSelectedIdx >= 0) launchSearchSelection(searchSelectedIdx);
        else if (searchFlatItems.length > 0) launchSearchSelection(0);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        hideSearchFlyout();
      }
    });
  }

  if (searchClear) {
    searchClear.addEventListener('click', (e) => {
      e.stopPropagation();
      if (searchInput) {
        searchInput.value = '';
        searchInput.focus();
      }
      runIntegratedSearchQuery();
    });
  }

  if (searchTabs) {
    searchTabs.querySelectorAll('.tb-search-tab').forEach(tab => {
      tab.addEventListener('click', (e) => {
        e.stopPropagation();
        searchTabs.querySelectorAll('.tb-search-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        searchCategory = tab.dataset.cat || 'all';
        runIntegratedSearchQuery();
        if (searchInput) searchInput.focus();
      });
    });
  }

  if (btnTaskView) {
    btnTaskView.addEventListener('click', (e) => {
      e.stopPropagation();
      hideContextMenu();
      hideWindowFlyout();
      hideHoverPreview();
      hideWinXMenu();
      invokeWithFallback(window.taskbar?.triggerTaskView?.(), 'triggerTaskView');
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
  function syncDarkModeState(res) {
    if (res && typeof res.dark === 'boolean') isDarkModeActive = res.dark;
    if (qsDarkModeCard) qsDarkModeCard.classList.toggle('is-active', isDarkModeActive);
    if (qsDarkModeStatus) qsDarkModeStatus.textContent = isDarkModeActive ? 'On' : 'Off';
  }

  function syncPowerModeState(res) {
    const isSaver = Boolean(res && res.mode === 'battery');
    isBatterySaverActive = isSaver;
    if (qsBatterySaverCard) qsBatterySaverCard.classList.toggle('is-active', isSaver);
    if (qsBatterySaverStatus) qsBatterySaverStatus.textContent = isSaver ? 'On' : 'Off';
  }

  function formatRelativeNotifTime(tsOrIso) {
    if (!tsOrIso) return '';
    const t = typeof tsOrIso === 'number' ? tsOrIso : Date.parse(tsOrIso);
    if (!Number.isFinite(t)) return '';
    const diffSec = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (diffSec < 45) return 'just now';
    const diffMin = Math.round(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.round(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return `${Math.round(diffHr / 24)}d ago`;
  }

  const NEUTRAL_NOTIF_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>';

  function getNotifAppIcon(appName = '', iconData = '') {
    if (isValidRenderedIconUrl(iconData)) {
      return `<img class="tb-nc-app-img" src="${escHtml(iconData)}" alt="${escHtml(appName || 'App')}">`;
    }
    return `<span class="tb-nc-badge is-neutral" aria-hidden="true">${NEUTRAL_NOTIF_SVG}</span>`;
  }

  let macActivityExpiryTimer = null;
  const macEyePetWrap = document.getElementById('tbMacEyePetWrap');
  const macEyePetEl = document.getElementById('tbMacEyePet');

  function syncMacActivityBay() {
    if (!macActivityBay) return;
    if (macActivityExpiryTimer) {
      clearTimeout(macActivityExpiryTimer);
      macActivityExpiryTimer = null;
    }
    const isMacBar = Boolean(document.body?.classList.contains('mac-desktop-enabled') && !IS_MAC_DOCK_ROLE && !IS_POPUP_ROLE);
    if (!isMacBar) {
      macActivityBay.classList.add('hidden');
      return;
    }
    // Keep only the clean centered Eye Pet in the upper Mac menu bar (no prev/play/next media controls).
    macActivityBay.classList.remove('hidden', 'is-media', 'is-notif', 'is-download', 'is-timer', 'is-playing');
    macActivityBay.classList.add('is-idle');
    if (macEyePetWrap) macEyePetWrap.classList.remove('hidden');
    syncMacActivityFlyoutContent();
    scheduleAdaptiveMacBarLayout();
  }

  function syncMacActivityFlyoutContent() {
    if (!macActivityFlyout || macActivityFlyout.classList.contains('hidden')) return;
    const m = (latestMediaPayload && latestMediaPayload.active && latestMediaPayload.title)
      ? latestMediaPayload
      : (liveActivityState?.media?.active && liveActivityState?.media?.title ? liveActivityState.media : latestMediaPayload);
    const tEl = document.getElementById('tbMacAfTitle');
    const aEl = document.getElementById('tbMacAfArtist');
    const imgEl = document.getElementById('tbMacAfArtImg');
    const fbEl = document.getElementById('tbMacAfArtFb');
    const playSvg = document.getElementById('tbMacAfPlaySvg');
    const curEl = document.getElementById('tbMacAfCur');
    const durEl = document.getElementById('tbMacAfDur');
    const seekEl = document.getElementById('tbMacAfSeek');
    const extraEl = document.getElementById('tbMacAfExtra');
    if (m && m.active && m.title) {
      if (tEl) tEl.textContent = m.title;
      if (aEl) aEl.textContent = m.artist || m.album || m.app || 'Media Session';
      if (m.art && imgEl) {
        imgEl.src = m.art;
        imgEl.classList.remove('hidden');
        if (fbEl) fbEl.classList.add('hidden');
      } else {
        if (imgEl) imgEl.classList.add('hidden');
        if (fbEl) fbEl.classList.remove('hidden');
      }
      if (playSvg) {
        playSvg.innerHTML = m.playing
          ? '<rect x="6" y="4" width="3.5" height="16" rx="1"/><rect x="14.5" y="4" width="3.5" height="16" rx="1"/>'
          : '<polygon points="5 3 19 12 5 21 5 3"/>';
      }
      const posMs = Number(m.position) || 0;
      const durMs = Number(m.duration) || 0;
      if (curEl) curEl.textContent = formatMediaDurationMs(posMs);
      if (durEl) durEl.textContent = formatMediaDurationMs(durMs);
      const pct = durMs > 0 ? Math.min(100, Math.round((posMs / durMs) * 100)) : 0;
      if (seekEl) {
        seekEl.value = String(pct);
        seekEl.disabled = !(durMs > 0);
        seekEl.style.setProperty('--seek-pct', `${pct}%`);
      }
    } else {
      if (tEl) tEl.textContent = 'No Active Media';
      if (aEl) aEl.textContent = 'Play music or media on Windows to control it here';
      if (imgEl) imgEl.classList.add('hidden');
      if (fbEl) fbEl.classList.remove('hidden');
    }
    if (extraEl) {
      const dl = liveActivityState?.download;
      const notif = liveActivityState?.notification;
      if (dl && dl.active) {
        const dpct = Math.max(0, Math.min(100, Math.round(Number(dl.progress ?? dl.percent ?? 0))));
        extraEl.textContent = `Download: ${dl.filename || 'File'} (${dl.completed ? 'Complete' : dpct + '%'})`;
        extraEl.classList.remove('hidden');
      } else if (notif && notif.title) {
        extraEl.textContent = `${notif.app || 'Alert'}: ${notif.title}${notif.body ? ' — ' + notif.body : ''}`;
        extraEl.classList.remove('hidden');
      } else {
        extraEl.classList.add('hidden');
      }
    }
  }

  // Integrated Notch Hover State Machine:
  // IDLE -> HOVER_PENDING (120ms) -> EXPANDING -> EXPANDED -> COLLAPSE_PENDING (220ms) -> COLLAPSING -> IDLE
  let macNotchHoverState = 'IDLE';
  let macNotchHoverTimer = null;
  let macNotchLeaveTimer = null;
  let macNotchFlyoutHovered = false;
  let macNotchOpenedByHover = false;
  let macNotchDismissCooldownUntil = 0;
  let lastReportedMacActSig = '';

  function clearMacNotchHoverTimers() {
    if (macNotchHoverTimer) { clearTimeout(macNotchHoverTimer); macNotchHoverTimer = null; }
    if (macNotchLeaveTimer) { clearTimeout(macNotchLeaveTimer); macNotchLeaveTimer = null; }
  }

  function isMacReducedMotion() {
    return Boolean(activeSettings?.macDockPerformanceMode ||
      (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches));
  }

  function scheduleMacNotchCollapse(graceMs) {
    if (IS_POPUP_ROLE) return;
    if (macNotchLeaveTimer) { clearTimeout(macNotchLeaveTimer); macNotchLeaveTimer = null; }
    if (!macNotchOpenedByHover) return;
    if (!['EXPANDED', 'EXPANDING', 'OPEN_REQUESTED', 'OPENING'].includes(macNotchHoverState)) return;
    macNotchHoverState = 'COLLAPSE_PENDING';
    const delay = isMacReducedMotion() ? 100 : (graceMs || 280);
    macNotchLeaveTimer = setTimeout(() => {
      macNotchLeaveTimer = null;
      if (macNotchFlyoutHovered || barRemotePopupHovered || macActivityBay?.matches(':hover')) {
        macNotchHoverState = 'EXPANDED';
        return;
      }
      macNotchHoverState = 'COLLAPSING';
      hideMacActivityFlyout();
      macNotchHoverState = 'IDLE';
      macNotchOpenedByHover = false;
    }, delay);
  }

  function hideMacActivityFlyout() {
    clearMacNotchHoverTimers();
    macNotchHoverState = 'IDLE';
    macNotchOpenedByHover = false;
    if (macActivityFlyout) macActivityFlyout.classList.add('hidden');
    if (suppressRemoteCloseDepth === 0) {
      if (!IS_POPUP_ROLE && barRemotePopupState.kind === 'mac-activity') {
        closeRemotePopup();
      } else if (IS_POPUP_ROLE) {
        notifyPopupClosedIfNeeded();
      }
    }
  }

  function showMacActivityFlyout(anchorEl, opts = {}) {
    if (IS_POPUP_ROLE && !macActivityFlyout) return;
    if (!IS_POPUP_ROLE) {
      if (!opts.fromHover && barRemotePopupState.open && barRemotePopupState.kind === 'mac-activity') {
        hideMacActivityFlyout();
        return;
      }
      macNotchOpenedByHover = Boolean(opts.fromHover);
      macNotchHoverState = 'OPEN_REQUESTED';
      const openPromise = requestRemotePopup('mac-activity', anchorEl || macActivityBay, {
        ownerKey: 'mac-activity',
        width: 364,
        height: 238,
        align: 'center',
        gapY: 6
      });
      macNotchHoverState = 'OPENING';
      if (openPromise && typeof openPromise.then === 'function') {
        openPromise.then((res) => {
          if (!res?.ok && macNotchHoverState === 'OPENING') {
            macNotchHoverState = 'IDLE';
            macNotchOpenedByHover = false;
          }
        }).catch(() => {
          if (macNotchHoverState === 'OPENING') macNotchHoverState = 'IDLE';
        });
      }
      return;
    }
    ensurePopupGlass('activity');
    closeOtherFlyouts(macActivityFlyout);
    macActivityFlyout.classList.remove('hidden');
    syncMacActivityFlyoutContent();
    positionFlyout(macActivityFlyout, anchorEl, { width: 364, align: 'center', gap: 6, margin: 10 });
    openFlyoutCanvas(macActivityFlyout);
  }

  function syncMacEyePetAppearance(cfg = activeSettings) {
    if (!macEyePetEl) return;
    const pet = cfg?.petAppearance || {};
    const eyeColor = typeof pet.eyeColor === 'string' && pet.eyeColor.trim() ? pet.eyeColor.trim() : '#e0f2fe';
    const glowEnabled = pet.glowEnabled !== false;
    const animEnabled = pet.animationsEnabled !== false && !isMacReducedMotion();
    const autoBlink = pet.autoBlink !== false && animEnabled;
    const expr = String(pet.idleExpression || 'normal').toLowerCase();
    macEyePetEl.style.setProperty('--pet-eye-color', eyeColor);
    macEyePetEl.classList.toggle('no-glow', !glowEnabled);
    macEyePetEl.classList.toggle('no-anim', !animEnabled);
    macEyePetEl.classList.toggle('no-blink', !autoBlink);
    macEyePetEl.dataset.petExpr = expr;
  }

  if (window.taskbar?.onEyeGaze && !IS_POPUP_ROLE && !IS_MAC_DOCK_ROLE) {
    window.taskbar.onEyeGaze((g) => {
      if (!macEyePetEl || isWindowSuspended) return;
      const pet = activeSettings?.petAppearance || {};
      if (pet.animationsEnabled === false || isMacReducedMotion()) {
        macEyePetEl.style.setProperty('--eye-gaze-x', '0px');
        macEyePetEl.style.setProperty('--eye-gaze-y', '0px');
        return;
      }
      const nx = Math.max(-1, Math.min(1, Number(g?.nx || 0)));
      const ny = Math.max(-1, Math.min(1, Number(g?.ny || 0)));
      macEyePetEl.style.setProperty('--eye-gaze-x', `${(nx * 2.8).toFixed(2)}px`);
      macEyePetEl.style.setProperty('--eye-gaze-y', `${(ny * 2.1).toFixed(2)}px`);
    });
  }

  let macEyeHappyTimer = null;
  function pulseMacEyePetHappy() {
    if (!macEyePetEl) return;
    if (macEyeHappyTimer) { clearTimeout(macEyeHappyTimer); macEyeHappyTimer = null; }
    macEyePetEl.classList.add('happy');
    macEyeHappyTimer = setTimeout(() => {
      macEyeHappyTimer = null;
      macEyePetEl?.classList?.remove('happy');
    }, 1400);
  }

  if (macActivityBay && !IS_POPUP_ROLE && !IS_MAC_DOCK_ROLE) {
    macActivityBay.addEventListener('mouseenter', (e) => {
      if (!document.body?.classList.contains('mac-desktop-enabled')) return;
      pulseMacEyePetHappy();
      if (activeSettings?.opensOn !== 'hover' && activeSettings?.opensOn !== 'mixed') return;
      if (Date.now() < macNotchDismissCooldownUntil) return;
      if (['OPEN_REQUESTED', 'OPENING', 'EXPANDING', 'EXPANDED'].includes(macNotchHoverState)) return;
      if (e.target?.closest?.('.tb-mac-act-controls')) return;
      if (macNotchLeaveTimer) { clearTimeout(macNotchLeaveTimer); macNotchLeaveTimer = null; }
      if (macNotchHoverTimer) { clearTimeout(macNotchHoverTimer); macNotchHoverTimer = null; }
      macNotchHoverState = 'HOVER_PENDING';
      const delay = isMacReducedMotion() ? 60 : 120;
      macNotchHoverTimer = setTimeout(() => {
        macNotchHoverTimer = null;
        if (!isWindowSuspended && macActivityBay.matches(':hover') && Date.now() >= macNotchDismissCooldownUntil &&
            document.body.classList.contains('mac-desktop-enabled') && macNotchHoverState === 'HOVER_PENDING') {
          macNotchHoverState = 'EXPANDED';
          macNotchOpenedByHover = true;
          hideOtherPopupsOnExpand();
          window.taskbar?.openNotch?.({ fromHover: true, explicit: false });
        }
      }, delay);
    });
    macActivityBay.addEventListener('mouseleave', () => {
      if (macNotchHoverTimer) { clearTimeout(macNotchHoverTimer); macNotchHoverTimer = null; }
      if (macNotchHoverState === 'HOVER_PENDING') {
        macNotchHoverState = 'IDLE';
        macNotchOpenedByHover = false;
      }
    });
    macActivityBay.addEventListener('click', (e) => {
      if (!document.body?.classList.contains('mac-desktop-enabled')) return;
      if (e.target?.closest?.('.tb-mac-act-controls')) return;
      e.stopPropagation();
      clearMacNotchHoverTimers();
      macNotchDismissCooldownUntil = 0;
      const wasHoverOpen = macNotchOpenedByHover;
      macNotchOpenedByHover = false;
      if (wasHoverOpen || macNotchHoverState === 'IDLE' || macNotchHoverState === 'HOVER_PENDING') {
        macNotchHoverState = 'OPENING';
      }
      pulseMacEyePetHappy();
      hideOtherPopupsOnExpand();
      window.taskbar?.openNotch?.({ explicit: true, fromHover: false, toggleIfExplicit: true })?.then?.((res) => {
        if (!res?.ok && macNotchHoverState === 'OPENING') {
          macNotchHoverState = 'IDLE';
        }
      })?.catch?.(() => {
        if (macNotchHoverState === 'OPENING') macNotchHoverState = 'IDLE';
      });
    });
  }

  if (window.taskbar?.onMainNotchCollapsed && !IS_POPUP_ROLE && !IS_MAC_DOCK_ROLE) {
    window.taskbar.onMainNotchCollapsed((info) => {
      clearMacNotchHoverTimers();
      macNotchHoverState = 'IDLE';
      macNotchOpenedByHover = false;
      macNotchFlyoutHovered = false;
      if (info?.explicit) {
        macNotchDismissCooldownUntil = Date.now() + 260;
      }
    });
  }

  function hideOtherPopupsOnExpand() {
    if (barRemotePopupState.open) {
      closeRemotePopup({ silentConceal: true });
    }
  }

  if (macActivityFlyout && IS_POPUP_ROLE) {
    macActivityFlyout.addEventListener('mouseenter', () => {
      window.taskbar?.notifyPopupHovered?.(true, {
        popupId: popupCommand?.popupId ?? null,
        clientReqId: popupCommand?.clientReqId || ''
      });
    });
    macActivityFlyout.addEventListener('mouseleave', () => {
      window.taskbar?.notifyPopupHovered?.(false, {
        popupId: popupCommand?.popupId ?? null,
        clientReqId: popupCommand?.clientReqId || ''
      });
    });
  }

  window.taskbar?.onMacActivityPopupHover?.((info) => {
    macNotchFlyoutHovered = Boolean(info?.hovered);
    if (macNotchFlyoutHovered) {
      if (macNotchLeaveTimer) { clearTimeout(macNotchLeaveTimer); macNotchLeaveTimer = null; }
      if (barRemotePopupState.open && barRemotePopupState.kind === 'mac-activity') {
        macNotchHoverState = 'EXPANDED';
      }
    } else if (!macActivityBay?.matches(':hover')) {
      scheduleMacNotchCollapse(220);
    }
  });
  document.getElementById('tbMacAfPrev')?.addEventListener('click', (e) => { e.stopPropagation(); window.taskbar?.mediaPrev?.(); });
  document.getElementById('tbMacAfPlay')?.addEventListener('click', (e) => { e.stopPropagation(); window.taskbar?.mediaToggle?.(); });
  document.getElementById('tbMacAfNext')?.addEventListener('click', (e) => { e.stopPropagation(); window.taskbar?.mediaNext?.(); });
  document.getElementById('tbMacAfOpenNotif')?.addEventListener('click', (e) => { e.stopPropagation(); showNotifCalendar(null); });
  document.getElementById('tbMacAfOpenSettings')?.addEventListener('click', (e) => { e.stopPropagation(); hideMacActivityFlyout(); window.taskbar?.openSettings?.(); });
  document.getElementById('tbMacAfToolsStrip')?.querySelectorAll('[data-notch-tab]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const tab = btn.getAttribute('data-notch-tab') || 'home';
      hideMacActivityFlyout();
      window.taskbar?.openMainNotch?.(tab);
    });
  });
  document.getElementById('tbMacAfSeek')?.addEventListener('change', (e) => {
    const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
    if (lastMediaDurationMs > 0) window.taskbar?.mediaSeek?.(Math.round((val / 100) * lastMediaDurationMs));
  });

  function handleMediaUpdate(media) {
    latestMediaPayload = media || null;
    if (!mediaWidget) return;
    hasLiveMediaData = Boolean(media && media.active && media.title);
    const qsMediaCard = document.getElementById('tbQsMediaCard');
    if (hasLiveMediaData) {
      if (activeSettings?.widgets?.media !== false && !document.body?.classList?.contains('mac-desktop-enabled')) {
        mediaWidget.classList.remove('hidden');
      } else if (document.body?.classList?.contains('mac-desktop-enabled')) {
        mediaWidget.classList.add('hidden');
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
      if (document.body?.classList.contains('mac-desktop-enabled') && qsMediaCard) {
        qsMediaCard.classList.remove('hidden');
        const qt = document.getElementById('tbQsMediaTitle');
        const qa = document.getElementById('tbQsMediaArtist');
        const qImg = document.getElementById('tbQsMediaArtImg');
        const qFb = document.getElementById('tbQsMediaArtFallback');
        const qPlaySvg = document.getElementById('tbQsMediaPlaySvg');
        if (qt) qt.textContent = 'Not Playing';
        if (qa) qa.textContent = 'Windows Media';
        if (qImg) qImg.classList.add('hidden');
        if (qFb) qFb.classList.remove('hidden');
        if (qPlaySvg) qPlaySvg.innerHTML = '<polygon points="5 3 19 12 5 21 5 3"/>';
      } else if (qsMediaCard) {
        qsMediaCard.classList.add('hidden');
      }
    }
    syncMacActivityBay();
    if (IS_POPUP_ROLE && quickSettingsFlyout && !quickSettingsFlyout.classList.contains('hidden')) {
      schedulePopupResize(quickSettingsFlyout, getQsTargetWidth());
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
    invokeWithFallback(window.taskbar?.triggerPowerMenu?.(), 'triggerPowerMenu');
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
    latestTimerPayload = timer || null;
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
    syncMacActivityBay();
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
      invokeWithFallback(window.taskbar?.toggleShowDesktop?.(), 'toggleShowDesktop');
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
    if (IS_POPUP_ROLE && !stylePickerFlyout) return;
    if (!IS_POPUP_ROLE) {
      requestRemotePopup('style-picker', { x }, {
        ownerKey: 'style-picker',
        width: 316,
        height: 504,
        align: 'center'
      });
      return;
    }
    closeOtherFlyouts(stylePickerFlyout);
    ensurePopupGlass('stylePicker');
    positionFlyout(stylePickerFlyout, { x }, { width: 260, align: 'center', gap: 4, margin: 10 });

    const currentTheme = (activeTheme || '').replace('theme-', '');
    const currentStyleLower = String(activeSettings?.style || 'dock').toLowerCase();
    stylePickerFlyout.querySelectorAll('.tb-style-card').forEach(card => {
      const cardStyle = String(card.dataset.style || 'dock').toLowerCase();
      const isActive = currentStyleLower === cardStyle &&
        (cardStyle !== 'dock' || card.dataset.theme === currentTheme);
      card.classList.toggle('is-active', isActive);
      const check = card.querySelector('.tb-style-check');
      if (check) check.classList.toggle('hidden', !isActive);
    });

    stylePickerFlyout.classList.remove('hidden');
    openFlyoutCanvas(stylePickerFlyout);
  }

  function hideStylePicker() {
    if (stylePickerFlyout) stylePickerFlyout.classList.add('hidden');
    if (!IS_POPUP_ROLE && barRemotePopupState.kind === 'style-picker') {
      closeRemotePopup();
    } else if (IS_POPUP_ROLE) {
      notifyPopupClosedIfNeeded();
    }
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
      const isTahoeMenuBar = newStyle === 'macos-tahoe-dock';
      hideStylePicker();
      // The manager normalizes and broadcasts the complete layout to all surfaces.
      window.taskbar?.saveSettings?.({
        theme: newTheme, style: newStyle, macDockEnabled: isTahoeMenuBar,
        ...(isTahoeMenuBar ? { macDockPreviousStyle: activeSettings?.style === newStyle
          ? activeSettings.macDockPreviousStyle : activeSettings?.style || 'dock' } : {})
      });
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

  const macMenuEntries = [
    ['app', tahoeMenuApp],
    ['file', tahoeMenuFile],
    ['edit', tahoeMenuEdit],
    ['view', tahoeMenuView],
    ['window', tahoeMenuWindow],
    ['help', tahoeMenuHelp]
  ];
  for (const [mId, mBtn] of macMenuEntries) {
    if (!mBtn) continue;
    mBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      showMacMenu(mId, mBtn);
    });
    mBtn.addEventListener('mouseenter', () => {
      if (!IS_POPUP_ROLE && barRemotePopupState.open && barRemotePopupState.kind === 'mac-menu' &&
          barRemotePopupState.ownerKey !== `mac-menu:${mId}`) {
        showMacMenu(mId, mBtn, { switchOnly: true });
      }
    });
  }

  if (weatherWidget) {
    weatherWidget.addEventListener('click', (e) => {
      e.stopPropagation();
      window.taskbar?.launchApp?.('msnweather:');
    });
  }

  // 7d. Quick Settings Flyout Controller (Windows 11 Action Center)
  function toggleQuickSettings(anchorEl, subView = 'main') {
    if (IS_POPUP_ROLE && !quickSettingsFlyout) return;
    const wantedView = subView || 'main';
    if (!IS_POPUP_ROLE) {
      const curView = barRemotePopupState.subView || 'main';
      if (barRemotePopupState.open && barRemotePopupState.kind === 'quick-settings' && curView === wantedView) {
        hideQuickSettings();
      } else {
        showQuickSettings(anchorEl, wantedView);
      }
      return;
    }
    if (quickSettingsFlyout.classList.contains('hidden')) {
      showQuickSettings(anchorEl, wantedView);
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
  const qsBtScanNearby = document.getElementById('tbQsBtScanNearby');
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
    if (IS_POPUP_ROLE) {
      window.taskbar?.setFocusable?.(false);
      schedulePopupResize(quickSettingsFlyout, getQsTargetWidth());
    }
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
    schedulePopupResize(quickSettingsFlyout, getQsTargetWidth());
    window.taskbar?.setFocusable?.(true)?.then?.(() => {
      setTimeout(() => qsWifiPassInput?.focus(), 30);
    }).catch?.((err) => { console.warn('[Taskbar UI] Wi-Fi auth setFocusable failed:', err?.message || err); });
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
        if (qsWifiAuthConnect) {
          qsWifiAuthConnect.disabled = false;
          qsWifiAuthConnect.textContent = 'Connect';
        }
        if (qsWifiAuthError) {
          qsWifiAuthError.textContent = res?.why || 'Enterprise 802.1X sign-in requires configuring credentials in Windows Wi-Fi panel.';
          qsWifiAuthError.classList.remove('hidden');
        }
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
    if (notificationSection && notificationSection.parentElement === quickSettingsFlyout) {
      notificationSection.classList.toggle('hidden', viewName !== 'main');
    }
    if (IS_POPUP_ROLE && document.body?.classList?.contains('mac-desktop-enabled')) {
      const subGlassMap = { main: 'ccMain', wifi: 'qsWifi', bt: 'qsBt', audio: 'qsAudio', vpn: 'qsVpn', a11y: 'qsA11y' };
      const glassKey = subGlassMap[viewName || 'main'];
      if (glassKey) ensurePopupGlass(glassKey);
      if ((viewName || 'main') === 'main') ensurePopupGlass('ncCard');
    }
    if (IS_POPUP_ROLE && quickSettingsFlyout && !quickSettingsFlyout.classList.contains('hidden')) {
      schedulePopupResize(quickSettingsFlyout, getQsTargetWidth(), { reset: true });
    }
  }

  function applyNetStatePayload(net) {
    if (qsWifiCard && !ccPendingOps.has('wifi')) qsWifiCard.classList.remove('is-pending');
    if (qsBtCard && !ccPendingOps.has('bt')) qsBtCard.classList.remove('is-pending');
    if (qsAirplaneCard && !ccPendingOps.has('airplane')) qsAirplaneCard.classList.remove('is-pending');
    if (!net || net.none) {
      if (qsWifiStatus && (qsWifiStatus.textContent === 'Turning on...' || qsWifiStatus.textContent === 'Turning off...')) {
        qsWifiStatus.textContent = hasWifiAdapter ? (currentWifiOn ? 'On' : 'Off') : 'No adapter';
      }
      return;
    }
    if (net.internetLevel) currentInternetLevel = net.internetLevel;
    if (net.wifi) {
      hasWifiAdapter = net.wifi.hasAdapter !== false;
      currentWifiOn = hasWifiAdapter && (net.wifi.on !== false);
      const hasSsid = Boolean(net.wifi.connected && net.wifi.ssid);
      const limitedInternet = (net.internetLevel && net.internetLevel !== 'InternetAccess' && net.internetLevel !== 'Unknown');
      if (qsWifiCard) qsWifiCard.classList.toggle('is-active', Boolean(hasWifiAdapter && currentWifiOn && (hasSsid || !net.wired)));
      if (qsWifiSubToggle) {
        qsWifiSubToggle.classList.toggle('is-on', currentWifiOn);
        qsWifiSubToggle.setAttribute('aria-checked', String(currentWifiOn));
        qsWifiSubToggle.disabled = !hasWifiAdapter;
      }
      if (qsWifiStatus) {
        qsWifiStatus.textContent = !hasWifiAdapter
          ? (net.wired ? 'Ethernet connected' : 'No adapter')
          : (!currentWifiOn
            ? (net.wired ? 'Off · Ethernet' : 'Off')
            : (hasSsid
              ? (limitedInternet ? `${net.wifi.ssid} · No internet` : net.wifi.ssid)
              : (net.wired ? 'Not connected · Ethernet' : 'Not connected')));
      }
      if (tbWifiItem) {
        const iconSvg = tbWifiItem.querySelector('svg');
        if (!hasWifiAdapter) {
          tbWifiItem.dataset.tooltip = net.wired ? 'Ethernet · Connected' : 'No Wi-Fi adapter';
          if (iconSvg) iconSvg.innerHTML = '<path d="M5 12.55a11 11 0 0 1 14.08 0" opacity="0.35"/><line x1="2" y1="2" x2="22" y2="22" stroke-width="2"/>';
        } else if (!currentWifiOn) {
          tbWifiItem.dataset.tooltip = net.wired ? 'Ethernet · Wi-Fi Off' : 'Wi-Fi Off';
          if (iconSvg) iconSvg.innerHTML = '<path d="M5 12.55a11 11 0 0 1 14.08 0" opacity="0.35"/><line x1="2" y1="2" x2="22" y2="22" stroke-width="2"/>';
        } else if (hasSsid) {
          tbWifiItem.dataset.tooltip = limitedInternet ? `${net.wifi.ssid} · No internet access` : `${net.wifi.ssid} · Connected`;
          if (iconSvg) iconSvg.innerHTML = '<path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20" stroke-width="3"/>';
        } else {
          tbWifiItem.dataset.tooltip = net.wired ? 'Ethernet · Wi-Fi Disconnected' : 'Wi-Fi Disconnected';
          if (iconSvg) iconSvg.innerHTML = '<path d="M5 12.55a11 11 0 0 1 14.08 0" opacity="0.45"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0" opacity="0.45"/><circle cx="12" cy="19.5" r="1.2" fill="currentColor" stroke="none"/>';
        }
      }
    }
    if (net.bt) {
      const hasBtAdapter = net.bt.hasAdapter !== false;
      currentBtOn = hasBtAdapter && (net.bt.on !== false);
      const btDevices = Array.isArray(net.bt.devices) ? net.bt.devices : [];
      if (qsBtCard) qsBtCard.classList.toggle('is-active', hasBtAdapter && currentBtOn);
      if (qsBtSubToggle) {
        qsBtSubToggle.classList.toggle('is-on', currentBtOn);
        qsBtSubToggle.setAttribute('aria-checked', String(currentBtOn));
        qsBtSubToggle.disabled = !hasBtAdapter;
      }
      if (qsBtStatus) {
        qsBtStatus.textContent = !hasBtAdapter
          ? 'No adapter'
          : (!currentBtOn
            ? 'Off'
            : (btDevices.length > 0 ? btDevices[0] : 'On'));
      }
      if (btnMacBt) {
        btnMacBt.dataset.tooltip = !hasBtAdapter
          ? 'Bluetooth: No adapter'
          : (!currentBtOn
            ? 'Bluetooth: Off'
            : (btDevices.length > 0 ? `Bluetooth: ${btDevices.join(', ')}` : 'Bluetooth: On'));
        btnMacBt.style.opacity = (hasBtAdapter && currentBtOn) ? '1' : '0.52';
      }
    }
    currentAirplaneOn = (typeof net.airplaneOn === 'boolean')
      ? net.airplaneOn
      : Boolean(hasWifiAdapter && !currentWifiOn && !currentBtOn);
    if (qsAirplaneCard) qsAirplaneCard.classList.toggle('is-active', currentAirplaneOn);
    if (qsAirplaneStatus) qsAirplaneStatus.textContent = currentAirplaneOn ? 'On' : 'Off';
  }

  let netStateSeq = 0;
  function syncNetState() {
    if (window.taskbar?.getNetState) {
      const seq = ++netStateSeq;
      window.taskbar.getNetState().then((res) => {
        if (seq !== netStateSeq) return;
        applyNetStatePayload(res);
      }).catch((err) => {
        if (seq !== netStateSeq) return;
        console.warn('[Taskbar UI] getNetState failed:', err?.message || err);
        if (qsWifiStatus && qsWifiStatus.textContent === 'Checking...') qsWifiStatus.textContent = 'Unavailable';
        if (qsBtStatus && qsBtStatus.textContent === 'Checking...') qsBtStatus.textContent = 'Unavailable';
      });
    }
  }
  window.taskbar?.onNetStateUpdated?.((net) => {
    applyNetStatePayload(net);
  });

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

  let wifiScanGen = 0;
  let btListGen = 0;
  let cachedWifiScanData = null;
  let cachedBtDevicesData = null;

  function renderSubpanelFeedback(hostEl, msg, retryFn, settingsFn, settingsLabel = 'Open Windows Settings') {
    if (!hostEl) return;
    hostEl.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'tb-qs-subempty';
    box.textContent = msg;
    const actions = document.createElement('div');
    actions.className = 'tb-qs-sub-retry-row';
    if (typeof retryFn === 'function') {
      const rBtn = document.createElement('button');
      rBtn.type = 'button';
      rBtn.className = 'tb-qs-sub-retry-btn';
      rBtn.textContent = 'Retry';
      rBtn.addEventListener('click', (e) => { e.stopPropagation(); retryFn(); });
      actions.appendChild(rBtn);
    }
    if (typeof settingsFn === 'function') {
      const sBtn = document.createElement('button');
      sBtn.type = 'button';
      sBtn.className = 'tb-qs-sub-retry-btn';
      sBtn.textContent = settingsLabel;
      sBtn.addEventListener('click', (e) => { e.stopPropagation(); settingsFn(); });
      actions.appendChild(sBtn);
    }
    if (actions.childElementCount > 0) box.appendChild(actions);
    hostEl.appendChild(box);
  }

  function prependSubpanelNotice(hostEl, msg, actions = []) {
    if (!hostEl || !msg) return;
    const prev = hostEl.querySelector('.tb-qs-inline-banner');
    if (prev) prev.remove();
    const banner = document.createElement('div');
    banner.className = 'tb-qs-inline-banner';
    const txt = document.createElement('div');
    txt.textContent = msg;
    banner.appendChild(txt);
    if (Array.isArray(actions) && actions.length > 0) {
      const actRow = document.createElement('div');
      actRow.className = 'tb-qs-inline-banner-actions';
      for (const a of actions) {
        if (!a || !a.label) continue;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'tb-qs-sub-retry-btn';
        b.textContent = a.label;
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          a.onClick?.();
        });
        actRow.appendChild(b);
      }
      banner.appendChild(actRow);
    }
    hostEl.prepend(banner);
  }

  function renderWifiRows(data) {
    if (!qsWifiList) return;
    const list = Array.isArray(data?.networks) ? data.networks : [];
    qsWifiList.innerHTML = '';
    if (Array.isArray(data?.adapters) && data.adapters.length > 1 && data?.adapterName) {
      const adLbl = document.createElement('div');
      adLbl.className = 'tb-qs-section-label';
      adLbl.textContent = `Adapter: ${data.adapterName}`;
      qsWifiList.appendChild(adLbl);
    }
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
            prependSubpanelNotice(qsWifiList, 'Enterprise (802.1X) sign-in is handled through Windows Wi-Fi panel.', [
              {
                label: 'Windows Wi-Fi panel',
                onClick: () => { hideQuickSettings(); invokeWithFallback(window.taskbar?.openWindowsWifiPanel?.(), 'openWindowsWifiPanel'); }
              }
            ]);
            requestQsFitAfterAsync();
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
            actBtn.disabled = false;
            actBtn.textContent = 'Connect';
            prependSubpanelNotice(qsWifiList, res.why || 'Enterprise (802.1X) authentication requires Windows Wi-Fi panel.', [
              {
                label: 'Windows Wi-Fi panel',
                onClick: () => { hideQuickSettings(); invokeWithFallback(window.taskbar?.openWindowsWifiPanel?.(), 'openWindowsWifiPanel'); }
              }
            ]);
            requestQsFitAfterAsync();
          } else if (res?.needsCredentials) {
            actBtn.disabled = false;
            actBtn.textContent = 'Connect';
            openWifiAuthDrawer(net, res?.why || '');
          } else if (res && res.ok === false) {
            actBtn.disabled = false;
            actBtn.textContent = net.connected ? 'Disconnect' : 'Connect';
            prependSubpanelNotice(qsWifiList, res.why || 'Unable to change Wi-Fi connection.');
            requestQsFitAfterAsync();
          } else {
            setTimeout(() => {
              syncNetState();
              loadWifiNetworksList({ activeScan: false, keepList: true });
            }, 350);
          }
        }).catch(() => {
          actBtn.disabled = false;
          actBtn.textContent = net.connected ? 'Disconnect' : 'Connect';
          prependSubpanelNotice(qsWifiList, 'Wi-Fi operation failed. Please try again.');
        });
      });
      qsWifiList.appendChild(row);
    });
    requestQsFitAfterAsync();
  }

  function loadWifiNetworksList(opts = {}) {
    if (!qsWifiList) return;
    const gen = ++wifiScanGen;
    const activeScan = opts.activeScan === true;
    if (qsWifiRefresh) qsWifiRefresh.classList.add('is-spinning');
    if (qsWifiSubToggle) {
      qsWifiSubToggle.disabled = !hasWifiAdapter;
      qsWifiSubToggle.classList.toggle('is-on', currentWifiOn);
      qsWifiSubToggle.setAttribute('aria-checked', String(currentWifiOn));
    }
    if (!currentWifiOn && hasWifiAdapter && !opts.forceScan) {
      qsWifiList.innerHTML = '<div class="tb-qs-subempty">Wi-Fi is turned off. Turn it on above to view nearby networks.</div>';
      requestQsFitAfterAsync();
    } else if (cachedWifiScanData && Array.isArray(cachedWifiScanData.networks) && cachedWifiScanData.networks.length > 0 && !opts.clearFirst) {
      if (qsWifiList.childElementCount === 0 || opts.preferCachedRender !== false) {
        renderWifiRows(cachedWifiScanData);
      }
    } else if (!opts.keepList || qsWifiList.childElementCount === 0) {
      qsWifiList.innerHTML = '<div class="tb-qs-subempty">Loading Wi-Fi networks...</div>';
    }
    window.taskbar?.scanWifi?.(activeScan).then(data => {
      if (gen !== wifiScanGen) return;
      if (qsWifiRefresh) qsWifiRefresh.classList.remove('is-spinning');
      if (data && data.ok !== false) cachedWifiScanData = data;
      if (data?.hasAdapter === false) {
        hasWifiAdapter = false;
        if (qsWifiSubToggle) {
          qsWifiSubToggle.classList.remove('is-on');
          qsWifiSubToggle.disabled = true;
        }
        renderSubpanelFeedback(
          qsWifiList,
          data?.why || 'No wireless adapter detected on this PC.',
          null,
          () => { hideQuickSettings(); invokeWithFallback(window.taskbar?.openWindowsWifiPanel?.(), 'openWindowsWifiPanel'); },
          'Network Settings'
        );
        requestQsFitAfterAsync();
        return;
      }
      hasWifiAdapter = true;
      const isOn = Boolean(data?.on) && !data?.hardwareOff;
      if (qsWifiSubToggle) {
        qsWifiSubToggle.disabled = Boolean(data?.hardwareOff);
        qsWifiSubToggle.classList.toggle('is-on', isOn);
        qsWifiSubToggle.setAttribute('aria-checked', String(isOn));
      }
      if (data?.hardwareOff) {
        qsWifiList.innerHTML = '<div class="tb-qs-subempty">Wi-Fi hardware radio switch is turned off.</div>';
        requestQsFitAfterAsync();
        return;
      }
      if (data?.serviceInactive) {
        renderSubpanelFeedback(
          qsWifiList,
          data.why || 'Windows WLAN AutoConfig service (WlanSvc) is not running.',
          () => loadWifiNetworksList(),
          () => { hideQuickSettings(); invokeWithFallback(window.taskbar?.openWindowsWifiPanel?.(), 'openWindowsWifiPanel'); },
          'Network Settings'
        );
        requestQsFitAfterAsync();
        return;
      }
      if (data?.locationPermissionDenied) {
        renderSubpanelFeedback(
          qsWifiList,
          data.why || 'Windows Location Services access is required to scan Wi-Fi networks.',
          () => loadWifiNetworksList(),
          () => { hideQuickSettings(); window.taskbar?.openSystemTool?.('location'); },
          'Location Settings'
        );
        requestQsFitAfterAsync();
        return;
      }
      if (!isOn) {
        qsWifiList.innerHTML = '<div class="tb-qs-subempty">Wi-Fi is turned off. Turn it on above to view nearby networks.</div>';
        requestQsFitAfterAsync();
        return;
      }
      const list = Array.isArray(data?.networks) ? data.networks : [];
      if (list.length === 0) {
        renderSubpanelFeedback(
          qsWifiList,
          data?.why || 'No Wi-Fi networks found nearby.',
          () => loadWifiNetworksList(),
          () => { hideQuickSettings(); invokeWithFallback(window.taskbar?.openWindowsWifiPanel?.(), 'openWindowsWifiPanel'); },
          'Network Settings'
        );
        requestQsFitAfterAsync();
        return;
      }
      renderWifiRows(data);
    }).catch(() => {
      if (gen !== wifiScanGen) return;
      if (qsWifiRefresh) qsWifiRefresh.classList.remove('is-spinning');
      renderSubpanelFeedback(
        qsWifiList,
        'Unable to scan Wi-Fi right now.',
        () => loadWifiNetworksList(),
        () => { hideQuickSettings(); invokeWithFallback(window.taskbar?.openWindowsWifiPanel?.(), 'openWindowsWifiPanel'); },
        'Network Settings'
      );
      requestQsFitAfterAsync();
    });
  }

  function loadBtDevicesList(opts = {}) {
    if (!qsBtList) return;
    const gen = ++btListGen;
    const includeDiscoverable = opts.discoverable === true;
    if (qsBtRefresh) qsBtRefresh.classList.add('is-spinning');
    if (qsBtScanNearby) qsBtScanNearby.disabled = includeDiscoverable;
    if (qsBtSubToggle) {
      qsBtSubToggle.disabled = false;
      qsBtSubToggle.classList.toggle('is-on', currentBtOn);
      qsBtSubToggle.setAttribute('aria-checked', String(currentBtOn));
    }
    if (!currentBtOn && !opts.forceScan) {
      qsBtList.innerHTML = '<div class="tb-qs-subempty">Bluetooth is turned off. Turn it on above to connect or pair devices.</div>';
      requestQsFitAfterAsync();
    } else if (!opts.keepList || qsBtList.childElementCount === 0) {
      qsBtList.innerHTML = `<div class="tb-qs-subempty">${includeDiscoverable ? 'Scanning paired and nearby Bluetooth devices...' : 'Loading paired Bluetooth devices...'}</div>`;
    }
    window.taskbar?.getBtDevices?.(includeDiscoverable).then(data => {
      if (gen !== btListGen) return;
      if (qsBtRefresh) qsBtRefresh.classList.remove('is-spinning');
      if (qsBtScanNearby) qsBtScanNearby.disabled = false;
      if (data && data.ok !== false) cachedBtDevicesData = data;
      if (data?.hasAdapter === false) {
        if (qsBtSubToggle) {
          qsBtSubToggle.classList.remove('is-on');
          qsBtSubToggle.disabled = true;
        }
        renderSubpanelFeedback(
          qsBtList,
          data?.why || 'No Bluetooth adapter detected on this PC.',
          null,
          () => { hideQuickSettings(); window.taskbar?.launchApp?.('ms-settings:bluetooth'); },
          'Bluetooth Settings'
        );
        requestQsFitAfterAsync();
        return;
      }
      if (qsBtSubToggle) {
        qsBtSubToggle.disabled = false;
        qsBtSubToggle.setAttribute('aria-checked', String(Boolean(data?.on)));
      }
      const isOn = Boolean(data?.on);
      if (qsBtSubToggle) qsBtSubToggle.classList.toggle('is-on', isOn);
      if (!isOn) {
        qsBtList.innerHTML = '<div class="tb-qs-subempty">Bluetooth is turned off. Turn it on above to connect or pair devices.</div>';
        requestQsFitAfterAsync();
        return;
      }
      const pairedList = Array.isArray(data?.paired) ? data.paired : (Array.isArray(data?.devices) ? data.devices.filter(d => d.paired !== false) : []);
      const availList = Array.isArray(data?.available) ? data.available : (Array.isArray(data?.devices) ? data.devices.filter(d => d.paired === false) : []);
      if (pairedList.length === 0 && availList.length === 0) {
        renderSubpanelFeedback(
          qsBtList,
          'No paired or nearby discoverable Bluetooth devices found.',
          () => loadBtDevicesList({ discoverable: true }),
          () => { hideQuickSettings(); window.taskbar?.launchApp?.('ms-settings:bluetooth'); },
          'More Bluetooth settings'
        );
        requestQsFitAfterAsync();
        return;
      }
      qsBtList.innerHTML = '';

      const renderBtRow = (dev, isPaired) => {
        const row = document.createElement('div');
        row.className = `tb-qs-subrow ${dev.connected ? 'is-connected' : ''}`;
        const iconSvg = dev.kind === 'audio'
          ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>'
          : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6.5 6.5 17.5 17.5 12 23 12 1 17.5 6.5 6.5 17.5"/></svg>';
        const battPart = (typeof dev.battery === 'number' && dev.battery >= 0) ? ` \u2022 ${dev.battery}%` : '';
        const metaTxt = isPaired
          ? `${dev.connected ? 'Connected' : 'Paired'}${battPart}`
          : `${dev.kind === 'ble' ? 'BLE' : 'Bluetooth'} \u2022 Ready to pair`;
        row.innerHTML = `
          <div class="tb-qs-subrow-icon">${iconSvg}</div>
          <div class="tb-qs-subrow-info">
            <span class="tb-qs-subrow-name">${escHtml(dev.name || 'Bluetooth Device')}</span>
            <span class="tb-qs-subrow-meta">${escHtml(metaTxt)}</span>
          </div>
          ${isPaired && !dev.connected ? '<button type="button" class="tb-qs-sub-action is-secondary tb-bt-unpair-btn" title="Remove device">Forget</button>' : ''}
          <button type="button" class="tb-qs-sub-action ${dev.connected ? '' : 'is-primary'}">${isPaired ? (dev.connected ? 'Disconnect' : 'Connect') : 'Pair'}</button>
        `;
        const unpairBtn = row.querySelector('.tb-bt-unpair-btn');
        unpairBtn?.addEventListener('click', (e) => {
          e.stopPropagation();
          unpairBtn.disabled = true;
          unpairBtn.textContent = '...';
          window.taskbar?.unpairBtDevice?.(dev.id).then(res => {
            if (res?.ok) {
              syncNetState();
              loadBtDevicesList({ discoverable: false, keepList: true });
            } else {
              unpairBtn.disabled = false;
              unpairBtn.textContent = 'Forget';
              prependSubpanelNotice(qsBtList, res?.why || 'Unable to remove device.');
              requestQsFitAfterAsync();
            }
          }).catch(() => {
            unpairBtn.disabled = false;
            unpairBtn.textContent = 'Forget';
          });
        });

        const actBtn = row.querySelector('.tb-qs-sub-action:not(.tb-bt-unpair-btn)');
        actBtn?.addEventListener('click', (e) => {
          e.stopPropagation();
          actBtn.disabled = true;
          if (!isPaired) {
            actBtn.textContent = 'Pairing...';
            window.taskbar?.pairBtDevice?.(dev.id).then(res => {
              if (res?.ok) {
                syncNetState();
                loadBtDevicesList({ discoverable: true, keepList: true });
              } else {
                actBtn.disabled = false;
                actBtn.textContent = 'Pair';
                prependSubpanelNotice(
                  qsBtList,
                  res?.why || 'Could not pair device.',
                  res?.pairingRequiresSettings
                    ? [{ label: 'More Bluetooth settings', onClick: () => { hideQuickSettings(); window.taskbar?.launchApp?.('ms-settings:bluetooth'); } }]
                    : []
                );
                requestQsFitAfterAsync();
              }
            }).catch(() => {
              actBtn.disabled = false;
              actBtn.textContent = 'Pair';
            });
            return;
          }
          actBtn.textContent = dev.connected ? 'Disconnecting...' : 'Connecting...';
          window.taskbar?.toggleBtDevice?.(dev.id, !dev.connected).then(res => {
            if (res?.ok) {
              setTimeout(() => {
                syncNetState();
                loadBtDevicesList({ discoverable: false, keepList: true });
              }, 350);
            } else {
              actBtn.disabled = false;
              actBtn.textContent = dev.connected ? 'Disconnect' : 'Connect';
              prependSubpanelNotice(
                qsBtList,
                res?.why || 'Windows requires managing this device profile in Bluetooth settings.',
                [{ label: 'More Bluetooth settings', onClick: () => { hideQuickSettings(); window.taskbar?.launchApp?.('ms-settings:bluetooth'); } }]
              );
              requestQsFitAfterAsync();
            }
          }).catch(() => {
            actBtn.disabled = false;
            actBtn.textContent = dev.connected ? 'Disconnect' : 'Connect';
            prependSubpanelNotice(qsBtList, 'Bluetooth device request failed.');
          });
        });
        qsBtList.appendChild(row);
      };

      if (pairedList.length > 0) {
        const lbl = document.createElement('div');
        lbl.className = 'tb-qs-section-label';
        lbl.textContent = 'Paired devices';
        qsBtList.appendChild(lbl);
        pairedList.forEach(d => renderBtRow(d, true));
      }
      if (availList.length > 0) {
        const lbl2 = document.createElement('div');
        lbl2.className = 'tb-qs-section-label';
        lbl2.textContent = 'Nearby devices';
        qsBtList.appendChild(lbl2);
        availList.forEach(d => renderBtRow(d, false));
      }
      requestQsFitAfterAsync();
    }).catch(() => {
      if (gen !== btListGen) return;
      if (qsBtRefresh) qsBtRefresh.classList.remove('is-spinning');
      if (qsBtScanNearby) qsBtScanNearby.disabled = false;
      renderSubpanelFeedback(
        qsBtList,
        'Unable to list Bluetooth devices.',
        () => loadBtDevicesList({ discoverable: true }),
        () => { hideQuickSettings(); window.taskbar?.launchApp?.('ms-settings:bluetooth'); },
        'More Bluetooth settings'
      );
      requestQsFitAfterAsync();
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
    if (IS_POPUP_ROLE || isWindowSuspended) return;
    if (!window.taskbar?.getWeather) return;
    lastWeatherSyncAt = Date.now();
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
    }).catch((err) => { console.warn('[Taskbar UI] getWeather failed:', err?.message || err); });
  }

  function scheduleWeatherSync(immediateIfStale = false) {
    if (weatherSyncTimer) {
      clearTimeout(weatherSyncTimer);
      weatherSyncTimer = null;
    }
    if (IS_POPUP_ROLE || isWindowSuspended) return;
    const intervalMs = 10 * 60 * 1000;
    const age = Date.now() - lastWeatherSyncAt;
    if (immediateIfStale && (lastWeatherSyncAt === 0 || age >= intervalMs)) {
      syncWeatherState();
    }
    weatherSyncTimer = setTimeout(() => {
      weatherSyncTimer = null;
      if (IS_POPUP_ROLE || isWindowSuspended) return;
      syncWeatherState();
      scheduleWeatherSync(false);
    }, intervalMs);
  }

  function syncBrightnessInfo(info) {
    const supported = info ? (info.supported !== false && info.level !== null) : false;
    const val = Number(info?.level);
    if (qsBrightnessRow) qsBrightnessRow.classList.toggle('is-unsupported', !supported);
    if (qsBrightnessUnsupported) qsBrightnessUnsupported.classList.toggle('hidden', supported);
    if (qsBrightnessRange) qsBrightnessRange.disabled = !supported;
    if (!supported || !Number.isFinite(val)) {
      if (qsBrightnessVal) qsBrightnessVal.textContent = 'N/A';
      return;
    }
    currentBrightness = Math.max(0, Math.min(100, Math.round(val)));
    if (qsBrightnessRange) {
      qsBrightnessRange.value = currentBrightness;
      qsBrightnessRange.style.setProperty('--slider-pct', `${currentBrightness}%`);
    }
    if (qsBrightnessVal) qsBrightnessVal.textContent = `${currentBrightness}%`;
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
        requestQsFitAfterAsync();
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
      requestQsFitAfterAsync();
    }).catch(() => {
      if (qsVpnRefresh) qsVpnRefresh.classList.remove('is-spinning');
      qsVpnList.innerHTML = '<div class="tb-qs-subempty">Unable to read VPN status.</div>';
      requestQsFitAfterAsync();
    });
  }

  function applyFocusDnd(dndOn) {
    focusDndActive = Boolean(dndOn);
    if (qsFocusCard) qsFocusCard.classList.toggle('is-active', focusDndActive);
    if (qsFocusStatus) qsFocusStatus.textContent = focusDndActive ? 'On' : 'Off';
    if (notifDndBanner) notifDndBanner.classList.toggle('hidden', !focusDndActive);
    renderNotifBadge();
  }

  function showQuickSettings(anchorEl, subView = 'main') {
    if (IS_POPUP_ROLE && !quickSettingsFlyout) return;
    const target = anchorEl || btnVolume || tbWifiItem;
    const isMacCc = Boolean(document.body?.classList.contains('mac-desktop-enabled'));
    const qsW = isMacCc ? MAC_CONTROL_CENTER_WIDTH : 376;
    const qsH = isMacCc
      ? ((subView && subView !== 'main') ? MAC_CONTROL_CENTER_SUB_HEIGHT : MAC_CONTROL_CENTER_MAIN_HEIGHT)
      : 640;
    if (!IS_POPUP_ROLE) {
      requestRemotePopup('quick-settings', target, {
        ownerKey: 'quick-settings',
        width: qsW,
        height: qsH,
        align: isMacCc ? 'tray' : 'center',
        payload: { subView }
      });
      return;
    }
    closeOtherFlyouts(quickSettingsFlyout);
    macNotifsExpanded = false;
    // Mount Notifications as a separate coordinated Liquid Glass card below Control Center in Mac Mode.
    if (notificationSection && isMacCc) {
      document.body.dataset.nativeAcrylic = 'off';
      if (tbGlassHandles.qs) {
        tbGlassHandles.qs.unmount();
        tbGlassHandles.qs = null;
      }
      quickSettingsFlyout.append(notificationSection);
      notificationSection.classList.toggle('hidden', (subView || 'main') !== 'main');
      renderNotifList();
      ensurePopupGlass('ccMain');
      ensurePopupGlass('ncCard');
    } else {
      restoreNotificationSection();
      notificationSection?.classList.remove('hidden');
      ensurePopupGlass('qs');
    }
    setQsSubView(subView || 'main');
    handleMediaUpdate(latestMediaPayload);
    quickSettingsFlyout.scrollTop = 0;
    const activeQsView = quickSettingsFlyout.querySelector('.tb-qs-view:not(.hidden)');
    if (activeQsView) activeQsView.scrollTop = 0;
    if (subView === 'wifi') {
      syncNetState();
      loadWifiNetworksList({ activeScan: false, keepList: true });
    } else if (subView === 'bt') {
      syncNetState();
      loadBtDevicesList({ discoverable: false, keepList: true });
    } else if (subView === 'audio') {
      loadAudioDevicesList();
    } else if (subView === 'vpn') {
      loadVpnList();
    } else {
      syncNetState();
      window.taskbar?.getVolume?.().then(syncVolumeState).catch((err) => { console.warn('[Taskbar UI] QS getVolume failed:', err?.message || err); });
      window.taskbar?.getDarkMode?.().then(syncDarkModeState).catch(() => {});
      window.taskbar?.getPowerMode?.().then(syncPowerModeState).catch(() => {});
      if (window.taskbar?.getBrightnessInfo) {
        window.taskbar.getBrightnessInfo().then(syncBrightnessInfo).catch((err) => { console.warn('[Taskbar UI] QS getBrightnessInfo failed:', err?.message || err); });
      } else {
        window.taskbar?.getBrightness?.().then(val => {
          if (typeof val === 'number') syncBrightnessInfo({ supported: true, level: val });
        }).catch((err) => { console.warn('[Taskbar UI] QS getBrightness failed:', err?.message || err); });
      }
      window.taskbar?.getNightLight?.().then(res => syncNightLightState(res?.active)).catch((err) => { console.warn('[Taskbar UI] QS getNightLight failed:', err?.message || err); });
      window.taskbar?.getHotspot?.().then(applyHotspotState).catch((err) => { console.warn('[Taskbar UI] QS getHotspot failed:', err?.message || err); });
      window.taskbar?.getVpnList?.().then(applyVpnSummary).catch((err) => { console.warn('[Taskbar UI] QS getVpnList failed:', err?.message || err); });
      window.taskbar?.getBatteryStatus?.().then(applyBatteryPayload).catch((err) => { console.warn('[Taskbar UI] QS getBatteryStatus failed:', err?.message || err); });
    }
    quickSettingsFlyout.classList.remove('hidden');

    positionFlyout(quickSettingsFlyout, target, { width: qsW, align: 'center', gap: 6, margin: 10 });
    openFlyoutCanvas(quickSettingsFlyout);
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
      requestQsFitAfterAsync();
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
          Promise.resolve(window.taskbar?.setAudioDevice?.(dev.id)).then((res) => {
            if (res && res.ok === false) {
              console.warn('[Taskbar UI] setAudioDevice rejected:', res.reason || 'failed');
              if (res.fallback) window.taskbar?.openSystemTool?.(res.fallback);
              return;
            }
            if (cachedAudioDevices?.playback) {
              cachedAudioDevices.playback.forEach(d => { d.isDefault = (d.id === dev.id); });
            }
            renderAudioDevicesList();
          }).catch((err) => console.warn('[Taskbar UI] setAudioDevice failed:', err?.message || err));
        }
      });
      qsAudioList.appendChild(row);
    });
    requestQsFitAfterAsync();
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
    wifiScanGen++;
    btListGen++;
    if (qsWifiRefresh) qsWifiRefresh.classList.remove('is-spinning');
    if (qsBtRefresh) qsBtRefresh.classList.remove('is-spinning');
    if (qsAudioRefresh) qsAudioRefresh.classList.remove('is-spinning');
    if (qsVpnRefresh) qsVpnRefresh.classList.remove('is-spinning');
    if (qsBtScanNearby) qsBtScanNearby.disabled = false;
    clearQsMainFeedback();
    closeWifiAuthDrawer();
    macNotifsExpanded = false;
    if (quickSettingsFlyout) quickSettingsFlyout.classList.add('hidden');
    if (notificationSection && notificationSection.parentElement === quickSettingsFlyout) {
      notificationSection.classList.remove('hidden');
      restoreNotificationSection();
    }
    if (!IS_POPUP_ROLE && barRemotePopupState.kind === 'quick-settings') {
      closeRemotePopup();
    } else if (IS_POPUP_ROLE) {
      suppressRemoteCloseDepth += 1;
      try {
        setQsSubView('main');
      } finally {
        suppressRemoteCloseDepth = Math.max(0, suppressRemoteCloseDepth - 1);
      }
      notifyPopupClosedIfNeeded();
    }
  }

  const qsMainFeedback = document.getElementById('tbQsMainFeedback');
  let qsMainFeedbackTimer = null;
  const ccPendingOps = new Map();
  const ccOpSeq = new Map();

  function clearQsMainFeedback() {
    if (qsMainFeedbackTimer) {
      clearTimeout(qsMainFeedbackTimer);
      qsMainFeedbackTimer = null;
    }
    if (qsMainFeedback) {
      qsMainFeedback.classList.add('hidden');
      qsMainFeedback.innerHTML = '';
    }
  }

  function showQsMainFeedback(msg, settingsUri = '', settingsLabel = 'Open Settings') {
    if (!qsMainFeedback || !msg) return;
    if (qsMainFeedbackTimer) {
      clearTimeout(qsMainFeedbackTimer);
      qsMainFeedbackTimer = null;
    }
    qsMainFeedback.innerHTML = '';
    const txt = document.createElement('span');
    txt.className = 'tb-cc-feedback-text';
    txt.textContent = msg;
    qsMainFeedback.appendChild(txt);
    if (settingsUri) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tb-cc-feedback-action';
      btn.textContent = settingsLabel;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        window.taskbar?.launchApp?.(settingsUri);
        hideQuickSettings();
      });
      qsMainFeedback.appendChild(btn);
    }
    qsMainFeedback.classList.remove('hidden');
    qsMainFeedbackTimer = setTimeout(() => {
      qsMainFeedbackTimer = null;
      clearQsMainFeedback();
    }, 5200);
  }

  function beginControlOp(key, cardEl, timeoutMs = 7000, onTimeout = null) {
    if (ccPendingOps.get(key)) return null;
    const seq = (ccOpSeq.get(key) || 0) + 1;
    ccOpSeq.set(key, seq);
    if (cardEl) cardEl.classList.add('is-pending');
    const timer = setTimeout(() => {
      const cur = ccPendingOps.get(key);
      if (!cur || cur.seq !== seq) return;
      ccPendingOps.delete(key);
      if (cardEl) cardEl.classList.remove('is-pending');
      try { onTimeout?.(); } catch {}
    }, Math.max(1500, timeoutMs));
    ccPendingOps.set(key, { seq, timer, cardEl });
    return {
      seq,
      isCurrent: () => {
        const cur = ccPendingOps.get(key);
        return Boolean(cur && cur.seq === seq);
      },
      finish: () => {
        const cur = ccPendingOps.get(key);
        if (cur && cur.seq === seq) {
          clearTimeout(cur.timer);
          ccPendingOps.delete(key);
          if (cardEl) cardEl.classList.remove('is-pending');
        } else if (cardEl && !ccPendingOps.has(key)) {
          cardEl.classList.remove('is-pending');
        }
      }
    };
  }

  function handleRadioToggle(kind, targetState, reloadSubView) {
    const opKey = kind === 'wifi' ? 'wifi' : 'bt';
    const cardEl = kind === 'wifi' ? qsWifiCard : qsBtCard;
    const statusEl = kind === 'wifi' ? qsWifiStatus : qsBtStatus;
    const subBtn = kind === 'wifi' ? qsWifiSubToggle : qsBtSubToggle;
    const op = beginControlOp(opKey, cardEl, 7000, () => {
      if (subBtn) subBtn.disabled = false;
      syncNetState();
      showQsMainFeedback(`${kind === 'wifi' ? 'Wi-Fi' : 'Bluetooth'} request timed out.`);
    });
    if (!op) return;
    clearQsMainFeedback();
    Promise.resolve(window.taskbar?.setRadio?.(kind, targetState)).then(res => {
      if (!op.isCurrent()) return;
      op.finish();
      if (res?.net) applyNetStatePayload(res.net);
      else syncNetState();
      if (!res || res.ok === false) {
        const errMsg = res?.why || (kind === 'wifi' ? 'Unable to change Wi-Fi radio state.' : 'Unable to change Bluetooth radio state.');
        if (reloadSubView === 'wifi' && qsWifiList) {
          prependSubpanelNotice(qsWifiList, errMsg);
        } else if (reloadSubView === 'bt' && qsBtList) {
          prependSubpanelNotice(qsBtList, errMsg);
        } else {
          if (statusEl) {
            statusEl.textContent = res?.hardwareOff ? 'Hardware Off' : (kind === 'wifi' ? (currentWifiOn ? 'On' : 'Off') : (currentBtOn ? 'On' : 'Off'));
          }
          showQsMainFeedback(errMsg, kind === 'wifi' ? 'ms-settings:network-wifi' : 'ms-settings:bluetooth', 'Settings');
        }
        if (subBtn) subBtn.disabled = false;
        return;
      }
      if (subBtn) subBtn.disabled = false;
      if (reloadSubView === 'wifi') loadWifiNetworksList();
      if (reloadSubView === 'bt') loadBtDevicesList({ discoverable: false });
    }).catch(() => {
      if (!op.isCurrent()) return;
      op.finish();
      if (subBtn) subBtn.disabled = false;
      syncNetState();
      showQsMainFeedback(`${kind === 'wifi' ? 'Wi-Fi' : 'Bluetooth'} operation failed.`);
    });
  }

  // Quick Settings Interactions
  if (qsWifiToggle) {
    qsWifiToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!hasWifiAdapter) {
        if (qsWifiStatus) qsWifiStatus.textContent = 'No adapter';
        return;
      }
      if (qsWifiCard?.classList.contains('is-pending')) return;
      const targetWifi = !currentWifiOn;
      if (qsWifiCard) qsWifiCard.classList.add('is-pending');
      if (qsWifiStatus) qsWifiStatus.textContent = targetWifi ? 'Turning on...' : 'Turning off...';
      handleRadioToggle('wifi', targetWifi, null);
    });
  }

  if (qsWifiSettings) {
    qsWifiSettings.addEventListener('click', (e) => {
      e.stopPropagation();
      setQsSubView('wifi');
      loadWifiNetworksList({ activeScan: false, keepList: true });
    });
  }

  if (qsWifiBack) qsWifiBack.addEventListener('click', (e) => { e.stopPropagation(); wifiScanGen++; if (qsWifiRefresh) qsWifiRefresh.classList.remove('is-spinning'); setQsSubView('main'); syncNetState(); });
  if (qsWifiRefresh) qsWifiRefresh.addEventListener('click', (e) => { e.stopPropagation(); loadWifiNetworksList({ activeScan: true, keepList: true }); });
  if (qsWifiSubToggle) {
    qsWifiSubToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!hasWifiAdapter) return;
      const targetWifi = !currentWifiOn;
      qsWifiSubToggle.disabled = true;
      handleRadioToggle('wifi', targetWifi, 'wifi');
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
      invokeWithFallback(window.taskbar?.openWindowsWifiPanel?.(), 'openWindowsWifiPanel');
    });
  }
  if (qsWifiAuthWinPanel) {
    qsWifiAuthWinPanel.addEventListener('click', (e) => {
      e.stopPropagation();
      closeWifiAuthDrawer();
      hideQuickSettings();
      invokeWithFallback(window.taskbar?.openWindowsWifiPanel?.(), 'openWindowsWifiPanel');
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
      if (qsBtCard?.classList.contains('is-pending')) return;
      const targetBt = !currentBtOn;
      if (qsBtCard) qsBtCard.classList.add('is-pending');
      if (qsBtStatus) qsBtStatus.textContent = targetBt ? 'Turning on...' : 'Turning off...';
      handleRadioToggle('bluetooth', targetBt, null);
    });
  }

  if (qsBtSettings) {
    qsBtSettings.addEventListener('click', (e) => {
      e.stopPropagation();
      setQsSubView('bt');
      loadBtDevicesList({ discoverable: false, keepList: true });
    });
  }

  if (qsBtBack) qsBtBack.addEventListener('click', (e) => { e.stopPropagation(); btListGen++; if (qsBtRefresh) qsBtRefresh.classList.remove('is-spinning'); if (qsBtScanNearby) qsBtScanNearby.disabled = false; setQsSubView('main'); syncNetState(); });
  if (qsBtRefresh) qsBtRefresh.addEventListener('click', (e) => { e.stopPropagation(); loadBtDevicesList({ discoverable: true, keepList: true }); });
  if (qsBtScanNearby) qsBtScanNearby.addEventListener('click', (e) => { e.stopPropagation(); loadBtDevicesList({ discoverable: true, keepList: true }); });
  if (qsBtSubToggle) {
    qsBtSubToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetBt = !currentBtOn;
      qsBtSubToggle.disabled = true;
      handleRadioToggle('bluetooth', targetBt, 'bt');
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
      const op = beginControlOp('airplane', qsAirplaneCard, 7500, () => {
        syncNetState();
        showQsMainFeedback('Airplane mode request timed out.', 'ms-settings:network-airplanemode', 'Airplane settings');
      });
      if (!op) return;
      clearQsMainFeedback();
      const nextAir = !currentAirplaneOn;
      const targetRadio = !nextAir;
      if (qsAirplaneStatus) qsAirplaneStatus.textContent = nextAir ? 'Turning on...' : 'Turning off...';
      const ops = [window.taskbar?.setRadio?.('bluetooth', targetRadio)];
      if (hasWifiAdapter) ops.unshift(window.taskbar?.setRadio?.('wifi', targetRadio));
      Promise.all(ops).then((results) => {
        if (!op.isCurrent()) return;
        op.finish();
        const anyOk = results.some(r => r && r.ok !== false);
        if (!anyOk) {
          syncNetState();
          showQsMainFeedback('Windows requires changing Airplane mode in Settings.', 'ms-settings:network-airplanemode', 'Airplane settings');
        } else {
          setTimeout(syncNetState, 220);
        }
      }).catch(() => {
        if (!op.isCurrent()) return;
        op.finish();
        syncNetState();
        showQsMainFeedback('Unable to toggle radios.', 'ms-settings:network-airplanemode', 'Airplane settings');
      });
    });
  }

  if (qsNightLightToggle) {
    qsNightLightToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const prev = isNightLightActive;
      const op = beginControlOp('nightlight', qsNightLightCard, 4000, () => {
        syncNightLightState(prev);
        showQsMainFeedback('Night light request timed out.', 'ms-settings:nightlight', 'Display settings');
      });
      if (!op) return;
      clearQsMainFeedback();
      const target = !prev;
      if (qsNightLightStatus) qsNightLightStatus.textContent = target ? 'Applying...' : 'Turning off...';
      Promise.resolve(window.taskbar?.toggleNightLight?.(target)).then(res => {
        if (!op.isCurrent()) return;
        op.finish();
        if (res && res.ok === false) {
          syncNightLightState(typeof res.active === 'boolean' ? res.active : prev);
          showQsMainFeedback('Night light could not be toggled on this display.', 'ms-settings:nightlight', 'Display settings');
          return;
        }
        if (res && typeof res.active === 'boolean') syncNightLightState(res.active);
        else syncNightLightState(prev);
      }).catch(() => {
        if (!op.isCurrent()) return;
        op.finish();
        syncNightLightState(prev);
        showQsMainFeedback('Night light toggle failed.', 'ms-settings:nightlight', 'Display settings');
      });
    });
  }

  if (qsHotspotToggle) {
    qsHotspotToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const prevOn = currentHotspotOn;
      const op = beginControlOp('hotspot', qsHotspotCard, 7000, () => {
        applyHotspotState({ available: true, on: prevOn });
        showQsMainFeedback('Mobile hotspot request timed out.', 'ms-settings:network-mobilehotspot', 'Hotspot settings');
      });
      if (!op) return;
      clearQsMainFeedback();
      const target = !prevOn;
      if (qsHotspotStatus) qsHotspotStatus.textContent = target ? 'Starting...' : 'Turning off...';
      Promise.resolve(window.taskbar?.toggleHotspot?.(target)).then(res => {
        if (!op.isCurrent()) return;
        op.finish();
        if (!res?.ok) {
          window.taskbar?.getHotspot?.().then(applyHotspotState).catch(() => applyHotspotState({ available: false, on: prevOn }));
          showQsMainFeedback(res?.why || 'Mobile hotspot is unavailable.', 'ms-settings:network-mobilehotspot', 'Hotspot settings');
        } else {
          applyHotspotState({ available: true, on: Boolean(res.on) });
        }
      }).catch((err) => {
        if (!op.isCurrent()) return;
        op.finish();
        console.warn('[Taskbar UI] toggleHotspot failed:', err?.message || err);
        window.taskbar?.getHotspot?.().then(applyHotspotState).catch(() => applyHotspotState({ available: false, on: prevOn }));
        showQsMainFeedback('Mobile hotspot toggle failed.', 'ms-settings:network-mobilehotspot', 'Hotspot settings');
      });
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

  let volSendTimer = null;
  let pendingVolVal = null;
  const flushVolumeIpc = (val) => {
    if (volSendTimer) {
      clearTimeout(volSendTimer);
      volSendTimer = null;
    }
    pendingVolVal = null;
    window.taskbar?.setVolume?.(val);
  };
  if (qsVolumeRange) {
    qsVolumeRange.addEventListener('input', (e) => {
      e.stopPropagation();
      const val = parseInt(e.target.value, 10);
      syncVolumeState({ level: val, muted: val === 0 });
      pendingVolVal = val;
      if (!volSendTimer) {
        volSendTimer = setTimeout(() => {
          volSendTimer = null;
          if (pendingVolVal !== null) {
            const v = pendingVolVal;
            pendingVolVal = null;
            window.taskbar?.setVolume?.(v);
          }
        }, 45);
      }
    });
    qsVolumeRange.addEventListener('change', (e) => {
      e.stopPropagation();
      const val = parseInt(e.target.value, 10);
      flushVolumeIpc(val);
    });
  }

  let lastNonZeroVolume = 70;
  if (qsVolumeMute) {
    qsVolumeMute.addEventListener('click', (e) => {
      e.stopPropagation();
      const nextMuted = !isVolumeMuted;
      if (!isVolumeMuted && currentVolume > 0) lastNonZeroVolume = currentVolume;
      const targetVal = nextMuted ? 0 : (lastNonZeroVolume > 0 ? lastNonZeroVolume : 70);
      syncVolumeState({ level: targetVal, muted: nextMuted });
      if (window.taskbar?.mediaToggleMute) {
        Promise.resolve(window.taskbar.mediaToggleMute()).catch(() => {
          window.taskbar?.setVolume?.(targetVal);
        });
      } else {
        window.taskbar?.setVolume?.(targetVal);
      }
    });
    qsVolumeMute.addEventListener('contextmenu', (e) => {
      e.stopPropagation();
      e.preventDefault();
      if (window.taskbar?.openSoundSettings) {
        invokeWithFallback(window.taskbar.openSoundSettings(), 'openSoundSettings');
      } else {
        window.taskbar?.launchApp?.('ms-settings:sound');
      }
      hideQuickSettings();
    });
  }

  let brightSendTimer = null;
  let pendingBrightVal = null;
  const sendBrightnessIpc = (val) => {
    if (brightSendTimer) {
      clearTimeout(brightSendTimer);
      brightSendTimer = null;
    }
    pendingBrightVal = null;
    Promise.resolve(window.taskbar?.setBrightness?.(val)).then((res) => {
      if (res && res.ok === false && res.reason === 'brightness_unsupported') {
        syncBrightnessInfo({ supported: false, level: currentBrightness });
      }
    }).catch((err) => console.warn('[Taskbar UI] setBrightness failed:', err?.message || err));
  };
  if (qsBrightnessRange) {
    qsBrightnessRange.style.setProperty('--slider-pct', `${currentBrightness}%`);
    qsBrightnessRange.addEventListener('input', (e) => {
      e.stopPropagation();
      const val = parseInt(e.target.value, 10);
      currentBrightness = val;
      qsBrightnessRange.style.setProperty('--slider-pct', `${val}%`);
      if (qsBrightnessVal) qsBrightnessVal.textContent = `${val}%`;
      pendingBrightVal = val;
      if (!brightSendTimer) {
        brightSendTimer = setTimeout(() => {
          brightSendTimer = null;
          if (pendingBrightVal !== null) {
            const v = pendingBrightVal;
            pendingBrightVal = null;
            sendBrightnessIpc(v);
          }
        }, 50);
      }
    });
    qsBrightnessRange.addEventListener('change', (e) => {
      e.stopPropagation();
      const val = parseInt(e.target.value, 10);
      sendBrightnessIpc(val);
    });
  }

  if (qsOpenSettings) {
    qsOpenSettings.addEventListener('click', (e) => {
      e.stopPropagation();
      window.taskbar?.launchApp?.('ms-settings:');
      hideQuickSettings();
    });
  }

  if (qsDarkModeToggle) {
    qsDarkModeToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const prevDark = isDarkModeActive;
      const op = beginControlOp('darkmode', qsDarkModeCard, 3500, () => {
        syncDarkModeState({ dark: prevDark });
        showQsMainFeedback('Dark mode request timed out.');
      });
      if (!op) return;
      clearQsMainFeedback();
      const targetDark = !prevDark;
      if (qsDarkModeStatus) qsDarkModeStatus.textContent = 'Applying...';
      Promise.resolve(window.taskbar?.setDarkMode?.(targetDark)).then((res) => {
        if (!op.isCurrent()) return;
        op.finish();
        if (res && res.ok === false) {
          syncDarkModeState({ dark: prevDark });
          showQsMainFeedback('Unable to change Windows theme mode.');
        } else {
          syncDarkModeState(res);
        }
      }).catch(() => {
        if (!op.isCurrent()) return;
        op.finish();
        syncDarkModeState({ dark: prevDark });
        showQsMainFeedback('Dark mode toggle failed.');
      });
    });
  }

  if (qsBatterySaverToggle) {
    qsBatterySaverToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const prevSaver = isBatterySaverActive;
      const op = beginControlOp('batterysaver', qsBatterySaverCard, 3500, () => {
        syncPowerModeState({ mode: prevSaver ? 'battery' : 'balanced' });
        showQsMainFeedback('Power mode request timed out.');
      });
      if (!op) return;
      clearQsMainFeedback();
      const nextMode = prevSaver ? 'balanced' : 'battery';
      if (qsBatterySaverStatus) qsBatterySaverStatus.textContent = 'Applying...';
      Promise.resolve(window.taskbar?.setPowerMode?.(nextMode)).then((res) => {
        if (!op.isCurrent()) return;
        op.finish();
        if (res && res.ok === false) {
          syncPowerModeState({ mode: prevSaver ? 'battery' : 'balanced' });
          showQsMainFeedback('Power mode unavailable on this device.');
        } else {
          syncPowerModeState(res);
        }
      }).catch(() => {
        if (!op.isCurrent()) return;
        op.finish();
        syncPowerModeState({ mode: prevSaver ? 'battery' : 'balanced' });
        showQsMainFeedback('Power mode toggle failed.');
      });
    });
  }

  if (qsMacTileSettings) {
    qsMacTileSettings.addEventListener('click', (e) => {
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
      toggleQuickSettings(tbWifiItem, 'wifi');
    });
  }

  if (btnMacSearch) {
    btnMacSearch.addEventListener('click', (e) => {
      e.stopPropagation();
      btnMacSearch.blur?.();
      if (activeSettings?.searchMode === 'native') {
        window.taskbar?.triggerSearch?.();
      } else {
        toggleSearchFlyout(btnMacSearch);
      }
    });
  }

  if (btnMacTaskView) {
    btnMacTaskView.addEventListener('click', (e) => {
      e.stopPropagation();
      window.taskbar?.triggerTaskView?.();
    });
  }

  if (btnMacOverflow) {
    btnMacOverflow.addEventListener('click', (e) => {
      e.stopPropagation();
      showMacMenu('bar-overflow', btnMacOverflow);
    });
  }

  if (btnMacBt) {
    btnMacBt.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleQuickSettings(btnMacBt, 'bt');
    });
  }

  if (btnMacControlCenter) {
    btnMacControlCenter.addEventListener('click', (e) => {
      e.stopPropagation();
      hideContextMenu();
      hideWindowFlyout();
      hideHoverPreview();
      hideSystemTrayFlyout();
      hideTaskbarContextMenu();
      toggleQuickSettings(btnMacControlCenter, 'main');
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

  function restoreNotificationSection() {
    if (tbGlassHandles.ncCard) {
      try { tbGlassHandles.ncCard.unmount(); } catch {}
      tbGlassHandles.ncCard = null;
    }
    if (notificationSection) notificationSection.classList.remove('hidden');
    if (notificationHome && notificationSection && notificationSection.parentElement !== notificationHome) {
      notificationHome.querySelector('.tb-nc-divider').before(notificationSection);
    }
  }

  if (notifShowAllBtn) {
    notifShowAllBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      macNotifsExpanded = !macNotifsExpanded;
      popupResizeCount = 0;
      lastPopupFitSig = '';
      renderNotifList();
    });
  }

  function renderNotifList() {
    if (!notifList) return;
    const inMacCc = Boolean(notificationSection?.parentElement === quickSettingsFlyout || notificationSection?.parentElement === qsMainView);
    const totalCount = Array.isArray(cachedNotifs) ? cachedNotifs.length : 0;
    const visibleLimit = (inMacCc && !macNotifsExpanded) ? 2 : 8;
    notifList.classList.toggle('is-expanded', Boolean(inMacCc && macNotifsExpanded));
    notifList.innerHTML = '';
    if (!Array.isArray(cachedNotifs) || totalCount === 0) {
      notifList.innerHTML = '<div class="tb-nc-empty">No new notifications</div>';
      if (notifShowAllBtn) notifShowAllBtn.classList.add('hidden');
      if (inMacCc && !qsMainView.classList.contains('hidden')) {
        popupResizeCount = 0;
        lastPopupFitSig = '';
        schedulePopupResize(quickSettingsFlyout, getQsTargetWidth());
      }
      return;
    }
    const visible = cachedNotifs.slice(0, visibleLimit);
    // Group count per source app without reordering newest-first arrival order
    const appCounts = new Map();
    cachedNotifs.forEach(n => {
      const k = String(n.aumid || n.appId || n.app || 'system').toLowerCase();
      appCounts.set(k, (appCounts.get(k) || 0) + 1);
    });
    const seenGroupLabel = new Set();
    visible.forEach(n => {
      const row = document.createElement('div');
      row.className = 'tb-nc-notif-item';
      row.dataset.notifId = String(n.id);
      const relTime = formatRelativeNotifTime(n.time || n.timestamp || n.ts);
      const gKey = String(n.aumid || n.appId || n.app || 'system').toLowerCase();
      row.dataset.groupKey = gKey;
      const gCount = appCounts.get(gKey) || 1;
      const showGroupChip = gCount > 1 && !seenGroupLabel.has(gKey);
      seenGroupLabel.add(gKey);
      row.innerHTML = `
        <div class="tb-nc-notif-icon">${getNotifAppIcon(n.app || 'Windows', n.iconData || '')}</div>
        <div style="min-width:0;flex:1;">
          <div class="tb-nc-notif-top">
            <span class="tb-nc-notif-app">${escHtml(n.app || 'Windows')}${showGroupChip ? ` <span class="tb-nc-group-count">${gCount}</span>` : ''}</span>
            ${relTime ? `<span class="tb-nc-notif-time">${escHtml(relTime)}</span>` : ''}
          </div>
          ${n.title && n.title !== n.app ? `<div class="tb-nc-notif-title">${escHtml(n.title)}</div>` : ''}
          ${n.body ? `<div class="tb-nc-notif-body">${escHtml(n.body)}</div>` : ''}
        </div>
        <button type="button" class="tb-nc-clear-btn tb-nc-notif-dismiss" title="Dismiss" aria-label="Dismiss notification">${SVG_CLOSE}</button>
      `;
      const imgEl = row.querySelector('img.tb-nc-app-img');
      if (imgEl) {
        imgEl.addEventListener('error', () => {
          const wrap = imgEl.parentElement;
          if (wrap) wrap.innerHTML = `<span class="tb-nc-badge is-neutral" aria-hidden="true">${NEUTRAL_NOTIF_SVG}</span>`;
        }, { once: true });
      }
      row.querySelector('button')?.addEventListener('click', (e) => {
        e.stopPropagation();
        const hadChip = Boolean(row.querySelector('.tb-nc-group-count'));
        cachedNotifs = cachedNotifs.filter(x => String(x.id) !== String(n.id));
        row.remove();
        renderNotifBadge();
        window.taskbar?.removeNotification?.(n.id);
        const remCount = cachedNotifs.length;
        const renderedCount = notifList.querySelectorAll('.tb-nc-notif-item').length;
        if (remCount > 0 && renderedCount < Math.min(remCount, visibleLimit)) {
          renderNotifList();
          return;
        }
        const remGroupCount = cachedNotifs.reduce((acc, x) => {
          const k = String(x.aumid || x.appId || x.app || 'system').toLowerCase();
          return acc + (k === gKey ? 1 : 0);
        }, 0);
        const sameGroupRows = [...notifList.querySelectorAll('.tb-nc-notif-item')].filter(el => el.dataset.groupKey === gKey);
        if (sameGroupRows.length > 0 && (hadChip || remGroupCount >= 1)) {
          const firstRow = sameGroupRows[0];
          const appSpan = firstRow.querySelector('.tb-nc-notif-app');
          const chip = firstRow.querySelector('.tb-nc-group-count');
          if (remGroupCount > 1) {
            if (chip) {
              chip.textContent = String(remGroupCount);
            } else if (appSpan) {
              const span = document.createElement('span');
              span.className = 'tb-nc-group-count';
              span.textContent = String(remGroupCount);
              appSpan.appendChild(document.createTextNode(' '));
              appSpan.appendChild(span);
            }
          } else if (chip) {
            chip.remove();
          }
        }
        if (notifShowAllBtn) {
          const showToggle = Boolean(inMacCc && remCount > 2);
          notifShowAllBtn.classList.toggle('hidden', !showToggle);
          if (showToggle) notifShowAllBtn.textContent = macNotifsExpanded ? 'Show less' : `Show all (${remCount})`;
        }
        if (remCount === 0) {
          notifList.innerHTML = '<div class="tb-nc-empty">No new notifications</div>';
        }
        if (inMacCc && !qsMainView.classList.contains('hidden')) {
          popupResizeCount = 0;
          lastPopupFitSig = '';
          schedulePopupResize(quickSettingsFlyout, getQsTargetWidth());
        }
      });
      notifList.appendChild(row);
    });
    if (notifShowAllBtn) {
      const showToggle = Boolean(inMacCc && totalCount > 2);
      notifShowAllBtn.classList.toggle('hidden', !showToggle);
      if (showToggle) {
        notifShowAllBtn.textContent = macNotifsExpanded ? 'Show less' : `Show all (${totalCount})`;
      }
    }
    if (inMacCc && !qsMainView.classList.contains('hidden')) {
      popupResizeCount = 0;
      lastPopupFitSig = '';
      schedulePopupResize(quickSettingsFlyout, getQsTargetWidth());
    }
  }

  function renderCalendarGrid() {
    if (!calGrid || !calMonthLabel) return;
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const y = calViewDate.getFullYear();
    const m = calViewDate.getMonth();
    calMonthLabel.textContent = `${months[m]} ${y}`;

    const calFullDateEl = document.getElementById('tbCalFullDate');
    const calTimeLiveEl = document.getElementById('tbCalTimeLive');
    const today = new Date();
    if (calFullDateEl) {
      calFullDateEl.textContent = today.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    }
    if (calTimeLiveEl) {
      const isMil = activeSettings?.clockFormat === '24h' || activeSettings?.militaryTime === true;
      let ch = today.getHours();
      let campm = '';
      if (!isMil) { campm = ch >= 12 ? ' PM' : ' AM'; ch = ch % 12 || 12; }
      calTimeLiveEl.textContent = `${ch}:${String(today.getMinutes()).padStart(2, '0')}${campm}`;
    }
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
    if (!IS_POPUP_ROLE && barRemotePopupState.kind === 'notif-calendar') {
      closeRemotePopup();
    } else if (IS_POPUP_ROLE) {
      notifyPopupClosedIfNeeded();
    }
  }

  function showNotifCalendar(anchorEl) {
    if (IS_POPUP_ROLE && !notifCalFlyout) {
      invokeWithFallback(window.taskbar?.openNotifications?.(), 'openNotifications');
      return;
    }
    const target = anchorEl || tbClockItem || btnNotif;
    if (!IS_POPUP_ROLE) {
      requestRemotePopup('notif-calendar', target, {
        ownerKey: 'notif-calendar',
        width: 344,
        height: 560,
        align: 'center'
      });
      return;
    }
    ensurePopupGlass('notif');
    closeOtherFlyouts(notifCalFlyout);
    restoreNotificationSection();
    calViewDate = new Date();
    calSelectedKey = '';
    notifCalFlyout.classList.remove('hidden');
    renderCalendarGrid();
    renderNotifList();
    const prevNotifSig = getNotifListSig(cachedNotifs);
    const reqSeq = ++notifFetchSeq;
    window.taskbar?.getNotifications?.().then(list => {
      if (reqSeq !== notifFetchSeq || !notifCalFlyout || notifCalFlyout.classList.contains('hidden')) return;
      cachedNotifs = Array.isArray(list) ? list : [];
      renderNotifBadge();
      const nextNotifSig = getNotifListSig(cachedNotifs);
      if (nextNotifSig !== prevNotifSig) {
        renderNotifList();
        schedulePopupResize(notifCalFlyout, 344);
      }
    }).catch((err) => { console.warn('[Taskbar UI] getNotifications failed:', err?.message || err); });

    positionFlyout(notifCalFlyout, target, { width: 344, align: 'center', gap: 4, margin: 10 });
    openFlyoutCanvas(notifCalFlyout);
  }

  function toggleNotifCalendar(anchorEl) {
    if (IS_POPUP_ROLE && !notifCalFlyout) return;
    if (!IS_POPUP_ROLE) {
      if (barRemotePopupState.open && barRemotePopupState.kind === 'notif-calendar') hideNotifCalendar();
      else showNotifCalendar(anchorEl);
      return;
    }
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
      btnNightLight.disabled = true;
      window.taskbar?.toggleNightLight?.(target).then(res => {
        btnNightLight.disabled = false;
        if (res && res.ok === false) {
          syncNightLightState(typeof res.active === 'boolean' ? res.active : prev);
          return;
        }
        if (res && typeof res.active === 'boolean') syncNightLightState(res.active);
        else syncNightLightState(prev);
      }).catch(() => {
        btnNightLight.disabled = false;
        syncNightLightState(prev);
      });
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
    const lg = activeSettings?.liquidGlass || {};
    const lgFinish = lg.finish || 'adaptive';
    const isMacTahoe = String(activeSettings?.style || '').toLowerCase() === 'macos-tahoe-dock';
    const macGlassMode = isMacTahoe ? String(activeSettings?.macDockGlassMode || 'adaptive').toLowerCase() : '';
    const isLight = (resolvedTheme === 'pastel-dock' || resolvedTheme === 'pastel-light' || (resolvedTheme === 'liquid-glass' && (isMacTahoe ? macGlassMode === 'pearl' : lgFinish === 'pearl')));
    if (document.body) {
      document.body.dataset.taskbarTheme = resolvedTheme;
      document.body.dataset.liquidFinish = isMacTahoe ? macGlassMode : lgFinish;
      if (isMacTahoe) document.body.dataset.macGlassMode = macGlassMode;
      else delete document.body.dataset.macGlassMode;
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
    lastReportedRectsSig = '';
    if (activeSettings && activeSettings.style !== cfg.style) {
      clearMacNotchHoverTimers();
      if (hoverDebounceTimer) clearTimeout(hoverDebounceTimer);
      if (hoverDismissTimer) clearTimeout(hoverDismissTimer);
      hoverDebounceTimer = hoverDismissTimer = null;
      barRemotePopupHovered = false;
      hideAllPopups({ skipRemoteClose: true });
    }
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

    // The Three Looks (Islands, Dock, Full) + Optional Bottom-Connected Mode & macOS Tahoe Dock Preset
    let resolvedStyle = (cfg.style || 'dock').toLowerCase();
    if (resolvedStyle === 'floating') resolvedStyle = 'dock';
    if (resolvedStyle === 'edge-to-edge') resolvedStyle = 'full';
    const isMacTahoe = (resolvedStyle === 'macos-tahoe-dock');
    // The Tahoe desktop uses a top menu-bar window and a second bottom Dock
    // window.  Role-specific position prevents the Dock renderer inheriting
    // the menu-bar CSS simply because the preset itself is top-reserved.
    const effectivePosition = IS_MAC_DOCK_ROLE ? 'bottom' : (isMacTahoe ? 'top' : (cfg.position || 'bottom'));
    const effectiveAlignment = isMacTahoe ? (cfg.macDockAlignment || cfg.alignment || 'center') : (cfg.alignment || 'center');
    if (container) {
      container.classList.remove('look-islands', 'look-dock', 'look-full', 'look-connected', 'look-macos-tahoe-dock');
      if (resolvedStyle === 'islands') {
        container.classList.add('look-islands');
      } else if (resolvedStyle === 'full') {
        container.classList.add('look-full');
      } else if (resolvedStyle === 'connected') {
        container.classList.add('look-connected');
      } else if (isMacTahoe) {
        container.classList.add('look-macos-tahoe-dock');
      } else {
        container.classList.add('look-dock');
      }
      container.classList.toggle('mac-dock-no-dots', isMacTahoe && cfg.macDockRunningIndicatorEnabled === false);
      container.classList.toggle('mac-dock-perf', isMacTahoe && Boolean(cfg.macDockPerformanceMode));
      container.dataset.macGlassMode = cfg.macDockGlassMode || 'adaptive';
    }

    if (document.documentElement?.style) {
      if (isMacTahoe) {
        const macIco = Math.max(28, Math.min(64, Number(cfg.macDockIconSize) || 38));
        const macGap = Math.max(2, Math.min(18, Number(cfg.macDockIconSpacing ?? 8)));
        const macSpeed = Math.max(80, Math.min(260, Number(cfg.macDockAnimationSpeed) || 140));
        const macH = Math.max(50, Math.min(80, Math.round(macIco + 16)));
        const macPadX = Math.max(10, Math.min(16, Math.round(macIco * 0.30)));
        const dockRadius = Math.max(16, Math.min(26, Math.round(macH * 0.36)));
        const macOp = Math.max(0.35, Math.min(0.95, Number(cfg.macDockOpacity ?? 68) / 100));
        document.documentElement.style.setProperty('--mac-icon-size', `${macIco}px`);
        document.documentElement.style.setProperty('--mac-icon-gap', `${macGap}px`);
        document.documentElement.style.setProperty('--mac-dock-height', `${macH}px`);
        document.documentElement.style.setProperty('--mac-dock-pad-x', `${macPadX}px`);
        document.documentElement.style.setProperty('--mac-dock-radius', `${dockRadius}px`);
        document.documentElement.style.setProperty('--mac-anim-speed', `${macSpeed}ms`);
        document.documentElement.style.setProperty('--mac-dock-opacity', macOp.toFixed(2));
        if (cfg.macDockTintColor) {
          document.documentElement.style.setProperty('--mac-dock-tint', cfg.macDockTintColor);
        } else {
          document.documentElement.style.removeProperty('--mac-dock-tint');
        }
      }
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
      document.body.classList.toggle('position-top', effectivePosition === 'top');
      document.body.classList.toggle('mac-desktop-enabled', isMacTahoe);
    }

    // Alignment (center vs left)
    if (wrapper) {
      wrapper.classList.remove('align-center', 'align-left');
      wrapper.classList.add(effectiveAlignment === 'left' ? 'align-left' : 'align-center');

      const macDockAlways = (cfg.macDockVisibilityMode || 'always') === 'always';
      if (IS_MAC_DOCK_ROLE ? macDockAlways : (isMacTahoe || cfg.autoHide === false)) {
        wrapper.classList.remove('is-hidden');
        wrapper.classList.add('is-revealed');
      }
    }

    syncTaskbarGlassEngine({ ...cfg, style: resolvedStyle });

    // System Widgets reactive toggling (Reference 1 connected mode keeps the primary bar clean & uncluttered)
    const w = cfg.widgets || {};
    const isPastel = cfg.theme === 'pastel-dock' || cfg.theme === 'pastel-light';
    const isConnected = resolvedStyle === 'connected';
    if (mediaWidget) mediaWidget.classList.toggle('hidden', isMacTahoe || w.media === false || !hasLiveMediaData);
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
    if (shieldItem) shieldItem.classList.toggle('hidden', w.shield !== true);
    if (btnCopilot) btnCopilot.classList.toggle('hidden', w.copilot !== true);
    if (tahoeMenu) tahoeMenu.classList.toggle('hidden', !isMacTahoe || IS_MAC_DOCK_ROLE);
    if (btnMacSearch) btnMacSearch.classList.toggle('hidden', !isMacTahoe || IS_MAC_DOCK_ROLE);
    if (btnMacTaskView) btnMacTaskView.classList.toggle('hidden', !isMacTahoe || IS_MAC_DOCK_ROLE);
    if (btnMacOverflow) btnMacOverflow.classList.toggle('hidden', !isMacTahoe || IS_MAC_DOCK_ROLE);
    if (btnMacBt) btnMacBt.classList.toggle('hidden', !isMacTahoe || IS_MAC_DOCK_ROLE);
    if (btnMacControlCenter) btnMacControlCenter.classList.toggle('hidden', !isMacTahoe || IS_MAC_DOCK_ROLE);

    updateClock();
    syncMacEyePetAppearance(cfg);
    syncMacActivityBay();
    scheduleAdaptiveMacBarLayout();
    renderAppStrip();
    renderPromotedTrayApps();
    updateNativeFallbackLayout(false);
    updateTaskbarContour();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => reportDockGeometry());
    }
  }

  let liveBackdropTone = { tone: 'dark', luma: 0.25, variance: 0 };
  let surfaceToneHysteresisTimer = null;
  if (window.taskbar?.onBackdropToneUpdated) {
    window.taskbar.onBackdropToneUpdated((bt) => {
      if (!bt || typeof bt.tone !== 'string') return;
      const next = {
        tone: bt.tone === 'light' || bt.tone === 'busy' ? bt.tone : 'dark',
        luma: Number.isFinite(Number(bt.luma)) ? Number(bt.luma) : 0.25,
        variance: Number.isFinite(Number(bt.variance)) ? Number(bt.variance) : 0,
      };
      if (next.tone === liveBackdropTone.tone && Math.abs(next.luma - liveBackdropTone.luma) < 0.06) return;
      if (surfaceToneHysteresisTimer) clearTimeout(surfaceToneHysteresisTimer);
      surfaceToneHysteresisTimer = setTimeout(() => {
        surfaceToneHysteresisTimer = null;
        liveBackdropTone = next;
        if (document.body) {
          document.body.dataset.surfaceTone = next.tone;
          document.body.dataset.backdropTone = next.tone;
        }
        if (activeSettings) syncTaskbarGlassEngine(activeSettings);
      }, next.tone === liveBackdropTone.tone ? 80 : 320);
    });
  }

  let lastPopupGlassKey = '';
  let popupBackdropFetchTimer = null;
  function refreshPopupGlassBackdrop(force = false) {
    if (!IS_POPUP_ROLE || !window.taskbar?.getWallpaperBackdrop) return;
    if (!force && macDockWallpaperBackdrop?.dataUrl) return;
    if (popupBackdropFetchTimer) clearTimeout(popupBackdropFetchTimer);
    popupBackdropFetchTimer = setTimeout(() => {
      popupBackdropFetchTimer = null;
      window.taskbar.getWallpaperBackdrop().then((wp) => {
        if (wp && wp.dataUrl) {
          macDockWallpaperBackdrop = { dataUrl: wp.dataUrl, key: wp.key || '' };
          if (lastPopupGlassKey) ensurePopupGlass(lastPopupGlassKey);
        }
      }).catch(() => {});
    }, 30);
  }

  function ensurePopupGlass(key) {
    const api = window.MeNotchGlass;
    lastPopupGlassKey = key || lastPopupGlassKey;
    const isNativeMac = Boolean(document.body?.dataset?.nativeAcrylic === 'on' && document.body?.classList?.contains('mac-desktop-enabled'));
    if (isNativeMac) {
      if (tbGlassHandles[key]) {
        tbGlassHandles[key].unmount();
        tbGlassHandles[key] = null;
      }
      return;
    }
    const cfg = lastTbGlassRaw || activeSettings?.liquidGlass || {};
    const isMacTahoe = String(activeSettings?.style || activeSettings?.look || '').toLowerCase() === 'macos-tahoe-dock';
    const glassActive = Boolean(api && (isMacTahoe || activeSettings?.theme === 'liquid-glass' || activeSettings?.customTaskbar?.theme === 'liquid-glass' || cfg.enabled === true) && (isMacTahoe || cfg.enabled !== false));
    if (!api || !glassActive) return;

    const hostMap = {
      qs: { el: tbQsGlassHostEl, r: 22 },
      ccMain: { el: tbMacCcGlassHostEl, r: 22 },
      qsWifi: { el: tbMacWifiGlassHostEl, r: 22 },
      qsBt: { el: tbMacBtGlassHostEl, r: 22 },
      qsAudio: { el: tbMacAudioGlassHostEl, r: 22 },
      qsVpn: { el: tbMacVpnGlassHostEl, r: 22 },
      qsA11y: { el: tbMacA11yGlassHostEl, r: 22 },
      ncCard: { el: tbNcCardGlassHostEl, r: 20 },
      hover: { el: tbHoverGlassHostEl, r: 14 },
      winFlyout: { el: tbWindowFlyoutGlassHostEl, r: 16 },
      tray: { el: tbTrayGlassHostEl, r: 16 },
      notif: { el: tbNotifGlassHostEl, r: 22 },
      search: { el: document.getElementById('tbSearchGlassHost'), r: 22 },
      activity: { el: macActivityGlassHost, r: 20 },
      macMenu: { el: tbMacMenuGlassHostEl, r: 14 },
      ctx: { el: tbContextMenuGlassHostEl, r: 14 },
      trayCtx: { el: tbTrayContextMenuGlassHostEl, r: 14 },
      trashCtx: { el: tbTrashContextMenuGlassHostEl, r: 14 },
      tbCtx: { el: tbTaskbarContextMenuGlassHostEl, r: 14 },
      stylePicker: { el: tbStylePickerGlassHostEl, r: 20 },
      appOverflow: { el: tbAppOverflowGlassHostEl, r: 16 },
      winX: { el: tbWinXGlassHostEl, r: 14 }
    };
    const spec = hostMap[key];
    if (!spec?.el) return;
    // Bounded LRU pool for popup WebGL2 contexts: prevents unbounded GPU growth (22 keys)
    // while avoiding costly WebGL2 teardown/shader recompile on rapid popup switching.
    if (!ensurePopupGlass._lru) ensurePopupGlass._lru = [];
    const lru = ensurePopupGlass._lru;
    const existingIdx = lru.indexOf(key);
    if (existingIdx >= 0) lru.splice(existingIdx, 1);
    lru.push(key);
    const MAX_POPUP_GLASS_CONTEXTS = 4;
    while (lru.length > MAX_POPUP_GLASS_CONTEXTS) {
      const oldestKey = lru.shift();
      if (oldestKey && oldestKey !== key && tbGlassHandles[oldestKey]) {
        try { tbGlassHandles[oldestKey].unmount(); } catch {}
        tbGlassHandles[oldestKey] = null;
      }
    }
    if (!macDockWallpaperBackdrop?.dataUrl) refreshPopupGlassBackdrop(false);
    const macMode = isMacTahoe ? (activeSettings?.macDockGlassMode || 'adaptive') : '';
    const finish = isMacTahoe
      ? (macMode === 'clear' ? 'clear' : (macMode === 'tinted' ? 'tinted' : (macMode === 'pearl' ? 'pearl' : 'adaptive')))
      : String(cfg?.finish || 'adaptive');
    const nextCfg = {
      ...cfg,
      enabled: true,
      finish,
      overLight: finish === 'pearl',
      cornerRadius: spec.r,
      backdropTone: liveBackdropTone.tone,
      backdropLuma: liveBackdropTone.luma,
      backdropVariance: liveBackdropTone.variance,
      backdropSrc: macDockWallpaperBackdrop?.dataUrl || '',
      backdropKey: macDockWallpaperBackdrop?.key || '',
      paused: isWindowSuspended,
    };
    if (!tbGlassHandles[key]) {
      tbGlassHandles[key] = api.mountSurface(spec.el, nextCfg, { role: 'popup' });
    } else {
      tbGlassHandles[key].update(nextCfg);
    }
  }

  function syncTaskbarGlassEngine(cfg) {
    const api = window.MeNotchGlass;
    const styleLower = String(cfg?.style || 'dock').toLowerCase();
    const isMacTahoe = styleLower === 'macos-tahoe-dock';
    const lgInput = cfg?.liquidGlass || {};
    const glassActive = Boolean(api && !(isMacTahoe && WINDOW_ROLE === 'bar') &&
      (isMacTahoe || cfg?.theme === 'liquid-glass' || lgInput.enabled === true) && (isMacTahoe || lgInput.enabled !== false));
    if (!api) return;

    const macMode = isMacTahoe ? (cfg?.macDockGlassMode || 'adaptive') : '';
    const explicitFinish = isMacTahoe
      ? (macMode === 'clear' ? 'clear' : (macMode === 'tinted' ? 'tinted' : (macMode === 'pearl' ? 'pearl' : 'adaptive')))
      : String(cfg?.liquidGlass?.finish || 'adaptive');
    if (document.body) {
      document.body.dataset.liquidFinish = explicitFinish;
    }

    let macOverride = {};
    if (isMacTahoe) {
      const macOpRaw = Number(cfg?.macDockOpacity ?? 68) / 100;
      const macIco = Math.max(28, Math.min(64, Number(cfg?.macDockIconSize) || 38));
      const macH = Math.max(50, Math.min(80, Math.round(macIco + 16)));
      const macRadius = Math.max(16, Math.min(26, Math.round(macH * 0.36)));
      const macPerf = Boolean(cfg?.macDockPerformanceMode);
      const macFinish = macMode === 'clear'
        ? 'clear'
        : (macMode === 'tinted' ? 'tinted' : (macMode === 'pearl' ? 'pearl' : 'adaptive'));
      // Normalize opacity into translucent crystal glass range — never opaque white over bright wallpapers
      const translucentOp = macMode === 'clear'
        ? Math.max(0.10, Math.min(0.32, macOpRaw * 0.30))
        : (macMode === 'tinted'
          ? Math.max(0.24, Math.min(0.56, macOpRaw * 0.56))
          : (macMode === 'pearl'
            ? Math.max(0.28, Math.min(0.52, macOpRaw * 0.54))
            : Math.max(0.18, Math.min(0.46, macOpRaw * 0.44))));
      macOverride = {
        finish: macFinish,
        overLight: macMode === 'pearl',
        tintColor: (macMode === 'tinted' && cfg?.macDockTintColor) ? cfg.macDockTintColor : (lgInput.tintColor || ''),
        tintOpacity: translucentOp,
        cornerRadius: macRadius,
        performanceMode: Boolean(lgInput.performanceMode || macPerf),
        backdropSrc: IS_MAC_DOCK_ROLE ? (macDockWallpaperBackdrop?.dataUrl || '') : '',
        backdropKey: IS_MAC_DOCK_ROLE ? (macDockWallpaperBackdrop?.key || '') : '',
      };
    }

    // Strip any legacy motion/aberration/elasticity values from saved settings
    const lgRaw = {
      ...lgInput,
      ...macOverride,
      displacementScale: 0,
      aberrationIntensity: 0,
      elasticity: 0,
      mode: 'standard',
      backdropTone: liveBackdropTone.tone,
      backdropLuma: liveBackdropTone.luma,
      backdropVariance: liveBackdropTone.variance,
      paused: isWindowSuspended,
    };

    const isIslands = styleLower === 'islands';
    const isFull = (styleLower === 'full' || styleLower === 'edge-to-edge');
    const isConnected = styleLower === 'connected';
    const isDock = (!isIslands && !isFull && !isConnected) || isMacTahoe;
    const cr = Number(lgRaw.cornerRadius !== undefined ? lgRaw.cornerRadius : 22);
    const sig = JSON.stringify({
      glassActive, isIslands, isDock, isFull, isConnected, isMacTahoe, cr,
      theme: cfg?.theme, style: styleLower,
      barHeight: cfg?.barHeight, barWidth: cfg?.barWidth,
      iconSize: cfg?.iconSize, iconSizePx: cfg?.iconSizePx, iconGap: cfg?.iconGap,
      alignment: cfg?.alignment, dockOpacity: cfg?.dockOpacity,
      macIcon: cfg?.macDockIconSize, macGlass: cfg?.macDockGlassMode, macTint: cfg?.macDockTintColor, macOp: cfg?.macDockOpacity, macPerf: cfg?.macDockPerformanceMode,
      wpKey: IS_MAC_DOCK_ROLE ? (macDockWallpaperBackdrop?.key || '') : '',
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
      if (IS_MAC_DOCK_ROLE && tbGlassHandles.islandTray) {
        tbGlassHandles.islandTray.unmount();
        tbGlassHandles.islandTray = null;
      }
      const dockCfg = { ...lgRaw, enabled: true, cornerRadius: cr };
      const dockMap = IS_MAC_DOCK_ROLE
        ? { dockMain: tbDockMainGlassHostEl }
        : { dockMain: tbDockMainGlassHostEl, islandTray: tbIslandTrayGlassHostEl };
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
    const popSpecs = { qs: 16, ccMain: 22, ncCard: 20, hover: 14, winFlyout: 16, tray: 16, notif: 22, search: 22, activity: 16 };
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
    const applyDockDimensions = !(isMacTahoe && !IS_MAC_DOCK_ROLE);
    const macIcoNow = Math.max(28, Math.min(64, Number(cfg?.macDockIconSize) || 38));
    const barHVal = isMacTahoe
      ? `${Math.max(50, Math.min(80, Math.round(macIcoNow + 16)))}px`
      : (cfg?.barHeight ? `${Math.max(38, Math.min(64, Number(cfg.barHeight)))}px` : '');
    if (tbDockMainClusterEl) {
      tbDockMainClusterEl.style.borderRadius = (applyDockDimensions && isDock) ? `${cr}px` : '';
      tbDockMainClusterEl.style.height = (applyDockDimensions && isDock && barHVal) ? barHVal : '';
    }
    [islandStart, islandApps, islandTray].forEach((isl) => {
      if (!isl) return;
      const pillOwned = applyDockDimensions && (isIslands || (isDock && isl === islandTray));
      isl.style.borderRadius = pillOwned ? `${cr}px` : '';
      isl.style.height = (pillOwned && barHVal) ? barHVal : '';
    });
    if (document.body) {
      document.body.classList.toggle('has-rdev-glass', glassActive);
      // Explicit user application theme must NEVER be overwritten by dynamic window-behind-dock backdrop luminance
      const userThemePref = String(cfg?.theme || 'liquid-glass');
      const finishPref = String(cfg?.liquidGlass?.finish || 'adaptive');
      const explicitLightTheme = (userThemePref === 'pastel-dock' || userThemePref === 'pastel-light' || (userThemePref === 'liquid-glass' && finishPref === 'pearl'));
      document.body.dataset.appTheme = explicitLightTheme ? 'light' : 'dark';
      document.body.classList.toggle('light-theme', explicitLightTheme);
    }
  }

  // 14. Role-Scoped Initialization & Listeners
  if (!IS_MAC_DOCK_ROLE && !IS_POPUP_ROLE) {
    updateClock();
    initBattery();
    syncNetState();
  }
  if (!IS_POPUP_ROLE) {
    renderAppStrip();
  }

  // Mouse pass-through & hover notify with Popup & Flyout Guards
  let isMouseOverAnyPopup = false;

  // Fluent Quick Tooltip Engine
  let tooltipTimer = null;

  function measureTooltipWidthPx(text, shortcut = '') {
    let textW = String(text || '').length * 6.4;
    let kbdW = shortcut ? (String(shortcut).length * 5.8 + 12) : 0;
    try {
      const cvs = showQuickTooltip._cvs || (showQuickTooltip._cvs = document.createElement('canvas'));
      const ctx = cvs.getContext('2d');
      if (ctx) {
        ctx.font = '500 11px "Segoe UI Variable", "Segoe UI", sans-serif';
        textW = ctx.measureText(String(text || '')).width;
        if (shortcut) {
          ctx.font = '600 9.5px "Segoe UI Variable", "Segoe UI", sans-serif';
          kbdW = ctx.measureText(String(shortcut)).width + 14;
        }
      }
    } catch (_) {}
    return Math.max(48, Math.min(340, Math.ceil(textW + kbdW + 22)));
  }

  function showQuickTooltip(anchorEl, text, shortcut = '') {
    if (!tooltipEl || !text || activeSettings?.showCustomTooltips === false) return;
    if (!IS_POPUP_ROLE) {
      if (!anchorEl || isAnyPopupOpen()) return;
      if (tooltipTimer) clearTimeout(tooltipTimer);
      tooltipTimer = setTimeout(() => {
        tooltipTimer = null;
        if (isAnyPopupOpen() || !anchorEl.isConnected) return;
        const estW = measureTooltipWidthPx(text, shortcut);
        requestRemotePopup('tooltip', anchorEl, {
          ownerKey: 'tooltip',
          width: estW,
          height: 26,
          align: 'center',
          gapY: 6,
          asTooltip: true,
          payload: { text, shortcut }
        });
      }, 360);
      return;
    }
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
    tooltipEl.classList.remove('hidden');
    schedulePopupResize(tooltipEl);
  }

  function hideQuickTooltip(opts = {}) {
    if (tooltipTimer) {
      clearTimeout(tooltipTimer);
      tooltipTimer = null;
    }
    if (!IS_POPUP_ROLE) {
      if (tooltipRemoteActive && !barRemotePopupState.open) {
        const tipPid = tooltipRemotePopupId;
        const tipClientReqId = tooltipRemoteClientReqId;
        tooltipRemoteActive = false;
        tooltipRemotePopupId = null;
        tooltipRemoteClientReqId = '';
        if (!opts?.skipRemoteClose) {
          closeRemotePopup({
            silentConceal: true,
            targetTooltip: true,
            expectedPopupId: tipPid,
            expectedClientReqId: tipClientReqId
          });
        }
      }
      return;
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

  [quickSettingsFlyout, notifCalFlyout, winXMenu, contextMenu, trayContextMenu, systemTrayFlyout, taskbarContextMenu, stylePickerFlyout, windowFlyout, appOverflowFlyout, iconPickerModal, searchFlyout].forEach(flyoutEl => {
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
      [trashContextMenu, hideTrashContextMenu],
      [windowFlyout, hideWindowFlyout],
      [hoverPreview, hideHoverPreview],
      [systemTrayFlyout, hideSystemTrayFlyout],
      [taskbarContextMenu, hideTaskbarContextMenu],
      [macMenu, hideMacMenu],
      [stylePickerFlyout, hideStylePicker],
      [quickSettingsFlyout, hideQuickSettings],
      [notifCalFlyout, hideNotifCalendar],
      [appOverflowFlyout, hideAppOverflowFlyout],
      [iconPickerModal, closeIconPicker],
      [searchFlyout, hideSearchFlyout],
      [macActivityFlyout, hideMacActivityFlyout]
    ];
    suppressRemoteCloseDepth += 1;
    try {
      for (const [el, fn] of pairs) {
        if (el && el !== exceptEl && !el.classList.contains('hidden')) {
          fn();
        }
      }
    } finally {
      suppressRemoteCloseDepth = Math.max(0, suppressRemoteCloseDepth - 1);
    }
  }

  function isAnyLocalPopupOpen() {
    const popups = [
      contextMenu,
      winXMenu,
      trayContextMenu,
      trashContextMenu,
      taskbarContextMenu,
      macMenu,
      stylePickerFlyout,
      hoverPreview,
      windowFlyout,
      systemTrayFlyout,
      quickSettingsFlyout,
      notifCalFlyout,
      appOverflowFlyout,
      iconPickerModal,
      searchFlyout,
      macActivityFlyout
    ];
    return popups.some(p => p && !p.classList.contains('hidden') && p.style.display !== 'none');
  }

  function isAnyPopupOpen() {
    return IS_POPUP_ROLE ? isAnyLocalPopupOpen() : Boolean(barRemotePopupState.open);
  }

  function hideAllPopups(opts = {}) {
    isMouseOverAnyPopup = false;
    suppressRemoteCloseDepth += 1;
    try {
      hideQuickTooltip();
      hideContextMenu();
      hideWinXMenu();
      hideTrayContextMenu();
      hideTrashContextMenu();
      hideWindowFlyout();
      hideHoverPreview();
      hideSystemTrayFlyout();
      hideTaskbarContextMenu();
      hideMacMenu({ keepPopup: true });
      hideStylePicker();
      hideQuickSettings();
      hideNotifCalendar();
      hideAppOverflowFlyout();
      closeIconPicker();
      hideSearchFlyout();
      hideMacActivityFlyout();
      clearRendererThumbCaches(true);
    } finally {
      suppressRemoteCloseDepth = Math.max(0, suppressRemoteCloseDepth - 1);
    }
    if (!opts?.skipRemoteClose && suppressRemoteCloseDepth === 0) {
      closeRemotePopup();
    }
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isAnyPopupOpen()) {
      hideAllPopups();
      updateMouseIgnoreState();
    }
  });

  function updateMouseIgnoreState() {
    if (IS_POPUP_ROLE) {
      if (!isAnyLocalPopupOpen() && (!tooltipEl || tooltipEl.classList.contains('hidden'))) {
        closeRemotePopup({ expectedPopupId: popupCommand?.popupId ?? null });
      }
      return;
    }
    const overContainer = Boolean(container && container.matches(':hover'));
    const overRemotePopup = Boolean(barRemotePopupState.open && barRemotePopupHovered);
    if (IS_MAC_DOCK_ROLE) {
      // Compact content-sized Mac Dock HWND is strictly interactive only while visible; never toggle WS_EX_TRANSPARENT on hover
      window.taskbar?.setIgnoreMouse?.(false);
      window.taskbar?.notifyHover?.(Boolean(isMouseOverAnyPopup || overContainer || overRemotePopup));
      return;
    }
    if (isMouseOverAnyPopup || overContainer || overRemotePopup) {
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
    macMenu,
    stylePickerFlyout,
    hoverPreview,
    windowFlyout,
    systemTrayFlyout,
    quickSettingsFlyout,
    notifCalFlyout,
    appOverflowFlyout,
    iconPickerModal,
    searchFlyout,
    macActivityFlyout
  ];
  allFlyoutElements.forEach(p => {
    if (!p) return;
    p.addEventListener('mouseenter', () => {
      isMouseOverAnyPopup = true;
      if (IS_POPUP_ROLE) {
        window.taskbar?.notifyPopupHover?.(true, {
          popupId: popupCommand?.popupId ?? null,
          clientReqId: popupCommand?.clientReqId || ''
        });
      } else {
        window.taskbar?.setIgnoreMouse?.(false);
        window.taskbar?.notifyHover?.(true);
      }
    });
    p.addEventListener('mouseleave', () => {
      isMouseOverAnyPopup = false;
      if (IS_POPUP_ROLE) {
        window.taskbar?.notifyPopupHover?.(false, {
          popupId: popupCommand?.popupId ?? null,
          clientReqId: popupCommand?.clientReqId || ''
        });
        if (hoverPreview && !hoverPreview.classList.contains('hidden')) {
          scheduleHideHoverPreview();
        }
      } else {
        setTimeout(() => {
          updateMouseIgnoreState();
        }, 60);
      }
    });
  });

  if (IS_POPUP_ROLE && typeof ResizeObserver !== 'undefined') {
    const popupResizeMap = [
      [quickSettingsFlyout, () => getQsTargetWidth()],
      [qsMainView, () => getQsTargetWidth()],
      [qsWifiView, () => getQsTargetWidth()],
      [qsBtView, () => getQsTargetWidth()],
      [qsAudioView, () => getQsTargetWidth()],
      [qsVpnView, () => getQsTargetWidth()],
      [qsA11yView, () => getQsTargetWidth()],
      [notifCalFlyout, 344],
      [macActivityFlyout, 356],
      [searchFlyout, 440],
      [systemTrayFlyout, null],
      [windowFlyout, null],
      [macMenu, 244],
      [contextMenu, 216],
      [trayContextMenu, 200],
      [trashContextMenu, 200],
      [taskbarContextMenu, 200],
      [stylePickerFlyout, 272],
      [winXMenu, 224],
      [appOverflowFlyout, null]
    ];
    const popupRO = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const pair = popupResizeMap.find(([el]) => el === entry.target);
        if (!pair) continue;
        const flyoutEl = [qsMainView, qsWifiView, qsBtView, qsAudioView, qsVpnView, qsA11yView].includes(entry.target)
          ? quickSettingsFlyout
          : entry.target;
        if (flyoutEl && !flyoutEl.classList.contains('hidden')) {
          const targetW = typeof pair[1] === 'function' ? pair[1]() : pair[1];
          schedulePopupResize(flyoutEl, targetW);
        }
      }
    });
    popupResizeMap.forEach(([el]) => { if (el) popupRO.observe(el); });
  }

  if (IS_POPUP_ROLE && window.taskbar?.onPopupCommand) {
    const resolveValidatedPopupTarget = (cmd) => {
      if (!cmd || typeof cmd !== 'object' || cmd.action !== 'open') {
        return { valid: false, el: null, reason: 'invalid_popup_command' };
      }
      const pl = cmd.payload || {};
      switch (cmd.kind) {
        case 'quick-settings':
          return { valid: Boolean(quickSettingsFlyout), el: quickSettingsFlyout, reason: quickSettingsFlyout ? '' : 'missing_qs_container' };
        case 'notif-calendar':
          return { valid: Boolean(notifCalFlyout), el: notifCalFlyout, reason: notifCalFlyout ? '' : 'missing_notif_container' };
        case 'search':
          return { valid: Boolean(searchFlyout), el: searchFlyout, reason: searchFlyout ? '' : 'missing_search_container' };
        case 'system-tray':
          return { valid: Boolean(systemTrayFlyout), el: systemTrayFlyout, reason: systemTrayFlyout ? '' : 'missing_tray_container' };
        case 'app-overflow':
          return { valid: Boolean(appOverflowFlyout), el: appOverflowFlyout, reason: appOverflowFlyout ? '' : 'missing_overflow_container' };
        case 'hover-preview':
          return (hoverPreview && pl.grp && Array.isArray(pl.grp.windows) && pl.grp.windows.length > 0)
            ? { valid: true, el: hoverPreview, reason: '' }
            : { valid: false, el: hoverPreview, reason: 'missing_hover_preview_group' };
        case 'window-flyout':
          return (windowFlyout && pl.grp && Array.isArray(pl.grp.windows) && pl.grp.windows.length > 0)
            ? { valid: true, el: windowFlyout, reason: '' }
            : { valid: false, el: windowFlyout, reason: 'missing_window_flyout_group' };
        case 'context-menu':
          return (contextMenu && pl.item)
            ? { valid: true, el: contextMenu, reason: '' }
            : { valid: false, el: contextMenu, reason: 'missing_context_menu_item' };
        case 'tray-context-menu':
          return (trayContextMenu && pl.trayItem)
            ? { valid: true, el: trayContextMenu, reason: '' }
            : { valid: false, el: trayContextMenu, reason: 'missing_tray_context_item' };
        case 'trash-context-menu':
          return { valid: Boolean(trashContextMenu), el: trashContextMenu, reason: trashContextMenu ? '' : 'missing_trash_menu_container' };
        case 'taskbar-context-menu':
          return { valid: Boolean(taskbarContextMenu), el: taskbarContextMenu, reason: taskbarContextMenu ? '' : 'missing_taskbar_menu_container' };
        case 'mac-menu':
          return { valid: Boolean(macMenu), el: macMenu, reason: macMenu ? '' : 'missing_mac_menu_container' };
        case 'mac-activity':
          return { valid: Boolean(macActivityFlyout), el: macActivityFlyout, reason: macActivityFlyout ? '' : 'missing_mac_activity_container' };
        case 'winx-menu':
          return { valid: Boolean(winXMenu), el: winXMenu, reason: winXMenu ? '' : 'missing_winx_container' };
        case 'style-picker':
          return { valid: Boolean(stylePickerFlyout), el: stylePickerFlyout, reason: stylePickerFlyout ? '' : 'missing_style_picker_container' };
        case 'icon-picker':
          return (iconPickerModal && pl.item)
            ? { valid: true, el: iconPickerModal, reason: '' }
            : { valid: false, el: iconPickerModal, reason: 'missing_icon_picker_item' };
        case 'tooltip':
          return (tooltipEl && String(pl.text || '').trim().length > 0)
            ? { valid: true, el: tooltipEl, reason: '' }
            : { valid: false, el: tooltipEl, reason: 'missing_tooltip_text' };
        default:
          return { valid: false, el: null, reason: `unsupported_popup_kind:${String(cmd.kind || '')}` };
      }
    };

    const emitPopupReadinessForCmd = (cmd) => {
      if (!cmd || popupCommand?.popupId !== cmd.popupId) return;
      if (cmd.clientReqId && popupCommand?.clientReqId && cmd.clientReqId !== popupCommand.clientReqId) return;
      const target = resolveValidatedPopupTarget(cmd);
      const targetEl = target.el;
      const isVisibleDom = Boolean(target.valid && targetEl && !targetEl.classList.contains('hidden'));
      const rect = targetEl ? targetEl.getBoundingClientRect() : null;
      const hasLayout = Boolean(rect && Math.max(rect.width, targetEl.offsetWidth || 0) > 4 && Math.max(rect.height, targetEl.offsetHeight || 0) > 4);
      const hasChildContent = Boolean(targetEl && (targetEl.childElementCount > 0 || String(targetEl.textContent || '').trim().length > 0));
      if (!isVisibleDom || !hasLayout || !hasChildContent) {
        window.taskbar?.notifyPopupContentReady?.({
          popupId: cmd.popupId,
          clientReqId: cmd.clientReqId || '',
          kind: cmd.kind,
          ok: false,
          reason: !target.valid ? target.reason : (!isVisibleDom ? 'popup_dom_hidden' : (!hasLayout ? 'popup_layout_empty' : 'popup_content_empty'))
        });
        return;
      }
      window.taskbar?.notifyPopupContentReady?.({
        popupId: cmd.popupId,
        clientReqId: cmd.clientReqId || '',
        kind: cmd.kind,
        ok: true
      });
    };

    window.taskbar.onPopupCommand((cmd) => {
      if (!cmd || typeof cmd !== 'object') return;
      if (popupFitTimer) cancelAnimationFrame(popupFitTimer);
      popupFitTimer = null;
      lastPopupFitSig = '';
      popupResizeCount = 0;
      lastPopupResizeHistory = [];
      popupCommand = cmd.action === 'open' ? cmd : null;
      popupRevealedId = null;
      if (cmd.action === 'open' && Number(cmd?.displayBounds?.height) > 160) {
        document.documentElement?.style?.setProperty('--popup-max-h', `${Math.max(140, Math.round(cmd.displayBounds.height - 64))}px`);
      }
      document.body.classList.toggle('preview-from-dock', cmd.anchorSurface === 'mac-dock');
      if (cmd.action === 'close') {
        delete document.body.dataset.popupKind;
        hideAllPopups({ skipRemoteClose: true });
        return;
      }
      if (cmd.action !== 'open') return;
      const validation = resolveValidatedPopupTarget(cmd);
      if (!validation.valid) {
        delete document.body.dataset.popupKind;
        hideAllPopups({ skipRemoteClose: true });
        window.taskbar?.notifyPopupContentReady?.({
          popupId: cmd.popupId,
          clientReqId: cmd.clientReqId || '',
          kind: cmd.kind,
          ok: false,
          reason: validation.reason
        });
        return;
      }
      document.body.dataset.popupKind = String(cmd.kind || '');
      refreshPopupGlassBackdrop(false);
      if (cmd.asTooltip || cmd.kind === 'tooltip' || (cmd.kind === 'quick-settings' && document.body?.classList?.contains('mac-desktop-enabled'))) {
        document.body.dataset.nativeAcrylic = 'off';
      }
      hideAllPopups({ skipRemoteClose: true });
      const pl = cmd.payload || {};
      switch (cmd.kind) {
        case 'quick-settings':
          showQuickSettings(null, pl.subView || 'main');
          break;
        case 'notif-calendar':
          showNotifCalendar(null);
          break;
        case 'search':
          showSearchFlyout(null);
          break;
        case 'system-tray':
          showSystemTrayFlyout(null);
          break;
        case 'app-overflow':
          showAppOverflowFlyout(pl);
          break;
        case 'hover-preview': {
          const isMacPad = Boolean(document.body?.classList?.contains('mac-desktop-enabled'));
          const pPadX = isMacPad ? 24 : 12;
          const pPadY = isMacPad ? 28 : 12;
          hoverPreview.style.setProperty('--preview-width', Math.max(1, (cmd.bounds?.width || cmd.width) - pPadX) + 'px');
          hoverPreview.style.setProperty('--preview-height', Math.max(1, (cmd.bounds?.height || cmd.height) - pPadY) + 'px');
          showHoverPreview(null, pl.grp, pl.anchorKey || '');
          break;
        }
        case 'window-flyout':
          showWindowFlyout(null, pl.grp);
          break;
        case 'context-menu':
          showContextMenu(0, 0, pl.item);
          break;
        case 'tray-context-menu':
          showTrayContextMenu(0, 0, pl.trayItem);
          break;
        case 'trash-context-menu':
          showTrashContextMenu(0, 0);
          break;
        case 'taskbar-context-menu':
          showTaskbarContextMenu(0, 0);
          break;
        case 'mac-menu':
          showMacMenu(pl.menuId || 'app', null);
          break;
        case 'mac-activity':
          showMacActivityFlyout(null);
          break;
        case 'winx-menu':
          showWinXMenu();
          break;
        case 'style-picker':
          showStylePicker(0, 0);
          break;
        case 'icon-picker':
          openIconPicker(pl.item);
          break;
        case 'tooltip':
          showQuickTooltip(null, pl.text || '', pl.shortcut || '');
          break;
        default:
          break;
      }
      let emittedReadiness = false;
      const flushReadinessOnce = () => {
        if (emittedReadiness) return;
        emittedReadiness = true;
        emitPopupReadinessForCmd(cmd);
      };
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(flushReadinessOnce);
        // Hidden BrowserWindows can defer rAF; guarantee prompt readiness ack.
        setTimeout(flushReadinessOnce, 16);
      } else {
        flushReadinessOnce();
      }
    });

    if (window.taskbar?.onPopupReadyPing) {
      window.taskbar.onPopupReadyPing((ping) => {
        if (!ping || popupCommand?.popupId !== ping.popupId) return;
        if (ping.clientReqId && popupCommand.clientReqId && ping.clientReqId !== popupCommand.clientReqId) return;
        const activeCmd = popupCommand;
        let emittedPing = false;
        const flushPingOnce = () => {
          if (emittedPing) return;
          emittedPing = true;
          emitPopupReadinessForCmd(activeCmd);
        };
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(flushPingOnce);
          setTimeout(flushPingOnce, 16);
        } else {
          flushPingOnce();
        }
      });
    }
    if (window.taskbar?.onPopupRevealed) {
      window.taskbar.onPopupRevealed((info) => {
        if (!info || popupCommand?.popupId !== info.popupId) return;
        if (info.clientReqId && popupCommand.clientReqId && info.clientReqId !== popupCommand.clientReqId) return;
        popupRevealedId = info.popupId;
        if (popupCommand.kind === 'search') {
          focusSearchInputSafe();
          setTimeout(focusSearchInputSafe, 35);
        } else if (popupCommand.kind === 'mac-menu' && macMenu && !macMenu.classList.contains('hidden')) {
          const firstItem = macMenu.querySelector('.tb-mac-menu-item:not(:disabled)');
          firstItem?.focus?.({ preventScroll: true });
        } else if (popupCommand.kind === 'hover-preview' && hoverPreview && !hoverPreview.classList.contains('hidden')) {
          if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => syncVisibleDwmThumbnails());
          } else {
            syncVisibleDwmThumbnails();
          }
        }
      });
    }
  }

  if (!IS_POPUP_ROLE) {
    window.taskbar?.onPopupStateChanged?.((st) => {
      const mySurface = IS_MAC_DOCK_ROLE ? 'mac-dock' : 'bar';
      if (st?.anchorSurface && st.anchorSurface !== mySurface) {
        return;
      }
      const incomingPid = st?.popupId ?? st?.closedPopupId ?? null;
      const incomingClientReqId = String(st?.clientReqId || '');
      if (!st?.open && !st?.force) {
        if (incomingClientReqId && barRemotePopupState.clientReqId && incomingClientReqId !== barRemotePopupState.clientReqId) {
          return;
        }
        if (incomingPid != null && barRemotePopupState.popupId != null && incomingPid !== barRemotePopupState.popupId) {
          return;
        }
      }
      if (!st?.open || st.ownerKey !== barRemotePopupState.ownerKey) barRemotePopupHovered = false;
      if (st?.open && typeof st.popupHovered === 'boolean') barRemotePopupHovered = st.popupHovered;
      barRemotePopupState = {
        open: Boolean(st?.open),
        kind: String(st?.kind || ''),
        ownerKey: String(st?.ownerKey || ''),
        subView: Boolean(st?.open) ? String(st?.subView || barRemotePopupState.subView || '') : '',
        popupId: Boolean(st?.open) ? (incomingPid ?? barRemotePopupState.popupId ?? null) : null,
        clientReqId: Boolean(st?.open) ? (incomingClientReqId || barRemotePopupState.clientReqId || '') : ''
      };
      if (!IS_MAC_DOCK_ROLE) {
        if (barRemotePopupState.open && barRemotePopupState.kind === 'mac-activity') {
          if (barRemotePopupHovered) {
            if (macNotchLeaveTimer) { clearTimeout(macNotchLeaveTimer); macNotchLeaveTimer = null; }
            macNotchHoverState = 'EXPANDED';
          } else if (macNotchHoverState === 'OPEN_REQUESTED' || macNotchHoverState === 'OPENING' || macNotchHoverState === 'EXPANDING') {
            macNotchHoverState = 'EXPANDED';
          }
        } else if (['EXPANDED', 'OPEN_REQUESTED', 'OPENING', 'COLLAPSE_PENDING', 'COLLAPSING'].includes(macNotchHoverState)) {
          macNotchHoverState = 'IDLE';
          macNotchOpenedByHover = false;
        }
      }
      if (barRemotePopupState.open) tooltipRemoteActive = false;
      for (const item of tahoeMenu?.querySelectorAll('button') || []) {
        const key = item.id.slice('tbTahoeMenu'.length).toLowerCase();
        item.setAttribute('aria-haspopup', 'menu');
        item.setAttribute('aria-expanded', String(barRemotePopupState.open && barRemotePopupState.ownerKey === 'mac-menu:' + key));
      }
      if (btnChevron) {
        btnChevron.setAttribute('aria-expanded', (barRemotePopupState.open && barRemotePopupState.kind === 'system-tray') ? 'true' : 'false');
      }
      if (btnAppOverflow) {
        btnAppOverflow.setAttribute('aria-expanded', (barRemotePopupState.open && barRemotePopupState.kind === 'app-overflow') ? 'true' : 'false');
      }
      if (barRemotePopupState.open && barRemotePopupState.kind === 'hover-preview' &&
          typeof st?.popupHovered === 'boolean' && !st.popupHovered &&
          !pinnedAppsEl?.matches?.(':hover')) {
        scheduleHideHoverPreview();
      }
      if (!barRemotePopupState.open && hoverState !== 'HIDDEN') {
        barRemotePopupHovered = false;
        hoverState = 'HIDDEN';
        activeHoverGroup = null;
        lastHoverOwnerKey = '';
        lastHoverSignature = '';
      }
      if (!barRemotePopupState.open && macNotchHoverState !== 'IDLE') {
        clearMacNotchHoverTimers();
        macNotchFlyoutHovered = false;
        macNotchOpenedByHover = false;
        macNotchHoverState = 'IDLE';
      }
    });
  }

  if (window.taskbar?.onMainNotchCollapsed && !IS_POPUP_ROLE && !IS_MAC_DOCK_ROLE) {
    window.taskbar.onMainNotchCollapsed((info) => {
      clearMacNotchHoverTimers();
      macNotchHoverState = 'IDLE';
      macNotchOpenedByHover = false;
      macNotchFlyoutHovered = false;
      if (info?.explicit) {
        macNotchDismissCooldownUntil = Date.now() + 280;
      }
    });
  }

  // Window list & focus state update listeners
  if (window.taskbar?.onWindowsUpdated) {
    window.taskbar.onWindowsUpdated((windows) => {
      rawWindowsList = Array.isArray(windows) ? windows : [];
      if (!IS_POPUP_ROLE) {
        trackClosedWindowsForRecentApps(rawWindowsList);
        renderAppStrip();
      } else {
        const findFreshIcon = (grp) => {
          if (!grp) return '';
          const hwSet = new Set((grp.windows || []).map(w => String(w?.hwnd || '')).filter(Boolean));
          for (const w of rawWindowsList) {
            if (!w || !isValidRenderedIconUrl(w.icon)) continue;
            if ((w.hwnd && hwSet.has(String(w.hwnd))) || (grp.key && resolveCanonicalIdentityKey(w) === grp.key)) {
              return w.icon;
            }
          }
          return '';
        };
        const filterSameGroupWins = (groupObj) => {
          const prevHwnds = new Set((groupObj.windows || []).map(w => String(w?.hwnd || '')).filter(Boolean));
          const grpKey = groupObj.key || '';
          const seen = new Set();
          return rawWindowsList.filter(w => {
            if (!w || !w.hwnd) return false;
            if (!isWindowOnCurrentDesktop(w)) return false;
            const hk = String(w.hwnd);
            if (seen.has(hk)) return false;
            const match = (grpKey && resolveCanonicalIdentityKey(w) === grpKey) || prevHwnds.has(hk);
            if (!match) return false;
            seen.add(hk);
            return true;
          });
        };
        if (hoverPreview && !hoverPreview.classList.contains('hidden') && activeHoverGroup) {
          const grpKey = activeHoverGroup.key || '';
          const matchedWins = filterSameGroupWins(activeHoverGroup);
          if (matchedWins.length === 0) {
            hideHoverPreview();
          } else {
            const prevSig = (activeHoverGroup.windows || []).map(w => `${w.hwnd}:${w.isMin ? 1 : 0}:${w.isMax ? 1 : 0}:${w.isActive ? 1 : 0}:${w.title || ''}`).join('|');
            const nextSig = matchedWins.map(w => `${w.hwnd}:${w.isMin ? 1 : 0}:${w.isMax ? 1 : 0}:${w.isActive ? 1 : 0}:${w.title || ''}`).join('|');
            if (prevSig !== nextSig) {
              activeHoverGroup.windows = matchedWins;
              activeHoverGroup.count = matchedWins.length;
              const fresh = findFreshIcon(activeHoverGroup);
              if (fresh) activeHoverGroup.icon = fresh;
              showHoverPreview(null, activeHoverGroup, grpKey || null);
            } else {
              const fresh = findFreshIcon(activeHoverGroup);
              if (fresh && getIconFingerprint(fresh) !== getIconFingerprint(activeHoverGroup.icon)) {
                activeHoverGroup.icon = fresh;
                const html = renderIconHtml(activeHoverGroup.proc, null, fresh, activeHoverGroup.title);
                hoverPreview.querySelectorAll('.tb-hover-icon, .tb-hover-thumb-badge').forEach((el) => {
                  el.innerHTML = html;
                });
              }
            }
          }
        }
        if (windowFlyout && !windowFlyout.classList.contains('hidden') && activeFlyoutGroup) {
          const matchedWins = filterSameGroupWins(activeFlyoutGroup);
          if (matchedWins.length === 0) {
            hideWindowFlyout();
          } else {
            const prevSig = (activeFlyoutGroup.windows || []).map(w => `${w.hwnd}:${w.isMin ? 1 : 0}:${w.isMax ? 1 : 0}:${w.isActive ? 1 : 0}:${w.title || ''}`).join('|');
            const nextSig = matchedWins.map(w => `${w.hwnd}:${w.isMin ? 1 : 0}:${w.isMax ? 1 : 0}:${w.isActive ? 1 : 0}:${w.title || ''}`).join('|');
            const fresh = findFreshIcon(activeFlyoutGroup);
            if (fresh) activeFlyoutGroup.icon = fresh;
            if (prevSig !== nextSig) {
              activeFlyoutGroup.windows = matchedWins;
              activeFlyoutGroup.count = matchedWins.length;
              showWindowFlyout(null, activeFlyoutGroup);
            } else if (fresh && flyoutAppIcon) {
              flyoutAppIcon.innerHTML = renderIconHtml(activeFlyoutGroup.proc, null, fresh, activeFlyoutGroup.title);
            }
          }
        }
      }
    });
  }
  if (window.taskbar?.onSearchIndexUpdated) {
    window.taskbar.onSearchIndexUpdated(() => {
      if (searchFlyout && !searchFlyout.classList.contains('hidden')) {
        runIntegratedSearchQuery();
      }
    });
  }
  if (window.taskbar?.onRecycleBinUpdated) {
    window.taskbar.onRecycleBinUpdated((info) => {
      if (info) updateTrashUi(info);
    });
  }

  if (window.taskbar?.onFrontWindowUpdated) {
    window.taskbar.onFrontWindowUpdated((front) => {
      const nextHwnd = front?.hwnd || null;
      const frontProc = String(front?.proc || front?.processName || '').toLowerCase();
      const isSelfFocus = frontProc === 'menotch' || frontProc === 'electron';
      const isWifiAuthTyping = Boolean(pendingWifiAuthNet) || Boolean(qsWifiAuthBox && !qsWifiAuthBox.classList.contains('hidden'));
      const inGrace = (Date.now() - lastControlActionAt) < 250;
      if (IS_POPUP_ROLE && currentFrontHwnd !== null && nextHwnd && !isSelfFocus && !isWifiAuthTyping && String(nextHwnd) !== String(currentFrontHwnd) && !inGrace && !isMouseOverAnyPopup && isAnyLocalPopupOpen()) {
        hideAllPopups();
      }
      if (!isSelfFocus) {
        const changed = String(nextHwnd || '') !== String(currentFrontHwnd || '');
        currentFrontHwnd = nextHwnd;
        if (changed) {
          if (!IS_POPUP_ROLE) {
            renderAppStrip();
          } else {
            const frontStr = String(nextHwnd || '');
            hoverPreview?.querySelectorAll('.tb-hover-mini-card[data-hwnd]').forEach((card) => {
              card.classList.toggle('is-active', Boolean(frontStr) && card.dataset.hwnd === frontStr);
            });
            contextMenu?.querySelectorAll('.tb-ctx-winitem[data-hwnd]').forEach((row) => {
              row.classList.toggle('is-active', Boolean(frontStr) && row.dataset.hwnd === frontStr);
            });
          }
        }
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
            }, {
              popupId: popupCommand?.popupId ?? null,
              clientReqId: popupCommand?.clientReqId || ''
            });
            syncVisibleDwmThumbnails();
          }
        });
      }
    });
  }

  if (window.taskbar?.onRevealedState) {
    window.taskbar.onRevealedState((revealed) => {
      if (!revealed && !IS_POPUP_ROLE && !IS_MAC_DOCK_ROLE && document.body?.classList?.contains('mac-desktop-enabled')) {
        return;
      }
      if (wrapper) {
        if (revealed) {
          wrapper.classList.remove('is-hidden');
          wrapper.classList.add('is-revealed');
          reportDockGeometry();
        } else {
          wrapper.classList.remove('is-revealed');
          wrapper.classList.add('is-hidden');
          hideAllPopups();
        }
      }
    });
  }

  let macBarLayoutRaf = null;
  function applyMacBarCompactTier(tier) {
    if (!document.body) return;
    const prev = document.body.dataset.macBarCompact;
    const next = String(tier);
    if (prev !== next) {
      document.body.dataset.macBarCompact = next;
    }
  }

  function hasMacBarSectionOverlap() {
    const leftBox = tbDockMainClusterEl?.getBoundingClientRect();
    const centerBox = macActivityBay && !macActivityBay.classList.contains('hidden') ? macActivityBay.getBoundingClientRect() : null;
    const rightBox = islandTray?.getBoundingClientRect();
    if (!leftBox || !rightBox) return false;
    if ([tbDockMainClusterEl, islandTray, tahoeMenu].some(el =>
      el && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1)) return true;
    if (leftBox.right + 6 > rightBox.left) return true;
    if (centerBox && centerBox.width > 0) {
      if (leftBox.right + 6 > centerBox.left) return true;
      if (centerBox.right + 6 > rightBox.left) return true;
    }
    return false;
  }

  function updateAdaptiveMacBarLayout() {
    if (IS_POPUP_ROLE || IS_MAC_DOCK_ROLE || !document.body?.classList?.contains('mac-desktop-enabled') || !container) {
      if (document.body) delete document.body.dataset.macBarCompact;
      return;
    }
    const barW = Math.round(container.clientWidth || window.innerWidth || 0);
    if (barW <= 0) return;

    let tier = 0;
    if (barW < 720) tier = 3;
    else if (barW < 960) tier = 2;
    else if (barW < 1140) tier = 1;

    applyMacBarCompactTier(tier);
    // Escalate compaction dynamically if font scale / DPI / long media text still causes section crowding
    while (tier < 3 && hasMacBarSectionOverlap()) {
      tier += 1;
      applyMacBarCompactTier(tier);
    }
    // Keep clock Date prefix synchronized with final compact tier without scheduling extra timers
    const wantDate = (activeSettings?.showDate !== false && tier === 0 && barW >= 1120);
    const hasCommaDate = Boolean(clockTime?.textContent?.includes(','));
    if (wantDate !== hasCommaDate) {
      updateClock();
    }
    scheduleReportDockGeometry();
  }

  function scheduleAdaptiveMacBarLayout() {
    if (IS_POPUP_ROLE || IS_MAC_DOCK_ROLE) return;
    if (macBarLayoutRaf !== null) return;
    macBarLayoutRaf = requestAnimationFrame(() => {
      macBarLayoutRaf = null;
      updateAdaptiveMacBarLayout();
    });
  }

  if (!IS_POPUP_ROLE && !IS_MAC_DOCK_ROLE && typeof ResizeObserver !== 'undefined' && container) {
    const macBarRO = new ResizeObserver(() => scheduleAdaptiveMacBarLayout());
    macBarRO.observe(container);
  }

  if (window.taskbar?.onDisplayInfo) {
    window.taskbar.onDisplayInfo((info) => {
      currentDisplayInfo = info;
      if (IS_MAC_DOCK_ROLE && info?.bounds?.width > 120) {
        document.documentElement?.style?.setProperty('--mac-display-width', `${Math.round(info.bounds.width)}px`);
      }
      lastReportedRectsSig = '';
      if (info && typeof info.nativeFallback === 'boolean') {
        nativeFallbackActive = info.nativeFallback;
      }
      updateNativeFallbackLayout(false);
      renderAppStrip(true);
      scheduleAdaptiveMacBarLayout();
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => reportDockGeometry());
      }
    });
  }
  if (window.taskbar?.onNativeFallback) {
    window.taskbar.onNativeFallback((payload) => {
      nativeFallbackActive = Boolean(payload?.active);
      updateNativeFallbackLayout(true);
    });
  }
  if (window.taskbar?.onVisibilityState) {
    window.taskbar.onVisibilityState((payload) => {
      const visible = payload?.visible !== false;
      isWindowSuspended = !visible;
      if (document.body) {
        document.body.dataset.windowPaused = isWindowSuspended ? '1' : '0';
      }
      if (isWindowSuspended) {
        if (clockInterval) { clearTimeout(clockInterval); clockInterval = null; }
        if (weatherSyncTimer) { clearTimeout(weatherSyncTimer); weatherSyncTimer = null; }
        clearRendererThumbCaches(true);
        if (IS_POPUP_ROLE) {
          ['qs', 'ccMain', 'qsWifi', 'qsBt', 'qsAudio', 'qsVpn', 'qsA11y', 'ncCard', 'hover', 'winFlyout', 'tray', 'notif', 'search', 'activity', 'macMenu', 'ctx', 'trayCtx', 'trashCtx', 'tbCtx', 'stylePicker', 'appOverflow', 'winX'].forEach((k) => {
            if (tbGlassHandles[k]) {
              try { tbGlassHandles[k].unmount(); } catch (_) {}
              tbGlassHandles[k] = null;
            }
          });
        }
      } else {
        updateClock();
        scheduleWeatherSync(true);
      }
      lastTbGlassConfigSig = '';
      if (activeSettings?.customTaskbar) {
        syncTaskbarGlassEngine(activeSettings.customTaskbar);
      }
    });
  }
  if (window.taskbar?.onTrimCaches) {
    window.taskbar.onTrimCaches(() => {
      clearRendererThumbCaches(true);
      if (IS_POPUP_ROLE && !isAnyLocalPopupOpen()) {
        ['qs', 'ccMain', 'qsWifi', 'qsBt', 'qsAudio', 'qsVpn', 'qsA11y', 'ncCard', 'hover', 'winFlyout', 'tray', 'notif', 'search', 'activity', 'macMenu', 'ctx', 'trayCtx', 'trashCtx', 'tbCtx', 'stylePicker', 'appOverflow', 'winX'].forEach((k) => {
          if (tbGlassHandles[k]) {
            try { tbGlassHandles[k].unmount(); } catch (_) {}
            tbGlassHandles[k] = null;
          }
        });
      }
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
  if (window.taskbar?.onActivityUpdated) {
    window.taskbar.onActivityUpdated((act) => {
      if (!act || typeof act !== 'object') return;
      liveActivityState = { ...liveActivityState, ...act };
      syncMacActivityBay();
    });
  }
  if (window.taskbar?.onDarkModeUpdated) {
    window.taskbar.onDarkModeUpdated(syncDarkModeState);
  }
  if (window.taskbar?.getActivityState) {
    window.taskbar.getActivityState().then((act) => {
      if (act) {
        liveActivityState = { ...liveActivityState, ...act };
        syncMacActivityBay();
      }
    }).catch(() => {});
  }
  if (window.taskbar?.getDarkMode) {
    window.taskbar.getDarkMode().then(syncDarkModeState).catch(() => {});
  }
  if (window.taskbar?.onNativeAcrylicState) {
    window.taskbar.onNativeAcrylicState((info) => {
      if (IS_POPUP_ROLE && info?.role === 'popup') {
        if (info?.popupId != null && popupCommand?.popupId != null && info.popupId !== popupCommand.popupId) {
          return;
        }
        if (info?.clientReqId && popupCommand?.clientReqId && info.clientReqId !== popupCommand.clientReqId) {
          return;
        }
      }
      if (document.body) {
        const isMacDualQs = Boolean(document.body.classList.contains('mac-desktop-enabled') && document.body.dataset.popupKind === 'quick-settings');
        document.body.dataset.nativeAcrylic = (info?.active && !isMacDualQs) ? 'on' : 'off';
      }
    });
  }
  if (IS_POPUP_ROLE && window.taskbar?.getGlassCapabilities) {
    window.taskbar.getGlassCapabilities().then((caps) => {
      const isMacDualQs = Boolean(document.body?.classList.contains('mac-desktop-enabled') && document.body?.dataset.popupKind === 'quick-settings');
      if (document.body) {
        document.body.dataset.nativeAcrylic = (caps?.nativeAcrylicAvailable && !isMacDualQs) ? 'on' : 'off';
      }
    }).catch(() => {});
  }
  if (window.taskbar?.onWallpaperBackdrop) {
    window.taskbar.onWallpaperBackdrop((wp) => {
      if (!wp || !wp.dataUrl) return;
      macDockWallpaperBackdrop = { dataUrl: wp.dataUrl, key: wp.key || '' };
      if (activeSettings) syncTaskbarGlassEngine(activeSettings);
    });
  }
  if (IS_MAC_DOCK_ROLE && window.taskbar?.getWallpaperBackdrop) {
    window.taskbar.getWallpaperBackdrop().then((wp) => {
      if (wp && wp.dataUrl) {
        macDockWallpaperBackdrop = { dataUrl: wp.dataUrl, key: wp.key || '' };
        if (activeSettings) syncTaskbarGlassEngine(activeSettings);
      }
    }).catch(() => {});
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
      ++notifFetchSeq;
      const next = Array.isArray(list) ? list : [];
      const prevSig = getNotifListSig(cachedNotifs);
      const nextSig = getNotifListSig(next);
      cachedNotifs = next;
      renderNotifBadge();
      const inMacCcHost = Boolean(notificationSection?.parentElement === quickSettingsFlyout || notificationSection?.parentElement === qsMainView);
      if (nextSig !== prevSig && (inMacCcHost || (notifCalFlyout && !notifCalFlyout.classList.contains('hidden')))) {
        renderNotifList();
        if (notifCalFlyout && !notifCalFlyout.classList.contains('hidden')) {
          schedulePopupResize(notifCalFlyout, 344);
        }
      }
    });
  }
  if (!IS_MAC_DOCK_ROLE && !IS_POPUP_ROLE && window.taskbar?.getNotifications) {
    const reqSeq = ++notifFetchSeq;
    window.taskbar.getNotifications().then((list) => {
      if (reqSeq !== notifFetchSeq) return;
      cachedNotifs = Array.isArray(list) ? list : [];
      renderNotifBadge();
      if (notificationSection?.parentElement === quickSettingsFlyout || notificationSection?.parentElement === qsMainView) renderNotifList();
    }).catch((err) => { console.warn('[Taskbar UI] init getNotifications failed:', err?.message || err); });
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
    window.taskbar.getSettings().then(cfg => {
      if (!activeSettings) applySettings(cfg);
    }).catch((err) => { console.warn('[Taskbar] getSettings failed:', err?.message || err); });
  }
  if (!IS_MAC_DOCK_ROLE && !IS_POPUP_ROLE && window.taskbar?.getVolume) {
    window.taskbar.getVolume().then(syncVolumeState).catch((err) => { console.warn('[Taskbar] getVolume failed:', err?.message || err); });
  }
  if (!IS_MAC_DOCK_ROLE && !IS_POPUP_ROLE && window.taskbar?.getNightLight) {
    window.taskbar.getNightLight().then((res) => syncNightLightState(res?.active)).catch((err) => { console.warn('[Taskbar] getNightLight failed:', err?.message || err); });
  }
  if (!IS_MAC_DOCK_ROLE && !IS_POPUP_ROLE) {
    scheduleWeatherSync(true);
  }
  if (!IS_POPUP_ROLE && window.taskbar?.getWindows) {
    window.taskbar.getWindows().then((windows) => {
      rawWindowsList = Array.isArray(windows) ? windows : [];
      renderAppStrip();
    }).catch((err) => { console.warn('[Taskbar UI] init getWindows failed:', err?.message || err); });
  }
  if (!IS_MAC_DOCK_ROLE && !IS_POPUP_ROLE && window.taskbar?.getTrayApps) {
    window.taskbar.getTrayApps().then((trayApps) => {
      rawTrayList = Array.isArray(trayApps) ? trayApps : [];
      renderPromotedTrayApps();
      if (systemTrayFlyout && !systemTrayFlyout.classList.contains('hidden')) {
        renderTrayFlyout();
      }
      reportDockGeometry();
    }).catch((err) => { console.warn('[Taskbar UI] init getTrayApps failed:', err?.message || err); });
  }
  let _teardownDone = false;
  function disposeGlassOnTeardown() {
    if (_teardownDone) return;
    _teardownDone = true;
    isWindowSuspended = true;
    if (popupFitTimer) { try { cancelAnimationFrame(popupFitTimer); } catch {} popupFitTimer = null; }
    if (hoverDebounceTimer) { clearTimeout(hoverDebounceTimer); hoverDebounceTimer = null; }
    if (hoverDismissTimer) { clearTimeout(hoverDismissTimer); hoverDismissTimer = null; }
    if (tbGlassHandles && typeof tbGlassHandles === 'object') {
      Object.keys(tbGlassHandles).forEach((k) => {
        if (tbGlassHandles[k]) {
          try { tbGlassHandles[k].unmount(); } catch {}
          tbGlassHandles[k] = null;
        }
      });
    }
  }
  window.addEventListener('beforeunload', disposeGlassOnTeardown);
  window.addEventListener('pagehide', disposeGlassOnTeardown);

  if (window.taskbar?.notifyRendererReady) {
    // Hidden bars (show:false / backgroundThrottling:true) throttle requestAnimationFrame;
    // flush readiness immediately after setup completes so native replacement never waits 36s.
    setTimeout(() => {
      try { window.taskbar.notifyRendererReady(); } catch {}
    }, 0);
  }
})();
