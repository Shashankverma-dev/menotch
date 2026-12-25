// =============================================================================
// MeNotch: Taskbar Preload API Bridge
// =============================================================================
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('taskbar', {
  // Shell & Navigation
  triggerStartMenu: () => ipcRenderer.invoke('taskbar:trigger-start'),
  triggerSearch: () => ipcRenderer.invoke('taskbar:trigger-search'),
  triggerTaskView: () => ipcRenderer.invoke('taskbar:trigger-task-view'),
  triggerActionCenter: () => ipcRenderer.invoke('taskbar:trigger-action-center'),
  triggerChevron: () => ipcRenderer.invoke('taskbar:trigger-chevron'),
  launchApp: (target, opts) => ipcRenderer.invoke('taskbar:launch-app', target, opts),
  launchAdmin: (target, opts) => ipcRenderer.invoke('taskbar:launch-admin', target, opts),
  runSystemAction: (action) => ipcRenderer.invoke('taskbar:run-system-action', action),
  openNotch: (opts) => ipcRenderer.invoke('taskbar:open-notch', opts),
  collapseNotch: () => ipcRenderer.invoke('taskbar:collapse-notch'),
  openSettings: () => ipcRenderer.invoke('taskbar:open-settings'),
  setCustomAppIcon: (appIdOrAction, customIconKey) => ipcRenderer.invoke('taskbar:set-custom-app-icon', appIdOrAction, customIconKey),

  // Real Window Management & System Flyouts
  getWindows: () => ipcRenderer.invoke('taskbar:get-windows'),
  getTrayApps: (forceRefresh = false) => ipcRenderer.invoke('taskbar:get-tray-apps', Boolean(forceRefresh)),
  focusWindow: (hwnd) => ipcRenderer.invoke('taskbar:focus-window', hwnd),
  activateOrToggleWindow: (hwnd) => ipcRenderer.invoke('taskbar:activate-or-toggle-window', hwnd),
  minimizeWindow: (hwnd) => ipcRenderer.invoke('taskbar:minimize-window', hwnd),
  maximizeWindow: (hwnd) => ipcRenderer.invoke('taskbar:maximize-window', hwnd),
  restoreWindow: (hwnd) => ipcRenderer.invoke('taskbar:restore-window', hwnd),
  closeWindow: (hwnd) => ipcRenderer.invoke('taskbar:close-window', hwnd),
  setRadio: (kind, on) => ipcRenderer.invoke('taskbar:set-radio', kind, on),
  getNetState: () => ipcRenderer.invoke('taskbar:get-net-state'),
  scanWifi: (activeScan = true) => ipcRenderer.invoke('taskbar:scan-wifi', Boolean(activeScan)),
  connectWifi: (payload) => ipcRenderer.invoke('taskbar:connect-wifi', payload),
  disconnectWifi: () => ipcRenderer.invoke('taskbar:disconnect-wifi'),
  forgetWifi: (ssid) => ipcRenderer.invoke('taskbar:forget-wifi', ssid),
  openWindowsWifiPanel: () => ipcRenderer.invoke('taskbar:open-windows-wifi-panel'),
  getBtDevices: (discoverable = false) => ipcRenderer.invoke('taskbar:get-bt-devices', Boolean(discoverable)),
  toggleBtDevice: (id, connect) => ipcRenderer.invoke('taskbar:toggle-bt-device', id, connect),
  pairBtDevice: (id) => ipcRenderer.invoke('taskbar:pair-bt-device', id),
  unpairBtDevice: (id) => ipcRenderer.invoke('taskbar:unpair-bt-device', id),
  onNetStateUpdated: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:net-state-updated', handler);
    return () => ipcRenderer.removeListener('taskbar:net-state-updated', handler);
  },
  inspectFrontMenu: (hwnd = 0) => ipcRenderer.invoke('taskbar:inspect-front-menu', hwnd),
  invokeFrontMenuCmd: (hwnd, cmdId) => ipcRenderer.invoke('taskbar:invoke-front-menu-cmd', hwnd, cmdId),
  sendTargetKeys: (hwnd, vks) => ipcRenderer.invoke('taskbar:send-target-keys', hwnd, vks),
  getAudioDevices: () => ipcRenderer.invoke('taskbar:get-audio-devices'),
  setAudioDevice: (id) => ipcRenderer.invoke('taskbar:set-audio-device', id),
  onAudioDevicesUpdated: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:audio-devices-updated', handler);
    return () => ipcRenderer.removeListener('taskbar:audio-devices-updated', handler);
  },
  getBatteryStatus: () => ipcRenderer.invoke('taskbar:get-battery-status'),
  onBatteryUpdated: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:battery-updated', handler);
    return () => ipcRenderer.removeListener('taskbar:battery-updated', handler);
  },
  setBrightness: (val) => ipcRenderer.invoke('taskbar:set-brightness', val),
  getBrightness: () => ipcRenderer.invoke('taskbar:get-brightness'),
  getBrightnessInfo: () => ipcRenderer.invoke('taskbar:get-brightness-info'),
  getHotspot: () => ipcRenderer.invoke('taskbar:get-hotspot'),
  toggleHotspot: (on) => ipcRenderer.invoke('taskbar:toggle-hotspot', on),
  getVpnList: () => ipcRenderer.invoke('taskbar:get-vpn-list'),
  toggleVpn: (name, connect) => ipcRenderer.invoke('taskbar:toggle-vpn', name, connect),
  triggerClipboard: () => ipcRenderer.invoke('taskbar:trigger-clipboard'),
  triggerEmoji: () => ipcRenderer.invoke('taskbar:trigger-emoji'),
  triggerCast: () => ipcRenderer.invoke('taskbar:trigger-cast'),
  openTouchKeyboard: () => ipcRenderer.invoke('taskbar:open-touch-keyboard'),
  openSystemTool: (tool) => ipcRenderer.invoke('taskbar:open-system-tool', tool),
  setVolume: (val) => ipcRenderer.invoke('taskbar:set-volume', val),
  getVolume: () => ipcRenderer.invoke('taskbar:get-volume'),
  getNightLight: () => ipcRenderer.invoke('taskbar:get-nightlight'),
  toggleNightLight: (state) => ipcRenderer.invoke('taskbar:toggle-nightlight', state),
  getWeather: () => ipcRenderer.invoke('taskbar:get-weather'),
  pinApp: (app) => ipcRenderer.invoke('taskbar:pin-app', app),
  unpinApp: (id) => ipcRenderer.invoke('taskbar:unpin-app', id),
  savePinnedApps: (apps) => ipcRenderer.invoke('taskbar:save-pinned-apps', apps),
  triggerPowerMenu: () => ipcRenderer.invoke('taskbar:trigger-power-menu'),
  openNetworkFlyout: () => ipcRenderer.invoke('taskbar:open-network-flyout'),
  openSoundSettings: () => ipcRenderer.invoke('taskbar:open-sound-settings'),
  openNotifications: () => ipcRenderer.invoke('taskbar:open-notifications'),
  toggleShowDesktop: () => ipcRenderer.invoke('taskbar:toggle-show-desktop'),
  openTaskManager: () => ipcRenderer.invoke('taskbar:open-task-manager'),
  getRecycleBin: () => ipcRenderer.invoke('taskbar:get-recycle-bin'),
  emptyRecycleBin: () => ipcRenderer.invoke('taskbar:empty-recycle-bin'),
  onRecycleBinUpdated: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:recycle-bin-updated', handler);
    return () => ipcRenderer.removeListener('taskbar:recycle-bin-updated', handler);
  },

  onWindowsUpdated: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:windows-updated', handler);
    return () => ipcRenderer.removeListener('taskbar:windows-updated', handler);
  },

  onTrayAppsUpdated: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:tray-apps-updated', handler);
    return () => ipcRenderer.removeListener('taskbar:tray-apps-updated', handler);
  },

  onFrontWindowUpdated: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:front-window-updated', handler);
    return () => ipcRenderer.removeListener('taskbar:front-window-updated', handler);
  },

  // Settings
  getSettings: () => ipcRenderer.invoke('taskbar:get-settings'),
  saveSettings: (patch) => ipcRenderer.invoke('taskbar:saveSettings', patch),
  onSettingsUpdated: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:settings-updated', handler);
    return () => ipcRenderer.removeListener('taskbar:settings-updated', handler);
  },

  // Subsystem Real-time Push Listeners
  onMediaUpdated: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:media-updated', handler);
    return () => ipcRenderer.removeListener('taskbar:media-updated', handler);
  },

  onTimerUpdated: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:timer-updated', handler);
    return () => ipcRenderer.removeListener('taskbar:timer-updated', handler);
  },

  onVolumeUpdated: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:volume-updated', handler);
    return () => ipcRenderer.removeListener('taskbar:volume-updated', handler);
  },

  onNightLightUpdated: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:nightlight-updated', handler);
    return () => ipcRenderer.removeListener('taskbar:nightlight-updated', handler);
  },

  // Media Controls
  mediaPlay: () => ipcRenderer.invoke('media:play'),
  mediaPause: () => ipcRenderer.invoke('media:pause'),
  mediaToggle: () => ipcRenderer.invoke('media:toggle'),
  mediaNext: () => ipcRenderer.invoke('media:next'),
  mediaPrev: () => ipcRenderer.invoke('media:prev'),
  mediaSeek: (posMs) => ipcRenderer.invoke('media:seek', posMs),
  getNativeDiag: () => ipcRenderer.invoke('taskbar:get-native-diag'),
  setNativeDiag: (enabled) => ipcRenderer.invoke('taskbar:set-native-diag', Boolean(enabled)),
  clearNativeDiag: () => ipcRenderer.invoke('taskbar:clear-native-diag'),
  mediaToggleMute: () => ipcRenderer.invoke('media:mute'),

  // Stopwatch / Timer Controls
  startStopwatch: () => ipcRenderer.invoke('timer:stopwatch-start'),
  pauseStopwatch: () => ipcRenderer.invoke('timer:stopwatch-pause'),
  resetStopwatch: () => ipcRenderer.invoke('timer:stopwatch-reset'),

  // Mouse Pass-Through Control, Dock Geometry, Separate Bounded Popup Window & Hover Feedback
  openPopup: (popupReq) => ipcRenderer.invoke('taskbar:open-popup', popupReq),
  resizePopup: (sizeReq) => ipcRenderer.invoke('taskbar:resize-popup', sizeReq),
  closePopup: (opts) => ipcRenderer.invoke('taskbar:close-popup', opts),
  notifyPopupHover: (hovered, meta = null) => ipcRenderer.send(
    'taskbar:popup-hover',
    meta && typeof meta === 'object' ? { hovered: Boolean(hovered), ...meta } : Boolean(hovered)
  ),
  onPopupCommand: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:popup-command', handler);
    return () => ipcRenderer.removeListener('taskbar:popup-command', handler);
  },
  onPopupReadyPing: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:popup-ready-ping', handler);
    return () => ipcRenderer.removeListener('taskbar:popup-ready-ping', handler);
  },
  onPopupStateChanged: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:popup-state-changed', handler);
    return () => ipcRenderer.removeListener('taskbar:popup-state-changed', handler);
  },
  onPopupRevealed: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:popup-revealed', handler);
    return () => ipcRenderer.removeListener('taskbar:popup-revealed', handler);
  },
  onWorkAreaStatus: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:workarea-status', handler);
    return () => ipcRenderer.removeListener('taskbar:workarea-status', handler);
  },
  setIgnoreMouse: (ignore) => ipcRenderer.send('taskbar:set-ignore-mouse', ignore),
  notifyHover: (hovered) => ipcRenderer.send('taskbar:hover-state', hovered),
  expandCanvas: (height, opts) => ipcRenderer.send('taskbar:expand-canvas', height, opts),
  collapseCanvas: () => ipcRenderer.send('taskbar:collapse-canvas'),
  onCanvasResized: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:canvas-resized', handler);
    return () => ipcRenderer.removeListener('taskbar:canvas-resized', handler);
  },
  reportDockRect: (rects) => ipcRenderer.send('taskbar:report-dock-rect', rects),
  reportMacActivityRect: (rect) => ipcRenderer.send('taskbar:report-mac-activity-rect', rect),
  setPopupOpen: (isOpen) => ipcRenderer.send('taskbar:popup-state', isOpen),
  setFocusable: (focusable) => ipcRenderer.invoke('taskbar:set-focusable', Boolean(focusable)),
  setHoverPreviewState: (active, bounds, meta = null) => ipcRenderer.send(
    'taskbar:hover-preview-state',
    { active: Boolean(active), bounds, ...(meta && typeof meta === 'object' ? meta : {}) }
  ),
  openFileLocation: (targetPath) => ipcRenderer.invoke('taskbar:open-file-location', targetPath),
  quitTrayApp: (procName) => ipcRenderer.invoke('taskbar:quit-tray-app', procName),
  activateTrayApp: (trayPayload) => ipcRenderer.invoke('taskbar:activate-tray-app', trayPayload),
  getWindowThumb: (hwnd) => ipcRenderer.invoke('taskbar:get-window-thumb', hwnd),
  syncDwmPreviews: (slots) => ipcRenderer.invoke('taskbar:sync-dwm-previews', slots),
  clearDwmPreviews: () => ipcRenderer.send('taskbar:clear-dwm-previews'),
  getJumpList: (targetInfo) => ipcRenderer.invoke('taskbar:get-jump-list', targetInfo),
  openWidgets: () => ipcRenderer.invoke('taskbar:open-widgets'),
  emergencyRestoreNative: () => ipcRenderer.invoke('taskbar:emergency-restore-native'),
  notifyRendererReady: () => ipcRenderer.send('taskbar:renderer-ready'),
  getNotifications: () => ipcRenderer.invoke('taskbar:get-notifications'),
  clearNotifications: () => ipcRenderer.invoke('taskbar:clear-notifications'),
  removeNotification: (id) => ipcRenderer.invoke('taskbar:remove-notification', id),
  onNotificationsUpdated: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:notifications-updated', handler);
    return () => ipcRenderer.removeListener('taskbar:notifications-updated', handler);
  },
  getDarkMode: () => ipcRenderer.invoke('taskbar:get-dark-mode'),
  setDarkMode: (wantDark) => ipcRenderer.invoke('taskbar:set-dark-mode', wantDark),
  getPowerMode: () => ipcRenderer.invoke('taskbar:get-power-mode'),
  setPowerMode: (mode) => ipcRenderer.invoke('taskbar:set-power-mode', mode),
  onDarkModeUpdated: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:dark-mode-updated', handler);
    return () => ipcRenderer.removeListener('taskbar:dark-mode-updated', handler);
  },
  getActivityState: () => ipcRenderer.invoke('taskbar:get-activity-state'),
  onActivityUpdated: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:activity-updated', handler);
    return () => ipcRenderer.removeListener('taskbar:activity-updated', handler);
  },
  getCalendarEvents: () => ipcRenderer.invoke('taskbar:get-calendar-events'),
  addCalendarEvent: (payload) => ipcRenderer.invoke('taskbar:add-calendar-event', payload),
  deleteCalendarEvent: (id) => ipcRenderer.invoke('taskbar:delete-calendar-event', id),
  getShellIcon: (target, sizePx = 96) => ipcRenderer.invoke('taskbar:get-shell-icon', target, sizePx),
  getGlassCapabilities: () => ipcRenderer.invoke('taskbar:get-glass-capabilities'),
  getWallpaperBackdrop: () => ipcRenderer.invoke('taskbar:get-wallpaper-backdrop'),
  notifyPopupHovered: (hovered, meta = null) => ipcRenderer.send(
    'taskbar:notify-popup-hovered',
    meta && typeof meta === 'object' ? { hovered: Boolean(hovered), ...meta } : Boolean(hovered)
  ),
  notifyPopupContentReady: (payload) => ipcRenderer.send('taskbar:popup-content-ready', payload),
  openMainNotch: (tabOrOpts) => ipcRenderer.invoke('taskbar:open-main-notch', tabOrOpts),
  onNativeAcrylicState: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:native-acrylic-state', handler);
    return () => ipcRenderer.removeListener('taskbar:native-acrylic-state', handler);
  },
  onWallpaperBackdrop: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:wallpaper-backdrop', handler);
    return () => ipcRenderer.removeListener('taskbar:wallpaper-backdrop', handler);
  },
  onMacActivityPopupHover: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:mac-activity-popup-hover', handler);
    return () => ipcRenderer.removeListener('taskbar:mac-activity-popup-hover', handler);
  },
  onMainNotchCollapsed: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:main-notch-collapsed', handler);
    return () => ipcRenderer.removeListener('taskbar:main-notch-collapsed', handler);
  },

  // Auto-Hide & Reveal State Push Listener
  onRevealedState: (callback) => {
    const handler = (_event, revealed) => callback(revealed);
    ipcRenderer.on('taskbar:set-revealed', handler);
    return () => ipcRenderer.removeListener('taskbar:set-revealed', handler);
  },

  onRequestGeometry: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('taskbar:request-geometry', handler);
    return () => ipcRenderer.removeListener('taskbar:request-geometry', handler);
  },

  // Multi-Display Info
  onDisplayInfo: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:display-info', handler);
    return () => ipcRenderer.removeListener('taskbar:display-info', handler);
  },
  onOsTransparencyChanged: (callback) => {
    const handler = (_event, enabled) => callback(enabled);
    ipcRenderer.on('taskbar:os-transparency-changed', handler);
    return () => ipcRenderer.removeListener('taskbar:os-transparency-changed', handler);
  },
  onBackdropToneUpdated: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:backdrop-tone-updated', handler);
    return () => ipcRenderer.removeListener('taskbar:backdrop-tone-updated', handler);
  },
  onEyeGaze: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:eye-gaze', handler);
    return () => ipcRenderer.removeListener('taskbar:eye-gaze', handler);
  },
  onPowerResumed: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('system:power-resumed', handler);
    return () => ipcRenderer.removeListener('system:power-resumed', handler);
  },
  onNativeFallback: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:native-fallback', handler);
    return () => ipcRenderer.removeListener('taskbar:native-fallback', handler);
  },
  onVisibilityState: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:visibility-state', handler);
    return () => ipcRenderer.removeListener('taskbar:visibility-state', handler);
  },
  onTrimCaches: (callback) => {
    const handler = (_event, reason) => callback(reason);
    ipcRenderer.on('taskbar:trim-caches', handler);
    return () => ipcRenderer.removeListener('taskbar:trim-caches', handler);
  },

  // Integrated Taskbar Search
  searchQuery: (payload) => ipcRenderer.invoke('taskbar:search-query', payload),
  openSearchResult: (item) => ipcRenderer.invoke('taskbar:open-search-result', item),
  onSearchIndexUpdated: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('taskbar:search-index-updated', handler);
    return () => ipcRenderer.removeListener('taskbar:search-index-updated', handler);
  }
});
