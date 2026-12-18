// =============================================================================
// MeNotch: Complete Secure Context Bridge Preload (Vayli 18-Tool + TwoCode Suite)
// =============================================================================
const { contextBridge, ipcRenderer, webUtils, webFrame } = require('electron');

contextBridge.exposeInMainWorld('notch', {
  // Window Management
  expand: () => ipcRenderer.send('notch:expand'),
  collapse: () => ipcRenderer.send('notch:collapse'),
  toggle: () => ipcRenderer.send('notch:toggle'),
  openTab: (target) => ipcRenderer.send('notch:open-tab', target),
  notifyTabSwitched: (tabId) => ipcRenderer.send('tab:switched', tabId),
  onOpenTab: (callback) => {
    const handler = (_event, target) => callback(target);
    ipcRenderer.on('notch:open-tab', handler);
    return () => ipcRenderer.removeListener('notch:open-tab', handler);
  },
  openSpotlight: () => ipcRenderer.send('notch:open-spotlight'),
  onOpenSpotlight: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('notch:open-spotlight', handler);
    return () => ipcRenderer.removeListener('notch:open-spotlight', handler);
  },
  setIgnoreMouseEvents: (ignore, options) => ipcRenderer.send('notch:set-ignore-mouse-events', ignore, options),
  onExpandedState: (callback) => {
    const handler = (_event, isExpanded, epoch, tab) => callback(isExpanded, epoch, tab);
    ipcRenderer.on('notch:expanded-state', handler);
    return () => ipcRenderer.removeListener('notch:expanded-state', handler);
  },
  getExpandedState: () => ipcRenderer.invoke('notch:get-expanded-state'),
  setExpandedDimensions: (w, h) => ipcRenderer.send('notch:expanded-dimensions', { w, h }),
  setInteractiveBounds: (payload) => ipcRenderer.send('notch:interactive-bounds', payload),
  setGlassGeometry: (geom) => ipcRenderer.send('notch:glass-geometry', geom),
  getGlassDiagnostics: () => ipcRenderer.invoke('notch:get-glass-diagnostics'),
  setFocusable: (focusable) => ipcRenderer.invoke('notch:set-focusable', Boolean(focusable)),
  isForegroundMaximized: () => ipcRenderer.invoke('window:is-foreground-maximized'),
  onMaximizedState: (callback) => {
    const handler = (_event, isMaximized) => callback(isMaximized);
    ipcRenderer.on('window:maximized-state', handler);
    return () => ipcRenderer.removeListener('window:maximized-state', handler);
  },

  // Display / Monitor Management
  getDisplays: () => ipcRenderer.invoke('screen:get-displays'),
  onDisplaysChanged: (callback) => {
    const handler = (_event, displays) => callback(displays);
    ipcRenderer.on('screen:displays-changed', handler);
    return () => ipcRenderer.removeListener('screen:displays-changed', handler);
  },

  // Settings Window & Preferences
  openSettings: (tab) => ipcRenderer.send('settings:open', tab),
  minimizeSettings: () => ipcRenderer.send('settings:minimize'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),
  resetSettings: () => ipcRenderer.invoke('settings:reset'),
  getAppVersion: () => ipcRenderer.invoke('app:get-version'),
  quit: () => ipcRenderer.invoke('app:quit'),
  getUserName: () => ipcRenderer.invoke('user:get-name'),
  onPowerResumed: (callback) => {
    const handler = (_e, data) => callback(data);
    ipcRenderer.on('system:power-resumed', handler);
    return () => ipcRenderer.removeListener('system:power-resumed', handler);
  },
  onSettingsUpdated: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('settings:updated', handler);
    return () => ipcRenderer.removeListener('settings:updated', handler);
  },
  getStorageStats: () => ipcRenderer.invoke('privacy:get-storage-stats'),
  clearStorageStore: (store) => ipcRenderer.invoke('privacy:clear-store', store),
  onSwitchTab: (callback) => {
    const handler = (_event, tab) => callback(tab);
    ipcRenderer.on('settings:switch-tab', handler);
    return () => ipcRenderer.removeListener('settings:switch-tab', handler);
  },

  // Pet Companion
  getPetState: () => ipcRenderer.invoke('pet:get'),
  savePetState: (state) => ipcRenderer.invoke('pet:save', state),
  triggerPetPose: (poseData) => ipcRenderer.send('pet:trigger-pose', poseData),
  onPetUpdated: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('pet:updated', handler);
    return () => ipcRenderer.removeListener('pet:updated', handler);
  },
  onPetPoseTriggered: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('pet:pose-triggered', handler);
    return () => ipcRenderer.removeListener('pet:pose-triggered', handler);
  },

  // Notch HUD Message (Vayli Message feature)
  getNotchMessage: () => ipcRenderer.invoke('notch-message:get'),
  setNotchMessage: (msg) => ipcRenderer.invoke('notch-message:set', msg),
  onNotchMessageUpdated: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('notch-message:updated', handler);
    return () => ipcRenderer.removeListener('notch-message:updated', handler);
  },
  setNotchMode: (mode, opts) => ipcRenderer.send('notch:set-mode', mode, opts),
  onSetNotchMode: (callback) => {
    const handler = (_event, mode, opts) => callback(mode, opts);
    ipcRenderer.on('notch:set-mode', handler);
    return () => ipcRenderer.removeListener('notch:set-mode', handler);
  },
  onHiddenRevealed: (callback) => {
    const handler = (_event, isRevealed) => callback(isRevealed);
    ipcRenderer.on('notch:hidden-revealed', handler);
    return () => ipcRenderer.removeListener('notch:hidden-revealed', handler);
  },
  onPeekState: (callback) => {
    const handler = (_event, isPeeking) => callback(isPeeking);
    ipcRenderer.on('notch:peek-state', handler);
    return () => ipcRenderer.removeListener('notch:peek-state', handler);
  },
  onHoverState: (callback) => {
    const handler = (_event, isHovered) => callback(isHovered);
    ipcRenderer.on('notch:hover-state', handler);
    return () => ipcRenderer.removeListener('notch:hover-state', handler);
  },
  onIdleState: (callback) => {
    const handler = (_event, isIdle) => callback(isIdle);
    ipcRenderer.on('notch:idle-state', handler);
    return () => ipcRenderer.removeListener('notch:idle-state', handler);
  },
  onOsTransparencyChanged: (callback) => {
    const handler = (_event, enabled) => callback(enabled);
    ipcRenderer.on('system:os-transparency-changed', handler);
    return () => ipcRenderer.removeListener('system:os-transparency-changed', handler);
  },
  peek: (isPeeking) => ipcRenderer.send('notch:peek', isPeeking),
  onIncomingNotification: (callback) => {
    const handler = (_event, notif) => callback(notif);
    ipcRenderer.on('system:incoming-notification', handler);
    return () => ipcRenderer.removeListener('system:incoming-notification', handler);
  },
  getNotifications: () => ipcRenderer.invoke('notifications:get'),
  clearAllNotifications: () => ipcRenderer.invoke('notifications:clear-all'),
  removeNotification: (id) => ipcRenderer.invoke('notifications:remove', id),
  sendTestNotification: () => ipcRenderer.invoke('notifications:send-test'),
  onNotificationsList: (callback) => {
    const handler = (_event, list) => callback(list);
    ipcRenderer.on('notifications:list', handler);
    return () => ipcRenderer.removeListener('notifications:list', handler);
  },
  onNotificationsCleared: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('notifications:cleared', handler);
    return () => ipcRenderer.removeListener('notifications:cleared', handler);
  },
  onNotificationRemoved: (callback) => {
    const handler = (_event, id) => callback(id);
    ipcRenderer.on('notifications:removed', handler);
    return () => ipcRenderer.removeListener('notifications:removed', handler);
  },
  dismissNotification: () => ipcRenderer.send('notification:dismiss'),
  setNotificationState: (active, width, height) => ipcRenderer.send('notification:state', active, width, height),
  setToastState: (active) => ipcRenderer.send('toast:state', active),
  setMusicActive: (active) => ipcRenderer.send('notch:music-active', active),

  // Universal Browser Downloads
  onDownloadProgress: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('download:progress', handler);
    return () => ipcRenderer.removeListener('download:progress', handler);
  },
  onDownloadComplete: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('download:complete', handler);
    return () => ipcRenderer.removeListener('download:complete', handler);
  },
  onDownloadCancelled: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('download:cancelled', handler);
    return () => ipcRenderer.removeListener('download:cancelled', handler);
  },
  setDownloadState: (active) => ipcRenderer.send('download:state', active),
  openDownloadsFolder: () => ipcRenderer.invoke('download:open-folder'),

  // System Monitor & Hardware Controls
  getSystemMetrics: () => ipcRenderer.invoke('system:get'),
  onSystemMetrics: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('system:metrics', handler);
    return () => ipcRenderer.removeListener('system:metrics', handler);
  },
  systemSetBrightness: (pct) => ipcRenderer.invoke('system:set-brightness', pct),
  systemGetBrightness: () => ipcRenderer.invoke('system:get-brightness'),
  systemGetNetState: () => ipcRenderer.invoke('system:get-net-state'),
  systemSetRadio: (kind, on) => ipcRenderer.invoke('system:set-radio', { kind, on }),
  onNetChanged: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('system:net-changed', handler);
    return () => ipcRenderer.removeListener('system:net-changed', handler);
  },
  onBrightnessChanged: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('system:brightness-changed', handler);
    return () => ipcRenderer.removeListener('system:brightness-changed', handler);
  },
  systemSetPowerPlan: (mode) => ipcRenderer.invoke('system:set-power-plan', mode),
  systemGetPowerPlan: () => ipcRenderer.invoke('system:get-power-plan'),
  systemToggleNightLight: (state) => ipcRenderer.invoke('system:toggle-nightlight', state),
  systemGetNightLightState: () => ipcRenderer.invoke('system:get-nightlight-state'),
  systemToggleFocus: (state) => ipcRenderer.invoke('system:toggle-focus', state),
  systemGetFocusState: () => ipcRenderer.invoke('system:get-focus-state'),
  systemOpenQuickSetting: (target) => ipcRenderer.invoke('system:open-quick-setting', target),

  // Notes & Checklist
  getNotes: () => ipcRenderer.invoke('notes:get'),
  saveNoteContent: (content) => ipcRenderer.invoke('notes:save', content),
  saveNotes: (content) => ipcRenderer.invoke('notes:save', content),
  addChecklistItem: (text) => ipcRenderer.invoke('checklist:add', text),
  toggleChecklistItem: (id) => ipcRenderer.invoke('checklist:toggle', id),
  deleteChecklistItem: (id) => ipcRenderer.invoke('checklist:delete', id),

  // Everyday Quick Links & Search
  getQuickLinks: () => ipcRenderer.invoke('links:get'),
  addQuickLink: (title, url, icon) => ipcRenderer.invoke('links:add', { title, url, icon }),
  deleteQuickLink: (id) => ipcRenderer.invoke('links:delete', id),
  openExternalUrl: (url) => ipcRenderer.invoke('links:open', url),
  searchWeb: (engine, query) => ipcRenderer.invoke('links:search', { engine, query }),
  launchApp: (target) => ipcRenderer.invoke('system:launch-app', target),

  // Weather
  getWeather: (query) => ipcRenderer.invoke('weather:get', query),
  getWeatherCities: () => ipcRenderer.invoke('weather:cities'),
  searchWeatherCity: (name, count) => ipcRenderer.invoke('weather:search-city', name, count),
  detectLocation: () => ipcRenderer.invoke('weather:detect-location'),
  setDeviceCoords: (coords) => ipcRenderer.invoke('weather:set-device-coords', coords),

  // Unit & Currency Converter
  convertCurrency: (amount, from, to) => ipcRenderer.invoke('convert:currency', { amount, from, to }),
  convertLength: (val, from, to) => ipcRenderer.invoke('convert:length', { val, from, to }),
  convertWeight: (val, from, to) => ipcRenderer.invoke('convert:weight', { val, from, to }),
  convertTemp: (val, from, to) => ipcRenderer.invoke('convert:temp', { val, from, to }),
  getRecentConversions: () => ipcRenderer.invoke('convert:recent'),

  // Clipboard Manager
  getClipboardHistory: () => ipcRenderer.invoke('clipboard:get'),
  copyClipboardItem: (id) => ipcRenderer.invoke('clipboard:copy', id),
  copyRawText: (text, dataUrl) => ipcRenderer.invoke('clipboard:copy-raw', text, dataUrl),
  togglePinClipboardItem: (id) => ipcRenderer.invoke('clipboard:pin', id),
  deleteClipboardItem: (id) => ipcRenderer.invoke('clipboard:delete', id),
  clearClipboard: () => ipcRenderer.invoke('clipboard:clear'),
  onClipboardUpdate: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('clipboard:updated', handler);
    return () => ipcRenderer.removeListener('clipboard:updated', handler);
  },
  onCopiedToast: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('notch:copied', handler);
    return () => ipcRenderer.removeListener('notch:copied', handler);
  },
  onScreenshotToast: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('notch:screenshot', handler);
    return () => ipcRenderer.removeListener('notch:screenshot', handler);
  },
  onDeviceToast: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('notch:device', handler);
    return () => ipcRenderer.removeListener('notch:device', handler);
  },

  // File Shelf
  getShelfFiles: () => ipcRenderer.invoke('shelf:get'),
  getShelves: () => ipcRenderer.invoke('shelf:get-shelves'),
  createShelf: (name) => ipcRenderer.invoke('shelf:create-shelf', name),
  removeShelf: (id) => ipcRenderer.invoke('shelf:remove-shelf', id),
  addShelfFiles: (paths, shelfId) => ipcRenderer.invoke('shelf:add', paths, shelfId),
  removeShelfFile: (id) => ipcRenderer.invoke('shelf:remove', id),
  removeShelfFiles: (ids) => ipcRenderer.invoke('shelf:remove-many', ids),
  startShelfDrag: (paths) => ipcRenderer.send('shelf:start-drag', paths),
  openShelfFile: (id) => ipcRenderer.invoke('shelf:open', id),
  showShelfInFolder: (id) => ipcRenderer.invoke('shelf:show', id),
  clearShelf: (shelfId) => ipcRenderer.invoke('shelf:clear', shelfId),
  pickShelfFiles: (shelfId) => ipcRenderer.invoke('shelf:pick-files', shelfId),
  pasteShelfClipboard: (shelfId) => ipcRenderer.invoke('shelf:paste-clipboard', shelfId),
  loadSampleVayliFiles: () => ipcRenderer.invoke('shelf:load-sample-vayli'),
  getPathForFile: (file) => {
    try {
      if (webUtils && typeof webUtils.getPathForFile === 'function') {
        return webUtils.getPathForFile(file);
      }
    } catch (e) {}
    return file?.path || '';
  },
  onShelfUpdate: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('shelf:updated', handler);
    return () => ipcRenderer.removeListener('shelf:updated', handler);
  },

  // Phone Drop
  getDropInfo: () => ipcRenderer.invoke('drop:info'),
  onDropReceived: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('drop:received', handler);
    return () => ipcRenderer.removeListener('drop:received', handler);
  },

  // AI Monitor
  getAIStatus: () => ipcRenderer.invoke('ai:status'),
  respondAIPermission: (id, decision) => ipcRenderer.invoke('ai:permission-respond', { id, decision }),
  replyToAI: (sessionId, replyText) => ipcRenderer.invoke('ai:reply', { sessionId, replyText }),
  launchCLI: (cli, prompt, openApp) => ipcRenderer.invoke('ai:launch-cli', { cli, prompt, openApp }),
  onAIEvent: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('ai:event', handler);
    return () => ipcRenderer.removeListener('ai:event', handler);
  },

  // Timer
  getTimerState: () => ipcRenderer.invoke('timer:state'),
  startFocus: (mins) => ipcRenderer.invoke('timer:focus-start', mins),
  pauseFocus: () => ipcRenderer.invoke('timer:focus-pause'),
  resetFocus: (mins) => ipcRenderer.invoke('timer:focus-reset', mins),
  startStopwatch: () => ipcRenderer.invoke('timer:stopwatch-start'),
  pauseStopwatch: () => ipcRenderer.invoke('timer:stopwatch-pause'),
  resetStopwatch: () => ipcRenderer.invoke('timer:stopwatch-reset'),
  onTimerTick: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('timer:tick', handler);
    return () => ipcRenderer.removeListener('timer:tick', handler);
  },

  // Cursor Tracking for Living Eyes across the screen
  onCursorMove: (callback) => {
    const handler = (_event, pos) => callback(pos);
    ipcRenderer.on('notch:cursor-position', handler);
    return () => ipcRenderer.removeListener('notch:cursor-position', handler);
  },

  // Calendar & Agenda (Vayli Calendar Tool)
  getCalendarEvents: () => ipcRenderer.invoke('calendar:get'),
  addCalendarEvent: (title, date, time, tag) => ipcRenderer.invoke('calendar:add', { title, date, time, tag }),
  deleteCalendarEvent: (id) => ipcRenderer.invoke('calendar:delete', id),
  showNotification: (options) => ipcRenderer.invoke('system:notify', options),

  // World Clocks (Vayli Clock Tool)
  getWorldClocks: () => ipcRenderer.invoke('clocks:get'),

  // Screen Time (Vayli Screen Time Tool)
  getScreenTime: () => ipcRenderer.invoke('screentime:get'),

  // File Converter (Vayli File Converter Tool)
  convertImageFile: (sourcePath, options) => ipcRenderer.invoke('file-convert:image', { sourcePath, options }),

  // Specialist Metrics (Vayli Analytics & Revenue Tools)
  getSpecialistMetrics: () => ipcRenderer.invoke('specialist:get'),

  // Focus Guard (TwoCode Mindful Interceptor - 100% Free)
  guardGetConfig: () => ipcRenderer.invoke('guard:get-config'),
  guardSetConfig: (cfg) => ipcRenderer.invoke('guard:set-config', cfg),
  guardGetStats: () => ipcRenderer.invoke('guard:get-stats'),
  onGuardEvent: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('guard:event', handler);
    return () => ipcRenderer.removeListener('guard:event', handler);
  },

  // Synced Lyrics (TwoCode LRCLIB + NetEase)
  lyricsGet: (query) => ipcRenderer.invoke('lyrics:get', query),
  lyricsGetCurrent: (lines, positionMs) => ipcRenderer.invoke('lyrics:current', { lines, positionMs }),
  onLyricsUpdate: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('lyrics:updated', handler);
    return () => ipcRenderer.removeListener('lyrics:updated', handler);
  },

  // Native Windows Media & Spotify Controls
  mediaPlay: () => ipcRenderer.invoke('media:play'),
  mediaPause: () => ipcRenderer.invoke('media:pause'),
  mediaToggle: () => ipcRenderer.invoke('media:toggle'),
  mediaNext: () => ipcRenderer.invoke('media:next'),
  mediaPrevious: () => ipcRenderer.invoke('media:previous'),
  mediaSeek: (posMs) => ipcRenderer.invoke('media:seek', posMs),
  mediaSetVolume: (vol) => ipcRenderer.invoke('media:volume', vol),
  mediaMute: () => ipcRenderer.invoke('media:mute'),
  mediaGetVolume: () => ipcRenderer.invoke('media:get-volume'),
  getVolume: () => ipcRenderer.invoke('media:get-volume'),
  onMediaChanged: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('media:changed', handler);
    return () => ipcRenderer.removeListener('media:changed', handler);
  },
  onVolumeChanged: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('volume:changed', handler);
    return () => ipcRenderer.removeListener('volume:changed', handler);
  },
  onBackdropToneUpdated: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('notch:backdrop-tone-updated', handler);
    return () => ipcRenderer.removeListener('notch:backdrop-tone-updated', handler);
  },
  onGameModeChanged: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('game-mode:changed', handler);
    return () => ipcRenderer.removeListener('game-mode:changed', handler);
  },
  onFullscreenChanged: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('notch:fullscreen-changed', handler);
    return () => ipcRenderer.removeListener('notch:fullscreen-changed', handler);
  },
  toggleGameMode: () => ipcRenderer.invoke('notch:toggle-game-mode'),
  getGameMode: () => ipcRenderer.invoke('notch:get-game-mode'),
  onFrontWindow: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('window:front-changed', handler);
    return () => ipcRenderer.removeListener('window:front-changed', handler);
  },

  // Audio Output & Input Devices (Individual CoreAudio Volume)
  getAudioDevices: () => ipcRenderer.invoke('audio:get-devices'),
  setAudioDevice: (id) => ipcRenderer.invoke('audio:set-device', id),
  setDeviceVolume: (flow, id, vol) => ipcRenderer.invoke('audio:set-device-volume', flow, id, vol),
  setDeviceMute: (flow, id, mute) => ipcRenderer.invoke('audio:set-device-mute', flow, id, mute),
  onAudioDevicesChanged: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('audio:devices-changed', handler);
    return () => ipcRenderer.removeListener('audio:devices-changed', handler);
  },

  // Floating Desktop Mascot Buddy
  buddyToggle: () => ipcRenderer.invoke('buddy:toggle'),
  buddyStatus: () => ipcRenderer.invoke('buddy:status'),
  toggleBuddy: () => ipcRenderer.invoke('buddy:toggle'),
  getBuddyStatus: () => ipcRenderer.invoke('buddy:status'),
  onBuddyState: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('buddy:state', handler);
    return () => ipcRenderer.removeListener('buddy:state', handler);
  },

  // Lifetime Founder License (Zero Subscriptions)
  licenseGet: () => ipcRenderer.invoke('license:get'),
  pickCustomTaskbarApp: () => ipcRenderer.invoke('taskbar:pick-custom-app'),
  pickCustomTaskbarIcon: () => ipcRenderer.invoke('taskbar:pick-custom-icon'),
  emergencyRestoreNativeTaskbar: () => ipcRenderer.invoke('taskbar:emergency-restore-native'),

  // Wellness & Dynamic Greetings Preview
  testGreeting: () => ipcRenderer.send('wellness:test-greeting'),
  testHydration: () => ipcRenderer.send('wellness:test-hydration'),
  onTestGreeting: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('wellness:trigger-greeting', handler);
    return () => ipcRenderer.removeListener('wellness:trigger-greeting', handler);
  },
  onTestHydration: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('wellness:trigger-hydration', handler);
    return () => ipcRenderer.removeListener('wellness:trigger-hydration', handler);
  },

  // Memory Trimming & GC Lifecycle
  onTrimMemory: (callback) => {
    const handler = () => {
      try {
        if (webFrame && typeof webFrame.clearCache === 'function') {
          webFrame.clearCache();
        }
      } catch (_) {}
      callback();
    };
    ipcRenderer.on('notch:trim-memory', handler);
    return () => ipcRenderer.removeListener('notch:trim-memory', handler);
  }
});
