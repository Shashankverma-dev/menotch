// =============================================================================
// MeNotch: Modular Mac Style Mode Desktop Widgets Controller
// Creates lightweight, independently bounded windows (Clock, Weather, Calendar)
// placed behind normal application windows (HWND_BOTTOM), never a full-screen overlay.
// =============================================================================
const { BrowserWindow, screen, ipcMain } = require('electron');
const path = require('path');

const WIDGET_DIMS = {
  clock: { width: 260, height: 142 },
  weather: { width: 260, height: 120 },
  calendar: { width: 260, height: 212 }
};

class WidgetManager {
  constructor(options = {}) {
    this.settings = options.settings || {};
    this.mediaController = options.mediaController || null;
    this.weatherClient = options.weatherClient || null;
    this.calendarManager = options.calendarManager || null;
    this.onSavePosition = typeof options.onSavePosition === 'function' ? options.onSavePosition : null;
    this.onToggleWidget = typeof options.onToggleWidget === 'function' ? options.onToggleWidget : null;
    this.onOpenSettings = typeof options.onOpenSettings === 'function' ? options.onOpenSettings : null;

    this.windows = new Map(); // kind -> BrowserWindow
    this.readyKinds = new Set();
    this.cachedWeather = null;
    this.cachedTone = null;
    this._weatherTimer = null;
    this._ipcRegistered = false;
  }

  isActiveForSettings(settings = this.settings) {
    const tb = settings?.customTaskbar || {};
    const isMac = Boolean(tb.enabled && String(tb.style || tb.look || '').toLowerCase() === 'macos-tahoe-dock');
    const dw = tb.desktopWidgets || {};
    return Boolean(isMac && dw.enabled);
  }

  getTargetDisplay(settings = this.settings) {
    const dw = settings?.customTaskbar?.desktopWidgets || {};
    const displays = screen.getAllDisplays();
    const primary = screen.getPrimaryDisplay();
    if (!dw.monitor || dw.monitor === 'primary') return primary;
    if (dw.monitor === 'active') return screen.getDisplayNearestPoint(screen.getCursorScreenPoint()) || primary;
    const match = displays.find(d => String(d.id) === String(dw.monitor) || String(displays.indexOf(d) + 1) === String(dw.monitor));
    return match || primary;
  }

  computeDefaultPositions(display) {
    const bounds = display?.bounds || { x: 0, y: 0, width: 1920, height: 1080 };
    const wa = display?.workArea || bounds;
    const minSafeTop = Math.max(wa.y, bounds.y + 44);
    const startX = Math.round(wa.x + Math.min(114, Math.max(20, Math.round(wa.width * 0.06))));
    const topY = Math.round(minSafeTop + 20);
    const gap = 14;
    const clockY = topY;
    const weatherY = clockY + WIDGET_DIMS.clock.height + gap;
    const calendarY = weatherY + WIDGET_DIMS.weather.height + gap;
    return {
      clock: { x: startX, y: clockY },
      weather: { x: startX, y: weatherY },
      calendar: { x: startX, y: calendarY }
    };
  }

  clampToDisplay(display, bounds) {
    const dispBounds = display?.bounds || { x: 0, y: 0, width: 1920, height: 1080 };
    const area = display?.workArea || dispBounds;
    const minSafeTop = Math.max(area.y, dispBounds.y + 44);
    const w = bounds.width;
    const h = bounds.height;
    const maxX = Math.max(area.x, area.x + area.width - w - 8);
    const maxY = Math.max(minSafeTop, area.y + area.height - h - 8);
    return {
      x: Math.max(area.x + 8, Math.min(maxX, Math.round(bounds.x))),
      y: Math.max(minSafeTop + 8, Math.min(maxY, Math.round(bounds.y))),
      width: w,
      height: h
    };
  }

  getBoundsForWidget(kind, settings = this.settings) {
    const dims = WIDGET_DIMS[kind] || { width: 260, height: 140 };
    const display = this.getTargetDisplay(settings);
    const defaults = this.computeDefaultPositions(display);
    const saved = settings?.customTaskbar?.desktopWidgets?.positions?.[kind];
    const origin = (saved && Number.isFinite(Number(saved.x)) && Number.isFinite(Number(saved.y)))
      ? { x: Number(saved.x), y: Number(saved.y) }
      : defaults[kind];
    return this.clampToDisplay(display, { ...origin, ...dims });
  }

  getHwndString(win) {
    if (!win || win.isDestroyed()) return null;
    try {
      const buf = win.getNativeWindowHandle();
      if (!buf || buf.length < 4) return null;
      return buf.length >= 8 ? String(buf.readBigUInt64LE(0)) : String(buf.readUInt32LE(0));
    } catch {
      return null;
    }
  }

  pushBehindApps(win) {
    const hwnd = this.getHwndString(win);
    if (hwnd && this.mediaController && typeof this.mediaController.sendWindowToBottom === 'function') {
      this.mediaController.sendWindowToBottom(hwnd).catch(() => {});
    }
  }

  registerIpc() {
    if (this._ipcRegistered) return;
    this._ipcRegistered = true;

    ipcMain.handle('widget:get-init', async (_event, kind) => {
      const weather = this.cachedWeather || (await this.refreshWeatherSnapshot());
      const events = this.calendarManager ? this.calendarManager.getEvents() : [];
      const tb = this.settings?.customTaskbar || {};
      return {
        kind,
        general: this.settings?.general || {},
        themeMode: tb.macDockGlassMode || 'adaptive',
        tone: this.cachedTone || { tone: 'dark', luma: 0.25 },
        weather,
        events
      };
    });

    ipcMain.handle('widget:get-weather', async () => {
      return await this.refreshWeatherSnapshot(true);
    });

    ipcMain.handle('widget:get-events', () => {
      return this.calendarManager ? this.calendarManager.getEvents() : [];
    });

    ipcMain.handle('widget:add-event', (_event, payload = {}) => {
      if (!this.calendarManager) return [];
      const next = this.calendarManager.addEvent(payload.title, payload.date, payload.time, payload.tag || 'Schedule');
      this.broadcastCalendar(next);
      return next;
    });

    ipcMain.handle('widget:delete-event', (_event, id) => {
      if (!this.calendarManager) return [];
      const next = this.calendarManager.deleteEvent(id);
      this.broadcastCalendar(next);
      return next;
    });

    ipcMain.on('widget:drag-move', (_event, payload = {}) => {
      const win = BrowserWindow.fromWebContents(_event.sender);
      if (!win || win.isDestroyed()) return;
      const kind = payload.kind;
      const dims = WIDGET_DIMS[kind];
      if (!dims) return;
      const display = this.getTargetDisplay();
      const clamped = this.clampToDisplay(display, {
        x: Number(payload.x),
        y: Number(payload.y),
        width: dims.width,
        height: dims.height
      });
      try {
        win.setBounds(clamped, false);
        this.pushBehindApps(win);
      } catch {}
    });

    ipcMain.on('widget:drag-end', (_event, payload = {}) => {
      const win = BrowserWindow.fromWebContents(_event.sender);
      if (!win || win.isDestroyed()) return;
      const kind = payload.kind;
      if (!WIDGET_DIMS[kind]) return;
      const b = win.getBounds();
      if (this.onSavePosition) this.onSavePosition(kind, { x: b.x, y: b.y });
      this.pushBehindApps(win);
    });

    ipcMain.handle('widget:hide-self', (_event, kind) => {
      if (this.onToggleWidget) this.onToggleWidget(kind, false);
      return true;
    });

    ipcMain.handle('widget:reset-positions', () => {
      if (this.onSavePosition) this.onSavePosition('__reset__', null);
      return true;
    });

    ipcMain.handle('widget:open-settings', () => {
      if (this.onOpenSettings) this.onOpenSettings();
      return true;
    });

    ipcMain.handle('widget:set-focusable', (_event, focusable) => {
      const win = BrowserWindow.fromWebContents(_event.sender);
      if (!win || win.isDestroyed()) return false;
      try {
        win.setFocusable(Boolean(focusable));
        if (focusable) win.focus();
      } catch {}
      return true;
    });
  }

  broadcast(channel, data) {
    for (const win of this.windows.values()) {
      if (win && !win.isDestroyed() && win.webContents && !win.webContents.isDestroyed()) {
        try { win.webContents.send(channel, data); } catch {}
      }
    }
  }

  broadcastCalendar(events = null) {
    const list = events || (this.calendarManager ? this.calendarManager.getEvents() : []);
    this.broadcast('widget:calendar-updated', list);
  }

  async refreshWeatherSnapshot(force = false) {
    if (!this.weatherClient || typeof this.weatherClient.getWeather !== 'function') {
      return { ok: false, status: 'unavailable' };
    }
    try {
      const city = this.settings?.weatherCity || 'auto';
      if (force && this.weatherClient) this.weatherClient.lastFetch = 0;
      const res = await this.weatherClient.getWeather(city);
      if (res && !res.error && !res.offline && res.tempC != null) {
        this.cachedWeather = { ok: true, status: 'ready', ...res };
      } else {
        this.cachedWeather = { ok: false, status: 'offline', error: res?.error || 'Weather unavailable' };
      }
    } catch (err) {
      this.cachedWeather = { ok: false, status: 'offline', error: err?.message || 'Weather unavailable' };
    }
    this.broadcast('widget:weather-updated', this.cachedWeather);
    return this.cachedWeather;
  }

  setBackdropTone(toneData) {
    this.cachedTone = toneData;
    this.broadcast('widget:tone-updated', toneData);
  }

  ensureWidgetWindow(kind) {
    const existing = this.windows.get(kind);
    if (existing && !existing.isDestroyed()) return existing;
    const bounds = this.getBoundsForWidget(kind);
    const htmlPath = path.join(__dirname, '../renderer/widgets.html');
    const win = new BrowserWindow({
      title: `MeNotch Widget (${kind})`,
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      alwaysOnTop: false,
      resizable: false,
      hasShadow: false,
      skipTaskbar: true,
      focusable: false,
      show: false,
      webPreferences: {
        preload: path.join(__dirname, '../renderer/widget-preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        backgroundThrottling: true
      }
    });

    win.loadFile(htmlPath, { query: { kind } });
    win.webContents.on('did-finish-load', () => {
      if (win.isDestroyed()) return;
      this.readyKinds.add(kind);
      try { win.webContents.setZoomFactor(1); } catch {}
      win.showInactive();
      this.pushBehindApps(win);
      if (this.cachedTone) {
        try { win.webContents.send('widget:tone-updated', this.cachedTone); } catch {}
      }
    });
    win.on('focus', () => {
      // Push desktop widget behind normal app windows after interactive edits complete
      setTimeout(() => {
        if (!win.isDestroyed() && !win.isFocused()) this.pushBehindApps(win);
      }, 150);
    });
    win.on('blur', () => {
      if (!win.isDestroyed()) {
        try { win.setFocusable(false); } catch {}
        this.pushBehindApps(win);
      }
    });
    win.on('closed', () => {
      this.windows.delete(kind);
      this.readyKinds.delete(kind);
    });

    this.windows.set(kind, win);
    return win;
  }

  destroyWidgetWindow(kind) {
    const win = this.windows.get(kind);
    this.windows.delete(kind);
    this.readyKinds.delete(kind);
    if (win && !win.isDestroyed()) {
      try { win.destroy(); } catch {}
    }
  }

  sync(settings = this.settings) {
    this.settings = settings;
    this.registerIpc();
    const active = this.isActiveForSettings(settings);
    const dw = settings?.customTaskbar?.desktopWidgets || {};
    const wanted = {
      clock: Boolean(active && dw.showClock !== false),
      weather: Boolean(active && dw.showWeather !== false),
      calendar: Boolean(active && dw.showCalendar !== false)
    };

    for (const kind of ['clock', 'weather', 'calendar']) {
      if (!wanted[kind]) {
        this.destroyWidgetWindow(kind);
      } else {
        const win = this.ensureWidgetWindow(kind);
        const bounds = this.getBoundsForWidget(kind, settings);
        try {
          const cur = win.getBounds();
          if (cur.x !== bounds.x || cur.y !== bounds.y || cur.width !== bounds.width || cur.height !== bounds.height) {
            win.setBounds(bounds, false);
          }
          this.pushBehindApps(win);
        } catch {}
      }
    }

    if (wanted.weather && !this._weatherTimer) {
      this.refreshWeatherSnapshot();
      this._weatherTimer = setInterval(() => this.refreshWeatherSnapshot(), 15 * 60 * 1000);
      if (typeof this._weatherTimer.unref === 'function') this._weatherTimer.unref();
    } else if (!wanted.weather && this._weatherTimer) {
      clearInterval(this._weatherTimer);
      this._weatherTimer = null;
    }
    this.broadcast('widget:settings-updated', settings?.customTaskbar || {});
  }

  destroy() {
    if (this._weatherTimer) {
      clearInterval(this._weatherTimer);
      this._weatherTimer = null;
    }
    for (const kind of Array.from(this.windows.keys())) {
      this.destroyWidgetWindow(kind);
    }
  }
}

module.exports = WidgetManager;
