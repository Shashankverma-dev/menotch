// =============================================================================
// MeNotch: Windows Custom Taskbar & Floating Dock Manager
// Multi-Display, Auto-Hide in Apps, Zero-Lag Hardware-Accelerated Shell Integrator
// =============================================================================
const { app, BrowserWindow, screen, ipcMain, shell, desktopCapturer, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const { exec, execSync, spawn } = require('child_process');
const TaskbarWindowController = require('./taskbar-window-controller');
const GlassBackend = require('./glass-backend');
const { normalizeSettings } = require('./settings-schema');
const { parseLnkFile } = require('./lnk-parser');

const POPUP_SPECS = {
  'quick-settings': { width: 372, height: 452, cornerRadius: 22, requiresAcrylic: true },
  'notif-calendar': { width: 356, height: 420, cornerRadius: 22, requiresAcrylic: true },
  'mac-activity': { width: 364, height: 220, cornerRadius: 20, requiresAcrylic: true },
  'hover-preview': { width: 264, height: 192, cornerRadius: 12, requiresAcrylic: true },
  'tooltip': { width: 120, height: 26, cornerRadius: 6, requiresAcrylic: false },
  'mac-menu': { width: 236, height: 220, cornerRadius: 14, requiresAcrylic: true },
  'context-menu': { width: 236, height: 280, cornerRadius: 14, requiresAcrylic: true },
  'tray-context-menu': { width: 210, height: 140, cornerRadius: 14, requiresAcrylic: true },
  'trash-context-menu': { width: 210, height: 140, cornerRadius: 14, requiresAcrylic: true },
  'taskbar-context-menu': { width: 236, height: 180, cornerRadius: 14, requiresAcrylic: true },
  'winx-menu': { width: 236, height: 280, cornerRadius: 14, requiresAcrylic: true },
  'search': { width: 440, height: 460, cornerRadius: 22, requiresAcrylic: true },
  'style-picker': { width: 340, height: 360, cornerRadius: 20, requiresAcrylic: true },
  'icon-picker': { width: 380, height: 320, cornerRadius: 18, requiresAcrylic: true },
  'window-flyout': { width: 280, height: 220, cornerRadius: 16, requiresAcrylic: true },
  'system-tray': { width: 260, height: 184, cornerRadius: 18, requiresAcrylic: true },
  'app-overflow': { width: 320, height: 260, cornerRadius: 16, requiresAcrylic: true }
};

// Cache for native Windows Shell extracted executable icons (bounded LRU, never stores empty failures)
const MAX_ICON_CACHE = 320;
const iconCache = new Map();
function setBoundedIconCache(key, val) {
  if (!key || !val || typeof val !== 'string') return;
  if (iconCache.has(key)) iconCache.delete(key);
  iconCache.set(key, val);
  if (iconCache.size > MAX_ICON_CACHE) {
    const oldest = iconCache.keys().next().value;
    if (oldest !== undefined) iconCache.delete(oldest);
  }
}

class BoundedTtlCache {
  constructor(maxEntries = 16, ttlMs = 30000) {
    this.maxEntries = Math.max(1, Number(maxEntries) || 16);
    this.ttlMs = Math.max(1000, Number(ttlMs) || 30000);
    this.map = new Map();
  }
  get size() { return this.map.size; }
  has(key) { return this.get(key) !== undefined; }
  get(key) {
    const k = String(key);
    const rec = this.map.get(k);
    if (!rec) return undefined;
    if ((Date.now() - rec.ts) > this.ttlMs) {
      this.map.delete(k);
      return undefined;
    }
    this.map.delete(k);
    this.map.set(k, rec);
    return rec.value;
  }
  set(key, value) {
    const k = String(key);
    if (this.map.has(k)) this.map.delete(k);
    this.map.set(k, { value, ts: Date.now() });
    this.prune();
    return this;
  }
  delete(key) { return this.map.delete(String(key)); }
  clear() { this.map.clear(); }
  keys() { return this.map.keys(); }
  prune() {
    const now = Date.now();
    for (const [k, rec] of this.map.entries()) {
      if (!rec || (now - rec.ts) > this.ttlMs) this.map.delete(k);
    }
    while (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next().value;
      if (oldest === undefined) break;
      this.map.delete(oldest);
    }
  }
}

class TaskbarManager {
  constructor(options = {}) {
    this.isDestroyed = false;
    this._notifGen = 0;
    this._trayGen = 0;
    this.windows = new Map(); // displayId -> bar BrowserWindow
    this.macDockWindows = new Map(); // displayId -> bottom macOS Dock BrowserWindow
    this.macDockCovered = new Set();
    this.macDockPeek = new Set();
    this.macDockRevealedDisplays = new Set();
    this.macDockHideTimers = new Map();
    this.macDockHoveredDisplays = new Set();
    this.macDockDisplayStates = new Map();
    this.macDockOpenPopupDisplays = new Set();
    this.hoverPreviewSurfaceByDisplay = new Map(); // displayId -> 'bar' | 'mac-dock'
    this.macDockLastCapsuleWidth = new Map(); // displayId -> last measured capsule width (DIP)
    this.macDockReservedDisplays = new Set(); // displayIds with bottom AppBar reserved for Mac Dock
    this.macDockReservedStatusByDisplay = new Map(); // displayId -> confirmed Mac Dock AppBar details
    this.macActivityTriggerRectDip = null; // primary bar Eye Pet trigger rect in screen DIP
    this.popupSlots = new Map(); // `${displayId}:${surface}` -> PopupSlotState
    this._popupSlotByWin = new WeakMap(); // BrowserWindow -> PopupSlotState
    this.popupSequence = 0;
    this.displayMap = new Map(); // displayId -> DisplayState
    this.revealedDisplays = new Set();
    this.hideTimers = new Map();
    this.hoveredDisplays = new Set();
    this.settings = options.settings || {};
    this.mediaController = options.mediaController || null;
    this.timerManager = options.timerManager || null;
    this.systemMonitor = options.systemMonitor || null;
    this.weatherClient = options.weatherClient || null;
    this.calendarManager = options.calendarManager || null;
    this.cachedVolume = null;
    this.cachedDarkMode = null;
    this.cachedActivityState = { notification: null, download: null, toast: null, timer: null };
    this.cachedNotifications = [];
    this.isNightLightActive = false;
    this.isNativeHidden = false;
    this.isNativeAutoHidden = false;
    this.registeredHooks = false;
    this.watchdogInterval = null;
    this.cachedMedia = null;
    this.cachedTimer = null;
    this.cachedSystem = null;
    this.cachedWindows = [];
    this.cachedTrayApps = [];
    this.windowsPollInterval = null;
    this.displayEventsBound = false;
    this.dockRects = new Map();
    this.macDockRects = new Map();
    this.suppressedMacTopDisplays = new Set();
    this.openPopupDisplays = new Set();
    this.hoverPreviewDisplays = new Set();
    this.hoverPreviewBounds = new Map();
    this.displayStates = new Map(); // HIDDEN | REVEALING | VISIBLE | HIDING | FULLSCREEN
    this.lastFullscreenIsD3DByDisplay = new Map();
    this.windowLastScreenMap = new Map();
    this.lastValidThumbCache = new BoundedTtlCache(16, 120 * 1000);
    this.ignoreMouseState = new Map();
    this.lastFullscreenByDisplay = new Map();
    this._pendingMonitorLaunches = [];
    this._knownWindowFirstSeen = new Map();
    this._lastConfirmedBarWorkByDisplay = new Map();
    this.dwmPreviewOwnerKey = null;
    this.interactiveMoveActive = false;
    this.interactiveMoveHwnd = '';
    this.interactiveMoveAt = 0;
    this._workAreaInFlight = null;
    this._workAreaPendingReconcile = false;
    this._workAreaReconcileAfterDrag = false;
    this._interactiveMoveEndTimer = null;
    this.lastGlassSigByDisplay = new Map();
    this._clippedWindows = new Set();
    this._lastMacRefreshAt = 0;
    this.glassBackend = new GlassBackend({ mediaController: this.mediaController });
    // Displays temporarily released from AppBar work-area reservation while
    // their foreground application owns the entire screen.
    this.fullscreenWorkAreaReleasedDisplays = new Set();
    this.cachedAudioDevices = null;
    this.cachedBattery = null;
    this.thumbWarmTick = 0;
    this.uwpCatalog = new Map();
    this.uwpCatalogLoaded = false;
    this.uwpIconCache = new BoundedTtlCache(96, 30 * 60 * 1000);
    this.thumbCache = new BoundedTtlCache(16, 30 * 1000);
    this._searchIconCache = new BoundedTtlCache(160, 20 * 60 * 1000);
    this._resolvedPathCache = new BoundedTtlCache(256, 5 * 60 * 1000);
    this._winIconCache = new BoundedTtlCache(240, 20 * 60 * 1000);
    this._appIconCache = new BoundedTtlCache(320, 30 * 60 * 1000);
    this._fileStampCache = new BoundedTtlCache(400, 60 * 1000);
    this._shortcutCache = new BoundedTtlCache(240, 5 * 60 * 1000);
    this._iconValidationCache = new Map();
    this._iconFailBackoff = new Map();
    this._iconRevSeq = 0;
    this._nativeIconActive = 0;
    this._nativeIconWaiters = [];
    this._uwpRefreshPromise = null;
    this._catalogRefreshTimer = null;
    this._appWatchers = [];
    this._popupIdleTimers = new Map();
    this._popupIdleDestroyMs = 120000;
    this._inFlightIconReads = new Map();
    this._fileIconQueue = Promise.resolve();
    this._desktopCapturerInFlight = null;
    this._lastDesktopCapturerAt = 0;
    this.readyDisplays = new Set();
    this.popupReadyDisplays = new Set();
    this.loadedDisplays = new Set();
    this._pendingNativeHideTimer = null;
    this._nativeTaskbarRequestId = 0;
    this.topologyGen = 0;
    this.workAreaGen = 0;
    this.nativeVisibilityGen = 0;
    this._nativeTaskbarFallback = false;
    this._nativeFallbackReason = '';
    this._nativePartialVisibility = false;
    this.workAreaBaseline = null;
    this.workAreaStatusByDisplay = new Map();
    this._suppressingShutdownRestore = false;
    this._nativeTransitionInFlight = false;
    this._nativeTransitionPromise = null;
    this._queuedNativeTransition = null;
    this._postAppBarVerifyTimer = null;
    this._macTopSafetyVerifyTimer = null;
    this._shellRecreateCooldownTimer = null;
    this._resumeCooldownTimer = null;
    this._nativeShownCheckTimer = null;
    this._lastShellRecreateAt = 0;
    this._fallbackBlockedTopoGen = -1;
    this._cancelledPopupClientReqs = new Map();
    this._topologyPhysicalBoundsCache = new Map();
    this._pendingPopupRendererReadyResolvers = new Map();
    this._baselineRecoveryTimer = null;
    this._baselineRecoveryAttempt = 0;
    this._clipGenByHwnd = new Map();
    this.lifecycleHistory = [];
    this.windowController = new TaskbarWindowController();
  }

  _cancelPopupClientReqKey(displayId, surface, clientReqId) {
    if (!clientReqId) return;
    if (!this._cancelledPopupClientReqs) this._cancelledPopupClientReqs = new Map();
    const now = Date.now();
    for (const [k, ts] of this._cancelledPopupClientReqs.entries()) {
      if ((now - ts) > 10000 || this._cancelledPopupClientReqs.size > 64) {
        this._cancelledPopupClientReqs.delete(k);
      }
    }
    this._cancelledPopupClientReqs.set(`${displayId}:${surface || 'bar'}:${clientReqId}`, now);
  }

  _consumeCancelledClientReq(displayId, surface, clientReqId) {
    if (!clientReqId || !this._cancelledPopupClientReqs) return false;
    const key = `${displayId}:${surface || 'bar'}:${clientReqId}`;
    const ts = this._cancelledPopupClientReqs.get(key);
    if (!ts) return false;
    this._cancelledPopupClientReqs.delete(key);
    return (Date.now() - ts) <= 10000;
  }

  _isClientReqCancelled(displayId, surface, clientReqId) {
    if (!clientReqId || !this._cancelledPopupClientReqs) return false;
    const ts = this._cancelledPopupClientReqs.get(`${displayId}:${surface || 'bar'}:${clientReqId}`);
    return Boolean(ts && (Date.now() - ts) <= 10000);
  }

  _setDisplayLifecycle(displayId, nextState, reason = '') {
    if (displayId === undefined || displayId === null) return;
    const valid = new Set(['inactive', 'creating', 'renderer-ready', 'native-state-verified', 'active', 'fallback', 'disposing']);
    if (!valid.has(nextState)) return;
    const st = this.displayMap.get(displayId);
    const prevState = st ? (st.lifecycleState || 'inactive') : 'inactive';
    if (prevState === nextState) return;
    if (st) st.lifecycleState = nextState;
    this.lifecycleHistory.push({
      ts: Date.now(),
      displayId,
      from: prevState,
      to: nextState,
      topoGen: this.topologyGen,
      reason: String(reason || '')
    });
    if (this.lifecycleHistory.length > 120) {
      this.lifecycleHistory.splice(0, this.lifecycleHistory.length - 120);
    }
  }

  getLifecycleSnapshot() {
    const displays = {};
    for (const [dId, st] of this.displayMap.entries()) {
      displays[String(dId)] = {
        lifecycleState: st?.lifecycleState || 'inactive',
        reservationMode: st?.reservationMode || 'overlay',
        appBarHwnd: st?.appBarHwnd || null,
        barBounds: st?.barBounds || null,
        topSurfaceSuppressed: this.suppressedMacTopDisplays.has(dId),
        isPrimary: Boolean(st?.isPrimary)
      };
    }
    return {
      topologyGen: this.topologyGen,
      workAreaGen: this.workAreaGen,
      nativeVisibilityGen: this.nativeVisibilityGen,
      nativeTransitionInFlight: Boolean(this._nativeTransitionInFlight),
      nativeHidden: Boolean(this.isNativeHidden),
      nativeFallback: Boolean(this._nativeTaskbarFallback),
      nativeFallbackReason: this._nativeFallbackReason || '',
      displays,
      transitions: this.lifecycleHistory.slice(-40)
    };
  }

  setActivityState(patch = {}) {
    if (!patch || typeof patch !== 'object') return;
    this.cachedActivityState = {
      ...(this.cachedActivityState || { notification: null, download: null, toast: null, timer: null }),
      ...patch
    };
    this.broadcast('taskbar:activity-updated', this.cachedActivityState);
  }

  setNotificationsSnapshot(list = []) {
    this.cachedNotifications = Array.isArray(list) ? list : [];
    this.broadcast('taskbar:notifications-updated', this.cachedNotifications);
  }

  actionResult(ok, data = null, reason = '', fallback = null) {
    return {
      ok: Boolean(ok),
      data: data ?? null,
      reason: String(reason || ''),
      fallback: fallback ?? null
    };
  }

  spawnDetachedChecked(cmd, args = [], opts = {}) {
    return new Promise((resolve) => {
      let settled = false;
      const done = (ok, err = null) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (ok) {
          resolve(this.actionResult(true, { target: cmd, args }, '', opts.fallback || null));
        } else {
          const msg = err?.message || 'spawn_failed';
          console.warn('[TaskbarManager] spawn failed:', cmd, msg);
          resolve(this.actionResult(false, { target: cmd, args }, msg, opts.fallback || null));
        }
      };
      const timer = setTimeout(() => done(true), 250);
      try {
        const ch = spawn(cmd, args, { detached: true, stdio: 'ignore', shell: false });
        ch.once('spawn', () => {
          try { ch.unref(); } catch (err) { console.warn('[TaskbarManager] unref warning:', err?.message || err); }
          settled = true;
          clearTimeout(timer);
          resolve(this.actionResult(true, { target: cmd, args, pid: Number(ch.pid || 0) }, '', opts.fallback || null));
        });
        ch.once('error', (err) => done(false, err));
      } catch (err) {
        done(false, err);
      }
    });
  }

  getRecoveryFilePath() {
    const dir = path.join(process.env.APPDATA || app.getPath('appData'), 'menotch');
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch (err) {
      console.warn('[TaskbarManager] Failed to create recovery directory:', err?.message || err);
    }
    return path.join(dir, 'native-taskbar-recovery.json');
  }

  writeRecoveryState(nativeHidden, wasAutoHide = false, baseline = this.workAreaBaseline) {
    try {
      const p = this.getRecoveryFilePath();
      const origWorkAreas = Array.isArray(baseline?.monitors)
        ? baseline.monitors.map(m => ({ device: m.device || '', mon: m.mon, work: m.work })).filter(m => Array.isArray(m.work) && m.work.length === 4)
        : undefined;
      fs.writeFileSync(p, JSON.stringify({
        pid: process.pid,
        nativeHidden: Boolean(nativeHidden),
        nativeAutoHidden: Boolean(this.isNativeAutoHidden),
        wasAutoHide: Boolean(baseline?.wasAutoHide ?? wasAutoHide),
        ...(origWorkAreas ? { origWorkAreas } : {}),
        updatedAt: Date.now()
      }));
    } catch (err) {
      console.warn('[TaskbarManager] Failed to write recovery state:', err?.message || err);
    }
  }

  checkAndRecoverNativeTaskbar() {
    try {
      const p = this.getRecoveryFilePath();
      if (!fs.existsSync(p)) return;
      const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
      if (raw && (raw.nativeHidden || raw.nativeAutoHidden)) {
        console.warn('[TaskbarManager] Detected prior unclean exit with hidden native taskbar; queuing clean native restore on helper ready...');
        this._pendingStartupRecovery = {
          wasAutoHide: Boolean(raw.wasAutoHide),
          detectedAt: Date.now()
        };
      }
    } catch (err) {
      console.warn('[TaskbarManager] checkAndRecoverNativeTaskbar error:', err?.message || err);
    }
  }

  _isValidIconDataUrl(dataUrl) {
    if (!dataUrl || typeof dataUrl !== 'string') return false;
    const raw = dataUrl.trim();
    if (raw.length < 24) return false;
    if (/^https?:\/\//i.test(raw)) return true;
    const fp = `${raw.length}:${raw.slice(0, 40)}:${raw.slice(-24)}`;
    if (this._iconValidationCache?.has(fp)) {
      return this._iconValidationCache.get(fp);
    }
    let valid = false;
    try {
      if (/^data:image\/svg\+xml/i.test(raw)) {
        const commaIdx = raw.indexOf(',');
        const body = commaIdx >= 0 ? raw.slice(commaIdx + 1) : '';
        if (raw.includes(';base64,')) {
          const decoded = Buffer.from(body, 'base64').toString('utf8');
          valid = /<svg[\s>]/i.test(decoded);
        } else {
          valid = /<svg[\s>]/i.test(decodeURIComponent(body));
        }
      } else if (/^data:image\/(png|jpeg|jpg|webp|bmp|x-icon|vnd\.microsoft\.icon);base64,/i.test(raw)) {
        const img = nativeImage.createFromDataURL(raw);
        if (img && !img.isEmpty()) {
          const sz = img.getSize();
          if (sz && sz.width >= 8 && sz.height >= 8) {
            const buf = img.toBitmap();
            if (buf && buf.length >= sz.width * sz.height * 4) {
              const stepX = Math.max(1, Math.floor(sz.width / 14));
              const stepY = Math.max(1, Math.floor(sz.height / 14));
              let visible = 0;
              let minA = 255, maxA = 0;
              let minLum = 255, maxLum = 0, maxChroma = 0;
              for (let y = 0; y < sz.height; y += stepY) {
                for (let x = 0; x < sz.width; x += stepX) {
                  const off = (y * sz.width + x) * 4;
                  const b = buf[off], g = buf[off + 1], r = buf[off + 2], a = buf[off + 3];
                  if (a < minA) minA = a;
                  if (a > maxA) maxA = a;
                  if (a > 10) {
                    visible++;
                    const lum = (r * 299 + g * 587 + b * 114) / 1000;
                    if (lum < minLum) minLum = lum;
                    if (lum > maxLum) maxLum = lum;
                    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
                    if (chroma > maxChroma) maxChroma = chroma;
                  }
                }
              }
              valid = visible > 0 && ((maxA - minA) >= 20 || (maxLum - minLum) >= 8 || maxChroma >= 12);
            } else {
              valid = true;
            }
          }
        }
      }
    } catch {
      valid = false;
    }
    if (this._iconValidationCache) {
      if (this._iconValidationCache.size >= 400) {
        const oldest = this._iconValidationCache.keys().next().value;
        if (oldest !== undefined) this._iconValidationCache.delete(oldest);
      }
      this._iconValidationCache.set(fp, valid);
    }
    return valid;
  }

  isStubOrBlankIcon(dataUrl) {
    return !this._isValidIconDataUrl(dataUrl);
  }

  _nextIconRev() {
    this._iconRevSeq = (this._iconRevSeq + 1) % 100000000;
    return this._iconRevSeq;
  }

  _getTargetDockIconSize() {
    const tbCfg = this.settings?.customTaskbar || {};
    const baseSize = Math.max(Number(tbCfg.macDockIconSize) || 38, Number(tbCfg.iconSize) || 24, 32);
    let maxScale = 1;
    try {
      for (const d of screen.getAllDisplays()) {
        if (Number(d?.scaleFactor) > maxScale) maxScale = Number(d.scaleFactor);
      }
    } catch {}
    const scaled = Math.round(baseSize * Math.max(1, maxScale));
    if (scaled <= 64) return 64;
    if (scaled <= 96) return 96;
    return 128;
  }

  _getFileStampToken(filePath) {
    const p = String(filePath || '').trim();
    if (!p || !path.isAbsolute(p)) return '0';
    const key = p.toLowerCase();
    if (this._fileStampCache?.has(key)) return this._fileStampCache.get(key);
    let tok = '0';
    try {
      const st = fs.statSync(p);
      tok = `${Math.round(Number(st.mtimeMs || 0))}:${Number(st.size || 0)}`;
    } catch {}
    this._fileStampCache?.set(key, tok);
    return tok;
  }

  _readShortcutInfo(shortcutPath) {
    const p = String(shortcutPath || '').trim();
    if (!p || !path.isAbsolute(p)) return null;
    const key = p.toLowerCase();
    if (this._shortcutCache?.has(key)) return this._shortcutCache.get(key);
    let info = null;
    try {
      if (key.endsWith('.lnk') && fs.existsSync(p)) {
        const sc = parseLnkFile(p);
        if (sc && (sc.target || sc.icon || sc.appUserModelId)) {
          info = {
            kind: 'lnk',
            target: String(sc.target || '').trim(),
            args: String(sc.args || '').trim(),
            icon: String(sc.icon || '').trim(),
            iconIndex: Number.isFinite(Number(sc.iconIndex)) ? Number(sc.iconIndex) : 0,
            aumid: String(sc.appUserModelId || '').trim()
          };
        }
      } else if (key.endsWith('.url') && fs.existsSync(p)) {
        const txt = fs.readFileSync(p, 'utf8');
        let urlTarget = '';
        let iconFile = '';
        let iconIndex = 0;
        for (const rawLine of txt.split(/\r?\n/)) {
          const line = rawLine.trim();
          const eq = line.indexOf('=');
          if (eq <= 0) continue;
          const k = line.slice(0, eq).trim().toLowerCase();
          const v = line.slice(eq + 1).trim();
          if (k === 'url') urlTarget = v;
          else if (k === 'iconfile') iconFile = v;
          else if (k === 'iconindex') iconIndex = parseInt(v, 10) || 0;
        }
        if (urlTarget || iconFile) {
          info = { kind: 'url', target: urlTarget, icon: iconFile, iconIndex, aumid: '' };
        }
      }
    } catch {}
    this._shortcutCache?.set(key, info);
    return info;
  }

  _isIconFailureInCooldown(cacheKey) {
    if (!cacheKey || !this._iconFailBackoff) return false;
    const rec = this._iconFailBackoff.get(cacheKey);
    if (!rec) return false;
    if (Date.now() < rec.nextRetryAt) return true;
    return false;
  }

  _recordIconFailure(cacheKey) {
    if (!cacheKey || !this._iconFailBackoff) return;
    const prev = this._iconFailBackoff.get(cacheKey);
    const fails = (prev?.fails || 0) + 1;
    const delays = [1500, 4000, 12000, 30000, 60000];
    const waitMs = delays[Math.min(delays.length - 1, fails - 1)];
    if (this._iconFailBackoff.size >= 400) {
      const oldest = this._iconFailBackoff.keys().next().value;
      if (oldest !== undefined) this._iconFailBackoff.delete(oldest);
    }
    this._iconFailBackoff.set(cacheKey, { fails, nextRetryAt: Date.now() + waitMs });
  }

  _clearIconFailure(cacheKey) {
    if (cacheKey) this._iconFailBackoff?.delete(cacheKey);
  }

  _withNativeIconSlot(fn) {
    const run = async () => {
      try {
        return await fn();
      } finally {
        this._nativeIconActive = Math.max(0, (this._nativeIconActive || 0) - 1);
        const nextWaiter = this._nativeIconWaiters?.shift();
        if (nextWaiter) nextWaiter();
      }
    };
    if ((this._nativeIconActive || 0) < 3) {
      this._nativeIconActive = (this._nativeIconActive || 0) + 1;
      return run();
    }
    return new Promise((resolve) => {
      this._nativeIconWaiters.push(() => {
        this._nativeIconActive = (this._nativeIconActive || 0) + 1;
        resolve(run());
      });
    });
  }

  normalizeUwpLookupKey(val) {
    return String(val || '')
      .toLowerCase()
      .replace(/^shell:appsfolder\\/i, '')
      .replace(/\.exe$/i, '')
      .replace(/\.root$/i, '')
      .replace(/[^a-z0-9]/g, '');
  }

  resolveUwpLogoFile(installLocation, relLogoPath) {
    if (!installLocation || !relLogoPath) return '';
    try {
      const normalizedRel = relLogoPath.replace(/\//g, '\\');
      const fullBase = path.join(installLocation, normalizedRel);
      const dir = path.dirname(fullBase);
      const ext = path.extname(fullBase) || '.png';
      const stem = path.basename(fullBase, ext);
      if (!fs.existsSync(dir)) return fs.existsSync(fullBase) ? fullBase : '';
      const entries = fs.readdirSync(dir);
      const candidates = entries.filter(f => {
        const lower = f.toLowerCase();
        if (!lower.startsWith(stem.toLowerCase()) || !lower.endsWith(ext.toLowerCase())) return false;
        if (lower.includes('contrast-black') || lower.includes('contrast-white') || lower.includes('altform-lightunplated')) return false;
        return true;
      });
      const unplatedTags = [
        'targetsize-64_altform-unplated', 'targetsize-48_altform-unplated', 'targetsize-96_altform-unplated',
        'targetsize-32_altform-unplated', 'targetsize-256_altform-unplated'
      ];
      for (const tag of unplatedTags) {
        const match = candidates.find(f => f.toLowerCase().includes(tag) && !f.toLowerCase().includes('contrast'));
        if (match) return path.join(dir, match);
      }
      const priorityTags = ['targetsize-96', 'targetsize-64', 'targetsize-48', 'targetsize-32', 'scale-200', 'scale-150', 'scale-125', 'scale-100', 'targetsize-24'];
      for (const tag of priorityTags) {
        const match = candidates.find(f => f.toLowerCase().includes(tag) && !f.toLowerCase().includes('contrast'));
        if (match) return path.join(dir, match);
      }
      if (fs.existsSync(fullBase)) return fullBase;
      if (candidates.length > 0) return path.join(dir, candidates[0]);
    } catch (err) {
      console.warn('[TaskbarManager] resolveUwpLogoFile error:', err?.message || err);
    }
    return '';
  }

  getUwpEntry(target) {
    if (!target || this.uwpCatalog.size === 0) return null;
    const raw = String(target).trim();
    const lower = raw.toLowerCase();
    const strippedAumid = lower.replace(/^shell:appsfolder\\/i, '');
    if (strippedAumid && this.uwpCatalog.has(strippedAumid)) {
      return this.uwpCatalog.get(strippedAumid);
    }
    const base = path.win32.basename(lower).replace(/\.exe$/i, '');

    const aliases = {
      'calc': 'calculator',
      'calc:': 'calculator',
      'calculator': 'calculator',
      'calculator:': 'calculator',
      'calculatorapp': 'calculator',
      'wt': 'windowsterminal',
      'terminal': 'windowsterminal',
      'whatsapp': 'whatsappdesktop',
      'whatsapproot': 'whatsappdesktop',
      'store': 'windowsstore',
      'photos': 'windowsphotos',
      'notepad': 'windowsnotepad',
      'paint': 'paint',
      'copilot': 'copilot',
      'copilotapp': 'copilot',
      'phoneexperiencehost': 'yourphone',
      'mspcmanager': 'microsoftpcmanager',
      'microsoftcmdpalui': 'commandpalette',
      'screensketch': 'screensketch',
      'snippingtool': 'screensketch'
    };

    const keysToTry = [
      strippedAumid,
      this.normalizeUwpLookupKey(raw),
      this.normalizeUwpLookupKey(base),
      aliases[base],
      aliases[this.normalizeUwpLookupKey(base)],
      aliases[lower]
    ].filter(Boolean);

    // Match WindowsApps folder path directly if available
    const waMatch = lower.match(/\\windowsapps\\([^\\]+)\\/);
    if (waMatch && waMatch[1]) {
      const pkgShort = waMatch[1].split('_')[0];
      keysToTry.unshift(this.normalizeUwpLookupKey(pkgShort));
      keysToTry.unshift(pkgShort.toLowerCase());
    }

    for (const k of keysToTry) {
      if (this.uwpCatalog.has(k)) return this.uwpCatalog.get(k);
    }
    return null;
  }

  getUwpIconDataUrl(target) {
    const entry = this.getUwpEntry(target);
    if (!entry) return null;
    const cacheKey = `${String(entry.aumid || entry.pkg || entry.installLocation || target).toLowerCase()}@${String(entry.version || '0')}`;
    const cached = this.uwpIconCache.get(cacheKey);
    if (cached && this._isValidIconDataUrl(cached)) return cached;
    const logoFile = this.resolveUwpLogoFile(entry.installLocation, entry.logoRel);
    if (logoFile && fs.existsSync(logoFile)) {
      try {
        const buf = fs.readFileSync(logoFile);
        if (buf && buf.length > 16) {
          const ext = path.extname(logoFile).toLowerCase().replace('.', '') || 'png';
          const mime = ext === 'jpg' ? 'image/jpeg' : (ext === 'svg' ? 'image/svg+xml' : `image/${ext}`);
          const dataUrl = `data:${mime};base64,${buf.toString('base64')}`;
          if (this._isValidIconDataUrl(dataUrl)) {
            this.uwpIconCache.set(cacheKey, dataUrl);
            return dataUrl;
          }
        }
      } catch (err) {
        console.warn('[TaskbarManager] getUwpIconDataUrl read failed:', logoFile, err?.message || err);
      }
    }
    return null;
  }

  _indexUwpRecords(records, replaceExisting = false) {
    if (!Array.isArray(records)) return;
    if (replaceExisting) this.uwpCatalog.clear();
    for (const item of records) {
      if (!item || !item.pkg) continue;
      const rec = {
        pkg: item.pkg,
        family: item.fam || '',
        version: item.ver || '',
        aumid: item.aumid || '',
        logoRel: item.logo || '',
        installLocation: item.loc || '',
        displayName: item.disp || '',
        exe: item.exe || '',
        iconData: null
      };
      const exactKeys = [
        item.aumid ? String(item.aumid).toLowerCase() : '',
        item.fam ? String(item.fam).toLowerCase() : '',
        item.pkg ? String(item.pkg).toLowerCase() : ''
      ].filter(Boolean);
      const normKeys = [
        this.normalizeUwpLookupKey(item.aumid),
        this.normalizeUwpLookupKey(item.pkg),
        this.normalizeUwpLookupKey(item.pkg.replace(/^Microsoft\.(Windows)?/i, '')),
        this.normalizeUwpLookupKey(item.disp),
        this.normalizeUwpLookupKey(item.exe)
      ].filter(Boolean);
      for (const k of [...exactKeys, ...normKeys]) {
        if (!this.uwpCatalog.has(k) || (item.aumid && k === String(item.aumid).toLowerCase())) {
          this.uwpCatalog.set(k, rec);
        }
      }
    }
  }

  async refreshUwpCatalogAsync(force = false, reason = 'refresh') {
    if (this.isDestroyed) return false;
    if (this._uwpRefreshPromise) {
      return await this._uwpRefreshPromise;
    }
    const cachePath = (() => {
      try { return path.join(app.getPath('userData'), 'uwp_catalog_cache.json'); } catch { return ''; }
    })();

    this._uwpRefreshPromise = new Promise((resolve) => {
      try {
        const { execFile } = require('child_process');
        const ps = [
          'Get-AppxPackage | Where-Object { $_.InstallLocation -and -not $_.IsFramework -and -not $_.IsResourcePackage } | ForEach-Object {',
          '  $loc = $_.InstallLocation; $fam = $_.PackageFamilyName; $pkg = $_.Name; $ver = [string]$_.Version;',
          '  $man = Join-Path $loc "AppxManifest.xml";',
          '  if (Test-Path -LiteralPath $man) {',
          '    try {',
          '      [xml]$x = Get-Content -LiteralPath $man -Raw;',
          '      foreach ($appEl in @($x.Package.Applications.Application)) {',
          '        if (-not $appEl) { continue }',
          '        $appId = if ($appEl.Id) { [string]$appEl.Id } else { "App" };',
          '        $ve = $appEl.VisualElements;',
          '        if (-not $ve) { continue }',
          '        $al = [string]$ve.AppListEntry;',
          '        if ($al -eq "none") { continue }',
          '        $logo = "";',
          '        foreach ($cand in @($ve.Square44x44Logo, $ve.SmallLogo, $ve.Square150x150Logo, $ve.Logo, $ve.DefaultTile.Square71x71Logo)) {',
          '          if ($cand -and [string]$cand) { $logo = [string]$cand; break }',
          '        }',
          '        $disp = if ($ve.DisplayName -and $ve.DisplayName -notmatch "^ms-resource:") { [string]$ve.DisplayName } else { $pkg };',
          '        $exe = if ($appEl.Executable) { [System.IO.Path]::GetFileNameWithoutExtension([string]$appEl.Executable) } else { "" };',
          '        [PSCustomObject]@{ pkg=$pkg; fam=$fam; ver=$ver; aumid="$fam!$appId"; logo=$logo; loc=$loc; disp=$disp; exe=$exe } | ConvertTo-Json -Compress',
          '      }',
          '    } catch {}',
          '  }',
          '}'
        ].join('; ');
        execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', ps], { timeout: 22000, maxBuffer: 8 * 1024 * 1024 }, async (err, stdout) => {
          if (err || !stdout) {
            resolve(false);
            return;
          }
          const items = [];
          for (const line of stdout.split(/\r?\n/)) {
            const trim = line.trim();
            if (!trim.startsWith('{')) continue;
            try {
              const item = JSON.parse(trim);
              if (item && item.pkg) items.push(item);
            } catch (e2) {
              console.warn('[TaskbarManager] Invalid UWP JSON line:', e2?.message || e2);
            }
          }
          if (items.length > 0) {
            this._indexUwpRecords(items, true);
            if (force) {
              this.uwpIconCache?.clear?.();
              this._iconFailBackoff?.clear?.();
            }
            if (cachePath) {
              try {
                await fs.promises.writeFile(cachePath, JSON.stringify(items), 'utf8');
              } catch (e3) {
                console.warn('[TaskbarManager] Failed to persist UWP cache:', e3?.message || e3);
              }
            }
          }
          await this.refreshSearchAppsIndexAsync(force);
          if (this.settings?.customTaskbar?.pinnedApps) {
            await this.enrichPinnedApps(this.settings.customTaskbar.pinnedApps, force);
            this.broadcast('taskbar:settings-updated', this.buildRendererTaskbarSettings());
          }
          if (Array.isArray(this.cachedWindows) && this.cachedWindows.length > 0) {
            await this.enrichWindowsWithIcons(this.cachedWindows);
            this._lastWindowsSig = this._computeMainWindowsSig(this.cachedWindows);
            this.broadcast('taskbar:windows-updated', this.cachedWindows);
          }
          if (Array.isArray(this.cachedTrayApps) && this.cachedTrayApps.length > 0) {
            await this.enrichTrayApps(this.cachedTrayApps);
            this.broadcast('taskbar:tray-apps-updated', this.cachedTrayApps);
          }
          this.broadcast('taskbar:search-index-updated', { reason, ts: Date.now() });
          resolve(true);
        });
      } catch (err) {
        console.warn('[TaskbarManager] refreshUwpCatalogAsync failed:', err?.message || err);
        resolve(false);
      }
    }).finally(() => {
      this._uwpRefreshPromise = null;
    });
    return await this._uwpRefreshPromise;
  }

  _bindAppDiscoveryWatchers() {
    if (this._watchersBound) return;
    this._watchersBound = true;
    this._appWatchers = [];
    const scheduleRefresh = (reason, detail = '') => {
      if (this.isDestroyed) return;
      if (this._catalogRefreshTimer) clearTimeout(this._catalogRefreshTimer);
      this._catalogRefreshTimer = setTimeout(() => {
        this._catalogRefreshTimer = null;
        if (this.isDestroyed) return;
        this._shortcutCache?.clear?.();
        this._resolvedPathCache?.clear?.();
        this._fileStampCache?.clear?.();
        this._iconFailBackoff?.clear?.();
        if (detail) {
          this.mediaController?.clearNativeIconCache?.(detail)?.catch?.(() => {});
        } else {
          this.mediaController?.clearNativeIconCache?.()?.catch?.(() => {});
        }
        void this.refreshUwpCatalogAsync(true, reason);
      }, 850);
      if (typeof this._catalogRefreshTimer.unref === 'function') this._catalogRefreshTimer.unref();
    };
    this._scheduleCatalogRefresh = scheduleRefresh;

    const watchDirs = [
      { dir: path.join(process.env.ProgramData || 'C:\\ProgramData', 'Microsoft', 'Windows', 'Start Menu', 'Programs'), recursive: true, tag: 'start-menu-common' },
      { dir: path.join(process.env.APPDATA || app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs'), recursive: true, tag: 'start-menu-user' },
      { dir: path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WindowsApps'), recursive: false, tag: 'windowsapps-aliases' }
    ];
    for (const spec of watchDirs) {
      try {
        if (!spec.dir || !fs.existsSync(spec.dir)) continue;
        const w = fs.watch(spec.dir, { recursive: Boolean(spec.recursive), persistent: false }, (_evType, filename) => {
          const fname = String(filename || '');
          if (fname && !/\.(lnk|url|exe|appref-ms)$/i.test(fname) && !fname.includes('\\') && fname.includes('.')) {
            return;
          }
          scheduleRefresh(spec.tag, fname ? path.win32.basename(fname, path.extname(fname)) : '');
        });
        w.on('error', () => {});
        this._appWatchers.push(w);
      } catch {}
    }
  }

  initUwpCatalog() {
    if (this.uwpCatalogLoaded) return;
    this.uwpCatalogLoaded = true;
    const cachePath = (() => {
      try {
        return path.join(app.getPath('userData'), 'uwp_catalog_cache.json');
      } catch (err) {
        console.warn('[TaskbarManager] uwp cache path unavailable:', err?.message || err);
        return '';
      }
    })();

    let loadedDiskCache = false;
    try {
      if (cachePath && fs.existsSync(cachePath)) {
        const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
        if (Array.isArray(cached) && cached.length > 0) {
          this._indexUwpRecords(cached, true);
          loadedDiskCache = true;
        }
      }
    } catch (err) {
      console.warn('[TaskbarManager] UWP catalog cache load warning:', err?.message || err);
    }

    this._bindAppDiscoveryWatchers();

    const startupTimer = setTimeout(() => {
      void this.refreshUwpCatalogAsync(false, loadedDiskCache ? 'startup-reconcile' : 'startup-cold');
    }, loadedDiskCache ? 4000 : 2500);
    if (typeof startupTimer.unref === 'function') startupTimer.unref();
  }

  _normPopupSurface(role) {
    return role === 'mac-dock' ? 'mac-dock' : 'bar';
  }

  _popupKey(displayId, role) {
    return `${displayId}:${this._normPopupSurface(role)}`;
  }

  _getPopupSlot(displayId, role, create = false) {
    if (displayId === undefined || displayId === null) return null;
    const surface = this._normPopupSurface(role);
    const key = `${displayId}:${surface}`;
    let slot = this.popupSlots.get(key);
    if (!slot && create) {
      slot = {
        key,
        displayId,
        surface,
        window: null,
        ready: false,
        open: false,
        phase: 'CLOSED',
        kind: '',
        ownerKey: '',
        hover: false,
        anchorReq: null,
        bounds: null
      };
      this.popupSlots.set(key, slot);
    }
    return slot || null;
  }

  _resolvePopupSlotForWindow(win) {
    if (!win) return null;
    const cached = this._popupSlotByWin?.get(win);
    if (cached && cached.window === win) return cached;
    for (const slot of this.popupSlots.values()) {
      if (slot && slot.window === win) {
        this._popupSlotByWin?.set(win, slot);
        return slot;
      }
    }
    return null;
  }

  _getPopupSlotsForDisplay(displayId) {
    const out = [];
    for (const slot of this.popupSlots.values()) {
      if (slot && slot.displayId === displayId) out.push(slot);
    }
    return out;
  }

  _hasPopupWindow(displayId, role = null) {
    if (role) {
      const slot = this._getPopupSlot(displayId, role);
      return Boolean(slot?.window && !slot.window.isDestroyed());
    }
    return this._getPopupSlotsForDisplay(displayId).some(s => Boolean(s?.window && !s.window.isDestroyed()));
  }

  _deletePopupSlot(slot) {
    if (!slot) return;
    const idleT = this._popupIdleTimers?.get(slot.key);
    if (idleT) {
      clearTimeout(idleT);
      this._popupIdleTimers.delete(slot.key);
    }
    if (slot.window && this._popupSlotByWin) {
      this._popupSlotByWin.delete(slot.window);
    }
    this.popupSlots.delete(slot.key);
    this.popupReadyDisplays.delete(slot.key);
    const activePid = slot.anchorReq?.popupId;
    if (activePid) {
      this._settlePopupContentWaiter(activePid, 'cancelled', { reason: 'slot_disposed' });
    }
    const pWin = slot.window;
    slot.window = null;
    slot.open = false;
    slot.phase = 'CLOSED';
    slot.anchorReq = null;
    if (pWin && !pWin.isDestroyed()) {
      try { this.glassBackend?.removeWindow?.(this.getHwndString(pWin)); } catch { }
      try { pWin.destroy(); } catch { }
    }
  }

  _getActiveDisplayIds() {
    const ids = new Set();
    for (const id of this.windows.keys()) ids.add(id);
    for (const id of this.macDockWindows.keys()) ids.add(id);
    for (const slot of this.popupSlots.values()) {
      if (slot) ids.add(slot.displayId);
    }
    return ids;
  }

  resolveAppPath(target) {
    if (!target) return '';
    const key = String(target).trim().toLowerCase();
    const hit = this._resolvedPathCache?.get(key);
    if (hit !== undefined) return hit;
    const resolved = this._resolveAppPathUncached(target) || '';
    this._resolvedPathCache?.set(key, resolved);
    return resolved;
  }

  _resolveAppPathUncached(target) {
    if (!target) return '';
    const t = String(target).trim();
    if (path.isAbsolute(t) && fs.existsSync(t)) return t;

    const lower = t.toLowerCase();
    const base = lower.endsWith('.exe') ? lower.slice(0, -4) : lower;

    // Web URLs / Browser protocols
    if (lower.startsWith('http://') || lower.startsWith('https://') || lower === 'browser') {
      const browserCandidates = [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
      ];
      for (const bp of browserCandidates) {
        if (fs.existsSync(bp)) return bp;
      }
    }

    // Calculator protocol
    if (lower === 'calc:' || lower === 'calc.exe' || lower === 'calc' || lower === 'calculator') {
      return 'C:\\Windows\\System32\\calc.exe';
    }

    // Standard Windows Executables
    const standardPaths = {
      'explorer': 'C:\\Windows\\explorer.exe',
      'notepad': 'C:\\Windows\\System32\\notepad.exe',
      'calc': 'C:\\Windows\\System32\\calc.exe',
      'cmd': 'C:\\Windows\\System32\\cmd.exe',
      'powershell': 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
      'taskmgr': 'C:\\Windows\\System32\\Taskmgr.exe',
      'control': 'C:\\Windows\\System32\\control.exe',
      'regedit': 'C:\\Windows\\regedit.exe'
    };

    if (standardPaths[base] && fs.existsSync(standardPaths[base])) {
      return standardPaths[base];
    }

    // Chrome
    if (base === 'chrome' || base === 'google chrome' || base === 'browser') {
      const chromeCandidates = [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe')
      ];
      for (const cp of chromeCandidates) {
        if (fs.existsSync(cp)) return cp;
      }
    }

    // Edge
    if (base === 'edge' || base === 'msedge' || base === 'microsoft edge') {
      const edgeCandidates = [
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
      ];
      for (const ep of edgeCandidates) {
        if (fs.existsSync(ep)) return ep;
      }
    }

    // Windows Terminal
    if (base === 'wt' || base === 'terminal') {
      const wtPath = path.join(process.env.LOCALAPPDATA || '', 'Microsoft\\WindowsApps\\wt.exe');
      if (fs.existsSync(wtPath)) return wtPath;
    }

    // Code / VS Code
    if (base === 'code' || base === 'vscode') {
      const codeCandidates = [
        path.join(process.env.LOCALAPPDATA || '', 'Programs\\Microsoft VS Code\\Code.exe'),
        'C:\\Program Files\\Microsoft VS Code\\Code.exe'
      ];
      for (const vp of codeCandidates) {
        if (fs.existsSync(vp)) return vp;
      }
    }

    // System32 fallback
    const sys32Path = path.join('C:\\Windows\\System32', lower.endsWith('.exe') ? lower : `${lower}.exe`);
    if (fs.existsSync(sys32Path)) return sys32Path;

    // Windows root fallback
    const winPath = path.join('C:\\Windows', lower.endsWith('.exe') ? lower : `${lower}.exe`);
    if (fs.existsSync(winPath)) return winPath;

    return '';
  }

  /**
   * Extract an executable/shell item icon without spawning a Chromium UtilReadIcon
   * process storm: checks LRU cache + deduplicates in-flight lookups, tries the
   * in-process Win32 C# shell helper first, and falls back to a strictly
   * serialized single-concurrency queue around app.getFileIcon().
   */
  async _resolveIconDataUrl(targetPath, sizePx = 96) {
    const clean = String(targetPath || '').trim();
    if (!clean) return '';
    const sz = Math.max(48, Math.min(128, Math.round(Number(sizePx) || this._getTargetDockIconSize() || 96)));
    const stamp = this._getFileStampToken(clean);
    const cacheKey = `file|${clean.toLowerCase()}|${stamp}|${sz}`;
    const appCached = this._appIconCache?.get(cacheKey);
    if (appCached && appCached.iconData && this._isValidIconDataUrl(appCached.iconData)) {
      return appCached.iconData;
    }
    if (iconCache.has(cacheKey)) {
      const legacyCached = iconCache.get(cacheKey);
      if (legacyCached && this._isValidIconDataUrl(legacyCached)) return legacyCached;
    }
    if (this._isIconFailureInCooldown(cacheKey)) {
      return '';
    }
    if (this._inFlightIconReads?.has(cacheKey)) {
      return this._inFlightIconReads.get(cacheKey);
    }

    const work = (async () => {
      let resolvedUrl = '';
      if (this.mediaController && typeof this.mediaController.getShellIconAsync === 'function') {
        try {
          const sh = await this._withNativeIconSlot(() => this.mediaController.getShellIconAsync(clean, sz));
          if (sh?.ok && sh.iconData && this._isValidIconDataUrl(sh.iconData)) {
            resolvedUrl = sh.iconData;
          }
        } catch { }
      }
      if (!resolvedUrl && !clean.toLowerCase().startsWith('shell:') && !clean.startsWith('@')) {
        const scInfo = this._readShortcutInfo(clean);
        const fallbackPath = (scInfo?.target && fs.existsSync(scInfo.target)) ? scInfo.target : clean;
        const queued = this._fileIconQueue.then(async () => {
          try {
            if (fs.existsSync(fallbackPath)) {
              const img = await app.getFileIcon(fallbackPath, { size: sz >= 48 ? 'large' : 'normal' });
              if (img && !img.isEmpty()) {
                const url = img.toDataURL();
                if (this._isValidIconDataUrl(url)) return url;
              }
            }
          } catch (err) {
            console.warn('[TaskbarManager] getFileIcon fallback failed:', clean, err?.message || err);
          }
          return '';
        });
        this._fileIconQueue = queued.catch(() => '');
        resolvedUrl = await queued;
      }
      if (resolvedUrl && this._isValidIconDataUrl(resolvedUrl)) {
        this._clearIconFailure(cacheKey);
        setBoundedIconCache(cacheKey, resolvedUrl);
        this._appIconCache?.set(cacheKey, { iconData: resolvedUrl, rev: this._nextIconRev(), key: cacheKey, sizePx: sz });
      } else {
        this._recordIconFailure(cacheKey);
        resolvedUrl = '';
      }
      return resolvedUrl;
    })();

    if (!this._inFlightIconReads) this._inFlightIconReads = new Map();
    this._inFlightIconReads.set(cacheKey, work);
    try {
      return await work;
    } finally {
      this._inFlightIconReads.delete(cacheKey);
    }
  }

  _buildWindowIconIdentity(win, sizePx) {
    const sz = Math.max(48, Math.min(128, Math.round(Number(sizePx) || this._getTargetDockIconSize() || 96)));
    const aumid = String(win?.aumid || '').trim().toLowerCase();
    const relaunchIcon = String(win?.relaunchIcon || '').trim().toLowerCase();
    const p = String(win?.path || '').trim();
    const pLow = p.toLowerCase();
    const procLow = String(win?.proc || win?.processName || '').trim().toLowerCase();
    const stamp = (p && !pLow.includes('\\windowsapps\\')) ? this._getFileStampToken(p) : '0';
    if (relaunchIcon) return `rel|${aumid}|${relaunchIcon}|${sz}`;
    if (aumid) {
      const entry = this.getUwpEntry(aumid);
      const ver = String(entry?.version || '0');
      return `aumid|${aumid}|${ver}|${sz}`;
    }
    if (procLow === 'applicationframehost' || pLow.endsWith('\\applicationframehost.exe')) {
      return `frame|${String(win?.title || win?.hwnd || '').toLowerCase()}|${sz}`;
    }
    if (p) return `path|${pLow}|${stamp}|${sz}`;
    if (procLow) return `proc|${procLow}|${win?.hwnd || ''}|${sz}`;
    return `hwnd|${win?.hwnd || ''}|${sz}`;
  }

  async _resolveWindowIconAsync(win, sizePx) {
    if (!win) return '';
    const sz = Math.max(48, Math.min(128, Math.round(Number(sizePx) || this._getTargetDockIconSize() || 96)));
    const cacheKey = this._buildWindowIconIdentity(win, sz);
    const cachedApp = this._appIconCache?.get(cacheKey);
    if (cachedApp?.iconData && this._isValidIconDataUrl(cachedApp.iconData)) {
      return cachedApp.iconData;
    }
    const cachedWin = this._winIconCache?.get(cacheKey);
    if (cachedWin && this._isValidIconDataUrl(cachedWin)) {
      return cachedWin;
    }
    if (this._isIconFailureInCooldown(cacheKey)) {
      return '';
    }
    if (this._inFlightIconReads?.has(cacheKey)) {
      return await this._inFlightIconReads.get(cacheKey);
    }

    const work = (async () => {
      let resolvedUrl = '';
      const procLow = String(win.proc || win.processName || '').toLowerCase();
      const pathLow = String(win.path || '').toLowerCase();
      const isFrameOrBroker = procLow === 'applicationframehost' || procLow === 'runtimebroker' ||
        pathLow.endsWith('\\applicationframehost.exe') || pathLow.endsWith('\\runtimebroker.exe');

      // 1. PWA / custom relaunch icon resource
      if (win.relaunchIcon) {
        resolvedUrl = await this._resolveIconDataUrl(win.relaunchIcon, sz);
      }

      // 2. UWP / Packaged app shell or manifest asset (never ApplicationFrameHost.exe itself)
      if (!resolvedUrl && (win.aumid || pathLow.includes('\\windowsapps\\') || isFrameOrBroker)) {
        const uwpHint = isFrameOrBroker ? (win.aumid || win.title) : (win.aumid || win.path || win.proc);
        const uwpLogo = this.getUwpIconDataUrl(uwpHint) || (isFrameOrBroker ? this.getUwpIconDataUrl(win.title) : null);
        if (uwpLogo && this._isValidIconDataUrl(uwpLogo)) {
          resolvedUrl = uwpLogo;
        } else if (win.aumid) {
          resolvedUrl = await this._resolveIconDataUrl(`shell:AppsFolder\\${win.aumid}`, sz);
        } else if (uwpHint && this.getUwpEntry(uwpHint)?.aumid) {
          resolvedUrl = await this._resolveIconDataUrl(`shell:AppsFolder\\${this.getUwpEntry(uwpHint).aumid}`, sz);
        }
      }

      // 3. Direct HWND + executable Win32/Shell extraction (WM_GETICON, PrivateExtractIcons, IShellItemImageFactory)
      if (!resolvedUrl && this.mediaController && typeof this.mediaController.getWindowIconAsync === 'function') {
        try {
          const wRes = await this._withNativeIconSlot(() => this.mediaController.getWindowIconAsync(
            win.hwnd,
            { path: isFrameOrBroker ? '' : (win.path || ''), aumid: win.aumid || '', relaunchIcon: win.relaunchIcon || '' },
            sz
          ));
          if (wRes?.ok && wRes.iconData && this._isValidIconDataUrl(wRes.iconData)) {
            resolvedUrl = wRes.iconData;
          }
        } catch {}
      }

      // 4. Executable / resolved path / Start Apps catalog fallback
      if (!resolvedUrl && !isFrameOrBroker) {
        const targetPath = (win.path && fs.existsSync(win.path)) ? win.path : this.resolveAppPath(win.proc || win.processName);
        if (targetPath) {
          resolvedUrl = await this._resolveIconDataUrl(targetPath, sz);
        }
      }
      if (!resolvedUrl && Array.isArray(this._searchAppsCache) && this._searchAppsCache.length > 0) {
        const titleLow = String(win.title || '').trim().toLowerCase();
        const procBase = procLow.replace(/\.exe$/i, '');
        const matchItem = this._searchAppsCache.find(it => {
          const tl = String(it?.title || '').toLowerCase();
          const tgtLow = String(it?.target || '').toLowerCase();
          if (win.aumid && tgtLow === String(win.aumid).toLowerCase()) return true;
          if (!isFrameOrBroker && procBase && procBase.length >= 3 && (tgtLow.endsWith(`\\${procBase}.exe`) || tgtLow.endsWith(`\\${procBase}.lnk`))) return true;
          return Boolean(isFrameOrBroker && titleLow && tl === titleLow);
        });
        if (matchItem) {
          resolvedUrl = await this.resolveSearchIcon(matchItem);
        }
      }

      if (resolvedUrl && this._isValidIconDataUrl(resolvedUrl)) {
        this._clearIconFailure(cacheKey);
        this._winIconCache?.set(cacheKey, resolvedUrl);
        this._appIconCache?.set(cacheKey, { iconData: resolvedUrl, rev: this._nextIconRev(), key: cacheKey, sizePx: sz });
        return resolvedUrl;
      }
      this._recordIconFailure(cacheKey);
      return '';
    })();

    if (!this._inFlightIconReads) this._inFlightIconReads = new Map();
    this._inFlightIconReads.set(cacheKey, work);
    try {
      return await work;
    } finally {
      this._inFlightIconReads.delete(cacheKey);
    }
  }

  _primeSyncWindowIcon(win, sz = this._getTargetDockIconSize()) {
    if (!win) return false;
    win.proc = win.proc || win.processName || '';
    win.processName = win.processName || win.proc || '';
    const cacheKey = this._buildWindowIconIdentity(win, sz);
    win.iconKey = cacheKey;
    const rawIncoming = win.iconDataUrl || win.icon || '';
    if (rawIncoming && this._isValidIconDataUrl(rawIncoming)) {
      win.icon = rawIncoming;
      if (!win.iconRev) win.iconRev = this._nextIconRev();
      this._winIconCache?.set(cacheKey, rawIncoming);
      this._appIconCache?.set(cacheKey, { iconData: rawIncoming, rev: win.iconRev, key: cacheKey, sizePx: sz });
      return true;
    }
    const cachedApp = this._appIconCache?.get(cacheKey);
    if (cachedApp?.iconData && this._isValidIconDataUrl(cachedApp.iconData)) {
      win.icon = cachedApp.iconData;
      win.iconRev = cachedApp.rev || this._nextIconRev();
      return true;
    }
    const cachedWin = this._winIconCache?.get(cacheKey);
    if (cachedWin && this._isValidIconDataUrl(cachedWin)) {
      win.icon = cachedWin;
      win.iconRev = this._nextIconRev();
      return true;
    }
    const procLow = String(win.proc || '').toLowerCase();
    const pathLow = String(win.path || '').toLowerCase();
    const isFrameOrBroker = procLow === 'applicationframehost' || procLow === 'runtimebroker' ||
      pathLow.endsWith('\\applicationframehost.exe') || pathLow.endsWith('\\runtimebroker.exe');
    if ((win.aumid || pathLow.includes('\\windowsapps\\') || isFrameOrBroker) && !win.relaunchIcon) {
      const uwpHint = isFrameOrBroker ? (win.aumid || win.title) : (win.aumid || win.path || win.proc);
      const uwpIcon = this.getUwpIconDataUrl(uwpHint) || (isFrameOrBroker ? this.getUwpIconDataUrl(win.title) : null);
      if (uwpIcon && this._isValidIconDataUrl(uwpIcon)) {
        win.icon = uwpIcon;
        win.iconRev = this._nextIconRev();
        this._winIconCache?.set(cacheKey, uwpIcon);
        this._appIconCache?.set(cacheKey, { iconData: uwpIcon, rev: win.iconRev, key: cacheKey, sizePx: sz });
        return true;
      }
    }
    win.icon = '';
    return false;
  }

  async enrichWindowsWithIcons(windows) {
    if (!Array.isArray(windows) || windows.length === 0) return windows;
    const sz = this._getTargetDockIconSize();
    const resolvedByKey = new Map();
    const uniqueTargets = new Map();
    for (const win of windows) {
      if (!win) continue;
      if (this._primeSyncWindowIcon(win, sz)) {
        resolvedByKey.set(win.iconKey, win.icon);
        continue;
      }
      if (!uniqueTargets.has(win.iconKey)) {
        uniqueTargets.set(win.iconKey, win);
      }
    }
    if (uniqueTargets.size > 0) {
      await Promise.all(Array.from(uniqueTargets.entries()).map(async ([k, repWin]) => {
        const iconData = await this._resolveWindowIconAsync(repWin, sz);
        if (iconData && this._isValidIconDataUrl(iconData)) {
          resolvedByKey.set(k, iconData);
        }
      }));
    }
    for (const win of windows) {
      if (!win) continue;
      const got = resolvedByKey.get(win.iconKey);
      if (got && (!win.icon || this.isStubOrBlankIcon(win.icon))) {
        win.icon = got;
        win.iconRev = this._nextIconRev();
      }
    }
    return windows;
  }

  async enrichTrayApps(trayApps) {
    if (!Array.isArray(trayApps)) return trayApps;
    for (const appItem of trayApps) {
      const rawTarget = appItem.cleanPath || appItem.path || appItem.name || '';
      const baseTarget = rawTarget ? path.win32.basename(rawTarget) : '';
      let targetPath = (rawTarget && fs.existsSync(rawTarget)) ? rawTarget : this.resolveAppPath(rawTarget);
      if (!targetPath && baseTarget) {
        targetPath = this.resolveAppPath(baseTarget);
      }
      if (!targetPath && appItem.name) {
        targetPath = this.resolveAppPath(appItem.name);
      }

      const uwpEntry = this.getUwpEntry(targetPath || appItem.name || appItem.title);
      if (uwpEntry) {
        appItem.aumid = uwpEntry.aumid;
        if (uwpEntry.displayName && (!appItem.title || appItem.title.toLowerCase() === (appItem.name || '').toLowerCase())) {
          appItem.title = uwpEntry.displayName;
        }
      }

      const uwpIcon = this.getUwpIconDataUrl(targetPath || appItem.name || appItem.title);
      if (targetPath && fs.existsSync(targetPath)) {
        appItem.resolvedPath = targetPath;
      }

      if (appItem.iconSnapshot && typeof appItem.iconSnapshot === 'string' && appItem.iconSnapshot.startsWith('data:image')) {
        appItem.icon = appItem.iconSnapshot;
      } else if (uwpIcon) {
        appItem.icon = uwpIcon;
      } else if (targetPath && fs.existsSync(targetPath)) {
        appItem.icon = (await this._resolveIconDataUrl(targetPath, 64)) || null;
      }
    }
    return trayApps;
  }

  async enrichNotificationsWithIcons(list) {
    if (!Array.isArray(list) || list.length === 0) return list || [];
    const winIcons = new Map();
    for (const w of this.cachedWindows || []) {
      if (w.icon || w.iconDataUrl) {
        const ico = w.icon || w.iconDataUrl;
        if (ico.startsWith('data:image')) {
          if (w.aumid) winIcons.set(String(w.aumid).toLowerCase(), ico);
          if (w.proc) winIcons.set(String(w.proc).toLowerCase(), ico);
          if (w.title) winIcons.set(String(w.title).toLowerCase(), ico);
        }
      }
    }
    const trayIcons = new Map();
    for (const t of this.cachedTrayApps || []) {
      const ico = t?.icon || '';
      if (!ico || !ico.startsWith('data:image')) continue;
      if (t.aumid) trayIcons.set(String(t.aumid).toLowerCase(), ico);
      if (t.name) trayIcons.set(String(t.name).toLowerCase(), ico);
      if (t.title) trayIcons.set(String(t.title).toLowerCase(), ico);
    }
    await Promise.all(list.map(async (n) => {
      if (!n || (n.iconData && String(n.iconData).startsWith('data:image'))) return;
      const keys = [n.aumid, n.appId, n.app].map(v => String(v || '').trim()).filter(Boolean);
      let resolvedIcon = '';
      for (const k of keys) {
        const lk = k.toLowerCase();
        resolvedIcon = winIcons.get(lk) || trayIcons.get(lk) || this.getUwpIconDataUrl(k) || '';
        if (resolvedIcon) break;
        for (const [wk, ico] of winIcons.entries()) {
          if (wk.includes(lk) || lk.includes(wk)) {
            resolvedIcon = ico;
            break;
          }
        }
        if (resolvedIcon) break;
      }
      if (!resolvedIcon && n.app) {
        const resolvedPath = this.resolveAppPath(n.app);
        if (resolvedPath) {
          resolvedIcon = (await this._resolveIconDataUrl(resolvedPath, 48)) || '';
        }
      }
      if (resolvedIcon && resolvedIcon.startsWith('data:image')) {
        n.iconData = resolvedIcon;
      }
    }));
    return list;
  }

  async enrichPinnedApps(pinnedApps, forceReextract = false) {
    if (!Array.isArray(pinnedApps)) return pinnedApps;
    const sz = this._getTargetDockIconSize();
    await Promise.all(pinnedApps.map(async (appItem) => {
      if (!appItem || typeof appItem !== 'object') return;
      const target = String(appItem.action || appItem.id || '').trim();
      if (target.toLowerCase() === 'c:\\windows\\system32\\calc.exe') {
        appItem.action = 'calculator:';
      }

      // Attach resolved shortcut target / AUMID so pinned .lnk/.url shortcuts match running windows
      const actNow = String(appItem.action || target || '').trim();
      if (actNow && /\.(lnk|url)$/i.test(actNow)) {
        const scInfo = this._readShortcutInfo(actNow);
        if (scInfo?.target) appItem.resolvedTarget = scInfo.target;
        if (scInfo?.aumid && !appItem.aumid) appItem.aumid = scInfo.aumid;
      }

      // Preserve explicitly uploaded user custom icons
      if (appItem.iconSource === 'custom' && appItem.iconData && this._isValidIconDataUrl(appItem.iconData)) {
        return;
      }

      const hasValidExisting = Boolean(appItem.iconData && this._isValidIconDataUrl(appItem.iconData));
      const canRefreshExisting = forceReextract || appItem.iconSource === 'native' || !hasValidExisting;
      if (!canRefreshExisting) {
        return;
      }

      const uwpHint = appItem.aumid || appItem.action || appItem.id || appItem.title;
      const uwpEntry = this.getUwpEntry(uwpHint);
      if (uwpEntry?.aumid && !appItem.aumid) {
        appItem.aumid = uwpEntry.aumid;
      }

      let realIcon = this.getUwpIconDataUrl(uwpHint);
      if (!realIcon && uwpEntry?.aumid) {
        realIcon = await this._resolveIconDataUrl(`shell:AppsFolder\\${uwpEntry.aumid}`, sz);
      }
      if (!realIcon) {
        const resolvedPath = this.resolveAppPath(appItem.resolvedTarget || appItem.action || target);
        const iconPath = resolvedPath || (path.isAbsolute(actNow) && fs.existsSync(actNow) ? actNow : null);
        if (iconPath && iconPath.toLowerCase() !== 'c:\\windows\\system32\\calc.exe') {
          realIcon = await this._resolveIconDataUrl(iconPath, sz);
          if (resolvedPath && (!appItem.action || appItem.action.startsWith('http') || (!appItem.action.includes(':\\') && !/\.(lnk|url)$/i.test(appItem.action)))) {
            appItem.action = resolvedPath;
          }
        }
      }
      if (!realIcon && (appItem.action || target)) {
        const fallbackTarget = uwpEntry?.aumid ? `shell:AppsFolder\\${uwpEntry.aumid}` : (appItem.action || target);
        if (!/^calc(\.exe)?$/i.test(fallbackTarget) && !/^calculator:$/i.test(fallbackTarget)) {
          realIcon = await this._resolveIconDataUrl(fallbackTarget, sz);
        }
      }
      if (realIcon && this._isValidIconDataUrl(realIcon)) {
        appItem.iconData = realIcon;
        appItem.iconSource = 'native';
      } else if (!hasValidExisting) {
        appItem.iconData = null;
      }
    }));
    return pinnedApps;
  }

  _needsPinEnrichment(app) {
    if (!app || typeof app !== 'object') return false;
    if (app.iconSource === 'custom' && app.iconData && this._isValidIconDataUrl(app.iconData)) return false;
    return !app.iconData || !this._isValidIconDataUrl(app.iconData);
  }

  init() {
    this.registerProcessSafetyHooks();
    this.registerIpc();
    this.listenToSubsystems();
    this.checkAndRecoverNativeTaskbar();
    this.bindDisplayEvents();
    this.initUwpCatalog();

    const tbCfg = this.settings.customTaskbar;
    if (tbCfg && tbCfg.enabled) {
      this.show();
    }
  }

  bindDisplayEvents() {
    if (this.displayEventsBound) return;
    this.displayEventsBound = true;

    const getDisplayTopoKey = (d) => {
      if (!d?.bounds) return '';
      return `${d.id}:${d.bounds.x},${d.bounds.y},${d.bounds.width},${d.bounds.height}@${d.scaleFactor || 1}/${d.rotation || 0}`;
    };
    this._getDisplayTopoKey = getDisplayTopoKey;
    const getTopologySig = () => {
      const pId = screen.getPrimaryDisplay()?.id ?? '';
      return `${pId}|` + screen.getAllDisplays().map(getDisplayTopoKey).sort().join(';');
    };
    this._lastDisplayTopologySig = getTopologySig();

    let pendingRecreate = false, pendingTopology = false, pendingWorkArea = false;
    const scheduleDisplaySync = (rebuild = false, topology = false, workArea = false) => {
      // A trailing AppBar workArea event must not cancel a monitor rebuild.
      pendingRecreate ||= rebuild;
      pendingTopology ||= topology;
      pendingWorkArea ||= workArea;
      if (this._displaySyncTimer) clearTimeout(this._displaySyncTimer);
      this._displaySyncTimer = setTimeout(() => {
        this._displaySyncTimer = null;
        const recreate = pendingRecreate, forceTopology = pendingTopology, workAreaOnly = pendingWorkArea;
        pendingRecreate = pendingTopology = pendingWorkArea = false;
        const nextTopo = getTopologySig();
        const topoChanged = forceTopology || nextTopo !== this._lastDisplayTopologySig;
        this._lastDisplayTopologySig = nextTopo;
        if (!this.settings?.customTaskbar?.enabled) return;

        if (!topoChanged && !recreate) {
          if (workAreaOnly && (!this._lastWorkAreaMutationAt || (Date.now() - this._lastWorkAreaMutationAt) > 150)) {
            this.updateBounds();
            this.broadcastDisplayInfo();
          }
          return;
        }

        const topoGen = ++this.topologyGen;
        ++this.workAreaGen;
        ++this.nativeVisibilityGen;
        this.workAreaBaseline = null;
        this._fallbackBlockedTopoGen = -1;
        this._nativeShownRepairAttempts = 0;
        this._nativeShownRepairWindowStart = 0;
        this._lastWorkAreaMutationAt = Date.now();
        for (const id of new Set([...this.openPopupDisplays, ...this.macDockOpenPopupDisplays])) {
          this.closePopup(id, { silentConceal: true, force: true });
        }
        this.workAreaStatusByDisplay.clear();
        if (this._topologyPhysicalBoundsCache) {
          const liveTopoKeys = new Set(screen.getAllDisplays().map(d => this._getDisplayTopoKey?.(d)).filter(Boolean));
          for (const k of this._topologyPhysicalBoundsCache.keys()) {
            if (!liveTopoKeys.has(k)) this._topologyPhysicalBoundsCache.delete(k);
          }
        }
        if (recreate || topoChanged) {
          this.createWindows();
        }
        const finishSync = () => {
          if (topoGen !== this.topologyGen || !this.settings?.customTaskbar?.enabled) return;
          this.updateBounds();
          this.broadcastDisplayInfo();
          this._lastAppliedWorkAreaKey = null;
          const tbCfg = this.settings?.customTaskbar || {};
          if (tbCfg.enabled) {
            this.scheduleNativeTaskbarApply(tbCfg.nativeTaskbar || 'hide', tbCfg.allDisplays !== false);
          }
        };
        if (typeof this.mediaController?.requestWorkAreaBaselineAsync === 'function') {
          this.mediaController.requestWorkAreaBaselineAsync().then((res) => {
            if (topoGen !== this.topologyGen) return;
            if (res && (res.monitors || res.data?.monitors)) {
              this.workAreaBaseline = res.data || res;
            }
            finishSync();
          }).catch(finishSync);
        } else {
          if (typeof this.mediaController?.requestWorkAreaBaseline === 'function') {
            try { this.mediaController.requestWorkAreaBaseline(); } catch { }
          }
          finishSync();
        }
      }, 360);
    };

    screen.on('display-added', () => {
      console.log('[TaskbarManager] Display added, reconfiguring taskbars');
      this.pruneCaches('topology-change');
      scheduleDisplaySync(true, true);
    });

    screen.on('display-removed', (_e, oldDisplay) => {
      console.log('[TaskbarManager] Display removed:', oldDisplay?.id);
      ++this.topologyGen;
      if (oldDisplay) {
        if (this._topologyPhysicalBoundsCache) {
          const prefix = `${oldDisplay.id}:`;
          for (const k of this._topologyPhysicalBoundsCache.keys()) {
            if (String(k).startsWith(prefix)) this._topologyPhysicalBoundsCache.delete(k);
          }
        }
        for (const slot of this._getPopupSlotsForDisplay(oldDisplay.id)) {
          this._deletePopupSlot(slot);
        }
        const win = this.windows.get(oldDisplay.id);
        if (win && !win.isDestroyed()) win.destroy();
        this.windows.delete(oldDisplay.id);
        const dockWin = this.macDockWindows.get(oldDisplay.id);
        if (dockWin && !dockWin.isDestroyed()) dockWin.destroy();
        this.macDockWindows.delete(oldDisplay.id);
        this.clearDisplayState(oldDisplay.id);
      }
      this.pruneCaches('topology-change');
      scheduleDisplaySync(true, true);
    });

    screen.on('display-metrics-changed', (_e, _d, changedMetrics = []) => {
      const relevant = !Array.isArray(changedMetrics) || changedMetrics.some(m => m === 'bounds' || m === 'scaleFactor' || m === 'rotation');
      const waOnly = !relevant && Array.isArray(changedMetrics) && changedMetrics.includes('workArea');
      if (relevant) this.pruneCaches('topology-change');
      scheduleDisplaySync(relevant, relevant, waOnly);
    });
  }

  _computeMainWindowsSig(list) {
    return (Array.isArray(list) ? list : [])
      .map(w => `${w.hwnd}:${w.hMonitor || ''}:${w.screen || w.lastScreen || ''}:${w.isMin ? 1 : 0}:${w.isMax ? 1 : 0}:${w.isActive ? 1 : 0}:${w.isHung ? 1 : 0}:${w.onCurrentDesktop === false ? 0 : 1}:${w.aumid || ''}:${w.relaunchCmd || ''}:${w.title || ''}:${w.iconRev || 0}`)
      .join('|');
  }

  pruneCaches(reason = 'manual') {
    const hardReset = reason === 'hide' || reason === 'suspend' || reason === 'destroy';
    if (hardReset || reason === 'topology-change' || reason === 'explorer-restart') {
      this.thumbCache.clear();
      this.lastValidThumbCache.clear();
      this._desktopCapturerInFlight = null;
    } else {
      this.thumbCache.prune();
      this.lastValidThumbCache.prune();
    }
    this.uwpIconCache?.prune?.();
    this._searchIconCache?.prune?.();
    this._winIconCache?.prune?.();
    this._appIconCache?.prune?.();
    if (hardReset || reason === 'explorer-restart') {
      this.windowLastScreenMap.clear();
      this.uwpIconCache?.clear?.();
      this._searchIconCache?.clear?.();
      this._winIconCache?.clear?.();
      this._iconFailBackoff?.clear?.();
      if (reason === 'destroy' || reason === 'explorer-restart') {
        this._appIconCache?.clear?.();
        this._fileStampCache?.clear?.();
        this._shortcutCache?.clear?.();
        this._iconValidationCache?.clear?.();
        this._resolvedPathCache?.clear?.();
      }
      iconCache.clear();
    } else if (Array.isArray(this.cachedWindows)) {
      const liveSet = new Set(this.cachedWindows.map(w => String(w.hwnd || '')).filter(Boolean));
      for (const k of Array.from(this.thumbCache.keys())) {
        if (!liveSet.has(k)) this.thumbCache.delete(k);
      }
      for (const k of Array.from(this.lastValidThumbCache.keys())) {
        if (!liveSet.has(k)) this.lastValidThumbCache.delete(k);
      }
      for (const k of Array.from(this.windowLastScreenMap.keys())) {
        if (!liveSet.has(k)) this.windowLastScreenMap.delete(k);
      }
    }
    for (const win of this.windows.values()) {
      if (win && !win.isDestroyed() && win.webContents && !win.webContents.isDestroyed()) {
        try { win.webContents.send('taskbar:trim-caches', reason); } catch { }
      }
    }
    for (const dockWin of this.macDockWindows.values()) {
      if (dockWin && !dockWin.isDestroyed() && dockWin.webContents && !dockWin.webContents.isDestroyed()) {
        try { dockWin.webContents.send('taskbar:trim-caches', reason); } catch { }
      }
    }
    for (const slot of this.popupSlots.values()) {
      const pWin = slot?.window;
      if (pWin && !pWin.isDestroyed() && pWin.webContents && !pWin.webContents.isDestroyed()) {
        try { pWin.webContents.send('taskbar:trim-caches', reason); } catch { }
      }
    }
    try {
      this.mediaController?.pruneResources?.();
    } catch { }
  }

  getEffectivePosition(tbCfg = {}) {
    if (this.windowController && typeof this.windowController.getEffectivePosition === 'function') {
      return this.windowController.getEffectivePosition(tbCfg);
    }
    if (String(tbCfg?.style || tbCfg?.look || '').toLowerCase() === 'macos-tahoe-dock') {
      return tbCfg?.macDockPosition === 'top' ? 'top' : 'bottom';
    }
    return tbCfg?.position === 'top' ? 'top' : 'bottom';
  }

  getWorkAreaReserveHeight(tbCfg = {}, opts = {}) {
    if (this.windowController && typeof this.windowController.getWorkAreaReserveHeight === 'function') {
      return this.windowController.getWorkAreaReserveHeight(tbCfg, opts);
    }
    return this.getBarHeight(tbCfg, opts);
  }

  getBarHeight(tbCfg = {}, opts = {}) {
    if (this.windowController && typeof this.windowController.getBarHeight === 'function') {
      return this.windowController.getBarHeight(tbCfg, opts);
    }
    const baseH = Math.max(36, Math.min(72, Math.round(Number(tbCfg?.barHeight ?? tbCfg?.height) || 48)));
    const style = String(tbCfg?.style || tbCfg?.look || 'dock').toLowerCase();
    const isFull = (style === 'edge-to-edge' || style === 'full') && !opts?.nativeFallbackOverlay;
    return baseH + (isFull ? 8 : 16);
  }

  isMacTahoeDesktop(tbCfg = this.settings?.customTaskbar || {}) {
    return String(tbCfg?.style || tbCfg?.look || '').toLowerCase() === 'macos-tahoe-dock';
  }

  getBarZOrderLevel(tbCfg = this.settings?.customTaskbar || {}) {
    return this.isMacTahoeDesktop(tbCfg) ? 'screen-saver' : 'status';
  }

  isMacTopWorkAreaVerified(displayId, display, tbCfg = this.settings?.customTaskbar || {}) {
    if (!this.isMacTahoeDesktop(tbCfg) || !display?.bounds || !display?.workArea) return false;
    const status = this.workAreaStatusByDisplay.get(displayId);
    if (status?.mode === 'reserved' && status?.reservedConfirmed === true) {
      return true;
    }
    const bm = this._findBaselineMonitor(display, null);
    const sf = Number(display.scaleFactor || 1);
    const reserveHeight = Math.max(20, Math.round(this.getWorkAreaReserveHeight(tbCfg)) - 4);
    if (bm && Array.isArray(bm.mon) && bm.mon.length === 4 && Array.isArray(bm.work) && bm.work.length === 4) {
      const physTopInset = Math.round((Number(bm.work[1]) - Number(bm.mon[1])) / sf);
      if (physTopInset >= Math.max(18, reserveHeight - 2) && Number(bm.work[3]) <= Number(bm.mon[3]) + 4) {
        return true;
      }
    }
    const topInset = Math.round(Number(display.workArea.y) - Number(display.bounds.y));
    const workBottom = Math.round(display.workArea.y + display.workArea.height);
    const monitorBottom = Math.round(display.bounds.y + display.bounds.height);
    return topInset >= Math.max(18, reserveHeight - 2) && workBottom <= monitorBottom + 2;
  }

  hasMacTopCaptionOverlap(displayId, display, tbCfg = this.settings?.customTaskbar || {}) {
    if (!this.isMacTahoeDesktop(tbCfg) || !display?.bounds) return false;
    if (this._startupRecoveryInProgress || this._nativeTransitionInFlight) return false;
    if (this.interactiveMoveActive && (Date.now() - (this.interactiveMoveAt || 0) < 16000)) return false;
    // Do not suppress upper bar based on transient window geometry unless top AppBar reservation
    // is genuinely absent and a maximized external window covers the top strip.
    if (this.isMacTopWorkAreaVerified(displayId, display, tbCfg)) return false;
    let foundOverlap = false;
    for (const candidate of this.cachedWindows || []) {
      if (!candidate?.isActive || !candidate?.isMax || candidate?.isMin || candidate?.onCurrentDesktop === false) continue;
      if (Number(candidate.pid) === process.pid) continue;
      const clsLow = String(candidate.className || '').toLowerCase();
      if (clsLow === 'applicationframewindow' || clsLow === 'progman' || clsLow === 'workerw' ||
          clsLow === 'shell_traywnd' || clsLow === 'shell_secondarytraywnd') continue;
      if (/^MeNotch/i.test(String(candidate.title || ''))) continue;
      const bounds = candidate.bounds;
      const left = Number(bounds?.left);
      const top = Number(bounds?.top);
      const right = Number(bounds?.right);
      const bottom = Number(bounds?.bottom);
      if (![left, top, right, bottom].every(Number.isFinite) || right <= left || bottom <= top) continue;

      const monitor = String(candidate.screen || '').split(',').map(Number);
      if (monitor.length !== 4 || !monitor.every(Number.isFinite)) continue;
      const [, monitorTop, monitorWidth, monitorHeight] = monitor;
      if (monitorWidth <= 0 || monitorHeight <= 0 ||
          TaskbarManager.fullscreenOwner(candidate.screen)?.id !== displayId) continue;
      const monitorBottom = monitorTop + monitorHeight;
      if (top >= monitorBottom || bottom <= monitorTop) continue;

      const barPx = Math.ceil(this.getBarHeight(tbCfg) * (display.scaleFactor || 1));
      if (top <= monitorTop + 4 && bottom > monitorTop + barPx) {
        foundOverlap = true;
        break;
      }
    }
    this._macTopOverlapStreak ||= new Map();
    if (!foundOverlap) {
      this._macTopOverlapStreak.delete(displayId);
      return false;
    }
    const nextStreak = (this._macTopOverlapStreak.get(displayId) || 0) + 1;
    this._macTopOverlapStreak.set(displayId, nextStreak);
    return nextStreak >= 3;
  }

  scheduleMacTopSurfaceSafetyVerification(activeDisplays, tbCfg = this.settings?.customTaskbar || {}, reason = '') {
    if (this._macTopSafetyVerifyTimer) {
      clearTimeout(this._macTopSafetyVerifyTimer);
      this._macTopSafetyVerifyTimer = null;
    }
    if (!this.isMacTahoeDesktop(tbCfg)) return;
    const wantedIds = new Set((activeDisplays || []).map(d => d.id));
    const topoAtSchedule = this.topologyGen;
    const verify = () => {
      this._macTopSafetyVerifyTimer = null;
      if (topoAtSchedule !== this.topologyGen || !this.isMacTahoeDesktop()) return;
      if (this.interactiveMoveActive && (Date.now() - (this.interactiveMoveAt || 0) < 16000)) {
        this._workAreaReconcileAfterDrag = true;
        return;
      }
      const pIdBefore = screen.getPrimaryDisplay()?.id;
      const prevSuppressed = pIdBefore !== undefined ? this.suppressedMacTopDisplays.has(pIdBefore) : false;
      const currentDisplays = screen.getAllDisplays().filter(d => wantedIds.has(d.id));
      this.updateBounds();
      this.syncMacTopSurfaceSafety(currentDisplays, this.settings.customTaskbar || {}, `${reason || 'reservation'}:live-workarea`);
      const pNow = screen.getPrimaryDisplay()?.id;
      const nowSuppressed = pNow !== undefined ? this.suppressedMacTopDisplays.has(pNow) : prevSuppressed;
      if (nowSuppressed !== prevSuppressed || reason === 'reservation-unconfirmed') {
        this.broadcastDisplayInfo();
      }
      const nextIdx = scheduleDelays.findIndex(d => d > elapsedTarget);
      if (nextIdx !== -1) {
        const nextDelay = Math.max(80, scheduleDelays[nextIdx] - elapsedTarget);
        elapsedTarget = scheduleDelays[nextIdx];
        this._macTopSafetyVerifyTimer = setTimeout(verify, nextDelay);
      }
    };
    this._macTopOverlapStreak?.clear();
    const remainingSettleMs = Math.max(0, 2500 - (Date.now() - (this._lastWorkAreaMutationAt || 0)));
    const postSettleFirst = Math.max(260, remainingSettleMs + 140);
    const scheduleDelays = Array.from(new Set([
      180,
      postSettleFirst,
      postSettleFirst + 450
    ])).sort((a, b) => a - b);
    let elapsedTarget = scheduleDelays[0];
    this._macTopSafetyVerifyTimer = setTimeout(verify, elapsedTarget);
  }

  // Never permit raw Win32 SetWindowPos resizing on Chromium/Electron HWNDs:
  // SetWindowPos bypassing Electron causes Chromium to shrink innerHeight to 9-18px
  // on mixed-DPI displays. Keep Electron's TaskbarWindowController as sole bounds authority.
  alignMacMenu(displayId, win) {
    if (!this.isMacTahoeDesktop() || !win || win.isDestroyed()) return;
    const status = this.workAreaStatusByDisplay.get(displayId);
    const rect = status?.requestedWork;
    if (!status?.reservedConfirmed || !Array.isArray(rect) || rect.length !== 4 || !rect.every(Number.isFinite)) return;
    const display = screen.getAllDisplays().find(d => d.id === displayId);
    if (!display) return;
    const tbCfg = this.settings?.customTaskbar || {};
    const syncedBounds = this.windowController.computeBarBoundsFromPhysicalRect(display, rect, tbCfg, {
      ...this.getBarBoundsOpts(display, tbCfg),
      screenToDipRect: typeof screen.screenToDipRect === 'function' ? (r) => screen.screenToDipRect(win, r) : null
    });
    if (syncedBounds) {
      this.windowController.commitBounds(displayId, win, syncedBounds, display, 'alignMacMenu:dip', 'TaskbarManager');
    }
  }

  setMacTopSurfaceSafety(displayId, suppress, reason = '') {
    const win = this.windows.get(displayId);
    const wasSuppressed = this.suppressedMacTopDisplays.has(displayId);
    const nextSuppressed = Boolean(suppress);
    const publishVisibility = (visible) => {
      if (!win || win.isDestroyed() || !win.webContents || win.webContents.isDestroyed()) return;
      try { win.webContents.setBackgroundThrottling(!visible); } catch { }
      try { win.webContents.send('taskbar:visibility-state', { visible }); } catch { }
      try { win.webContents.send('taskbar:set-revealed', visible); } catch { }
    };
    if (wasSuppressed === nextSuppressed) {
      // A window can be constructed after its display status is already known.
      // Heal that creation race without allowing normal (non-Mac) auto-hide
      // taskbars to be force-shown.
      if (nextSuppressed && win && !win.isDestroyed() && win.isVisible()) {
        this.setWinIgnoreMouse(win, displayId, true, 'bar');
        publishVisibility(false);
        this.windowController.commitVisibility(displayId, win, false, `mac-top-safety:${reason || 'unreserved'}`);
      } else if (!nextSuppressed && this.isMacTahoeDesktop() && win && !win.isDestroyed() && !this.lastFullscreenByDisplay.get(displayId)) {
        if (!win.isVisible()) {
          publishVisibility(true);
          this.windowController.commitVisibility(displayId, win, true, `mac-top-safety:${reason || 'restored'}`);
          this.alignMacMenu(displayId, win);
          this.windowController.commitZOrder(displayId, win, true, this.getBarZOrderLevel(), 'mac-top-safety:restored');
        }
        this.setWinIgnoreMouse(win, displayId, false, 'bar');
      }
      return;
    }
    if (nextSuppressed) this.suppressedMacTopDisplays.add(displayId);
    else this.suppressedMacTopDisplays.delete(displayId);
    if (!win || win.isDestroyed()) return;
    if (nextSuppressed) {
      this.setWinIgnoreMouse(win, displayId, true, 'bar');
      publishVisibility(false);
      this.windowController.commitVisibility(displayId, win, false, `mac-top-safety:${reason || 'unreserved'}`);
    } else if (!this.lastFullscreenByDisplay.get(displayId)) {
      publishVisibility(true);
      this.windowController.commitVisibility(displayId, win, true, `mac-top-safety:${reason || 'restored'}`);
      this.alignMacMenu(displayId, win);
      this.windowController.commitZOrder(displayId, win, true, this.getBarZOrderLevel(), 'mac-top-safety:restored');
      this.setWinIgnoreMouse(win, displayId, false, 'bar');
    }
  }

  getMacDockVisibilityMode(tbCfg = this.settings?.customTaskbar || {}) {
    const mode = String(tbCfg?.macDockVisibilityMode || '').toLowerCase();
    if (mode === 'always' || mode === 'smart' || mode === 'auto-hide') return mode;
    return 'always';
  }

  getSurfaceForWindow(win) {
    if (!win) return null;
    for (const [displayId, w] of this.windows.entries()) {
      if (w === win) return { displayId, role: 'bar' };
    }
    for (const [displayId, dockWin] of this.macDockWindows.entries()) {
      if (dockWin === win) return { displayId, role: 'mac-dock' };
    }
    const slot = this._resolvePopupSlotForWindow(win);
    if (slot) return { displayId: slot.displayId, role: 'popup', popupSurface: slot.surface, slotKey: slot.key };
    return null;
  }

  hasAnyOpenPopup(displayId) {
    return this.openPopupDisplays.has(displayId) || this.macDockOpenPopupDisplays.has(displayId);
  }

  hasSurfacePopup(displayId, role = 'bar') {
    return role === 'mac-dock'
      ? this.macDockOpenPopupDisplays.has(displayId)
      : this.openPopupDisplays.has(displayId);
  }

  hasSurfacePreview(displayId, role = 'bar') {
    if (!this.hoverPreviewDisplays.has(displayId)) return false;
    const ownerRole = this.hoverPreviewSurfaceByDisplay.get(displayId) || 'bar';
    return ownerRole === role;
  }

  syncMacTopSurfaceSafety(activeDisplays, tbCfg = this.settings?.customTaskbar || {}, reason = '') {
    if (!this.settings?.customTaskbar?.enabled) return;
    const macDesktop = this.isMacTahoeDesktop(tbCfg);
    if (macDesktop && this.interactiveMoveActive && (Date.now() - (this.interactiveMoveAt || 0) < 16000)) {
      return;
    }
    const reservationSettling = Boolean(this._workAreaInFlight) ||
      Boolean(this._nativeTransitionInFlight) ||
      (Date.now() - (this._lastWorkAreaMutationAt || 0) < 2500);
    const activeIds = new Set((activeDisplays || []).map(d => d.id));
    for (const displayId of this.windows.keys()) {
      if (!macDesktop || !activeIds.has(displayId)) {
        this._macTopOverlapStreak?.delete(displayId);
        this.setMacTopSurfaceSafety(displayId, false, reason || 'non-mac');
        continue;
      }
      if (!this.readyDisplays.has(displayId)) {
        continue;
      }
      if (this.hoveredDisplays.has(displayId) || this.hasSurfacePopup(displayId, 'bar') || this.hasSurfacePreview(displayId, 'bar')) {
        this._macTopOverlapStreak?.delete(displayId);
        this.setMacTopSurfaceSafety(displayId, false, reason || 'interaction-active');
        continue;
      }
      if (reservationSettling) {
        this._macTopOverlapStreak?.delete(displayId);
        continue;
      }
      const display = (activeDisplays || []).find(d => d.id === displayId) || screen.getAllDisplays().find(d => d.id === displayId);
      const workAreaVerified = this.isMacTopWorkAreaVerified(displayId, display, tbCfg);
      const captionOverlap = !workAreaVerified && this.hasMacTopCaptionOverlap(displayId, display, tbCfg);
      const shouldSuppress = !this.lastFullscreenByDisplay.get(displayId) && captionOverlap;
      this.setMacTopSurfaceSafety(displayId, shouldSuppress,
        captionOverlap ? 'active-maximized-window-overlaps-top-edge' : (reason || 'reservation'));
    }
  }

  _clearTimersForKey(timerMap, displayId, keyPrefix = null) {
    if (!timerMap) return;
    for (const [key, timer] of timerMap.entries()) {
      const match = keyPrefix ? String(key).startsWith(keyPrefix) : (key === displayId || String(key).startsWith(`${displayId}:`));
      if (match) {
        if (timer) clearTimeout(timer);
        timerMap.delete(key);
      }
    }
  }

  clearBarSurfaceState(displayId) {
    const hideTimer = this.hideTimers.get(displayId);
    if (hideTimer) clearTimeout(hideTimer);
    this.hideTimers.delete(displayId);
    for (const timerMap of [this._exitIgnoreTimers, this._enterIgnoreTimers, this._dockGlassTimers]) {
      this._clearTimersForKey(timerMap, displayId, `${displayId}:bar`);
    }
    this._clearTimersForKey(this._dockGlassTimers, displayId);
    this.revealedDisplays.delete(displayId);
    this.hoveredDisplays.delete(displayId);
    this.dockRects.delete(displayId);
    this.suppressedMacTopDisplays.delete(displayId);
    this._macTopOverlapStreak?.delete(displayId);
    this.ignoreMouseState.delete(displayId);
    this.ignoreMouseState.delete(`${displayId}:bar`);
    this.displayStates.delete(displayId);
    this.lastGlassSigByDisplay.delete(displayId);
    this.loadedDisplays.delete(displayId);
    this.readyDisplays.delete(displayId);
    this.workAreaStatusByDisplay.delete(displayId);
    const st = this.displayMap.get(displayId);
    if (st) {
      st.barWindow = null;
      st.barBounds = null;
      st.reservationMode = 'overlay';
      st.reservedWorkArea = null;
      st.appBarHwnd = null;
    }
    if (this.hasSurfacePopup(displayId, 'bar') || this.hasSurfacePreview(displayId, 'bar') || this._hasPopupWindow(displayId, 'bar')) {
      this.closePopup(displayId, { silentConceal: true, callerSurface: 'bar', force: true });
    }
    this._deletePopupSlot(this._getPopupSlot(displayId, 'bar'));
    this.openPopupDisplays.delete(displayId);
    if (this.hoverPreviewSurfaceByDisplay.get(displayId) === 'bar') {
      this.hoverPreviewDisplays.delete(displayId);
      this.hoverPreviewSurfaceByDisplay.delete(displayId);
      this.hoverPreviewBounds.delete(displayId);
    }
    this.windowController.resetSurface(displayId, 'bar');
  }

  clearMacDockSurfaceState(displayId) {
    const macDockHideTimer = this.macDockHideTimers.get(displayId);
    if (macDockHideTimer) clearTimeout(macDockHideTimer);
    this.macDockHideTimers.delete(displayId);
    for (const timerMap of [this._exitIgnoreTimers, this._enterIgnoreTimers]) {
      this._clearTimersForKey(timerMap, displayId, `${displayId}:mac-dock`);
    }
    this.macDockRevealedDisplays.delete(displayId);
    this.macDockHoveredDisplays.delete(displayId);
    this.macDockDisplayStates.delete(displayId);
    this.macDockRects.delete(displayId);
    this.macDockCovered.delete(displayId);
    this.macDockPeek.delete(displayId);
    this.macDockLastCapsuleWidth.delete(displayId);
    this.macDockReservedDisplays.delete(displayId);
    this.macDockReservedStatusByDisplay?.delete?.(displayId);
    if (this.macActivityTriggerRectDip?.displayId === displayId) {
      this.macActivityTriggerRectDip = null;
    }
    this.ignoreMouseState.delete(`${displayId}:mac-dock`);
    const st = this.displayMap.get(displayId);
    if (st) {
      st.macDockWindow = null;
    }
    if (this.hasSurfacePopup(displayId, 'mac-dock') || this.hasSurfacePreview(displayId, 'mac-dock') || this._hasPopupWindow(displayId, 'mac-dock')) {
      this.closePopup(displayId, { silentConceal: true, callerSurface: 'mac-dock', force: true });
    }
    this._deletePopupSlot(this._getPopupSlot(displayId, 'mac-dock'));
    this.macDockOpenPopupDisplays.delete(displayId);
    if (this.hoverPreviewSurfaceByDisplay.get(displayId) === 'mac-dock') {
      this.hoverPreviewDisplays.delete(displayId);
      this.hoverPreviewSurfaceByDisplay.delete(displayId);
      this.hoverPreviewBounds.delete(displayId);
    }
    this.windowController.resetSurface(displayId, 'mac-dock');
  }

  clearDisplayState(displayId) {
    if (this.displayMap.has(displayId)) {
      this._setDisplayLifecycle(displayId, 'disposing', 'clearDisplayState');
    }
    this.clearBarSurfaceState(displayId);
    this.clearMacDockSurfaceState(displayId);
    this._clearTimersForKey(this._popupIdleTimers, displayId);
    this.hoverPreviewDisplays.delete(displayId);
    this.hoverPreviewSurfaceByDisplay.delete(displayId);
    this.hoverPreviewBounds.delete(displayId);
    this.ignoreMouseState.delete(`${displayId}:popup`);
    this.ignoreMouseState.delete(`${displayId}:popup:bar`);
    this.ignoreMouseState.delete(`${displayId}:popup:mac-dock`);
    this.lastFullscreenByDisplay.delete(displayId);
    this.fullscreenWorkAreaReleasedDisplays.delete(displayId);
    this.lastFullscreenIsD3DByDisplay.delete(displayId);
    this.popupReadyDisplays.delete(displayId);
    this.popupReadyDisplays.delete(`${displayId}:bar`);
    this.popupReadyDisplays.delete(`${displayId}:mac-dock`);
    for (const slot of this._getPopupSlotsForDisplay(displayId)) {
      this._deletePopupSlot(slot);
    }
    const macDockWin = this.macDockWindows.get(displayId);
    if (macDockWin && !macDockWin.isDestroyed()) {
      try { macDockWin.destroy(); } catch { }
    }
    this.macDockWindows.delete(displayId);
    this.displayMap.delete(displayId);
    if (this.dwmPreviewOwnerDisplayId === displayId || String(this.dwmPreviewOwnerKey || '').startsWith(`${displayId}:`)) {
      this.dwmPreviewOwnerDisplayId = null;
      this.dwmPreviewOwnerKey = null;
      try {
        this.mediaController?.clearDwmPreviews?.();
      } catch (err) {
        console.warn('[TaskbarManager] clearDwmPreviews warning:', err?.message || err);
      }
    }
    this.windowController.resetDisplay(displayId);
  }

  buildRendererTaskbarSettings() {
    const tbCfg = this.settings.customTaskbar || {};
    return {
      ...tbCfg,
      petAppearance: this.settings.petAppearance || {},
      opensOn: this.settings.opensOn || 'hover'
    };
  }

  async updateSettings(newSettings) {
    const revision = this._settingsRevision = (this._settingsRevision || 0) + 1;
    this.settings = newSettings;
    const tbCfg = this.settings.customTaskbar || {};
    const layoutKey = JSON.stringify([tbCfg.enabled, tbCfg.style, tbCfg.position, tbCfg.allDisplays,
      tbCfg.nativeTaskbar, tbCfg.workAreaMode, tbCfg.autoHide, tbCfg.barHeight, tbCfg.macDockIconSize,
      tbCfg.fullscreenEdgeReveal, tbCfg.alignment, tbCfg.macDockAlignment, tbCfg.height,
      tbCfg.macDockIconSpacing, tbCfg.macDockVisibilityMode, tbCfg.macDockMagnificationEnabled, tbCfg.macDockMagnificationScale,
      tbCfg.showHoverPreviews]);
    const workAreaLayoutKey = JSON.stringify([
      tbCfg.enabled, tbCfg.style, tbCfg.position, tbCfg.allDisplays,
      tbCfg.nativeTaskbar, tbCfg.workAreaMode, tbCfg.autoHide, tbCfg.barHeight
    ]);
    const layoutChanged = this._layoutKey !== layoutKey;
    const workAreaLayoutChanged = this._workAreaLayoutKey !== workAreaLayoutKey;
    if (layoutChanged) {
      this._layoutKey = layoutKey;
      for (const slot of Array.from(this.popupSlots.values())) {
        if (slot) this.closePopup(slot.displayId, { silentConceal: true, force: true, callerSurface: slot.surface });
      }
      this.dockRects.clear();
      this.macDockRects.clear();
      this.hoveredDisplays.clear();
      this.revealedDisplays.clear();
      this.macDockHoveredDisplays.clear();
      this.macDockRevealedDisplays.clear();
      this.ignoreMouseState.clear();
      this.mouseStateByWindow = new WeakMap();
      for (const timers of [this.hideTimers, this.macDockHideTimers, this._exitIgnoreTimers, this._enterIgnoreTimers]) {
        if (!timers) continue;
        for (const timer of timers.values()) clearTimeout(timer);
        timers.clear();
      }
    }
    if (workAreaLayoutChanged) {
      this._workAreaLayoutKey = workAreaLayoutKey;
      ++this.workAreaGen;
      ++this.nativeVisibilityGen;
      this._fallbackBlockedTopoGen = -1;
      this._lastAppliedWorkAreaKey = null;
      this._lastWorkAreaMutationAt = Date.now();
    }
    if (tbCfg.enabled) {
      if (layoutChanged || !this.windows.size) this.createWindows();
      const isMac = this.isMacTahoeDesktop(tbCfg);
      const dockMode = this.getMacDockVisibilityMode(tbCfg);
      for (const [dId, win] of this.windows.entries()) {
        if (!isMac) {
          this.suppressedMacTopDisplays.delete(dId);
        }
        const canShowMacTop = !isMac || !this.suppressedMacTopDisplays.has(dId);
        if ((isMac || tbCfg.autoHide === false) && canShowMacTop && win && !win.isDestroyed() && !win.isVisible() && !this.lastFullscreenByDisplay.get(dId)) {
          this.windowController.commitVisibility(dId, win, true, 'updateSettings');
        }
      }
      if (layoutChanged) {
        this.updateBounds();
        if (workAreaLayoutChanged) {
          this.scheduleNativeTaskbarApply(tbCfg.nativeTaskbar || 'hide', tbCfg.allDisplays !== false);
        }
      }
      this.broadcast('taskbar:settings-updated', this.buildRendererTaskbarSettings());
      const activeIdsNow = this._getActiveDisplayIds();
      if (isMac || tbCfg.autoHide === false) {
        for (const displayId of activeIdsNow) {
          const timer = this.hideTimers.get(displayId);
          if (timer) { clearTimeout(timer); this.hideTimers.delete(displayId); }
          if (!this.lastFullscreenByDisplay.get(displayId) && (!isMac || this.windows.has(displayId))) {
            this.revealSurface(displayId, 'bar');
          }
        }
      } else {
        for (const displayId of activeIdsNow) {
          if (!this.hoveredDisplays.has(displayId) && !this.hasSurfacePopup(displayId, 'bar') && !this.hasSurfacePreview(displayId, 'bar')) {
            this.concealSurface(displayId, 0, 'bar');
          }
        }
      }
      if (isMac) {
        for (const displayId of this.macDockWindows.keys()) {
          if (this.lastFullscreenByDisplay.get(displayId)) continue;
          if (dockMode === 'always') {
            this.macDockCovered.delete(displayId);
            this.macDockPeek.delete(displayId);
            this.revealSurface(displayId, 'mac-dock');
          } else if (dockMode === 'auto-hide') {
            this.macDockCovered.delete(displayId);
            this.macDockPeek.delete(displayId);
            if (!this.macDockHoveredDisplays.has(displayId) && !this.hasSurfacePopup(displayId, 'mac-dock') && !this.hasSurfacePreview(displayId, 'mac-dock')) {
              this.concealSurface(displayId, 0, 'mac-dock');
            }
          } else {
            const d = screen.getAllDisplays().find(x => x.id === displayId);
            if (d) this.syncMacDockCoverage(d);
          }
        }
      }
      for (const displayId of activeIdsNow) {
        this.applyDisplayGlass(displayId);
      }
      try {
        this.onCursorPoint(screen.getCursorScreenPoint());
      } catch { }
      // Icon extraction must never hold up switching styles or disabling a bar.
      if (Array.isArray(tbCfg.pinnedApps) && tbCfg.pinnedApps.some(app => this._needsPinEnrichment(app))) {
        const apps = tbCfg.pinnedApps.filter(app => app && typeof app === "object").map(app => ({ ...app }));
        this.enrichPinnedApps(apps).then(() => {
          if (revision !== this._settingsRevision || this.settings.customTaskbar !== tbCfg) return;
          const changed = apps.length === tbCfg.pinnedApps.length && apps.some((app, i) => {
            const cur = tbCfg.pinnedApps[i];
            return app.iconData !== cur?.iconData ||
              app.iconSource !== cur?.iconSource ||
              app.resolvedTarget !== cur?.resolvedTarget ||
              app.aumid !== cur?.aumid;
          });
          if (!changed) return;
          tbCfg.pinnedApps = apps;
          this.broadcast('taskbar:settings-updated', this.buildRendererTaskbarSettings());
        }).catch(err => console.warn('[TaskbarManager] Icon enrichment failed', err.message));
      }
    } else {
      this.hide();
    }
  }

  broadcast(channel, data) {
    const targets = new Set();
    for (const win of this.windows.values()) targets.add(win);
    for (const dockWin of this.macDockWindows.values()) targets.add(dockWin);
    if (channel !== 'taskbar:set-revealed' && channel !== 'taskbar:canvas-resized') {
      for (const slot of this.popupSlots.values()) {
        if (slot?.window) targets.add(slot.window);
      }
    }
    for (const win of targets) {
      if (this.isDestroyed) break;
      if (win && !win.isDestroyed() && win.webContents && !win.webContents.isDestroyed()) {
        const mf = win.webContents.mainFrame;
        if (mf && mf.isDestroyed?.()) continue;
        try {
          win.webContents.send(channel, data);
        } catch (err) {
          if (!this.isDestroyed && !String(err?.message || '').includes('Render frame was disposed')) {
            console.warn('[TaskbarManager] broadcast failed:', channel, err?.message || err);
          }
        }
      }
    }
  }

  _scheduleBaselineRecovery(attempt = 0) {
    if (this._baselineRecoveryTimer || attempt >= 3 || typeof this.mediaController?.requestWorkAreaBaselineAsync !== 'function') return;
    const delays = [220, 600, 1200];
    const delayMs = delays[Math.min(delays.length - 1, Math.max(0, attempt))];
    const topoAtSchedule = this.topologyGen;
    this._baselineRecoveryAttempt = attempt + 1;
    this._baselineRecoveryTimer = setTimeout(() => {
      this._baselineRecoveryTimer = null;
      if (topoAtSchedule !== this.topologyGen || !this.settings?.customTaskbar?.enabled) return;
      this.mediaController.requestWorkAreaBaselineAsync().then((res) => {
        if (topoAtSchedule !== this.topologyGen) return;
        if (res && (res.monitors || res.data?.monitors)) {
          this.workAreaBaseline = res.data || res;
          this._baselineRecoveryAttempt = 0;
          this.updateBounds();
          this.broadcastDisplayInfo();
        } else if (this._baselineRecoveryAttempt < 3) {
          this._scheduleBaselineRecovery(this._baselineRecoveryAttempt);
        }
      }).catch(() => {
        if (topoAtSchedule === this.topologyGen && this._baselineRecoveryAttempt < 3) {
          this._scheduleBaselineRecovery(this._baselineRecoveryAttempt);
        }
      });
    }, delayMs);
    if (typeof this._baselineRecoveryTimer.unref === 'function') this._baselineRecoveryTimer.unref();
  }

  sendDisplayInfo(win, display, primaryId) {
    if (!win || win.isDestroyed() || !win.webContents || win.webContents.isDestroyed() || !display) return;
    let physicalBounds = this._resolveMonitorPhysicalBounds(display, win);
    const sf = Number(display.scaleFactor || 1);
    const waStatus = this.workAreaStatusByDisplay.get(display.id) || {
      mode: 'overlay',
      reservedConfirmed: false,
      reason: ''
    };
    const mon = waStatus.monitor;
    if (Array.isArray(mon) && mon.length === 4 && mon.every(Number.isFinite) && mon[2] > mon[0] && mon[3] > mon[1]) {
      physicalBounds = { x: mon[0], y: mon[1], width: mon[2] - mon[0], height: mon[3] - mon[1] };
    }
    const physicalBoundsReliable = Boolean(
      physicalBounds &&
      Number.isFinite(physicalBounds.x) &&
      Number.isFinite(physicalBounds.y) &&
      physicalBounds.width > 100 &&
      physicalBounds.height > 100
    );
    if (!physicalBoundsReliable) {
      this._scheduleBaselineRecovery(this._baselineRecoveryAttempt || 0);
    } else {
      this._baselineRecoveryAttempt = 0;
    }
    let winBounds = null;
    try { winBounds = win.getBounds(); } catch { }
    try {
      win.webContents.send('taskbar:display-info', {
        id: display.id,
        isPrimary: display.id === primaryId,
        bounds: display.bounds,
        windowBounds: winBounds,
        workArea: display.workArea || display.bounds,
        physicalBounds: physicalBoundsReliable ? physicalBounds : null,
        physicalBoundsReliable,
        scaleFactor: sf,
        nativeFallback: Boolean(this._nativeTaskbarFallback),
        nativeFallbackReason: this._nativeFallbackReason || '',
        topSurfaceSuppressed: this.suppressedMacTopDisplays.has(display.id),
        workAreaMode: waStatus.mode,
        reservedConfirmed: Boolean(waStatus.reservedConfirmed),
        workAreaReason: waStatus.reason || ''
      });
    } catch (err) {
      console.warn('[TaskbarManager] sendDisplayInfo send failed:', err?.message || err);
    }
  }

  broadcastDisplayInfo() {
    const displays = screen.getAllDisplays();
    const primary = screen.getPrimaryDisplay();
    for (const displayId of this._getActiveDisplayIds()) {
      const display = displays.find(d => d.id === displayId);
      if (display) {
        const win = this.windows.get(displayId);
        if (win && !win.isDestroyed()) {
          this.sendDisplayInfo(win, display, primary.id);
        }
        const dockWin = this.macDockWindows.get(displayId);
        if (dockWin && !dockWin.isDestroyed()) {
          this.sendDisplayInfo(dockWin, display, primary.id);
        }
        for (const slot of this._getPopupSlotsForDisplay(displayId)) {
          if (slot?.window && !slot.window.isDestroyed()) {
            this.sendDisplayInfo(slot.window, display, primary.id);
          }
        }
      }
    }
  }

  show() {
    this.createWindows();
    const tbCfg = this.settings.customTaskbar || {};
    for (const [dId, win] of this.windows.entries()) {
      const canShowMacTop = !this.isMacTahoeDesktop(tbCfg) || !this.suppressedMacTopDisplays.has(dId);
      if (canShowMacTop && !this.lastFullscreenByDisplay.get(dId) && win && !win.isDestroyed()) {
        this.windowController.commitVisibility(dId, win, true, 'show');
      }
    }
    this.updateBounds();
    this._lastAppliedWorkAreaKey = null;
    this.scheduleNativeTaskbarApply(tbCfg.nativeTaskbar || 'hide', tbCfg.allDisplays !== false);
    if (Array.isArray(tbCfg.pinnedApps) && tbCfg.pinnedApps.some(app => this._needsPinEnrichment(app))) {
      const revSnap = this._settingsRevision;
      const apps = tbCfg.pinnedApps.filter(app => app && typeof app === 'object').map(app => ({ ...app }));
      this.enrichPinnedApps(apps).then(() => {
        if (this.isDestroyed || revSnap !== this._settingsRevision || this.settings.customTaskbar !== tbCfg) return;
        const changed = apps.length === tbCfg.pinnedApps.length && apps.some((app, i) => {
          const cur = tbCfg.pinnedApps[i];
          return app.iconData !== cur?.iconData ||
            app.iconSource !== cur?.iconSource ||
            app.resolvedTarget !== cur?.resolvedTarget ||
            app.aumid !== cur?.aumid;
        });
        if (!changed) return;
        tbCfg.pinnedApps = apps;
        this.broadcast('taskbar:settings-updated', this.buildRendererTaskbarSettings());
      }).catch(err => console.warn('[TaskbarManager] Initial pin enrichment failed:', err?.message || err));
    }
  }

  scheduleNativeTaskbarApply(mode, includeSecondary = true) {
    if (this._pendingStartupRecovery || this._startupRecoveryInProgress) {
      this._queuedAfterStartupRecovery = { mode, includeSecondary };
      return;
    }
    const allWindowsReady = this.windows.size > 0 && [...this.windows.keys()].every(id => this.readyDisplays.has(id));
    const helperIsReady = Boolean(this.mediaController?.helperReady);
    const executeTransition = () => {
      const cfg = this.settings?.customTaskbar || {};
      const nextMode = mode || cfg.nativeTaskbar || 'hide';
      const incSec = includeSecondary !== undefined ? Boolean(includeSecondary) : (cfg.allDisplays !== false);
      if (nextMode === 'hide' && this._nativeTaskbarFallback && this._fallbackBlockedTopoGen === this.topologyGen) {
        return;
      }
      if (this._nativeTransitionInFlight) {
        this._queuedNativeTransition = { mode: nextMode, includeSecondary: incSec };
        return;
      }
      this._runNativeTransitionPipeline(nextMode, incSec);
    };

    if (mode === 'keep') {
      if (this._pendingNativeHideTimer) {
        clearTimeout(this._pendingNativeHideTimer);
        this._pendingNativeHideTimer = null;
      }
      executeTransition();
      return;
    }

    if (allWindowsReady && helperIsReady) {
      if (this._pendingNativeHideTimer) {
        clearTimeout(this._pendingNativeHideTimer);
        this._pendingNativeHideTimer = null;
      }
      executeTransition();
      return;
    }
    if (this._pendingNativeHideTimer) clearTimeout(this._pendingNativeHideTimer);
    this._pendingNativeHideTimer = setTimeout(() => {
      this._pendingNativeHideTimer = null;
      const tbCfg = this.settings?.customTaskbar || {};
      if (!tbCfg.enabled || this.windows.size === 0) return;
      const nowAllReady = [...this.windows.keys()].every(id => this.readyDisplays.has(id));
      const nowHelperReady = Boolean(this.mediaController?.helperReady);
      if (nowAllReady && nowHelperReady) {
        executeTransition();
      } else if ((tbCfg.nativeTaskbar || 'hide') !== 'keep') {
        const why = !nowHelperReady
          ? 'Native taskbar helper did not become ready in time'
          : `Only ${this.readyDisplays.size}/${this.windows.size} taskbar renderers reported ready`;
        this.handleNativeTaskbarVisibilityFailure(why);
      }
    }, 36000);
  }

  _runNativeTransitionPipeline(mode, includeSecondary = true) {
    if (this._nativeTransitionInFlight) {
      this._queuedNativeTransition = { mode, includeSecondary };
      return this._nativeTransitionPromise || Promise.resolve(false);
    }
    if (this._postAppBarVerifyTimer) {
      clearTimeout(this._postAppBarVerifyTimer);
      this._postAppBarVerifyTimer = null;
    }
    if (this._nativeShownCheckTimer) {
      clearTimeout(this._nativeShownCheckTimer);
      this._nativeShownCheckTimer = null;
    }
    this._nativeTransitionInFlight = true;
    const topoAtStart = this.topologyGen;
    const run = async () => {
      try {
        if (mode === 'keep') {
          this._nativeTaskbarFallback = false;
          this._nativeFallbackReason = '';
          this._fallbackBlockedTopoGen = -1;
          this._nativeShownRepairAttempts = 0;
          this._nativeShownRepairWindowStart = 0;
          this._lastConfirmedBarWorkByDisplay?.clear?.();
          this._lastConfirmedDockWorkByDisplay?.clear?.();
          await this.setNativeTaskbarVisible(true, true);
          if (topoAtStart !== this.topologyGen) return false;
          for (const dId of this._getActiveDisplayIds()) {
            this._setDisplayLifecycle(dId, 'native-state-verified', 'keep');
          }
          this._lastAppliedWorkAreaKey = null;
          await this.applyWorkAreaMode();
          if (topoAtStart === this.topologyGen) {
            for (const dId of this._getActiveDisplayIds()) {
              this._setDisplayLifecycle(dId, 'active', 'keep-active');
            }
          }
          this.broadcast('taskbar:native-fallback', { active: false, reason: '' });
          return true;
        }
        if (mode === 'auto-hide') {
          this._nativeTaskbarFallback = false;
          this._nativeFallbackReason = '';
          this._fallbackBlockedTopoGen = -1;
          this._nativeShownRepairAttempts = 0;
          this._nativeShownRepairWindowStart = 0;
          this._lastConfirmedBarWorkByDisplay?.clear?.();
          this._lastConfirmedDockWorkByDisplay?.clear?.();
          this.isNativeHidden = false;
          this.isNativeAutoHidden = true;
          this._nativePartialVisibility = false;
          this.writeRecoveryState(false, Boolean(this.workAreaBaseline?.wasAutoHide));
          this.setNativeTaskbarAutoHide(true);
          for (const dId of this._getActiveDisplayIds()) {
            this._setDisplayLifecycle(dId, 'native-state-verified', 'auto-hide');
          }
          this._lastAppliedWorkAreaKey = null;
          await this.applyWorkAreaMode();
          if (topoAtStart === this.topologyGen) {
            for (const dId of this._getActiveDisplayIds()) {
              this._setDisplayLifecycle(dId, 'active', 'auto-hide-active');
            }
          }
          this.broadcast('taskbar:native-fallback', { active: false, reason: '' });
          return true;
        }
        // mode === 'hide'
        this.isNativeAutoHidden = false;
        const ok = await this.setNativeTaskbarVisible(false, includeSecondary);
        if (ok && topoAtStart === this.topologyGen && !this._nativeTaskbarFallback && this.isNativeHidden) {
          for (const dId of this._getActiveDisplayIds()) {
            const cur = this.displayMap.get(dId)?.lifecycleState;
            this._setDisplayLifecycle(dId, cur === 'fallback' ? 'fallback' : 'active', 'hide-and-workarea-verified');
          }
          // Check once after Explorer finishes applying the AppBars.
          // Explorer on Windows 11 multi-monitor may re-show Shell_SecondaryTrayWnd after ABM_SETPOS.
          if (typeof this.mediaController?.getNativeTaskbarVisibilityAsync === 'function') {
            this._postAppBarVerifyTimer = setTimeout(async () => {
              this._postAppBarVerifyTimer = null;
              if (this._nativeTransitionInFlight || topoAtStart !== this.topologyGen) return;
              const cfgNow = this.settings?.customTaskbar || {};
              if (!cfgNow.enabled || (cfgNow.nativeTaskbar || 'hide') !== 'hide' || !this.isNativeHidden || this._nativeTaskbarFallback) return;
              try {
                let st = await this.mediaController.getNativeTaskbarVisibilityAsync(cfgNow.allDisplays !== false);
                // One bounded reconciliation after ABM_SETPOS. Never retry on
                // the visibility event itself, which Explorer can fire repeatedly.
                if (st?.ok && (st.partial || st.primaryVisible) &&
                  topoAtStart === this.topologyGen && !this._nativeTransitionInFlight &&
                  this.isNativeHidden && !this._nativeTaskbarFallback &&
                  (this.settings.customTaskbar?.nativeTaskbar || 'hide') === 'hide') {
                  const incSec = cfgNow.allDisplays !== false;
                  this._nativeTransitionInFlight = true;
                  try {
                    st = await this.mediaController.setTaskbarVisibility(false, incSec, this.isMacTahoeDesktop(cfgNow));
                  } finally {
                    this._nativeTransitionInFlight = false;
                  }
                }
                if (topoAtStart !== this.topologyGen || this._nativeTransitionInFlight) return;
                if (!st?.ok || st.primaryVisible == null) return;
                if (st.primaryVisible === true) {
                  this.handleNativeTaskbarVisibilityFailure(`Windows kept ${st.visibleCount}/${st.total || st.visibleCount} native taskbar(s) visible; switched to safe overlay mode`);
                } else if (st) {
                  const wasPartial = this._nativePartialVisibility;
                  this._nativePartialVisibility = Boolean(st.partial);
                  if (wasPartial !== this._nativePartialVisibility) {
                    this._lastAppliedWorkAreaKey = null;
                    this.updateBounds();
                    this.applyWorkAreaMode();
                  }
                }
              } catch { }
            }, 850);
          }
        }
        return ok;
      } finally {
        this._nativeTransitionInFlight = false;
        const next = this._queuedNativeTransition;
        this._queuedNativeTransition = null;
        if (next && this.settings?.customTaskbar?.enabled && this.windows.size > 0) {
          const current = this.settings.customTaskbar;
          this.scheduleNativeTaskbarApply(current.nativeTaskbar || 'hide', current.allDisplays !== false);
        }
      }
    };
    this._nativeTransitionPromise = run();
    return this._nativeTransitionPromise;
  }

  hide() {
    if (this._macTopSafetyVerifyTimer) clearTimeout(this._macTopSafetyVerifyTimer);
    this._macTopSafetyVerifyTimer = null;
    this.stopWatchdog();
    ++this.nativeVisibilityGen;
    ++this.workAreaGen;
    this._queuedNativeTransition = null;
    if (this._pendingNativeHideTimer) {
      clearTimeout(this._pendingNativeHideTimer);
      this._pendingNativeHideTimer = null;
    }
    if (this._baselineRecoveryTimer) {
      clearTimeout(this._baselineRecoveryTimer);
      this._baselineRecoveryTimer = null;
    }
    if (this._pendingPopupContentResolvers) {
      for (const oldPid of Array.from(this._pendingPopupContentResolvers.keys())) {
        this._settlePopupContentWaiter(oldPid, 'cancelled', { reason: 'destroy' });
      }
    }
    if (this._pendingPopupRendererReadyResolvers) {
      for (const dId of Array.from(this._pendingPopupRendererReadyResolvers.keys())) {
        this._settlePopupRendererReadyWaiter(dId, false, 'destroy');
      }
    }
    if (this._postAppBarVerifyTimer) {
      clearTimeout(this._postAppBarVerifyTimer);
      this._postAppBarVerifyTimer = null;
    }
    if (this._shellRecreateCooldownTimer) {
      clearTimeout(this._shellRecreateCooldownTimer);
      this._shellRecreateCooldownTimer = null;
    }
    if (this._resumeCooldownTimer) {
      clearTimeout(this._resumeCooldownTimer);
      this._resumeCooldownTimer = null;
    }
    if (this._nativeShownCheckTimer) {
      clearTimeout(this._nativeShownCheckTimer);
      this._nativeShownCheckTimer = null;
    }
    for (const dId of this.windows.keys()) {
      this._setDisplayLifecycle(dId, 'disposing', 'hide');
    }
    for (const timer of this.hideTimers.values()) clearTimeout(timer);
    this.hideTimers.clear();
    for (const timer of this.macDockHideTimers.values()) clearTimeout(timer);
    this.macDockHideTimers.clear();
    if (this._popupPrewarmTimer) {
      clearTimeout(this._popupPrewarmTimer);
      this._popupPrewarmTimer = null;
    }
    if (this._popupIdleTimers) {
      for (const timer of this._popupIdleTimers.values()) clearTimeout(timer);
      this._popupIdleTimers.clear();
    }
    for (const slot of Array.from(this.popupSlots.values())) {
      const pWin = slot?.window;
      if (pWin && !pWin.isDestroyed()) {
        try { pWin.setFocusable(false); } catch { }
        this.setWinIgnoreMouse(pWin, slot.displayId, true, `popup:${slot.surface}`);
        this.windowController.commitVisibility(slot.displayId, pWin, false, 'hide:popup');
      }
      this._deletePopupSlot(slot);
    }
    this.popupSlots.clear();
    for (const [dId, win] of this.windows.entries()) {
      if (win && !win.isDestroyed()) {
        this.windowController.nextTransitionGen(dId, 'bar');
        this.windowController.commitVisibility(dId, win, false, 'hide');
      }
    }
    for (const [dId, dockWin] of this.macDockWindows.entries()) {
      if (dockWin && !dockWin.isDestroyed()) {
        this.windowController.nextTransitionGen(dId, 'mac-dock');
        this.setWinIgnoreMouse(dockWin, dId, true, 'mac-dock');
        this.windowController.commitVisibility(dId, dockWin, false, 'hide:mac-dock');
      }
    }
    this.revealedDisplays.clear();
    this.hoveredDisplays.clear();
    this.openPopupDisplays.clear();
    this.macDockRevealedDisplays.clear();
    this.macDockHoveredDisplays.clear();
    this.macDockOpenPopupDisplays.clear();
    this.macDockDisplayStates.clear();
    this.hoverPreviewSurfaceByDisplay.clear();
    this.hoverPreviewDisplays.clear();
    // hide() retains bar windows. Reusing them does not emit renderer-ready again.
    for (const id of this.readyDisplays) {
      const bar = this.windows.get(id);
      if (!bar || bar.isDestroyed() || bar.webContents.isCrashed()) this.readyDisplays.delete(id);
    }
    this.popupReadyDisplays.clear();
    try {
      this.mediaController?.clearDwmPreviews?.();
    } catch (err) {
      console.warn('[TaskbarManager] clearDwmPreviews in hide failed:', err?.message || err);
    }
    this.unregisterAllAppBars();
    this.restoreDesktopWorkArea();
    this.restoreNativeTaskbar();
    this._lastAppliedWorkAreaKey = null;
    this.pruneCaches('hide');
  }

  destroy() {
    this.isDestroyed = true;
    this.stopWatchdog();
    ++this.nativeVisibilityGen;
    ++this.workAreaGen;
    ++this.topologyGen;
    this._queuedNativeTransition = null;
    if (this._fallbackBoundsTimer) {
      clearTimeout(this._fallbackBoundsTimer);
      this._fallbackBoundsTimer = null;
    }
    if (this._displaySyncTimer) {
      clearTimeout(this._displaySyncTimer);
      this._displaySyncTimer = null;
    }
    if (this._interactiveMoveEndTimer) {
      clearTimeout(this._interactiveMoveEndTimer);
      this._interactiveMoveEndTimer = null;
    }
    if (this._macTopSafetyVerifyTimer) {
      clearTimeout(this._macTopSafetyVerifyTimer);
      this._macTopSafetyVerifyTimer = null;
    }
    if (this._pendingNativeHideTimer) {
      clearTimeout(this._pendingNativeHideTimer);
      this._pendingNativeHideTimer = null;
    }
    if (this._baselineRecoveryTimer) {
      clearTimeout(this._baselineRecoveryTimer);
      this._baselineRecoveryTimer = null;
    }
    if (this._pendingPopupContentResolvers) {
      for (const oldPid of Array.from(this._pendingPopupContentResolvers.keys())) {
        this._settlePopupContentWaiter(oldPid, 'cancelled', { reason: 'destroy' });
      }
    }
    if (this._pendingPopupRendererReadyResolvers) {
      for (const dId of Array.from(this._pendingPopupRendererReadyResolvers.keys())) {
        this._settlePopupRendererReadyWaiter(dId, false, 'destroy');
      }
    }
    if (this._postAppBarVerifyTimer) {
      clearTimeout(this._postAppBarVerifyTimer);
      this._postAppBarVerifyTimer = null;
    }
    if (this._shellRecreateCooldownTimer) {
      clearTimeout(this._shellRecreateCooldownTimer);
      this._shellRecreateCooldownTimer = null;
    }
    if (this._resumeCooldownTimer) {
      clearTimeout(this._resumeCooldownTimer);
      this._resumeCooldownTimer = null;
    }
    if (this._nativeShownCheckTimer) {
      clearTimeout(this._nativeShownCheckTimer);
      this._nativeShownCheckTimer = null;
    }
    for (const dId of this.displayMap.keys()) {
      this._setDisplayLifecycle(dId, 'disposing', 'destroy');
    }
    if (this.windowsPollInterval) {
      clearInterval(this.windowsPollInterval);
      this.windowsPollInterval = null;
    }
    try {
      this.mediaController?.clearDwmPreviews?.();
    } catch (err) {
      console.warn('[TaskbarManager] clearDwmPreviews in destroy failed:', err?.message || err);
    }
    if (this.mediaController && Array.isArray(this._mcListeners)) {
      for (const [ev, fn] of this._mcListeners) {
        try {
          this.mediaController.removeListener(ev, fn);
        } catch (err) {
          console.warn('[TaskbarManager] removeListener failed:', ev, err?.message || err);
        }
      }
      this._mcListeners = [];
      this._subsystemsBound = false;
    }
    if (this._catalogRefreshTimer) {
      clearTimeout(this._catalogRefreshTimer);
      this._catalogRefreshTimer = null;
    }
    if (Array.isArray(this._appWatchers)) {
      for (const watcher of this._appWatchers) {
        try { watcher.close(); } catch { }
      }
      this._appWatchers = [];
      this._watchersBound = false;
    }
    for (const timer of this.hideTimers.values()) clearTimeout(timer);
    this.hideTimers.clear();
    if (this._popupPrewarmTimer) {
      clearTimeout(this._popupPrewarmTimer);
      this._popupPrewarmTimer = null;
    }
    if (this._popupIdleTimers) {
      for (const timer of this._popupIdleTimers.values()) clearTimeout(timer);
      this._popupIdleTimers.clear();
    }
    this.unregisterAllAppBars();
    for (const slot of Array.from(this.popupSlots.values())) {
      this._deletePopupSlot(slot);
    }
    this.popupSlots.clear();
    for (const win of this.windows.values()) {
      if (win && !win.isDestroyed()) {
        win.destroy();
      }
    }
    this.windows.clear();
    for (const dockWin of this.macDockWindows.values()) {
      if (dockWin && !dockWin.isDestroyed()) {
        try { dockWin.destroy(); } catch { }
      }
    }
    this.macDockWindows.clear();
    this.macDockPeek.clear();
    this.macDockCovered.clear();
    this.macDockRevealedDisplays.clear();
    this.macDockHoveredDisplays.clear();
    this.macDockOpenPopupDisplays.clear();
    this.macDockDisplayStates.clear();
    for (const timer of this.macDockHideTimers.values()) clearTimeout(timer);
    this.macDockHideTimers.clear();
    this.hoverPreviewSurfaceByDisplay.clear();
    this.macDockLastCapsuleWidth.clear();
    this.macDockReservedDisplays.clear();
    this.macDockReservedStatusByDisplay?.clear?.();
    this.macActivityTriggerRectDip = null;
    this.displayMap.clear();
    this.revealedDisplays.clear();
    this.hoveredDisplays.clear();
    this.openPopupDisplays.clear();
    this.hoverPreviewDisplays.clear();
    this.hoverPreviewBounds.clear();
    this.dockRects.clear();
    this.macDockRects.clear();
    this.suppressedMacTopDisplays.clear();
    this.readyDisplays.clear();
    this.popupReadyDisplays.clear();
    this.restoreForShutdown();
    this.glassBackend?.dispose?.();
    this._clippedWindows?.clear();
    this._lastAppliedWorkAreaKey = null;
    this.pruneCaches('destroy');
  }

  isOwnedTaskbarHwnd(hwndStr) {
    const target = String(hwndStr || '').trim();
    if (!target) return false;
    for (const w of this.windows.values()) {
      if (w && !w.isDestroyed() && this.getHwndString(w) === target) return true;
    }
    for (const dw of this.macDockWindows.values()) {
      if (dw && !dw.isDestroyed() && this.getHwndString(dw) === target) return true;
    }
    for (const slot of this.popupSlots.values()) {
      if (slot?.window && !slot.window.isDestroyed() && this.getHwndString(slot.window) === target) return true;
    }
    return false;
  }

  isPointInMacActivityTriggerDip(dx, dy, pad = 4) {
    const info = this.macActivityTriggerRectDip;
    if (!info || !Number.isFinite(dx) || !Number.isFinite(dy)) return false;
    const win = (info.win && !info.win.isDestroyed()) ? info.win : this.windows.get(info.displayId);
    if (!win || win.isDestroyed() || !win.isVisible()) return false;
    return dx >= (info.x - pad) && dx <= (info.x + info.width + pad) &&
           dy >= (info.y - pad) && dy <= (info.y + info.height + pad);
  }

  isPointInMacActivityTriggerPhys(px, py) {
    const info = this.macActivityTriggerRectDip;
    if (!info || !Number.isFinite(px) || !Number.isFinite(py)) return false;
    const win = (info.win && !info.win.isDestroyed()) ? info.win : this.windows.get(info.displayId);
    if (!win || win.isDestroyed() || !win.isVisible()) return false;
    try {
      const disp = screen.getAllDisplays().find(d => d.id === info.displayId) || screen.getPrimaryDisplay();
      const phys = this.dipToPhysForDisplay(disp, win, {
        x: info.x,
        y: info.y,
        width: info.width,
        height: info.height
      });
      if (!phys) return false;
      return px >= (phys.x - 4) && px <= (phys.x + phys.width + 4) &&
             py >= (phys.y - 4) && py <= (phys.y + phys.height + 4);
    } catch {
      return false;
    }
  }

  notifyMainNotchCollapsed(isExplicit = false) {
    for (const win of this.windows.values()) {
      if (win && !win.isDestroyed() && win.webContents && !win.webContents.isDestroyed()) {
        try { win.webContents.send('taskbar:main-notch-collapsed', { explicit: Boolean(isExplicit), ts: Date.now() }); } catch { }
      }
    }
  }

  getHwndString(win) {
    if (!win || win.isDestroyed()) return null;
    try {
      const handle = win.getNativeWindowHandle();
      if (process.arch === 'x64' || process.arch === 'arm64') {
        return handle.readBigInt64LE(0).toString();
      }
      return handle.readInt32LE(0).toString();
    } catch (err) {
      console.warn('[TaskbarManager] getHwndString failed:', err?.message || err);
      return null;
    }
  }

  unregisterAllAppBars() {
    this.macDockReservedDisplays.clear();
    this.macDockReservedStatusByDisplay?.clear?.();
    if (!this.mediaController) return;
    if (typeof this.mediaController.clearAppBarsAsync === 'function') {
      this.mediaController.clearAppBarsAsync().catch(() => { });
    } else if (typeof this.mediaController.restoreDesktopWorkArea === 'function') {
      this.mediaController.restoreDesktopWorkArea();
    }
  }

  startWatchdog() {
    // Periodic native taskbar retry watchdog permanently disabled:
    // never fight Windows Explorer with repeating hide loops.
    this.stopWatchdog();
  }

  stopWatchdog() {
    if (this.watchdogInterval) {
      clearInterval(this.watchdogInterval);
      this.watchdogInterval = null;
    }
  }

  getBarBoundsOpts(display, tbCfg = {}) {
    const configuredNativeMode = tbCfg.nativeTaskbar || 'hide';
    const isPrimary = display?.id === screen.getPrimaryDisplay()?.id;
    const nativeKept = configuredNativeMode === 'keep' || this._nativeTaskbarFallback || !this.isNativeHidden || (this._nativePartialVisibility && !isPrimary);
    const isTop = this.getEffectivePosition(tbCfg) === 'top';
    let fallbackBottomInset = 0;
    let fallbackTopInset = 0;
    if (nativeKept && display?.bounds) {
      const bm = this._findBaselineMonitor(display, null);
      const sf = Number(display.scaleFactor || 1);
      if (bm && Array.isArray(bm.mon) && Array.isArray(bm.work) && bm.mon.length === 4 && bm.work.length === 4) {
        const bGap = Math.max(0, Math.round((bm.mon[3] - bm.work[3]) / sf));
        const tGap = Math.max(0, Math.round((bm.work[1] - bm.mon[1]) / sf));
        if (!isTop && bGap > 0 && bGap <= 140) fallbackBottomInset = bGap;
        if (isTop && tGap > 0 && tGap <= 140) fallbackTopInset = tGap;
      }
    }
    return {
      nativeFallbackOverlay: Boolean(this._nativeTaskbarFallback || (configuredNativeMode === 'keep' && !isTop) || (this._nativePartialVisibility && !isPrimary)),
      // Never count our own reserved strip a second time.
      avoidNativeWorkArea: Boolean(nativeKept && !isTop && !this.isNativeAutoHidden &&
        !this.workAreaStatusByDisplay.get(display?.id)?.reservedConfirmed),
      fallbackBottomInset,
      fallbackTopInset
    };
  }

  _ensureDisplayState(display, primaryId) {
    let st = this.displayMap.get(display.id);
    if (!st) {
      st = {
        displayId: display.id,
        display,
        isPrimary: display.id === primaryId,
        lifecycleState: 'inactive',
        barWindow: null,
        macDockWindow: null,
        popupWindow: null,
        popupOpen: false,
        popupKind: '',
        popupOwnerKey: '',
        popupAnchorReq: null,
        popupHover: false,
        popupBounds: null,
        barBounds: null,
        reservationMode: 'overlay',
        reservedWorkArea: null,
        appBarHwnd: null
      };
      this.displayMap.set(display.id, st);
    } else {
      st.display = display;
      st.isPrimary = display.id === primaryId;
    }
    return st;
  }

  _createPopupWindowForDisplay(display, htmlPath, tbCfg = {}, anchorSurface = 'bar') {
    const dId = display.id;
    const surface = this._normPopupSurface(anchorSurface);
    const slot = this._getPopupSlot(dId, surface, true);
    const idleTimer = this._popupIdleTimers?.get(slot.key);
    if (idleTimer) {
      clearTimeout(idleTimer);
      this._popupIdleTimers.delete(slot.key);
    }
    const existing = slot.window;
    if (existing && !existing.isDestroyed()) return existing;

    const fromMacDock = surface === 'mac-dock';
    const anchorBounds = fromMacDock
      ? this.getMacDockBounds(display, tbCfg)
      : this.windowController.computeBarBounds(display, tbCfg, this.getBarBoundsOpts(display, tbCfg));
    const initBounds = this.windowController.computePopupBounds(display, anchorBounds, {
      width: 360,
      height: 320,
      position: fromMacDock ? 'bottom' : this.getEffectivePosition(tbCfg),
      dockReserveHeight: fromMacDock ? this.windowController.getMacDockReserveHeight(tbCfg) : this.getWorkAreaReserveHeight(tbCfg)
    }) || { x: display.bounds.x + 20, y: display.bounds.y + 20, width: 360, height: 320 };

    const pWin = new BrowserWindow({
      title: `MeNotch Popup (${surface}) - Display ${dId}`,
      x: initBounds.x,
      y: initBounds.y,
      width: initBounds.width,
      height: initBounds.height,
      frame: false,
      transparent: true,
      roundedCorners: false,
      backgroundMaterial: 'none',
      alwaysOnTop: true,
      show: false,
      skipTaskbar: true,
      resizable: false,
      hasShadow: false,
      focusable: false,
      backgroundColor: '#00000000',
      webPreferences: {
        preload: path.join(__dirname, '../renderer/taskbar-preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        // Keep the single shared popup unthrottled while hidden so first click
        // never stalls waiting for Chromium to thaw the renderer IPC/timer queue.
        backgroundThrottling: false
      }
    });

    this.setWinIgnoreMouse(pWin, dId, true, `popup:${surface}`);
    try { pWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false }); } catch { }
    pWin.loadFile(htmlPath, { query: { role: 'popup', displayId: String(dId), surface } });

    pWin.webContents.on('did-finish-load', () => {
      if (pWin.isDestroyed()) return;
      const livePrimary = screen.getPrimaryDisplay();
      const liveDisplay = screen.getAllDisplays().find(d => d.id === dId) || display;
      this.sendDisplayInfo(pWin, liveDisplay, livePrimary.id);
      pWin.webContents.send('taskbar:settings-updated', this.buildRendererTaskbarSettings());
      if (this.cachedMedia) pWin.webContents.send('taskbar:media-updated', this.cachedMedia);
      if (this.cachedTimer) pWin.webContents.send('taskbar:timer-updated', this.cachedTimer);
      if (this.cachedVolume) pWin.webContents.send('taskbar:volume-updated', this.cachedVolume);
      if (this.cachedWindows) pWin.webContents.send('taskbar:windows-updated', this.cachedWindows);
      if (this.cachedTrayApps) pWin.webContents.send('taskbar:tray-apps-updated', this.cachedTrayApps);
      if (this.cachedActivityState) pWin.webContents.send('taskbar:activity-updated', this.cachedActivityState);
      if (this.cachedFrontWindow) pWin.webContents.send('taskbar:front-window-updated', this.cachedFrontWindow);
      if (this.cachedDarkMode) pWin.webContents.send('taskbar:dark-mode-updated', this.cachedDarkMode);
      if (this.cachedBackdropTone) {
        pWin.webContents.send('taskbar:backdrop-tone-updated', this.resolveBackdropToneForDisplay(pWin, liveDisplay, this.cachedBackdropTone));
      }
      if (this._nativeTaskbarFallback) {
        pWin.webContents.send('taskbar:native-fallback', {
          active: true,
          reason: this._nativeFallbackReason || 'Native taskbar fallback active'
        });
      }
      this.applyPopupGlass(dId, null, '', { surface });
    });

    pWin.webContents.on('render-process-gone', () => {
      this._settlePopupRendererReadyWaiter(slot.key, false, 'render_process_gone');
      const activePid = slot.anchorReq?.popupId;
      if (activePid) this._settlePopupContentWaiter(activePid, 'failed', { reason: 'render_process_gone' });
    });

    pWin.on('blur', () => {
      if (pWin && !pWin.isDestroyed()) {
        try { pWin.setFocusable(false); } catch { }
      }
    });

    pWin.on('closed', () => {
      this._settlePopupRendererReadyWaiter(slot.key, false, 'window_closed');
      if (slot.window === pWin) {
        this._popupSlotByWin.delete(pWin);
        slot.window = null;
        slot.ready = false;
        this.popupReadyDisplays.delete(slot.key);
        const activePid = slot.anchorReq?.popupId;
        if (activePid) this._settlePopupContentWaiter(activePid, 'failed', { reason: 'window_closed' });
        slot.open = false;
        slot.phase = 'CLOSED';
        if (surface === 'mac-dock') this.macDockOpenPopupDisplays.delete(dId);
        else this.openPopupDisplays.delete(dId);
        const st = this.displayMap.get(dId);
        if (st && st.popupWindow === pWin) {
          st.popupWindow = null;
          st.popupOpen = false;
        }
      }
    });

    slot.window = pWin;
    this._popupSlotByWin.set(pWin, slot);
    const st = this.displayMap.get(dId);
    if (st && !st.popupWindow) st.popupWindow = pWin;
    return pWin;
  }

  syncMacDockCoverage(display, cursor = null) {
    if (!this.settings?.customTaskbar?.enabled || !this.isMacTahoeDesktop()) return;
    const id = display.id;
    const dock = this.macDockWindows.get(id);
    if (!dock || dock.isDestroyed() || this.lastFullscreenByDisplay.get(id)) return;
    if (!cursor && this.interactiveMoveActive && (Date.now() - (this.interactiveMoveAt || 0) < 16000)) return;
    const cfg = this.settings.customTaskbar || {};
    const dockMode = this.getMacDockVisibilityMode(cfg);

    if (dockMode === 'always') {
      this.macDockCovered.delete(id);
      this.macDockPeek.delete(id);
      const visible = true;
      if (dock.isVisible() !== visible) {
        this.windowController.commitVisibility(id, dock, true, 'mac-dock:always');
      }
      this.windowController.commitZOrder(id, dock, true, 'status', 'mac-dock:always-z', 'TaskbarManager', 'mac-dock');
      dock.webContents.setBackgroundThrottling(false);
      dock.webContents.send('taskbar:visibility-state', { visible: true });
      dock.webContents.send('taskbar:set-revealed', true);
      return;
    }

    if (dockMode === 'auto-hide') {
      this.macDockCovered.delete(id);
      this.macDockPeek.delete(id);
      const shouldShow = this.macDockRevealedDisplays.has(id) ||
        this.macDockHoveredDisplays.has(id) ||
        this.macDockOpenPopupDisplays.has(id) ||
        this.hasSurfacePreview(id, 'mac-dock');
      if (dock.isVisible() === shouldShow) {
        if (shouldShow) {
          this.windowController.commitZOrder(id, dock, true, 'screen-saver', 'mac-dock:auto-hide-z', 'TaskbarManager', 'mac-dock');
        }
        return;
      }
      if (shouldShow) this.revealSurface(id, 'mac-dock');
      else this.doConcealSurface(id, 'mac-dock');
      return;
    }

    // dockMode === 'smart' (Intelligent Hide)
    if (!cursor) {
      const monitor = this.workAreaStatusByDisplay.get(id)?.monitor;
      let monPhys = (Array.isArray(monitor) && monitor.length === 4) ? monitor : null;
      if (!monPhys && display?.bounds) {
        const pb = this.dipToPhysForDisplay(display, dock, display.bounds);
        if (pb) monPhys = [pb.x, pb.y, pb.x + pb.width, pb.y + pb.height];
      }
      const reserveH = this.windowController?.getMacDockReserveHeight ? this.windowController.getMacDockReserveHeight(cfg) : 62;
      const dockBounds = typeof dock.getBounds === 'function' ? dock.getBounds() : this.getMacDockBounds(display, cfg);
      const sf = Number(display?.scaleFactor || 1);
      const reported = this.macDockRects?.get?.(id);
      const fallbackWidth = Math.min(Math.max(220, dockBounds.width - 24), this.macDockLastCapsuleWidth.get(id) || 520);
      const isLeftAlign = (cfg.macDockAlignment || cfg.alignment) === 'left';
      const fallbackX = isLeftAlign ? dockBounds.x + 12 : Math.round(dockBounds.x + Math.max(0, (dockBounds.width - fallbackWidth) / 2));
      const capDip = (Array.isArray(reported) && reported.length > 0 && reported[0]?.width > 20)
        ? {
            x: dockBounds.x + reported[0].left,
            y: dockBounds.y + reported[0].top,
            width: reported[0].width,
            height: reported[0].height
          }
        : {
            x: fallbackX,
            y: Math.round(dockBounds.y + dockBounds.height - reserveH),
            width: fallbackWidth,
            height: reserveH
          };
      const dockPhys = this.dipToPhysForDisplay(display, dock, capDip);
      const monFallbackPhys = monPhys
        ? { x: monPhys[0], y: monPhys[1], width: monPhys[2] - monPhys[0], height: monPhys[3] - monPhys[1] }
        : this._resolveMonitorPhysicalBounds(display, dock);
      if (!dockPhys && !monFallbackPhys) return;
      const capL = dockPhys ? dockPhys.x : (monFallbackPhys.x + Math.round((capDip.x - display.bounds.x) * sf));
      const capT = dockPhys ? dockPhys.y : (monFallbackPhys.y + Math.round((capDip.y - display.bounds.y) * sf));
      const capR = capL + (dockPhys ? dockPhys.width : Math.round(capDip.width * sf));
      const capB = capT + (dockPhys ? dockPhys.height : Math.round(capDip.height * sf));

      // Filter out minimized, other-desktop, shell/desktop background, and MeNotch-owned windows.
      // EnumWindows order places topmost Z-order visible windows first.
      const monWindows = (this.cachedWindows || []).filter(w => {
        if (!w || w.isMin || w.onCurrentDesktop === false) return false;
        if (Number(w.pid) === process.pid || /^MeNotch/i.test(String(w.title || ''))) return false;
        const clsLow = String(w.className || '').toLowerCase();
        if (clsLow === 'progman' || clsLow === 'workerw' || clsLow === 'shell_traywnd' || clsLow === 'shell_secondarytraywnd') return false;
        const [x, y, width, height] = String(w.screen || '').split(',').map(Number);
        if (width > 0 && height > 0) {
          if (monPhys) return Math.abs(monPhys[0] - x) <= 8 && Math.abs(monPhys[1] - y) <= 8;
          const point = { x: Math.round(x + width / 2), y: Math.round(y + height / 2) };
          return screen.getDisplayNearestPoint(screen.screenToDipPoint(point)).id === id;
        }
        const b = w.bounds;
        if (b && monPhys && Number.isFinite(b.right) && Number.isFinite(b.left)) {
          const cx = Math.round((b.left + b.right) / 2);
          const cy = Math.round((b.top + b.bottom) / 2);
          return cx >= monPhys[0] && cx < monPhys[2] && cy >= monPhys[1] && cy < monPhys[3];
        }
        return false;
      });
      const intersectsDock = (w) => {
        const b = w.bounds;
        if (b && Number.isFinite(b.left) && Number.isFinite(b.top) && Number.isFinite(b.right) && Number.isFinite(b.bottom) && b.right > b.left && b.bottom > b.top) {
          return b.bottom > capT + 2 && b.top < capB && b.right > capL && b.left < capR;
        }
        return Boolean(w.isMax);
      };
      // Only let the active window on this monitor (or topmost visible window when focus is on another monitor) suppress the dock.
      // Background maximized windows behind a non-overlapping active/top window must never trigger suppression.
      const activeOnMon = monWindows.find(w => w.isActive === true);
      const relevanceTarget = activeOnMon || monWindows[0] || null;
      const covered = Boolean(relevanceTarget && intersectsDock(relevanceTarget));
      if (covered) this.macDockCovered.add(id);
      else {
        this.macDockCovered.delete(id);
        this.macDockPeek.delete(id);
      }
    } else if (this.macDockCovered.has(id)) {
      const b = display.bounds;
      const dist = b.y + b.height - cursor.y;
      const inside = cursor.x >= b.x && cursor.x < b.x + b.width && dist > 0 && dist <= b.height;
      const gap = display.workArea ? Math.max(0, b.y + b.height - display.workArea.y - display.workArea.height) : 0;
      if (inside && dist <= gap + 6) this.macDockPeek.add(id);
      else if (!inside || dist > gap + this.windowController.getMacDockCanvasHeight(display, cfg) + 12) this.macDockPeek.delete(id);
    }
    const isPeeking = this.macDockCovered.has(id) && this.macDockPeek.has(id);
    const visible = !this.macDockCovered.has(id) ||
      this.macDockPeek.has(id) ||
      this.macDockHoveredDisplays.has(id) ||
      this.macDockOpenPopupDisplays.has(id) ||
      this.hasSurfacePreview(id, 'mac-dock');
    const targetZ = isPeeking ? 'screen-saver' : 'status';
    if (dock.isVisible() === visible) {
      if (visible) {
        this.windowController.commitZOrder(id, dock, true, targetZ, 'mac-dock:coverage-z', 'TaskbarManager', 'mac-dock');
      }
      return;
    }
    if (!visible) {
      this.setWinIgnoreMouse(dock, id, true, 'mac-dock');
    }
    this.windowController.commitVisibility(id, dock, visible, 'mac-dock:coverage');
    if (visible) {
      this.windowController.commitZOrder(id, dock, true, targetZ, 'mac-dock:coverage', 'TaskbarManager', 'mac-dock');
      this.setWinIgnoreMouse(dock, id, false, 'mac-dock');
    }
    if (!this.isDestroyed && dock && !dock.isDestroyed() && dock.webContents && !dock.webContents.isDestroyed()) {
      try {
        dock.webContents.setBackgroundThrottling(!visible);
        dock.webContents.send('taskbar:visibility-state', { visible });
        dock.webContents.send('taskbar:set-revealed', visible);
      } catch (err) {
        if (!this.isDestroyed && !String(err?.message || '').includes('Render frame was disposed')) {
          console.warn('[TaskbarManager] syncMacDockCoverage send failed:', err?.message || err);
        }
      }
    }
  }

  getMacDockBounds(display, tbCfg) {
    const capsuleWidth = this.macDockLastCapsuleWidth.get(display.id);
    const pinnedCnt = Array.isArray(tbCfg?.pinnedApps) ? tbCfg.pinnedApps.length : 6;
    const baseOpts = {
      capsuleWidth,
      itemCount: pinnedCnt + Math.min(6, this.cachedWindows?.length || 2)
    };
    const bounds = this.windowController.computeMacDockBounds(display, tbCfg, baseOpts);
    if (!bounds) return null;
    // Floating Mac Dock never registers its own full-width bottom AppBar; only offset upward
    // when a kept native taskbar or genuine external third-party AppBar owns bottom work area.
    const configuredNativeMode = tbCfg?.nativeTaskbar || 'hide';
    const primaryId = screen.getPrimaryDisplay()?.id;
    const nativeKeptOnDisplay = configuredNativeMode === 'keep' || this._nativeTaskbarFallback ||
      !this.isNativeHidden || (this._nativePartialVisibility && display.id !== primaryId);
    const work = display.workArea;
    const waBottomGap = work ? Math.max(0, Math.round((display.bounds.y + display.bounds.height) - (work.y + work.height))) : 0;
    const ownReservedFlag = this.macDockReservedDisplays.has(display.id);
    if (waBottomGap > 4 && waBottomGap <= 200 && (nativeKeptOnDisplay || !ownReservedFlag)) {
      bounds.y -= Math.max(0, Math.min(bounds.y - display.bounds.y, waBottomGap));
    }
    return bounds;
  }

  syncMacDockWindows(displays, htmlPath, tbCfg = {}) {
    const enabled = String(tbCfg.style || tbCfg.look || '').toLowerCase() === 'macos-tahoe-dock';
    const fullscreenRevealEnabled = enabled && tbCfg.fullscreenEdgeReveal !== false;
    const activeIds = new Set((displays || []).map(d => d.id));

    for (const [displayId, dockWin] of this.macDockWindows.entries()) {
      if (enabled && activeIds.has(displayId) && dockWin && !dockWin.isDestroyed()) continue;
      if (dockWin && !dockWin.isDestroyed()) {
        try { dockWin.destroy(); } catch { }
      }
      this.macDockWindows.delete(displayId);
      this.clearMacDockSurfaceState(displayId);
    }
    if (!enabled) return;

    const autoHide = tbCfg.autoHide !== false;
    const primary = screen.getPrimaryDisplay();
    for (const display of displays || []) {
      const displayId = display.id;
      const bounds = this.getMacDockBounds(display, tbCfg);
      if (!bounds) continue;
      const st = this._ensureDisplayState(display, primary.id);
      const existing = this.macDockWindows.get(displayId);
      if (existing && !existing.isDestroyed()) {
        this.windowController.commitBounds(displayId, existing, bounds, display, 'syncMacDockWindows:existing', 'TaskbarManager', { isMacDock: true });
        try { existing.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: fullscreenRevealEnabled }); } catch { }
        st.macDockWindow = existing;
        continue;
      }

      const dockWin = new BrowserWindow({
        title: `MeNotch macOS Dock - Display ${displayId}`,
        ...bounds,
        show: false,
        frame: false,
        transparent: true,
        roundedCorners: false,
        alwaysOnTop: true,
        skipTaskbar: true,
        resizable: false,
        hasShadow: false,
        focusable: false,
        backgroundColor: '#00000000',
        webPreferences: {
          preload: path.join(__dirname, '../renderer/taskbar-preload.js'),
          contextIsolation: true,
          nodeIntegration: false,
          backgroundThrottling: Boolean(autoHide)
        }
      });

      this.windowController.commitBounds(displayId, dockWin, bounds, display, 'syncMacDockWindows:initial', 'TaskbarManager', { isMacDock: true });
      this.windowController.commitZOrder(displayId, dockWin, true, 'status', 'syncMacDockWindows', 'TaskbarManager', 'mac-dock');
      let initOverDock = false;
      try {
        initOverDock = this.isCursorInsideDockOrPopup(display, dockWin, screen.getCursorScreenPoint(), this.macDockRects);
      } catch { }
      this.setWinIgnoreMouse(dockWin, displayId, !initOverDock, 'mac-dock');
      try { dockWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: fullscreenRevealEnabled }); } catch { }
      const shellHtmlPath = path.join(path.dirname(htmlPath), 'taskbar-shell.html');
      dockWin.loadFile(fs.existsSync(shellHtmlPath) ? shellHtmlPath : htmlPath, { query: { role: 'mac-dock', displayId: String(displayId) } });

      dockWin.webContents.on('did-finish-load', () => {
        if (dockWin.isDestroyed() || this.macDockWindows.get(displayId) !== dockWin) return;
        const liveDisplay = screen.getAllDisplays().find(d => d.id === displayId);
        const current = this.settings.customTaskbar;
        if (!liveDisplay || !current?.enabled || !this.isMacTahoeDesktop(current)) return;
        const liveBounds = this.getMacDockBounds(liveDisplay, current);
        this.windowController.commitBounds(displayId, dockWin, liveBounds, liveDisplay, 'mac-dock:loaded', 'TaskbarManager', { isMacDock: true });
        this.sendDisplayInfo(dockWin, liveDisplay, screen.getPrimaryDisplay().id);
        dockWin.webContents.send('taskbar:settings-updated', this.buildRendererTaskbarSettings());
        if (this.cachedWindows) dockWin.webContents.send('taskbar:windows-updated', this.cachedWindows);
        if (this.cachedTrayApps) dockWin.webContents.send('taskbar:tray-apps-updated', this.cachedTrayApps);
        if (this.cachedBackdropTone) {
          dockWin.webContents.send('taskbar:backdrop-tone-updated', this.resolveBackdropToneForDisplay(dockWin, liveDisplay, this.cachedBackdropTone));
        }
        const dockMode = this.getMacDockVisibilityMode(current);
        const visible = !this.lastFullscreenByDisplay.get(displayId) &&
          (dockMode === 'always' ||
            (dockMode === 'smart' && (!this.macDockCovered.has(displayId) || this.macDockPeek.has(displayId))) ||
            this.macDockRevealedDisplays.has(displayId));
        dockWin.webContents.send('taskbar:visibility-state', { visible });
        dockWin.webContents.send('taskbar:set-revealed', visible);
        try { dockWin.webContents.setBackgroundThrottling(!visible); } catch { }
        this.syncMacDockCoverage(liveDisplay);
        this.pushWallpaperBackdropToDock(displayId);
        try { dockWin.webContents.send('taskbar:request-geometry'); } catch { }
      });
      dockWin.on('closed', () => {
        if (this.macDockWindows.get(displayId) === dockWin) {
          this.macDockWindows.delete(displayId);
          const state = this.displayMap.get(displayId);
          if (state) state.macDockWindow = null;
        }
      });
      this.macDockWindows.set(displayId, dockWin);
      st.macDockWindow = dockWin;
    }
  }

  createWindows() {
    const tbCfg = this.settings.customTaskbar || {};
    if (!tbCfg.enabled) return;
    const isMacTahoe = this.isMacTahoeDesktop(tbCfg);
    const allDisplays = tbCfg.allDisplays !== false;
    const displays = screen.getAllDisplays();
    const primaryDisplay = screen.getPrimaryDisplay();
    const dockDisplays = allDisplays ? displays : [primaryDisplay];
    const barDisplays = isMacTahoe ? [primaryDisplay] : dockDisplays;
    const autoHide = tbCfg.autoHide !== false;
    const fullscreenRevealEnabled = String(tbCfg.style || tbCfg.look || '').toLowerCase() === 'macos-tahoe-dock' && tbCfg.fullscreenEdgeReveal !== false;
    const htmlPath = path.join(__dirname, '../renderer/taskbar.html');

    const dockIds = new Set(dockDisplays.map(d => d.id));
    const barIds = new Set(barDisplays.map(d => d.id));
    for (const slot of Array.from(this.popupSlots.values())) {
      const keep = slot.surface === 'mac-dock' ? dockIds.has(slot.displayId) : barIds.has(slot.displayId);
      if (!keep) {
        this._deletePopupSlot(slot);
      }
    }
    for (const [id, win] of this.windows.entries()) {
      if (!barIds.has(id)) {
        if (win && !win.isDestroyed()) win.destroy();
        this.windows.delete(id);
        this.clearBarSurfaceState(id);
        if (!dockIds.has(id)) {
          this.clearDisplayState(id);
        }
      }
    }

    for (const d of dockDisplays) {
      const st = this._ensureDisplayState(d, primaryDisplay.id);
      if (st.lifecycleState === 'inactive' || st.lifecycleState === 'disposing') {
        this._setDisplayLifecycle(d.id, 'creating', 'createWindows');
      }
    }

    for (const display of barDisplays) {
      const st = this._ensureDisplayState(display, primaryDisplay.id);
      if (st.lifecycleState === 'inactive' || st.lifecycleState === 'disposing') {
        this._setDisplayLifecycle(display.id, 'creating', 'createWindows');
      }
      const barOpts = this.getBarBoundsOpts(display, tbCfg);
      const spawnBounds = this.windowController.computeBarBounds(display, tbCfg, barOpts) || {
        x: display.bounds.x,
        y: (this.getEffectivePosition(tbCfg) === 'top') ? display.bounds.y : (display.bounds.y + display.bounds.height - 64),
        width: display.bounds.width,
        height: 64
      };
      st.barBounds = spawnBounds;

      if (this.windows.has(display.id)) {
        const existing = this.windows.get(display.id);
        if (existing && !existing.isDestroyed()) {
          this.windowController.commitBounds(display.id, existing, spawnBounds, display, 'createWindows:existing', 'TaskbarManager');
          try { existing.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: fullscreenRevealEnabled }); } catch { }
          st.barWindow = existing;
          continue;
        }
      }

      const { x, y: winY, width, height: spawnHeight } = spawnBounds;

      const win = new BrowserWindow({
        title: `MeNotch Taskbar - Display ${display.id}`,
        x,
        y: winY,
        width,
        height: spawnHeight,
        minHeight: 1,
        frame: false,
        // Never flash over titlebar controls before AppBar reservation is proven or at pre-commit mixed-DPI size.
        show: !isMacTahoe && Number(display.scaleFactor || 1) === 1,
        transparent: true,
        roundedCorners: false,
        alwaysOnTop: true,
        skipTaskbar: true,
        resizable: false,
        hasShadow: false,
        focusable: false,
        backgroundColor: '#00000000',
        webPreferences: {
          preload: path.join(__dirname, '../renderer/taskbar-preload.js'),
          contextIsolation: true,
          nodeIntegration: false,
          backgroundThrottling: Boolean(autoHide)
        }
      });

      try {
        if (!this.lastFullscreenByDisplay.get(display.id)) {
          const barLevel = isMacTahoe ? 'screen-saver' : 'status';
          this.windowController.commitZOrder(display.id, win, true, barLevel, 'createWindows');
        }
        win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: fullscreenRevealEnabled });
      } catch (err) {
        console.warn('[TaskbarManager] createWindows zOrder warning:', err?.message || err);
      }

      const dId = display.id;
      this.windowController.commitBounds(dId, win, spawnBounds, display, 'createWindows:initial', 'TaskbarManager');
      win.once('ready-to-show', () => {
        if (win.isDestroyed()) return;
        const liveDisp = screen.getAllDisplays().find(d => d.id === dId) || display;
        const liveBounds = this.windowController.computeBarBounds(liveDisp, this.settings?.customTaskbar || {}, this.getBarBoundsOpts(liveDisp, this.settings?.customTaskbar || {})) || spawnBounds;
        this.windowController.commitBounds(dId, win, liveBounds, liveDisp, 'createWindows:ready-to-show', 'TaskbarManager');
      });

      const shellHtmlPath = path.join(path.dirname(htmlPath), 'taskbar-shell.html');
      win.loadFile(fs.existsSync(shellHtmlPath) ? shellHtmlPath : htmlPath, { query: { role: 'bar', displayId: String(dId) } });

      // Initial click-through: keep ignoreMouseState synchronized with BrowserWindow
      this.setWinIgnoreMouse(win, dId, true, 'bar');

      win.webContents.on('did-fail-load', (_event, errorCode, errorDescription) => {
        console.warn(`[TaskbarManager] Taskbar renderer load failed on display ${dId}: ${errorCode} ${errorDescription}`);
        this.readyDisplays.delete(dId);
        this.loadedDisplays.delete(dId);
        this._setDisplayLifecycle(dId, 'fallback', 'did-fail-load');
        if ((this.settings?.customTaskbar?.nativeTaskbar || 'hide') !== 'keep') {
          this.handleNativeTaskbarVisibilityFailure(`Taskbar renderer failed to load on display ${dId}: ${errorDescription || errorCode}`);
        }
      });

      win.webContents.on('render-process-gone', (_event, details) => {
        console.warn(`[TaskbarManager] Taskbar renderer crashed on display ${dId}:`, details?.reason || 'unknown');
        this.readyDisplays.delete(dId);
        this.loadedDisplays.delete(dId);
        this._setDisplayLifecycle(dId, 'fallback', 'render-process-gone');
        if ((this.settings?.customTaskbar?.nativeTaskbar || 'hide') !== 'keep') {
          this.handleNativeTaskbarVisibilityFailure(`Taskbar renderer exited unexpectedly on display ${dId}: ${details?.reason || 'gone'}`);
        }
      });

      win.webContents.on('did-finish-load', () => {
        if (!win.isDestroyed()) {
          this.loadedDisplays.add(dId);
          const livePrimary = screen.getPrimaryDisplay();
          const liveDisplay = screen.getAllDisplays().find(d => d.id === dId) || display;
          this.sendDisplayInfo(win, liveDisplay, livePrimary.id);
          win.webContents.send('taskbar:settings-updated', this.buildRendererTaskbarSettings());
          if (this.cachedMedia) win.webContents.send('taskbar:media-updated', this.cachedMedia);
          if (this.cachedTimer) win.webContents.send('taskbar:timer-updated', this.cachedTimer);
          if (this.cachedVolume) win.webContents.send('taskbar:volume-updated', this.cachedVolume);
          if (this.cachedBackdropTone) {
            win.webContents.send('taskbar:backdrop-tone-updated', this.resolveBackdropToneForDisplay(win, liveDisplay, this.cachedBackdropTone));
          }
          if (this._nativeTaskbarFallback) {
            win.webContents.send('taskbar:native-fallback', {
              active: true,
              reason: this._nativeFallbackReason || 'Native taskbar fallback active'
            });
          }
          const isFs = Boolean(this.lastFullscreenByDisplay.get(dId));
          const current = this.settings.customTaskbar || {};
          const isMac = this.isMacTahoeDesktop(current);
          const dispNow = screen.getAllDisplays().find(d => d.id === dId);
          const canShowMacTop = !isMac || (!this.suppressedMacTopDisplays.has(dId) && (!dispNow || this.isMacTopWorkAreaVerified(dId, dispNow, current)));
          const shouldStayVisible = current.enabled && canShowMacTop && !isFs && (
            isMac ||
            current.autoHide === false ||
            this.revealedDisplays.has(dId) ||
            this.hoveredDisplays.has(dId) ||
            this.hasSurfacePopup(dId, 'bar') ||
            this.hasSurfacePreview(dId, 'bar')
          );
          if (shouldStayVisible) {
            this.windowController.commitVisibility(dId, win, true, 'did-finish-load');
            this.windowController.commitZOrder(dId, win, true, this.getBarZOrderLevel(current), 'did-finish-load');
            this.setWinIgnoreMouse(win, dId, false, 'bar');
            try { win.webContents.setBackgroundThrottling(false); } catch { }
            win.webContents.send('taskbar:visibility-state', { visible: true });
            win.webContents.send('taskbar:set-revealed', true);
            this.revealedDisplays.add(dId);
          } else {
            this.revealedDisplays.delete(dId);
            win.webContents.send('taskbar:set-revealed', false);
            win.webContents.send('taskbar:visibility-state', { visible: false });
            try { win.webContents.setBackgroundThrottling(true); } catch { }
            this.setWinIgnoreMouse(win, dId, true, 'bar');
          }
        }
      });

      win.on('blur', () => {
        if (win && !win.isDestroyed()) {
          try {
            win.setFocusable(false);
          } catch (err) {
            console.warn('[TaskbarManager] blur setFocusable(false) failed:', err?.message || err);
          }
          try {
            this.onCursorPoint(screen.getCursorScreenPoint());
          } catch { }
        }
      });

      win.on('closed', () => {
        if (this.windows.get(dId) === win) {
          this.windows.delete(dId);
          this.clearBarSurfaceState(dId);
          const hasLiveDisplay = screen.getAllDisplays().some(d => d.id === dId);
          if (!hasLiveDisplay && !this.macDockWindows.has(dId)) {
            this.clearDisplayState(dId);
          }
        }
      });

      this.windows.set(dId, win);
      st.barWindow = win;
      console.log(`[TaskbarManager] Taskbar bar spawned (lazy popup) for display ${dId} at:`, spawnBounds);
    }
    this.syncMacTopSurfaceSafety(barDisplays, tbCfg, 'create-windows');
    this.syncMacDockWindows(dockDisplays, htmlPath, tbCfg);
    if (barDisplays.length > 0 && !this._popupPrewarmScheduled) {
      this._popupPrewarmScheduled = true;
      const primaryBarDisplay = barDisplays[0];
      const t = setTimeout(() => {
        this._popupPrewarmTimer = null;
        if (this.isDestroyed) return;
        try {
          const liveDisp = screen.getAllDisplays().find(d => d.id === primaryBarDisplay.id) || screen.getPrimaryDisplay();
          const slot = this._getPopupSlot(liveDisp.id, 'bar', false);
          if (!slot?.window || slot.window.isDestroyed()) {
            this._createPopupWindowForDisplay(liveDisp, htmlPath, this.getTaskbarSettings?.() || tbCfg, 'bar');
          }
        } catch (err) {
          console.warn('[TaskbarManager] Popup idle prewarm failed:', err?.message || err);
        }
      }, 1600);
      if (typeof t.unref === 'function') t.unref();
      this._popupPrewarmTimer = t;
    }
  }

  setWinBoundsIfChanged(win, nextBounds, eventName = 'setWinBoundsIfChanged') {
    if (!win || win.isDestroyed() || !nextBounds) return;
    const displayId = this.getDisplayIdForWindow(win);
    const display = screen.getAllDisplays().find(d => d.id === displayId) || screen.getPrimaryDisplay();
    const isPopup = Boolean(this._resolvePopupSlotForWindow(win));
    const isMacDock = Boolean(this.macDockWindows.get(displayId) === win);
    this.windowController.commitBounds(displayId, win, nextBounds, display, eventName, 'TaskbarManager', { isPopup, isMacDock });
  }

  updateBounds() {
    const tbCfg = this.settings.customTaskbar || {};
    if (!tbCfg.enabled) return;
    const displays = screen.getAllDisplays();
    const primary = screen.getPrimaryDisplay();
    // A preview must use the Dock's new position in the same layout pass.
    for (const [id, dock] of this.macDockWindows) {
      const display = displays.find(d => d.id === id);
      if (!display || dock.isDestroyed()) continue;
      const bounds = this.getMacDockBounds(display, tbCfg);
      if (!bounds) continue;
      this.windowController.commitBounds(id, dock, bounds, display, 'updateBounds:mac-dock', 'TaskbarManager', { isMacDock: true });
      this.syncMacDockCoverage(display);
    }
    for (const [displayId, win] of this.windows.entries()) {
      if (!win || win.isDestroyed()) continue;
      const display = displays.find(d => d.id === displayId);
      if (!display) continue;
      const st = this._ensureDisplayState(display, primary.id);
      const status = this.workAreaStatusByDisplay.get(displayId);
      const opts = this.getBarBoundsOpts(display, tbCfg);
      const nextBounds = status?.reservedConfirmed && status.requestedWork
        ? this.windowController.computeBarBoundsFromPhysicalRect(display, status.requestedWork, tbCfg, {
            ...opts, screenToDipRect: r => screen.screenToDipRect(win, r)
          })
        : this.windowController.computeBarBounds(display, tbCfg, opts);
      if (nextBounds) {
        st.barBounds = nextBounds;
        this.windowController.commitBounds(displayId, win, nextBounds, display, 'updateBounds', 'TaskbarManager');
        const hwnd = this.getHwndString(win);
        if (this.isMacTahoeDesktop(tbCfg) && process.env.MENOTCH_NATIVE_ACRYLIC === '1') {
          this._clipMacBarWindow(win, display);
        } else if (hwnd && this._clippedWindows?.has(hwnd)) {
          this._syncNativeWindowClip(win, display, hwnd, 12, false).catch(() => { });
        }
      }
    }
    for (const slot of this.popupSlots.values()) {
      const pWin = slot?.window;
      if (!pWin || pWin.isDestroyed()) continue;
      const displayId = slot.displayId;
      const display = displays.find(d => d.id === displayId);
      const st = this.displayMap.get(displayId);
      if (!display || !slot.open || !slot.anchorReq) continue;
      const popupFromMacDock = slot.surface === 'mac-dock';
      const popupAnchorWin = popupFromMacDock ? this.macDockWindows.get(displayId) : this.windows.get(displayId);
      const popupAnchorBounds = popupAnchorWin && !popupAnchorWin.isDestroyed()
        ? popupAnchorWin.getBounds()
        : st?.barBounds;
      const nextPopBounds = this.windowController.computePopupBounds(display, popupAnchorBounds, {
        ...slot.anchorReq,
        position: popupFromMacDock ? 'bottom' : this.getEffectivePosition(tbCfg),
        dockReserveHeight: popupFromMacDock ? this.windowController.getMacDockReserveHeight(tbCfg) : this.getWorkAreaReserveHeight(tbCfg)
      });
      if (nextPopBounds) {
        slot.bounds = nextPopBounds;
        this.windowController.commitPopupBounds(displayId, pWin, nextPopBounds, display, 'updateBounds:popup', 'TaskbarManager');
        const pHwnd = this.getHwndString(pWin);
        if (pHwnd && this._clippedWindows?.has(pHwnd)) {
          const pSpec = POPUP_SPECS[slot.kind] || { cornerRadius: 12 };
          const pid = slot.anchorReq?.popupId ?? null;
          const crid = String(slot.anchorReq?.clientReqId || '');
          this._syncNativeWindowClip(
            pWin,
            display,
            pHwnd,
            Math.max(0, Number(pSpec.cornerRadius || 12)),
            true,
            () => slot.anchorReq?.popupId === pid &&
                  (!crid || slot.anchorReq?.clientReqId === crid)
          ).catch(() => { });
        }
      }
    }
  }

  setWinIgnoreMouse(win, displayId, ignore, role = null) {
    if (!win || win.isDestroyed()) return;
    const slot = this._resolvePopupSlotForWindow(win);
    const resolvedRole = role || (slot ? `popup:${slot.surface}` :
      this.macDockWindows.get(displayId) === win ? 'mac-dock' : 'bar');
    const stateKey = `${displayId}:${resolvedRole}`;
    this.mouseStateByWindow ||= new WeakMap();
    if (this.mouseStateByWindow.get(win) === ignore && this.ignoreMouseState.get(stateKey) === ignore) return;
    try {
      // Pure pass-through without { forward: true } prevents OS WM_MOUSEMOVE forwarding floods
      win.setIgnoreMouseEvents(Boolean(ignore));
      this.mouseStateByWindow.set(win, ignore);
      this.ignoreMouseState.set(stateKey, ignore);
      if (resolvedRole === 'bar') this.ignoreMouseState.set(displayId, ignore);
    } catch (err) {
      console.warn('[TaskbarManager] setIgnoreMouseEvents failed:', err?.message || err);
    }
  }

  getDisplayIdForWindow(win) {
    for (const [displayId, w] of this.windows.entries()) {
      if (w === win) return displayId;
    }
    const slot = this._resolvePopupSlotForWindow(win);
    if (slot) return slot.displayId;
    for (const [displayId, dockWin] of this.macDockWindows.entries()) {
      if (dockWin === win) return displayId;
    }
    return null;
  }

  async pushWallpaperBackdropToDock(displayId, force = false) {
    if (!this.glassBackend) return;
    const dockWin = this.macDockWindows.get(displayId);
    if (!dockWin || dockWin.isDestroyed() || dockWin.webContents.isDestroyed()) return;
    const display = screen.getAllDisplays().find(d => d.id === displayId);
    if (!display) return;
    try {
      const dockBounds = dockWin.getBounds();
      const toneSig = this.cachedBackdropTone
        ? `${this.cachedBackdropTone.tone}:${Math.round((Number(this.cachedBackdropTone.luma) || 0) * 20)}`
        : 'none';
      const reqSig = `${display.id}:${dockBounds.x},${dockBounds.y},${dockBounds.width},${dockBounds.height}|${toneSig}`;
      this._lastDockWallpaperSig ||= new Map();
      if (!force && this._lastDockWallpaperSig.get(displayId) === reqSig) return;
      const backdrop = await this.glassBackend.getWallpaperBackdropForDock(display, dockBounds);
      if (backdrop && !dockWin.isDestroyed() && !dockWin.webContents.isDestroyed()) {
        this._lastDockWallpaperSig.set(displayId, reqSig);
        dockWin.webContents.send('taskbar:wallpaper-backdrop', backdrop);
      }
    } catch { }
  }

  async _syncNativeWindowClip(win, display, hwnd, radiusDip = 12, enable = false, isCurrent = null) {
    if (!hwnd || typeof this.mediaController?.clipWindowRegionAsync !== 'function') {
      return { ok: true, skipped: true };
    }
    this._clipGenByHwnd ||= new Map();
    const clipGen = (this._clipGenByHwnd.get(hwnd) || 0) + 1;
    this._clipGenByHwnd.set(hwnd, clipGen);
    if (!enable) {
      if (!this._clippedWindows?.delete(hwnd)) {
        return { ok: true, cleared: false };
      }
      const res = await this.mediaController.clipWindowRegionAsync(hwnd, 0, 0, 0).catch(() => ({ ok: false }));
      const stillCurrent = clipGen === this._clipGenByHwnd.get(hwnd) && (!isCurrent || isCurrent());
      return { ok: Boolean(res?.ok), cleared: true, staleClip: !stillCurrent };
    }
    if (!win || win.isDestroyed() || !display) {
      return { ok: false, reason: 'clip_target_missing' };
    }
    const bounds = win.getBounds();
    const sf = Number(display.scaleFactor || 1);
    const physRect = this.dipToPhysForDisplay(display, win, bounds);
    const cw = physRect ? physRect.width : Math.round(bounds.width * sf);
    const ch = physRect ? physRect.height : Math.round(bounds.height * sf);
    const radPx = Math.max(0, Math.round(Number(radiusDip || 0) * sf));
    this._clippedWindows?.add(hwnd);
    const res = await this.mediaController.clipWindowRegionAsync(hwnd, cw, ch, radPx).catch(() => ({ ok: false }));
    const stillCurrent = clipGen === this._clipGenByHwnd.get(hwnd) && (!isCurrent || isCurrent());
    if (!stillCurrent) {
      return { ok: false, staleClip: true };
    }
    return { ok: Boolean(res?.ok), clipped: true };
  }

  _clipMacBarWindow(win, display) {
    if (!win || win.isDestroyed() || !display) return;
    const hwnd = this.getHwndString(win);
    if (!hwnd) return;
    this._syncNativeWindowClip(win, display, hwnd, 12, true).catch(() => { });
  }

  async applyPopupGlass(displayId, expectedPopupId = null, expectedClientReqId = '', opts = {}) {
    if (!this.mediaController || !this.glassBackend) {
      return { active: false, state: 'FALLBACK_ACTIVE', backend: 'css-fallback', hwnd: '', popupId: expectedPopupId, fallbackConfirmed: true };
    }
    const targetSurface = opts?.surface ? this._normPopupSurface(opts.surface) : null;
    let slot = targetSurface ? this._getPopupSlot(displayId, targetSurface) : null;
    if (!slot && (expectedPopupId != null || expectedClientReqId)) {
      slot = this._getPopupSlotsForDisplay(displayId).find(s =>
        (expectedPopupId != null && s.anchorReq?.popupId === expectedPopupId) ||
        (expectedClientReqId && s.anchorReq?.clientReqId === expectedClientReqId)
      ) || null;
    }
    if (!slot) {
      slot = this._getPopupSlotsForDisplay(displayId).find(s => s?.window && !s.window.isDestroyed() && (s.open || s.phase !== 'CLOSED'))
        || this._getPopupSlot(displayId, 'bar')
        || this._getPopupSlot(displayId, 'mac-dock');
    }
    const pWin = slot?.window || null;
    const pHwnd = this.getHwndString(pWin);
    const activePopupId = slot?.anchorReq?.popupId ?? null;
    const activeClientReqId = String(slot?.anchorReq?.clientReqId || '');
    const targetPopupId = expectedPopupId ?? activePopupId;
    const targetClientReqId = expectedClientReqId || activeClientReqId;
    const isCurrent = () => {
      if (!slot || !pWin || pWin.isDestroyed() || slot.window !== pWin) return false;
      if (slot.phase === 'CLOSING' || slot.phase === 'CLOSED') return false;
      if (expectedPopupId != null && slot.anchorReq?.popupId !== expectedPopupId) return false;
      if (expectedClientReqId && slot.anchorReq?.clientReqId !== expectedClientReqId) return false;
      return true;
    };
    if (!pWin || pWin.isDestroyed() || !pHwnd || !isCurrent()) {
      return {
        active: false,
        state: 'CANCELLED',
        backend: 'css-fallback',
        hwnd: pHwnd,
        popupId: targetPopupId,
        clientReqId: targetClientReqId,
        cancelled: true
      };
    }

    const tbCfg = this.settings.customTaskbar || {};
    const display = screen.getAllDisplays().find(d => d.id === displayId);
    const pKind = String(slot?.kind || '');
    const pSpec = POPUP_SPECS[pKind] || { requiresAcrylic: true };
    const isMacTahoe = this.isMacTahoeDesktop(tbCfg) && tbCfg.enabled;
    const isMacDualQuickSettings = Boolean(isMacTahoe && pKind === 'quick-settings');
    const roleForPopup = (!isMacTahoe || pSpec.requiresAcrylic === false || isMacDualQuickSettings) ? 'off' : 'popup';
    const baseTone = this.cachedBackdropTone || { tone: 'dark', luma: 0.25 };
    const pTone = display ? this.resolveBackdropToneForDisplay(pWin, display, baseTone) : baseTone;
    const scopeMeta = {
      popupId: targetPopupId,
      clientReqId: targetClientReqId,
      surfaceRole: 'popup',
      isCurrent
    };

    const materialTimeoutMs = Number(opts?.materialTimeoutMs) > 0 ? Number(opts.materialTimeoutMs) : 140;
    let timedOut = false;
    let popupRes = await Promise.race([
      this.glassBackend.applyWindowBackdrop(pWin, pHwnd, roleForPopup, tbCfg, pTone, scopeMeta),
      new Promise((resolve) => setTimeout(() => {
        timedOut = true;
        resolve({ timedOut: true, active: false, hwnd: pHwnd, popupId: targetPopupId, clientReqId: targetClientReqId });
      }, materialTimeoutMs))
    ]);

    if (!isCurrent()) {
      return {
        active: false,
        state: 'CANCELLED',
        backend: popupRes?.backend || 'css-fallback',
        hwnd: pHwnd,
        popupId: targetPopupId,
        clientReqId: targetClientReqId,
        cancelled: true
      };
    }

    if (timedOut && roleForPopup === 'popup') {
      // Native Acrylic did not confirm within the budget: cancel the slow request and enforce safe optical fallback before reveal.
      this.glassBackend.cancelPendingForHwnd?.(pHwnd, targetPopupId);
      popupRes = await Promise.race([
        this.glassBackend.applyWindowBackdrop(pWin, pHwnd, 'off', tbCfg, pTone, scopeMeta),
        new Promise((resolve) => setTimeout(() => resolve({
          active: false,
          state: 'FALLBACK_ACTIVE',
          backend: 'css-fallback',
          hwnd: pHwnd,
          popupId: targetPopupId,
          clientReqId: targetClientReqId
        }), 60))
      ]);
      if (isCurrent() && !pWin.isDestroyed() && pWin.webContents && !pWin.webContents.isDestroyed()) {
        try {
          pWin.webContents.send('taskbar:native-acrylic-state', {
            active: false,
            state: 'FALLBACK_ACTIVE',
            role: 'popup',
            backend: 'css-fallback',
            reason: 'native_acrylic_timeout_fallback',
            hwnd: pHwnd,
            popupId: targetPopupId,
            clientReqId: targetClientReqId
          });
        } catch { }
      }
      popupRes = {
        ...popupRes,
        active: false,
        state: 'FALLBACK_ACTIVE',
        backend: 'css-fallback',
        fallbackConfirmed: true,
        timedOutFallback: true
      };
    }

    if (popupRes?.cancelled || !isCurrent()) {
      return {
        active: false,
        state: 'CANCELLED',
        backend: popupRes?.backend || 'css-fallback',
        hwnd: pHwnd,
        popupId: targetPopupId,
        clientReqId: targetClientReqId,
        cancelled: true
      };
    }

    try { pWin.setHasShadow(false); } catch { }
    if (isMacTahoe) {
      const wantClip = Boolean(popupRes?.active && display);
      const radDip = Math.max(0, Number(pSpec.cornerRadius || 12));
      const clipRes = await this._syncNativeWindowClip(pWin, display, pHwnd, radDip, wantClip, isCurrent);
      if (clipRes?.staleClip || !isCurrent()) {
        return {
          active: false,
          state: 'CANCELLED',
          backend: popupRes?.backend || 'css-fallback',
          hwnd: pHwnd,
          popupId: targetPopupId,
          clientReqId: targetClientReqId,
          cancelled: true
        };
      }
    }
    return {
      ...popupRes,
      fallbackConfirmed: Boolean(!popupRes?.active && (popupRes?.state === 'FALLBACK_ACTIVE' || popupRes?.fallbackConfirmed)),
      hwnd: pHwnd,
      popupId: targetPopupId,
      clientReqId: targetClientReqId
    };
  }

  async applyDisplayGlass(displayId) {
    if (!this.mediaController) return { active: false };
    const win = this.windows.get(displayId);
    const hwnd = this.getHwndString(win);
    const tbCfg = this.settings.customTaskbar || {};
    const display = screen.getAllDisplays().find(d => d.id === displayId);
    const firstLivePopup = this._getPopupSlotsForDisplay(displayId).find(s => s?.window && !s.window.isDestroyed())?.window || null;
    const resolvedTone = (display && this.cachedBackdropTone)
      ? this.resolveBackdropToneForDisplay(win || this.macDockWindows.get(displayId) || firstLivePopup, display, this.cachedBackdropTone)
      : (this.cachedBackdropTone || { tone: 'dark', luma: 0.25 });

    if (this.isMacTahoeDesktop(tbCfg) && tbCfg.enabled && this.glassBackend) {
      let barRes = { active: false };
      let popupRes = { active: false };
      const dockWin = this.macDockWindows.get(displayId);
      if (dockWin && !dockWin.isDestroyed() && !dockWin.webContents.isDestroyed()) {
        if (display && this.cachedBackdropTone) {
          try {
            dockWin.webContents.send('taskbar:backdrop-tone-updated', this.resolveBackdropToneForDisplay(dockWin, display, this.cachedBackdropTone));
          } catch { }
        }
        this.pushWallpaperBackdropToDock(displayId);
      }
      if (hwnd) {
        barRes = await this.glassBackend.applyWindowBackdrop(win, hwnd, 'bar', tbCfg, resolvedTone);
        if (barRes?.active) {
          this._clippedWindows?.add(hwnd);
          this._clipMacBarWindow(win, display);
        } else if (this._clippedWindows?.delete(hwnd) && typeof this.mediaController?.clipWindowRegionAsync === 'function') {
          this.mediaController.clipWindowRegionAsync(hwnd, 0, 0, 0).catch(() => { });
        }
      }
      for (const slot of this._getPopupSlotsForDisplay(displayId)) {
        if (slot?.window && !slot.window.isDestroyed()) {
          popupRes = await this.applyPopupGlass(displayId, slot.anchorReq?.popupId ?? null, String(slot.anchorReq?.clientReqId || ''), { surface: slot.surface });
        }
      }
      return { bar: barRes, popup: popupRes, active: Boolean(barRes?.active || popupRes?.active) };
    }

    if (this.glassBackend && hwnd) {
      await this.glassBackend.applyWindowBackdrop(win, hwnd, 'off', tbCfg, resolvedTone);
    }
    if (this.glassBackend) {
      for (const slot of this._getPopupSlotsForDisplay(displayId)) {
        if (slot?.window && !slot.window.isDestroyed()) {
          await this.applyPopupGlass(displayId, slot.anchorReq?.popupId ?? null, String(slot.anchorReq?.clientReqId || ''), { surface: slot.surface });
        }
      }
    }

    if (typeof this.mediaController.setWindowGlass !== 'function') return;
    if (!hwnd) return;

    // Non-Mac modes: keep legacy Win32 SetWindowRgn off unless MENOTCH_NATIVE_ACRYLIC=1
    if (process.env.MENOTCH_NATIVE_ACRYLIC !== '1') {
      if (typeof this.mediaController?.clipWindowRegionAsync === 'function') {
        this.mediaController.clipWindowRegionAsync(hwnd, 0, 0, 0).catch(() => { });
      }
      const prevSig = this.lastGlassSigByDisplay.get(displayId);
      if (prevSig && prevSig !== 'off') {
        this.lastGlassSigByDisplay.set(displayId, 'off');
        this.mediaController.setWindowGlass(hwnd, false);
      } else {
        this.lastGlassSigByDisplay.set(displayId, 'off');
      }
      return;
    }

    const lgCfg = tbCfg.liquidGlass || {};
    const osTransOk = this.mediaController?.osTransparency !== false;
    const glassOn = Boolean(!this.isMacTahoeDesktop(tbCfg) && tbCfg.enabled && tbCfg.theme === 'liquid-glass' && lgCfg.enabled !== false && osTransOk);
    const popupOpen = this.hasAnyOpenPopup(displayId) || this.hoverPreviewDisplays.has(displayId);
    const isVisibleDock = (tbCfg.autoHide === false) || this.revealedDisplays.has(displayId);
    const isFullscreenHidden = Boolean(this.lastFullscreenByDisplay.get(displayId));

    if (!glassOn || popupOpen || !isVisibleDock || isFullscreenHidden) {
      if (this.lastGlassSigByDisplay.get(displayId) !== 'off') {
        this.lastGlassSigByDisplay.set(displayId, 'off');
        this.mediaController.setWindowGlass(hwnd, false);
      }
      return;
    }

    const rawRects = this.dockRects.get(displayId);
    if (!Array.isArray(rawRects) || rawRects.length === 0) return;
    const sf = (display && Number(display.scaleFactor) > 0) ? Number(display.scaleFactor) : 1;

    const scaledRects = rawRects
      .filter(r => r && r.width > 8 && r.height > 8)
      .map(r => ({
        x: Math.max(0, Math.round(r.left * sf)),
        y: Math.max(0, Math.round(r.top * sf)),
        w: Math.round(r.width * sf),
        h: Math.round(r.height * sf)
      }));

    if (scaledRects.length === 0) return;
    const isFull = (tbCfg.style === 'full' || tbCfg.style === 'edge-to-edge' || tbCfg.theme === 'win11-bar');
    const radiusPx = isFull ? 0 : Math.round(Number(lgCfg.cornerRadius !== undefined ? lgCfg.cornerRadius : 22) * sf);
    const finish = String(lgCfg.finish || 'adaptive');
    const colHex = finish === 'pearl' ? '8EF6F4F0' : finish === 'clear' ? '44201A18' : finish === 'tinted' ? '582E2014' : '54201C1A';
    const sig = `${hwnd}|${radiusPx}|${colHex}|${scaledRects.map(r => `${r.x},${r.y},${r.w},${r.h}`).join(';')}`;
    if (this.lastGlassSigByDisplay.get(displayId) === sig) return;
    this.lastGlassSigByDisplay.set(displayId, sig);
    this.diagGlassOpsCount = (this.diagGlassOpsCount || 0) + 1;
    this.mediaController.setWindowGlass(hwnd, true, scaledRects, radiusPx, false, colHex);
  }

  _settlePopupRendererReadyWaiter(slotKey, ready = true, reason = '') {
    const entry = this._pendingPopupRendererReadyResolvers?.get(slotKey);
    if (!entry) return;
    clearTimeout(entry.timer);
    this._pendingPopupRendererReadyResolvers.delete(slotKey);
    entry.resolve({ ready: Boolean(ready), reason });
  }

  _waitPopupRendererReady(slotKey, pWin, timeoutMs = 450) {
    if (this.popupReadyDisplays.has(slotKey)) {
      return Promise.resolve({ ready: true, reason: 'already_ready' });
    }
    if (!pWin || pWin.isDestroyed()) {
      return Promise.resolve({ ready: false, reason: 'window_destroyed' });
    }
    this._settlePopupRendererReadyWaiter(slotKey, false, 'superseded');
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this._pendingPopupRendererReadyResolvers.delete(slotKey);
        resolve({ ready: this.popupReadyDisplays.has(slotKey), reason: 'renderer_ready_timeout' });
      }, timeoutMs);
      if (typeof timer.unref === 'function') timer.unref();
      this._pendingPopupRendererReadyResolvers.set(slotKey, { timer, resolve });
    });
  }

  _settlePopupContentWaiter(popupId, status = 'cancelled', extra = {}) {
    if (!popupId || !this._pendingPopupContentResolvers) return false;
    const entry = this._pendingPopupContentResolvers.get(popupId);
    if (!entry) return false;
    clearTimeout(entry.timer);
    this._pendingPopupContentResolvers.delete(popupId);
    entry.resolve({
      status,
      ready: status === 'confirmed',
      timedOut: status === 'timed_out',
      cancelled: status === 'cancelled',
      failed: status === 'failed',
      ...extra
    });
    return true;
  }

  _waitPopupContentReady(popupId, timeoutMs = 150, opts = {}) {
    if (!this._pendingPopupContentResolvers) this._pendingPopupContentResolvers = new Map();
    if (this._pendingPopupContentResolvers.has(popupId)) {
      this._settlePopupContentWaiter(popupId, 'cancelled', { reason: 'replaced_waiter' });
    }
    const pWin = opts?.win;
    if (pWin && (pWin.isDestroyed() || pWin.webContents?.isDestroyed())) {
      return Promise.resolve({ status: 'failed', ready: false, timedOut: false, cancelled: false, failed: true, reason: 'window_destroyed' });
    }
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this._settlePopupContentWaiter(popupId, 'timed_out', { reason: 'content_ready_timeout' });
      }, timeoutMs);
      if (typeof timer.unref === 'function') timer.unref();
      this._pendingPopupContentResolvers.set(popupId, {
        timer,
        resolve,
        slotKey: String(opts?.slotKey || ''),
        displayId: opts?.displayId ?? null,
        clientReqId: String(opts?.clientReqId || '')
      });
    });
  }

  openPopup(displayId, popupReq = {}) {
    const popupId = ++this.popupSequence;
    const reqKind = String(popupReq.kind || 'flyout');
    const spec = POPUP_SPECS[reqKind] || { width: 360, height: 320, cornerRadius: 10, requiresAcrylic: true };
    popupReq = {
      ...popupReq,
      popupId,
      width: Number(popupReq.width) > 0 ? Number(popupReq.width) : spec.width,
      height: Number(popupReq.height) > 0 ? Number(popupReq.height) : spec.height
    };
    const tbCfg = this.settings.customTaskbar || {};
    const display = screen.getAllDisplays().find(d => d.id === displayId);
    const barWin = this.windows.get(displayId);
    const macDockWin = this.macDockWindows.get(displayId);
    const popupFromMacDock = popupReq.anchorSurface === 'mac-dock' || (!barWin && Boolean(macDockWin));
    if (popupFromMacDock && popupReq.anchorSurface !== 'mac-dock') {
      popupReq.anchorSurface = 'mac-dock';
    } else if (!popupFromMacDock && popupReq.anchorSurface !== 'bar') {
      popupReq.anchorSurface = 'bar';
    }
    const targetSurface = popupFromMacDock ? 'mac-dock' : 'bar';
    const clientReqId = String(popupReq.clientReqId || '');
    if (clientReqId && this._consumeCancelledClientReq(displayId, targetSurface, clientReqId)) {
      return { ok: false, reason: 'cancelled_before_open', cancelledEarly: true, clientReqId };
    }
    const anchorWin = popupFromMacDock ? macDockWin : barWin;
    if (!display || !anchorWin || anchorWin.isDestroyed()) return { ok: false, reason: 'display_or_anchor_missing' };

    const slot = this._getPopupSlot(displayId, targetSurface, true);
    const htmlPath = path.join(__dirname, '../renderer/taskbar.html');
    const idleTimer = this._popupIdleTimers?.get(slot.key);
    if (idleTimer) {
      clearTimeout(idleTimer);
      this._popupIdleTimers.delete(slot.key);
    }
    const pWin = this._createPopupWindowForDisplay(display, htmlPath, tbCfg, targetSurface);
    if (!pWin || pWin.isDestroyed()) return { ok: false, reason: 'popup_window_missing' };
    try { pWin.webContents.setBackgroundThrottling(false); } catch { }

    // Only close older open popups on OTHER displays belonging to the SAME surface role
    // so bottom dock previews/menus never disturb an open upper bar popup/Control Center/Notch.
    for (const otherSlot of Array.from(this.popupSlots.values())) {
      if (otherSlot && otherSlot.surface === targetSurface && otherSlot.displayId !== displayId &&
          (otherSlot.open || (otherSlot.window && !otherSlot.window.isDestroyed() && otherSlot.window.isVisible()))) {
        this.closePopup(otherSlot.displayId, { silentConceal: true, callerSurface: targetSurface });
      }
    }

    // Cancel any older pending content/material waiters belonging ONLY to this surface slot
    if (this._pendingPopupContentResolvers) {
      for (const [oldPid, entry] of Array.from(this._pendingPopupContentResolvers.entries())) {
        if (entry?.slotKey === slot.key && oldPid !== popupId) {
          this._settlePopupContentWaiter(oldPid, 'cancelled', { reason: 'superseded_by_new_popup' });
        }
      }
    }
    const st = this._ensureDisplayState(display, screen.getPrimaryDisplay().id);
    const prevHwnd = this.getHwndString(pWin);
    if (prevHwnd && slot.anchorReq?.popupId && slot.anchorReq.popupId !== popupId) {
      this.glassBackend?.cancelPendingForHwnd?.(prevHwnd, slot.anchorReq.popupId);
    }
    const anchorBounds = anchorWin.getBounds();
    if (!popupFromMacDock) st.barBounds = anchorBounds;
    const nextPopBounds = this.windowController.computePopupBounds(display, anchorBounds, {
      ...popupReq,
      position: popupFromMacDock ? 'bottom' : this.getEffectivePosition(tbCfg),
      dockReserveHeight: popupFromMacDock ? this.windowController.getMacDockReserveHeight(tbCfg) : this.getWorkAreaReserveHeight(tbCfg)
    });
    if (!nextPopBounds) return { ok: false, reason: 'invalid_popup_bounds' };

    if ((this.hoverPreviewSurfaceByDisplay.get(displayId) || targetSurface) === targetSurface) {
      this.hoverPreviewDisplays.delete(displayId);
      this.hoverPreviewSurfaceByDisplay.delete(displayId);
      this.hoverPreviewBounds.delete(displayId);
      if (this.dwmPreviewOwnerKey === slot.key) {
        this.dwmPreviewOwnerDisplayId = null;
        this.dwmPreviewOwnerKey = null;
        try { this.mediaController?.clearDwmPreviews?.(); } catch { }
      }
    }
    slot.phase = 'PREPARING';
    slot.anchorReq = { ...popupReq };
    slot.bounds = nextPopBounds;
    slot.kind = reqKind;
    slot.ownerKey = String(popupReq.ownerKey || reqKind);
    slot.hover = false;
    const asTooltip = Boolean(popupReq.asTooltip);
    slot.open = !asTooltip;
    st.popupWindow = pWin;
    st.popupOpen = this.openPopupDisplays.has(displayId) || this.macDockOpenPopupDisplays.has(displayId) || slot.open;
    if (!asTooltip) {
      if (popupFromMacDock) {
        this.macDockOpenPopupDisplays.add(displayId);
        const dockTimer = this.macDockHideTimers.get(displayId);
        if (dockTimer) { clearTimeout(dockTimer); this.macDockHideTimers.delete(displayId); }
      } else {
        this.openPopupDisplays.add(displayId);
        const barTimer = this.hideTimers.get(displayId);
        if (barTimer) { clearTimeout(barTimer); this.hideTimers.delete(displayId); }
      }
      this.revealSurface(displayId, targetSurface);
    }

    // 1. BOUNDS_COMMITTED while window stays hidden / staged
    this.windowController.commitPopupBounds(displayId, pWin, nextPopBounds, display, 'openPopup:staged', 'TaskbarManager');
    slot.phase = 'BOUNDS_COMMITTED';
    this.setWinIgnoreMouse(pWin, displayId, asTooltip, `popup:${targetSurface}`);
    const isMacTopPopup = !popupFromMacDock && this.isMacTahoeDesktop();
    const isMacDockTopmost = popupFromMacDock && Boolean(this.macDockPeek.has(displayId) || this.getMacDockVisibilityMode() === 'auto-hide' || this.lastFullscreenByDisplay.get(displayId));
    const zLevel = (isMacTopPopup || isMacDockTopmost)
      ? 'screen-saver'
      : ((popupReq.asModal || popupReq.focusable || slot.kind === 'search' || slot.kind === 'wifi-pw')
        ? 'modal-panel'
        : 'pop-up-menu');
    const zRelLevel = (isMacTopPopup || isMacDockTopmost) ? 1 : 0;
    const zRole = `popup:${targetSurface}`;

    const isPopupStillValid = () => Boolean(
      slot.anchorReq &&
      slot.anchorReq.popupId === popupId &&
      (!clientReqId || slot.anchorReq.clientReqId === clientReqId) &&
      !this._isClientReqCancelled(displayId, targetSurface, clientReqId) &&
      slot.window === pWin &&
      slot.phase !== 'CLOSING' &&
      slot.phase !== 'CLOSED'
    );

    const cleanupFailedPopup = (phaseName, reason) => {
      this._settlePopupContentWaiter(popupId, phaseName === 'CLOSED' ? 'cancelled' : 'failed', { reason });
      const curHwnd = this.getHwndString(pWin);
      if (curHwnd) {
        this.glassBackend?.cancelPendingForHwnd?.(curHwnd, popupId);
        this._clipGenByHwnd?.set(curHwnd, (this._clipGenByHwnd.get(curHwnd) || 0) + 1);
      }
      if (slot.anchorReq?.popupId === popupId && slot.window === pWin &&
          slot.phase !== 'CLOSING' && slot.phase !== 'CLOSED') {
        slot.phase = phaseName;
        this.closePopup(displayId, {
          silentConceal: true,
          expectedPopupId: popupId,
          expectedClientReqId: clientReqId,
          callerSurface: targetSurface
        });
      }
    };

    const revealSequence = async () => {
      try {
        if (!isPopupStillValid()) {
          return;
        }
        if (!this.popupReadyDisplays.has(slot.key)) {
          try { if (!pWin.isDestroyed() && pWin.webContents && !pWin.webContents.isDestroyed()) pWin.webContents.setBackgroundThrottling(false); } catch { }
          const rr = await this._waitPopupRendererReady(slot.key, pWin, 2500);
          if (!rr?.ready || !isPopupStillValid()) {
            cleanupFailedPopup(isPopupStillValid() ? 'FAILED' : 'CLOSED', rr?.reason || 'renderer_not_ready');
            return;
          }
        }
        if (!pWin.isDestroyed() && pWin.webContents && !pWin.webContents.isDestroyed()) {
          if (this.cachedBackdropTone) {
            pWin.webContents.send('taskbar:backdrop-tone-updated', this.resolveBackdropToneForDisplay(pWin, display, this.cachedBackdropTone));
          }
          pWin.webContents.send('taskbar:visibility-state', { visible: true });
          pWin.webContents.send('taskbar:popup-command', {
            action: 'open',
            ...popupReq,
            bounds: nextPopBounds,
            displayBounds: display.bounds,
            barBounds: anchorBounds
          });
        }

        // 2. Wait for confirmed CONTENT_READY + popup-scoped MATERIAL_READY (or confirmed fallback) before showing window
        const needsNativeAcrylic = Boolean(process.env.MENOTCH_NATIVE_ACRYLIC === '1' && spec.requiresAcrylic !== false && !(this.isMacTahoeDesktop(tbCfg) && reqKind === 'quick-settings'));
        const pHwnd = this.getHwndString(pWin);
        if (!needsNativeAcrylic && !pWin.isDestroyed() && pWin.webContents && !pWin.webContents.isDestroyed()) {
          pWin.webContents.send('taskbar:native-acrylic-state', {
            active: false,
            state: 'FALLBACK_ACTIVE',
            role: 'popup',
            backend: 'css-fallback',
            reason: 'optical_glass_ready',
            hwnd: pHwnd,
            popupId,
            clientReqId
          });
        }
        const [initialContentAck, matAck] = await Promise.all([
          this._waitPopupContentReady(popupId, 350, { win: pWin, displayId, clientReqId, slotKey: slot.key }),
          this.applyPopupGlass(displayId, popupId, clientReqId, { materialTimeoutMs: 220, surface: targetSurface })
        ]);
        let contentAck = initialContentAck;
        if (contentAck?.status === 'timed_out' && isPopupStillValid() && !pWin.isDestroyed() && pWin.webContents && !pWin.webContents.isDestroyed()) {
          try {
            pWin.webContents.send('taskbar:popup-ready-ping', { popupId, clientReqId });
          } catch { }
          contentAck = await this._waitPopupContentReady(popupId, 240, { win: pWin, displayId, clientReqId, slotKey: slot.key });
        }
        const materialConfirmed = Boolean(
          matAck &&
          !matAck.cancelled &&
          matAck.hwnd === pHwnd &&
          matAck.popupId === popupId &&
          (matAck.active || matAck.state === 'FALLBACK_ACTIVE' || matAck.fallbackConfirmed)
        );
        if (!isPopupStillValid() || contentAck?.status !== 'confirmed' || !materialConfirmed) {
          const failPhase = contentAck?.status === 'cancelled' || matAck?.cancelled ? 'CLOSED' : 'FAILED';
          cleanupFailedPopup(failPhase, contentAck?.reason || (!materialConfirmed ? 'material_unconfirmed' : 'content_not_confirmed'));
          return;
        }
        slot.phase = 'MATERIAL_READY';
        this.windowController.commitPopupBounds(displayId, pWin, slot.bounds, display, 'openPopup:reveal', 'TaskbarManager');
        this.windowController.commitVisibility(displayId, pWin, true, 'openPopup');
        this.windowController.commitZOrder(displayId, pWin, true, zLevel, 'openPopup', 'TaskbarManager', zRole, zRelLevel);
        slot.phase = 'VISIBLE';

        if (popupReq.focusable && !asTooltip) {
          try {
            pWin.setFocusable(true);
            pWin.focus();
            pWin.webContents?.focus?.();
          } catch { }
        } else {
          try { pWin.setFocusable(false); } catch { }
        }

        if (!pWin.isDestroyed() && pWin.webContents && !pWin.webContents.isDestroyed()) {
          try {
            pWin.webContents.send('taskbar:popup-revealed', {
              popupId,
              clientReqId,
              kind: slot.kind,
              focusable: Boolean(popupReq.focusable && !asTooltip)
            });
          } catch { }
        }

        const ownerWin = popupFromMacDock ? macDockWin : barWin;
        if (ownerWin && !ownerWin.isDestroyed() && ownerWin.webContents && !ownerWin.webContents.isDestroyed()) {
          ownerWin.webContents.send('taskbar:popup-state-changed', {
            open: !asTooltip,
            kind: slot.kind,
            ownerKey: slot.ownerKey,
            anchorSurface: targetSurface,
            popupId,
            clientReqId
          });
        }
      } catch (err) {
        console.error('[TaskbarManager] revealSequence internal error:', err?.stack || err);
        cleanupFailedPopup('FAILED', err?.message || 'reveal_sequence_exception');
      }
    };

    revealSequence().catch((err) => {
      console.error('[TaskbarManager] revealSequence error:', err?.stack || err);
      cleanupFailedPopup('FAILED', err?.message || 'reveal_sequence_rejection');
    });
    return { ok: true, bounds: nextPopBounds, popupId, clientReqId };
  }

  resizePopup(displayId, sizeReq = {}, senderWin = null) {
    const tbCfg = this.settings.customTaskbar || {};
    const display = screen.getAllDisplays().find(d => d.id === displayId);
    let slot = senderWin ? this._resolvePopupSlotForWindow(senderWin) : null;
    if (!slot) {
      slot = this._getPopupSlotsForDisplay(displayId).find(s =>
        sizeReq.popupId != null && s.anchorReq?.popupId === sizeReq.popupId
      ) || this._getPopupSlot(displayId, sizeReq.surface || 'bar') || this._getPopupSlot(displayId, 'mac-dock');
    }
    const barWin = this.windows.get(displayId);
    const macDockWin = this.macDockWindows.get(displayId);
    const pWin = slot?.window;
    const popupFromMacDock = slot?.surface === 'mac-dock';
    const anchorWin = popupFromMacDock ? macDockWin : barWin;
    if (!display || !anchorWin || anchorWin.isDestroyed() || !pWin || pWin.isDestroyed() || !slot) {
      return { ok: false, reason: 'popup_not_ready' };
    }
    if (!slot.anchorReq || sizeReq.popupId !== slot.anchorReq.popupId ||
        (sizeReq.clientReqId && slot.anchorReq.clientReqId && sizeReq.clientReqId !== slot.anchorReq.clientReqId) ||
        slot.phase === 'CLOSING' || slot.phase === 'CLOSED') {
      return { ok: false, reason: 'stale_popup' };
    }
    if (slot.kind === 'hover-preview') return { ok: true, bounds: slot.bounds };
    const mergedReq = {
      ...slot.anchorReq,
      width: Number(sizeReq.width) > 0 ? Number(sizeReq.width) : slot.anchorReq.width,
      height: Number(sizeReq.height) > 0 ? Number(sizeReq.height) : slot.anchorReq.height,
      position: popupFromMacDock ? 'bottom' : this.getEffectivePosition(tbCfg),
      dockReserveHeight: popupFromMacDock ? this.windowController.getMacDockReserveHeight(tbCfg) : this.getWorkAreaReserveHeight(tbCfg)
    };
    const anchorBounds = anchorWin.getBounds();
    const nextPopBounds = this.windowController.computePopupBounds(display, anchorBounds, mergedReq);
    if (!nextPopBounds) return { ok: false, reason: 'invalid_popup_bounds' };
    slot.anchorReq = mergedReq;
    slot.bounds = nextPopBounds;
    this.windowController.commitPopupBounds(displayId, pWin, nextPopBounds, display, 'resizePopup', 'TaskbarManager');
    const pHwnd = this.getHwndString(pWin);
    if (pHwnd && this._clippedWindows?.has(pHwnd)) {
      const pSpec = POPUP_SPECS[slot.kind] || { cornerRadius: 12 };
      const pid = slot.anchorReq?.popupId ?? null;
      const crid = String(slot.anchorReq?.clientReqId || '');
      this._syncNativeWindowClip(
        pWin,
        display,
        pHwnd,
        Math.max(0, Number(pSpec.cornerRadius || 12)),
        true,
        () => slot.anchorReq?.popupId === pid &&
              (!crid || slot.anchorReq?.clientReqId === crid)
      ).catch(() => { });
    }
    return { ok: true, bounds: nextPopBounds };
  }

  closePopup(displayId, opts = {}) {
    if (opts?.force && !opts?.callerSurface && opts?.expectedPopupId == null && !opts?.expectedClientReqId) {
      let lastRes = { ok: true, alreadyClosed: true };
      for (const slot of this._getPopupSlotsForDisplay(displayId)) {
        lastRes = this.closePopup(displayId, { ...opts, callerSurface: slot.surface });
      }
      return lastRes;
    }
    let slot = null;
    if (opts?.expectedPopupId != null) {
      slot = this._getPopupSlotsForDisplay(displayId).find(s => s?.anchorReq?.popupId === opts.expectedPopupId) || null;
    }
    if (!slot && opts?.expectedClientReqId) {
      slot = this._getPopupSlotsForDisplay(displayId).find(s => String(s?.anchorReq?.clientReqId || '') === String(opts.expectedClientReqId)) || null;
    }
    if (!slot && opts?.callerSurface) {
      slot = this._getPopupSlot(displayId, opts.callerSurface);
    }
    if (!slot) {
      slot = this._getPopupSlotsForDisplay(displayId).find(s => s?.open || (s?.window && !s.window.isDestroyed() && s.window.isVisible()))
        || this._getPopupSlot(displayId, 'bar')
        || this._getPopupSlot(displayId, 'mac-dock');
    }
    if (!slot) {
      if (opts?.expectedClientReqId && opts?.callerSurface) {
        this._cancelPopupClientReqKey(displayId, opts.callerSurface, opts.expectedClientReqId);
      }
      return { ok: true, alreadyClosed: true };
    }
    const pWin = slot.window;
    const barWin = this.windows.get(displayId);
    const macDockWin = this.macDockWindows.get(displayId);
    const wasVisible = Boolean(pWin && !pWin.isDestroyed() && pWin.isVisible());
    const activePopupId = slot.anchorReq?.popupId || null;
    const activeClientReqId = String(slot.anchorReq?.clientReqId || '');
    const closingFromMacDock = slot.surface === 'mac-dock';
    const closingSurface = slot.surface;
    const wasOpen = this.hasSurfacePopup(displayId, closingSurface) || Boolean(slot.open) || wasVisible;
    if (!opts?.force && opts?.callerSurface && (opts.callerSurface === 'bar' || opts.callerSurface === 'mac-dock')) {
      if (wasOpen && closingSurface !== opts.callerSurface) {
        if (opts?.expectedClientReqId) {
          this._cancelPopupClientReqKey(displayId, opts.callerSurface, opts.expectedClientReqId);
        }
        return { ok: true, ownedByOtherSurface: true, ownerSurface: closingSurface };
      }
    }
    if (!opts?.force && opts?.expectedPopupId && (!activePopupId || opts.expectedPopupId !== activePopupId)) {
      return { ok: true, stalePopupId: true };
    }
    if (!opts?.force && opts?.expectedClientReqId && (!activeClientReqId || opts.expectedClientReqId !== activeClientReqId)) {
      this._cancelPopupClientReqKey(displayId, opts.callerSurface || closingSurface, opts.expectedClientReqId);
      return { ok: true, staleClientReqId: true };
    }
    if ((this.hoverPreviewSurfaceByDisplay.get(displayId) || closingSurface) === closingSurface) {
      this.hoverPreviewDisplays.delete(displayId);
      this.hoverPreviewSurfaceByDisplay.delete(displayId);
      this.hoverPreviewBounds.delete(displayId);
    }
    if (slot.hover) {
      if (closingFromMacDock) this.macDockHoveredDisplays.delete(displayId);
      else this.hoveredDisplays.delete(displayId);
    }
    if (closingFromMacDock) this.macDockOpenPopupDisplays.delete(displayId);
    else this.openPopupDisplays.delete(displayId);
    if (activePopupId) {
      this._settlePopupContentWaiter(activePopupId, 'cancelled', { reason: 'popup_closed' });
    }
    const closingHwnd = this.getHwndString(pWin);
    if (closingHwnd) {
      this.glassBackend?.cancelPendingForHwnd?.(closingHwnd, activePopupId);
      this._clipGenByHwnd?.set(closingHwnd, (this._clipGenByHwnd.get(closingHwnd) || 0) + 1);
    }
    slot.phase = 'CLOSING';
    slot.open = false;
    slot.kind = '';
    slot.ownerKey = '';
    slot.hover = false;
    slot.anchorReq = null;
    const st = this.displayMap.get(displayId);
    if (st) st.popupOpen = this.hasAnyOpenPopup(displayId);
    if (!wasOpen && !opts?.force) {
      slot.phase = 'CLOSED';
      return { ok: true, alreadyClosed: true };
    }
    if (this.dwmPreviewOwnerKey === slot.key || (!this.dwmPreviewOwnerKey && this.dwmPreviewOwnerDisplayId === displayId)) {
      this.dwmPreviewOwnerDisplayId = null;
      this.dwmPreviewOwnerKey = null;
      try { this.mediaController?.clearDwmPreviews?.(); } catch { }
    }
    if (pWin && !pWin.isDestroyed()) {
      try { pWin.setFocusable(false); } catch { }
      this.setWinIgnoreMouse(pWin, displayId, true, `popup:${closingSurface}`);
      this.windowController.commitVisibility(displayId, pWin, false, 'closePopup');
      if (pWin.webContents && !pWin.webContents.isDestroyed()) {
        if (wasVisible) {
          pWin.webContents.send('taskbar:popup-command', { action: 'close', popupId: activePopupId, clientReqId: activeClientReqId });
        }
        pWin.webContents.send('taskbar:visibility-state', { visible: false });
        try { pWin.webContents.setBackgroundThrottling(true); } catch { }
      }
      if (this._popupIdleTimers) {
        const prevIdle = this._popupIdleTimers.get(slot.key);
        if (prevIdle) clearTimeout(prevIdle);
        const destroyDelay = Math.max(1000, Number(this._popupIdleDestroyMs) || 45000);
        const idleT = setTimeout(() => {
          this._popupIdleTimers.delete(slot.key);
          const curWin = slot.window;
          if (!curWin || curWin.isDestroyed()) return;
          if (this.hasSurfacePopup(displayId, closingSurface) || this.hasSurfacePreview(displayId, closingSurface) || slot.open || curWin.isVisible()) {
            return;
          }
          this._deletePopupSlot(slot);
        }, destroyDelay);
        this._popupIdleTimers.set(slot.key, idleT);
      }
    }
    slot.phase = 'CLOSED';
    this.pruneCaches('popup-close');
    const ownerWin = closingFromMacDock ? macDockWin : barWin;
    if (ownerWin && !ownerWin.isDestroyed() && ownerWin.webContents && !ownerWin.webContents.isDestroyed()) {
      ownerWin.webContents.send('taskbar:popup-state-changed', {
        open: false,
        kind: '',
        ownerKey: '',
        anchorSurface: closingSurface,
        popupId: activePopupId,
        closedPopupId: activePopupId,
        clientReqId: activeClientReqId,
        force: Boolean(opts?.force)
      });
    }
    const tbCfg = this.settings.customTaskbar || {};
    const isFullscreen = Boolean(this.lastFullscreenByDisplay.get(displayId));
    const isMacDesktop = this.isMacTahoeDesktop(tbCfg);
    if (!opts?.silentConceal) {
      const hideDelay = tbCfg.hideDelay !== undefined ? Number(tbCfg.hideDelay) : 400;
      if (closingSurface === 'mac-dock') {
        const dockMode = this.getMacDockVisibilityMode(tbCfg);
        if ((dockMode === 'auto-hide' || isFullscreen) && !this.macDockHoveredDisplays.has(displayId) && !this.hasSurfacePreview(displayId, 'mac-dock')) {
          this.concealSurface(displayId, hideDelay, 'mac-dock');
        } else if (isMacDesktop && dockMode === 'smart' && !isFullscreen) {
          const disp = screen.getAllDisplays().find(d => d.id === displayId);
          if (disp) this.syncMacDockCoverage(disp);
        }
      } else if (((!isMacDesktop && tbCfg.autoHide !== false) || isFullscreen) &&
        !this.hoveredDisplays.has(displayId) && !this.hasSurfacePreview(displayId, 'bar')) {
        this.concealSurface(displayId, hideDelay, 'bar');
      }
    }
    return { ok: true };
  }

  expandCanvas(win, requestedHeight = 520, options = {}) {
    if (!win || win.isDestroyed()) return;
    const surface = this.getSurfaceForWindow(win);
    if (!surface) return;
    const { displayId: dId, role } = surface;
    if (options?.asTooltip) {
      this.setWinIgnoreMouse(win, dId, false, surface.popupSurface ? `popup:${surface.popupSurface}` : role);
      return;
    }
    const ownerSurface = role === 'popup' ? (surface.popupSurface || 'bar') : role;
    if (ownerSurface === 'mac-dock') this.macDockOpenPopupDisplays.add(dId);
    else this.openPopupDisplays.add(dId);
  }

  collapseCanvas(win) {
    if (!win || win.isDestroyed()) return;
    const surface = this.getSurfaceForWindow(win);
    if (!surface) return;
    const { displayId: dId, role } = surface;
    const ownerSurface = role === 'popup' ? (surface.popupSurface || 'bar') : role;
    const slot = role === 'popup' ? this._resolvePopupSlotForWindow(win) : null;
    if (slot && slot.open) return;
    if (ownerSurface === 'mac-dock') this.macDockOpenPopupDisplays.delete(dId);
    else this.openPopupDisplays.delete(dId);
  }

  isCursorInsideDockOrPopup(display, win, cursor, rectMap = this.dockRects) {
    if (!win || win.isDestroyed()) return false;
    try {
      const b = win.getBounds();
      const lx = cursor.x - b.x;
      const ly = cursor.y - b.y;
      if (rectMap === this.dockRects && this.isMacTahoeDesktop()) {
        // Keep the top screen edge (Fitts's Law) interactive while never intercepting Chrome tabs below the reserved band.
        const topSlack = display?.bounds ? Math.max(0, b.y - display.bounds.y) : 0;
        const maxBottom = Math.min(b.height + topSlack, this.getWorkAreaReserveHeight(this.settings.customTaskbar));
        return lx >= 0 && lx < b.width && ly >= -topSlack && ly < maxBottom;
      }
      if (lx < -8 || lx > b.width + 8 || ly < -8 || ly > b.height + 8) return false;
      const tbCfg = this.settings.customTaskbar || {};
      const styleLow = String(tbCfg.style || tbCfg.look || 'dock').toLowerCase();
      const isFull = (rectMap === this.dockRects) && (styleLow === 'full' || styleLow === 'edge-to-edge');
      if (isFull) {
        return lx >= 0 && lx < b.width && ly >= 0 && ly < b.height;
      }
      const rects = rectMap.get(display.id);
      if (Array.isArray(rects) && rects.length > 0) {
        const validRects = rects.filter(r => r && r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < b.height);
        if (validRects.length > 0) {
          const pad = rectMap === this.macDockRects ? 4 : 12;
          const bottomPad = rectMap === this.macDockRects ? 2 : 12;
          return validRects.some(r =>
            lx >= (r.left - pad) && lx <= (r.right + pad) &&
            ly >= (r.top - pad) && ly <= (r.bottom + bottomPad)
          );
        }
      }
      if (rectMap === this.macDockRects) {
        const reserveH = this.windowController?.getMacDockReserveHeight ? this.windowController.getMacDockReserveHeight(tbCfg) : 54;
        const itemStride = (Math.max(28, Math.min(64, Number(tbCfg.macDockIconSize) || 38)) +
          Math.max(2, Math.min(18, Number(tbCfg.macDockIconSpacing) || 8)) + 6);
        const estItems = (Array.isArray(tbCfg.pinnedApps) ? tbCfg.pinnedApps.length : 6) + Math.min(6, this.cachedWindows?.length || 2);
        const estW = Math.max(220, Math.min(b.width - 24, this.macDockLastCapsuleWidth.get(display.id) || (estItems * itemStride + 36)));
        const isLeftAlign = (tbCfg.macDockAlignment || tbCfg.alignment) === 'left';
        const leftBound = isLeftAlign ? 8 : Math.max(8, Math.round((b.width - estW) / 2));
        const rightBound = Math.min(b.width - 8, leftBound + estW);
        const topBound = Math.max(0, b.height - reserveH - 4);
        return lx >= leftBound && lx <= rightBound && ly >= topBound && ly <= b.height;
      }
      // Fallback before renderer reports rects: keep entire bar height interactive across Start/Apps/Tray
      return lx >= 0 && lx < b.width && ly >= 0 && ly < b.height;
    } catch (err) {
      console.warn('[TaskbarManager] isCursorInsideDockOrPopup failed:', err?.message || err);
      return false;
    }
  }

  onCursorPoint(cursor) {
    const tbCfg = this.settings.customTaskbar || {};
    if (!tbCfg.enabled) return;

    const displays = screen.getAllDisplays();
    const display = displays.find(d =>
      cursor.x >= d.bounds.x && cursor.x < (d.bounds.x + d.bounds.width) &&
      cursor.y >= d.bounds.y && cursor.y < (d.bounds.y + d.bounds.height)
    ) || screen.getDisplayNearestPoint(cursor);

    if (!display) return;

    const barHeight = this.getWorkAreaReserveHeight(tbCfg);
    const isTop = this.getEffectivePosition(tbCfg) === 'top';
    const isMacDesktop = this.isMacTahoeDesktop(tbCfg);
    const dockMode = isMacDesktop ? this.getMacDockVisibilityMode(tbCfg) : (tbCfg.autoHide !== false ? 'auto-hide' : 'always');
    const dockCanvasHeight = isMacDesktop
      ? this.windowController.getMacDockCanvasHeight(display, tbCfg)
      : barHeight;
    const distanceFromTop = cursor.y - display.bounds.y;
    const distanceFromBottom = (display.bounds.y + display.bounds.height) - cursor.y;
    const distFromEdge = isTop ? distanceFromTop : distanceFromBottom;

    const isFs = Boolean(this.lastFullscreenByDisplay.get(display.id));
    const isD3DFs = Boolean(this.lastFullscreenIsD3DByDisplay.get(display.id));
    if (isFs) {
      if (!isD3DFs && tbCfg.fullscreenEdgeReveal !== false) {
        const triggerSensitivity = Math.max(4, Number(tbCfg.revealSensitivity || 4));
        const hideDelay = tbCfg.hideDelay !== undefined ? Number(tbCfg.hideDelay) : 350;
        const barDist = isMacDesktop ? distanceFromTop : distFromEdge;
        if (this.windows.has(display.id)) {
          if (barDist <= triggerSensitivity) {
            this.revealSurface(display.id, 'bar');
          } else if (barDist > (barHeight + 20) && !this.hoveredDisplays.has(display.id) &&
            !this.hasSurfacePopup(display.id, 'bar') && !this.hasSurfacePreview(display.id, 'bar')) {
            if (this.revealedDisplays.has(display.id)) {
              this.concealSurface(display.id, hideDelay, 'bar');
            }
          }
        }
        if (isMacDesktop && this.macDockWindows.has(display.id)) {
          if (distanceFromBottom <= triggerSensitivity) {
            this.revealSurface(display.id, 'mac-dock');
          } else if (distanceFromBottom > (dockCanvasHeight + 20) && !this.macDockHoveredDisplays.has(display.id) &&
            !this.hasSurfacePopup(display.id, 'mac-dock') && !this.hasSurfacePreview(display.id, 'mac-dock')) {
            if (this.macDockRevealedDisplays.has(display.id)) {
              this.concealSurface(display.id, hideDelay, 'mac-dock');
            }
          }
        }
      }
    } else {
      const triggerSensitivity = Math.max(8, tbCfg.revealSensitivity ? Number(tbCfg.revealSensitivity) : 8);
      const hideDelay = tbCfg.hideDelay !== undefined ? Number(tbCfg.hideDelay) : 400;
      if (!isMacDesktop && tbCfg.autoHide !== false) {
        if (distFromEdge <= triggerSensitivity) {
          this.revealSurface(display.id, 'bar');
        } else if (distFromEdge > (barHeight + 20) && !this.hoveredDisplays.has(display.id) &&
          !this.hasSurfacePopup(display.id, 'bar') && !this.hasSurfacePreview(display.id, 'bar')) {
          if (this.revealedDisplays.has(display.id)) {
            this.concealSurface(display.id, hideDelay, 'bar');
          }
        }
      }
      if (isMacDesktop && dockMode === 'auto-hide' && this.macDockWindows.has(display.id)) {
        if (distanceFromBottom <= triggerSensitivity) {
          this.revealSurface(display.id, 'mac-dock');
        } else if (distanceFromBottom > (dockCanvasHeight + 8) && !this.macDockHoveredDisplays.has(display.id) &&
          !this.hasSurfacePopup(display.id, 'mac-dock') && !this.hasSurfacePreview(display.id, 'mac-dock')) {
          if (this.macDockRevealedDisplays.has(display.id)) {
            this.concealSurface(display.id, hideDelay, 'mac-dock');
          }
        }
      }
    }

    if (isMacDesktop) {
      if (dockMode === 'smart') {
        for (const d of displays) {
          if (d.id === display.id || this.macDockPeek.has(d.id)) this.syncMacDockCoverage(d, cursor);
        }
      }
      const nowGaze = Date.now();
      if (!this._lastEyeGazeAt || (nowGaze - this._lastEyeGazeAt) >= 48) {
        this._lastEyeGazeAt = nowGaze;
        const barWin = this.windows.get(display.id);
        if (barWin && !barWin.isDestroyed() && barWin.isVisible() && !this.lastFullscreenByDisplay.get(display.id) && barWin.webContents && !barWin.webContents.isDestroyed()) {
          const b = barWin.getBounds();
          const cx = b.x + (b.width / 2);
          const cy = b.y + (b.height / 2);
          const normX = Math.max(-1, Math.min(1, (cursor.x - cx) / Math.max(240, display.bounds.width * 0.45)));
          const normY = Math.max(-1, Math.min(1, (cursor.y - cy) / Math.max(180, display.bounds.height * 0.5)));
          try {
            barWin.webContents.send('taskbar:eye-gaze', { nx: normX, ny: normY });
          } catch { }
        }
      }
    }
    // Accept clicks immediately. Only debounce leaving a floating island.
    if (!this._exitIgnoreTimers) this._exitIgnoreTimers = new Map();
    if (!this._enterIgnoreTimers) this._enterIgnoreTimers = new Map();
    const setIgnoreWithHysteresis = (win, dId, wantIgnore, role = 'bar') => {
      const timerKey = `${dId}:${role}`;
      const mouseStateKey = role === 'bar' ? dId : timerKey;
      if (isMacDesktop) {
        for (const timers of [this._exitIgnoreTimers, this._enterIgnoreTimers]) {
          if (timers.has(timerKey)) {
            clearTimeout(timers.get(timerKey));
            timers.delete(timerKey);
          }
        }
        this.setWinIgnoreMouse(win, dId, wantIgnore, role);
        return;
      }
      if (!wantIgnore) {
        const exitT = this._exitIgnoreTimers.get(timerKey);
        if (exitT) {
          clearTimeout(exitT);
          this._exitIgnoreTimers.delete(timerKey);
        }
        if (this.ignoreMouseState.get(mouseStateKey) === false) return;
        const enterT = this._enterIgnoreTimers.get(timerKey);
        if (enterT) {
          clearTimeout(enterT);
          this._enterIgnoreTimers.delete(timerKey);
        }
        this.setWinIgnoreMouse(win, dId, false, role);
        return;
      }
      const enterT = this._enterIgnoreTimers.get(timerKey);
      if (enterT) {
        clearTimeout(enterT);
        this._enterIgnoreTimers.delete(timerKey);
      }
      if (this.ignoreMouseState.get(mouseStateKey) === true) return;
      if (this._exitIgnoreTimers.has(timerKey)) return;
      const t = setTimeout(() => {
        this._exitIgnoreTimers.delete(timerKey);
        if (win && !win.isDestroyed()) {
          this.setWinIgnoreMouse(win, dId, true, role);
        }
      }, 60);
      this._exitIgnoreTimers.set(timerKey, t);
    };

    for (const dId of this._getActiveDisplayIds()) {
      const win = this.windows.get(dId);
      const dockWin = this.macDockWindows.get(dId);
      for (const slot of this._getPopupSlotsForDisplay(dId)) {
        const pWin = slot?.window;
        if (pWin && !pWin.isDestroyed() && (slot.open || this.hasSurfacePopup(dId, slot.surface))) {
          this.setWinIgnoreMouse(pWin, dId, false, `popup:${slot.surface}`);
        }
      }
      const isFullscreen = Boolean(this.lastFullscreenByDisplay.get(dId));
      const isOnThisDisplay = dId === display.id;

      // 1. Independent Upper Bar hit-testing (bar role)
      if (win && !win.isDestroyed()) {
        const barInteractiveEligible = isMacDesktop
          ? (!isFullscreen && !this.suppressedMacTopDisplays.has(dId)) || this.revealedDisplays.has(dId) || this.hasSurfacePopup(dId, 'bar') || this.hasSurfacePreview(dId, 'bar')
          : (tbCfg.autoHide === false || this.revealedDisplays.has(dId) || this.hasSurfacePopup(dId, 'bar') || this.hasSurfacePreview(dId, 'bar'));
        if (isOnThisDisplay && barInteractiveEligible && win.isVisible()) {
          const overTopSurface = this.isCursorInsideDockOrPopup(display, win, cursor, this.dockRects);
          setIgnoreWithHysteresis(win, dId, !overTopSurface, 'bar');
        } else {
          setIgnoreWithHysteresis(win, dId, true, 'bar');
        }
      }

      // 2. Bottom Mac Dock: compact floating overlay is interactive strictly over the visible capsule bounds
      if (dockWin && !dockWin.isDestroyed()) {
        const dockVisibleNow = isFullscreen
          ? (this.macDockRevealedDisplays.has(dId) || this.hasSurfacePopup(dId, 'mac-dock') || this.hasSurfacePreview(dId, 'mac-dock'))
          : (dockMode === 'always' ||
            (dockMode === 'smart' && (!this.macDockCovered.has(dId) || this.macDockPeek.has(dId))) ||
            this.macDockRevealedDisplays.has(dId) ||
            this.macDockHoveredDisplays.has(dId) ||
            this.hasSurfacePopup(dId, 'mac-dock') ||
            this.hasSurfacePreview(dId, 'mac-dock'));
        if (isOnThisDisplay && dockVisibleNow && dockWin.isVisible()) {
          const overDockSurface = this.isCursorInsideDockOrPopup(display, dockWin, cursor, this.macDockRects);
          setIgnoreWithHysteresis(dockWin, dId, !overDockSurface, 'mac-dock');
        } else {
          setIgnoreWithHysteresis(dockWin, dId, true, 'mac-dock');
        }
      }
    }
  }

  revealTaskbar(displayId, role = 'bar') {
    this.revealSurface(displayId, role);
  }

  revealSurface(displayId, role = 'bar') {
    if (!this.settings?.customTaskbar?.enabled) return;
    const isFs = Boolean(this.lastFullscreenByDisplay.get(displayId));
    const isD3D = Boolean(this.lastFullscreenIsD3DByDisplay.get(displayId));
    if (isFs && (isD3D || this.settings?.customTaskbar?.fullscreenEdgeReveal === false)) return;

    if (role === 'mac-dock') {
      const dockWin = this.macDockWindows.get(displayId);
      const timer = this.macDockHideTimers.get(displayId);
      if (timer) {
        clearTimeout(timer);
        this.macDockHideTimers.delete(displayId);
      }
      this.windowController.nextTransitionGen(displayId, 'mac-dock');
      this.macDockDisplayStates.set(displayId, 'VISIBLE');
      const alreadyRevealed = this.macDockRevealedDisplays.has(displayId);
      this.macDockRevealedDisplays.add(displayId);
      if (dockWin && !dockWin.isDestroyed() && dockWin.webContents && !dockWin.webContents.isDestroyed()) {
        if (!alreadyRevealed || !dockWin.isVisible()) {
          try { dockWin.webContents.setBackgroundThrottling(false); } catch { }
          dockWin.webContents.send('taskbar:visibility-state', { visible: true });
          dockWin.webContents.send('taskbar:set-revealed', true);
          this.windowController.commitVisibility(displayId, dockWin, true, 'revealSurface:mac-dock');
        }
        const zLevel = (isFs || (this.macDockCovered.has(displayId) && this.macDockPeek.has(displayId)) || this.getMacDockVisibilityMode() === 'auto-hide')
          ? 'screen-saver'
          : 'status';
        this.windowController.commitZOrder(displayId, dockWin, true, zLevel, 'revealSurface:mac-dock', 'TaskbarManager', 'mac-dock');
        this.setWinIgnoreMouse(dockWin, displayId, false, 'mac-dock');
        try { dockWin.webContents.send('taskbar:request-geometry'); } catch { }
      }
      return;
    }

    const timer = this.hideTimers.get(displayId);
    if (timer) {
      clearTimeout(timer);
      this.hideTimers.delete(displayId);
    }
    const gen = this.windowController.nextTransitionGen(displayId, 'bar');
    this.displayStates.set(displayId, 'VISIBLE');
    const win = this.windows.get(displayId);
    const alreadyRevealed = this.revealedDisplays.has(displayId);
    this.revealedDisplays.add(displayId);
    if (alreadyRevealed && win && !win.isDestroyed() && win.isVisible()) return;

    if (!this.suppressedMacTopDisplays.has(displayId) && win && !win.isDestroyed() && win.webContents && !win.webContents.isDestroyed()) {
      try { win.webContents.setBackgroundThrottling(false); } catch { }
      win.webContents.send('taskbar:visibility-state', { visible: true });
      this.windowController.commitVisibility(displayId, win, true, 'revealSurface:bar');
      this.windowController.commitZOrder(displayId, win, true, this.getBarZOrderLevel(), 'revealSurface:bar', 'TaskbarManager', 'bar');
      win.webContents.send('taskbar:set-revealed', true);
      this.setWinIgnoreMouse(win, displayId, false, 'bar');
      setTimeout(() => {
        if (this.windowController.isTransitionCurrent(displayId, gen, 'bar')) {
          this.applyDisplayGlass(displayId);
        }
      }, 180);
    }
  }

  concealTaskbar(displayId, delay = 400, role = 'bar') {
    this.concealSurface(displayId, delay, role);
  }

  concealSurface(displayId, delay = 400, role = 'bar') {
    const tbCfg = this.settings?.customTaskbar || {};
    const isFullscreen = Boolean(this.lastFullscreenByDisplay.get(displayId));
    const isMacDesktop = this.isMacTahoeDesktop(tbCfg);

    if (role === 'mac-dock') {
      const dockMode = this.getMacDockVisibilityMode(tbCfg);
      if (dockMode === 'always' && !isFullscreen) return;
      if (this.macDockHoveredDisplays.has(displayId) || this.hasSurfacePopup(displayId, 'mac-dock') || this.hasSurfacePreview(displayId, 'mac-dock')) {
        return;
      }
      if (delay > 0) {
        if (this.macDockHideTimers.has(displayId)) return;
        this.macDockDisplayStates.set(displayId, 'HIDING');
        const t = setTimeout(() => {
          this.macDockHideTimers.delete(displayId);
          this.doConcealSurface(displayId, 'mac-dock');
        }, delay);
        this.macDockHideTimers.set(displayId, t);
      } else {
        this.doConcealSurface(displayId, 'mac-dock');
      }
      return;
    }

    // Upper menu bar in Mac Desktop mode never conceals outside fullscreen.
    if (isMacDesktop && !isFullscreen) return;
    if (!isMacDesktop && tbCfg.autoHide === false && !isFullscreen) return;
    if (this.hoveredDisplays.has(displayId) || this.hasSurfacePopup(displayId, 'bar') || this.hasSurfacePreview(displayId, 'bar')) return;

    if (delay > 0) {
      if (this.hideTimers.has(displayId)) return;
      this.displayStates.set(displayId, 'HIDING');
      const t = setTimeout(() => {
        this.hideTimers.delete(displayId);
        this.doConcealSurface(displayId, 'bar');
      }, delay);
      this.hideTimers.set(displayId, t);
    } else {
      this.doConcealSurface(displayId, 'bar');
    }
  }

  doConceal(displayId, role = 'bar') {
    this.doConcealSurface(displayId, role);
  }

  doConcealSurface(displayId, role = 'bar') {
    const isMacDesktop = this.isMacTahoeDesktop(this.settings?.customTaskbar || {});
    const isFullscreen = Boolean(this.lastFullscreenByDisplay.get(displayId));

    if (role === 'mac-dock') {
      if (this.macDockHoveredDisplays.has(displayId) || this.hasSurfacePopup(displayId, 'mac-dock') || this.hasSurfacePreview(displayId, 'mac-dock')) {
        this.macDockDisplayStates.set(displayId, 'VISIBLE');
        return;
      }
      const gen = this.windowController.nextTransitionGen(displayId, 'mac-dock');
      this.macDockRevealedDisplays.delete(displayId);
      this.macDockDisplayStates.set(displayId, isFullscreen ? 'FULLSCREEN' : 'HIDDEN');
      if (this.dwmPreviewOwnerDisplayId === displayId && (this.hoverPreviewSurfaceByDisplay.get(displayId) || 'mac-dock') === 'mac-dock') {
        this.dwmPreviewOwnerDisplayId = null;
        this.dwmPreviewOwnerKey = null;
        try { this.mediaController?.clearDwmPreviews?.(); } catch { }
      }
      const dockWin = this.macDockWindows.get(displayId);
      if (dockWin && !dockWin.isDestroyed() && dockWin.webContents && !dockWin.webContents.isDestroyed()) {
        dockWin.webContents.send('taskbar:set-revealed', false);
        this.setWinIgnoreMouse(dockWin, displayId, true, 'mac-dock');
        setTimeout(() => {
          if (!this.windowController.isTransitionCurrent(displayId, gen, 'mac-dock') || this.macDockRevealedDisplays.has(displayId)) return;
          if (!isFullscreen && this.getMacDockVisibilityMode() === 'always') return;
          if (isFullscreen || this.getMacDockVisibilityMode() === 'auto-hide') {
            this.windowController.commitZOrder(displayId, dockWin, false, 'normal', 'doConcealSurface:mac-dock', 'TaskbarManager', 'mac-dock');
            this.windowController.commitVisibility(displayId, dockWin, false, 'doConcealSurface:mac-dock');
          }
          if (!dockWin.isDestroyed() && dockWin.webContents && !dockWin.webContents.isDestroyed()) {
            dockWin.webContents.send('taskbar:visibility-state', { visible: false });
            try { dockWin.webContents.setBackgroundThrottling(true); } catch { }
          }
        }, 220);
      }
      return;
    }

    if (isMacDesktop && !isFullscreen) return;
    if (this.hoveredDisplays.has(displayId) || this.hasSurfacePopup(displayId, 'bar') || this.hasSurfacePreview(displayId, 'bar')) {
      this.displayStates.set(displayId, 'VISIBLE');
      return;
    }
    const gen = this.windowController.nextTransitionGen(displayId, 'bar');
    this.revealedDisplays.delete(displayId);
    this.displayStates.set(displayId, isFullscreen ? 'FULLSCREEN' : 'HIDDEN');
    if (this.dwmPreviewOwnerDisplayId === displayId && (this.hoverPreviewSurfaceByDisplay.get(displayId) || 'bar') === 'bar') {
      this.dwmPreviewOwnerDisplayId = null;
      this.dwmPreviewOwnerKey = null;
      try {
        this.mediaController?.clearDwmPreviews?.();
      } catch (err) {
        console.warn('[TaskbarManager] doConceal clearDwmPreviews failed:', err?.message || err);
      }
    }

    const win = this.windows.get(displayId);
    if ((!isMacDesktop || isFullscreen) && win && !win.isDestroyed() && win.webContents && !win.webContents.isDestroyed()) {
      win.webContents.send('taskbar:set-revealed', false);
      this.setWinIgnoreMouse(win, displayId, true, 'bar');
      setTimeout(() => {
        if (!this.windowController.isTransitionCurrent(displayId, gen, 'bar')) return;
        if (!this.revealedDisplays.has(displayId)) {
          if (this.lastFullscreenByDisplay.get(displayId) && win && !win.isDestroyed()) {
            this.windowController.commitZOrder(displayId, win, false, 'normal', 'doConceal:fullscreen', 'TaskbarManager', 'bar');
            this.windowController.commitVisibility(displayId, win, false, 'doConceal:fullscreen');
          }
          if (win && !win.isDestroyed() && win.webContents && !win.webContents.isDestroyed()) {
            win.webContents.send('taskbar:visibility-state', { visible: false });
            try { win.webContents.setBackgroundThrottling(true); } catch { }
          }
          this.applyDisplayGlass(displayId);
        }
      }, 220);
    }
  }

  setHoverState(displayId, hovered, role = 'bar') {
    const tbCfg = this.settings.customTaskbar || {};
    const isMacDesktop = this.isMacTahoeDesktop(tbCfg);
    if (role === 'mac-dock') {
      if (hovered) {
        this.macDockHoveredDisplays.add(displayId);
        const timer = this.macDockHideTimers.get(displayId);
        if (timer) {
          clearTimeout(timer);
          this.macDockHideTimers.delete(displayId);
        }
        const dockMode = this.getMacDockVisibilityMode(tbCfg);
        if (dockMode === 'auto-hide' || Boolean(this.lastFullscreenByDisplay.get(displayId))) {
          this.revealSurface(displayId, 'mac-dock');
        }
      } else {
        this.macDockHoveredDisplays.delete(displayId);
        const dockMode = this.getMacDockVisibilityMode(tbCfg);
        const isFs = Boolean(this.lastFullscreenByDisplay.get(displayId));
        if ((dockMode === 'auto-hide' || isFs) && !this.hasSurfacePopup(displayId, 'mac-dock') && !this.hasSurfacePreview(displayId, 'mac-dock')) {
          const hideDelay = tbCfg.hideDelay !== undefined ? Number(tbCfg.hideDelay) : 400;
          this.concealSurface(displayId, hideDelay, 'mac-dock');
        }
      }
      return;
    }

    if (hovered) {
      this.hoveredDisplays.add(displayId);
      const timer = this.hideTimers.get(displayId);
      if (timer) {
        clearTimeout(timer);
        this.hideTimers.delete(displayId);
      }
      this.revealSurface(displayId, 'bar');
    } else {
      this.hoveredDisplays.delete(displayId);
      const hideDelay = tbCfg.hideDelay !== undefined ? Number(tbCfg.hideDelay) : 400;
      const isFs = Boolean(this.lastFullscreenByDisplay.get(displayId));
      if ((!isMacDesktop && tbCfg.autoHide !== false) || isFs) {
        this.concealSurface(displayId, hideDelay, 'bar');
      }
    }
  }

  // Per-Monitor Desktop Work Area Management (Real Win32 SHAppBarMessage Reservation + Confirmed Fallback)
  _physicalMonitorBounds(display) {
    const { x, y, width, height } = display.bounds;
    const sf = display.scaleFactor || 1;
    // Select the target monitor by its interior, independent of a window still moving between DPIs.
    const cx = Math.floor(width / 2), cy = Math.floor(height / 2);
    try {
      const center = screen.dipToScreenPoint({ x: x + cx, y: y + cy });
      if (Number.isFinite(center?.x) && Number.isFinite(center?.y)) {
        return { x: center.x - Math.round(cx * sf), y: center.y - Math.round(cy * sf),
          width: Math.round(width * sf), height: Math.round(height * sf) };
      }
    } catch {}
    try { return screen.dipToScreenRect(null, display.bounds); } catch { return null; }
  }

  _findBaselineMonitor(display, physCandidate = null) {
    const mons = Array.isArray(this.workAreaBaseline?.monitors) ? this.workAreaBaseline.monitors : [];
    if (mons.length === 0 || !display?.bounds) return null;
    const sf = Number(display.scaleFactor || 1);
    physCandidate ||= this._physicalMonitorBounds(display);
    const estX = physCandidate ? physCandidate.x : display.bounds.x;
    const estY = physCandidate ? physCandidate.y : display.bounds.y;
    const estW = physCandidate ? physCandidate.width : Math.round(display.bounds.width * sf);
    const estH = physCandidate ? physCandidate.height : Math.round(display.bounds.height * sf);
    return mons.find(m => Array.isArray(m?.mon) && m.mon.length === 4 &&
      Math.abs(m.mon[0] - estX) <= 16 &&
      Math.abs(m.mon[1] - estY) <= 16 &&
      Math.abs((m.mon[2] - m.mon[0]) - estW) <= 24 &&
      Math.abs((m.mon[3] - m.mon[1]) - estH) <= 24
    ) || null;
  }

  _resolveMonitorPhysicalBounds(display, win = null) {
    if (!display?.bounds) return null;
    const sf = Number(display.scaleFactor || 1);
    const topoKey = `${display.id}:${display.bounds.x},${display.bounds.y},${display.bounds.width},${display.bounds.height}@${sf}/${display.rotation || 0}`;
    const cacheResolved = (rect) => {
      if (rect && Number.isFinite(rect.x) && Number.isFinite(rect.y) && rect.width > 100 && rect.height > 100) {
        this._topologyPhysicalBoundsCache ||= new Map();
        this._topologyPhysicalBoundsCache.set(topoKey, { ...rect });
      }
      return rect;
    };
    const liveMon = this.workAreaStatusByDisplay.get(display.id)?.monitor;
    if (Array.isArray(liveMon) && liveMon.length === 4 && liveMon.every(Number.isFinite) &&
        (liveMon[2] - liveMon[0]) > 100 && (liveMon[3] - liveMon[1]) > 100) {
      return cacheResolved({
        x: Math.round(liveMon[0]),
        y: Math.round(liveMon[1]),
        width: Math.round(liveMon[2] - liveMon[0]),
        height: Math.round(liveMon[3] - liveMon[1]),
        source: 'win32-workarea'
      });
    }
    const fullPhys = this._physicalMonitorBounds(display);
    const baselineMon = this._findBaselineMonitor(display, fullPhys);
    if (baselineMon && Array.isArray(baselineMon.mon) && baselineMon.mon.length === 4 &&
        baselineMon.mon.every(Number.isFinite) &&
        (baselineMon.mon[2] - baselineMon.mon[0]) > 100 && (baselineMon.mon[3] - baselineMon.mon[1]) > 100) {
      const [mL, mT, mR, mB] = baselineMon.mon;
      return cacheResolved({
        x: Math.round(mL),
        y: Math.round(mT),
        width: Math.round(mR - mL),
        height: Math.round(mB - mT),
        source: 'win32-baseline'
      });
    }
    if (fullPhys && fullPhys.width > 100 && fullPhys.height > 100 &&
        Number.isFinite(fullPhys.x) && Number.isFinite(fullPhys.y)) {
      return cacheResolved({ ...fullPhys, source: 'electron-point' });
    }
    try {
      if (typeof screen.dipToScreenRect === 'function') {
        const rectPhys = screen.dipToScreenRect(win && !win.isDestroyed() ? win : null, display.bounds);
        if (rectPhys && rectPhys.width > 100 && rectPhys.height > 100 &&
            Number.isFinite(rectPhys.x) && Number.isFinite(rectPhys.y)) {
          return cacheResolved({ ...rectPhys, source: 'electron-rect' });
        }
      }
    } catch { }
    const cachedTopo = this._topologyPhysicalBoundsCache?.get(topoKey);
    if (cachedTopo && Number.isFinite(cachedTopo.x) && Number.isFinite(cachedTopo.y) &&
        cachedTopo.width > 100 && cachedTopo.height > 100) {
      return { ...cachedTopo, source: `${cachedTopo.source || 'topology'}:cached` };
    }
    const primary = screen.getPrimaryDisplay();
    if (primary && display.id === primary.id) {
      return cacheResolved({
        x: 0,
        y: 0,
        width: Math.max(1, Math.round(display.bounds.width * sf)),
        height: Math.max(1, Math.round(display.bounds.height * sf)),
        source: 'primary-origin'
      });
    }
    return null;
  }

  dipToPhysForDisplay(display, win, dipTarget) {
    if (!display?.bounds || !dipTarget) return null;
    const sf = Number(display?.scaleFactor || 1);
    const monPhys = this._resolveMonitorPhysicalBounds(display, win);
    if (monPhys) {
      const offLeft = Math.round((dipTarget.x - display.bounds.x) * sf);
      const offTop = Math.round((dipTarget.y - display.bounds.y) * sf);
      const physW = Math.min(monPhys.width, Math.max(1, Math.round(dipTarget.width * sf)));
      const physH = Math.min(monPhys.height, Math.max(1, Math.round(dipTarget.height * sf)));
      const physX = Math.max(monPhys.x, Math.min(monPhys.x + monPhys.width - physW, monPhys.x + offLeft));
      const physY = Math.max(monPhys.y, Math.min(monPhys.y + monPhys.height - physH, monPhys.y + offTop));
      return { x: physX, y: physY, width: physW, height: physH };
    }
    try {
      if (typeof screen.dipToScreenRect === 'function') {
        const rectPhys = screen.dipToScreenRect(win && !win.isDestroyed() ? win : null, {
          x: Math.round(dipTarget.x),
          y: Math.round(dipTarget.y),
          width: Math.round(dipTarget.width),
          height: Math.round(dipTarget.height)
        });
        if (rectPhys && rectPhys.width > 0 && rectPhys.height > 0 &&
            Number.isFinite(rectPhys.x) && Number.isFinite(rectPhys.y)) {
          return rectPhys;
        }
      }
    } catch { }
    try {
      if (typeof screen.dipToScreenPoint === 'function') {
        const cx = Math.floor((Number(dipTarget.width) || 0) / 2);
        const cy = Math.floor((Number(dipTarget.height) || 0) / 2);
        const centerPhys = screen.dipToScreenPoint({ x: Math.round(dipTarget.x) + cx, y: Math.round(dipTarget.y) + cy });
        if (Number.isFinite(centerPhys?.x) && Number.isFinite(centerPhys?.y)) {
          return {
            x: centerPhys.x - Math.round(cx * sf),
            y: centerPhys.y - Math.round(cy * sf),
            width: Math.max(1, Math.round(dipTarget.width * sf)),
            height: Math.max(1, Math.round(dipTarget.height * sf))
          };
        }
      }
    } catch { }
    return null;
  }

  _resolveOriginatingDisplay(event, opts = {}) {
    const displays = screen.getAllDisplays();
    const senderWin = event?.sender ? BrowserWindow.fromWebContents(event.sender) : null;
    const surface = senderWin ? this.getSurfaceForWindow(senderWin) : null;
    let displayId = surface?.displayId ?? (senderWin ? this.getDisplayIdForWindow(senderWin) : null);
    if (displayId == null && Number.isFinite(Number(opts?.displayId))) {
      displayId = Number(opts.displayId);
    }
    let display = displayId != null ? displays.find(d => d.id === displayId) : null;
    if (!display) {
      try {
        display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
      } catch { }
    }
    display = display || screen.getPrimaryDisplay() || displays[0] || null;
    const physMon = display ? this._resolveMonitorPhysicalBounds(display, senderWin) : null;
    const physWork = display ? this.dipToPhysForDisplay(display, senderWin, display.workArea || display.bounds) : null;
    return { senderWin, surface, display, physMon, physWork: physWork || physMon };
  }

  _registerPendingMonitorLaunch(targetHint, aumidHint, originInfo, baselineHwnds, launchedPid = 0, preHwnds = []) {
    if (!originInfo?.display || !originInfo?.physMon || !originInfo?.physWork) return;
    const now = Date.now();
    this._pendingMonitorLaunches = (this._pendingMonitorLaunches || []).filter(p => (now - p.createdAt) < 2400).slice(-6);
    const mergedBaseline = new Set(baselineHwnds instanceof Set ? baselineHwnds : []);
    if (Array.isArray(preHwnds)) {
      for (const h of preHwnds) {
        if (h) mergedBaseline.add(String(h));
      }
    }
    const rawLower = String(targetHint || '').trim().toLowerCase();
    const isAbsExe = path.isAbsolute(rawLower) && rawLower.endsWith('.exe');
    const exeBase = path.win32.basename(rawLower).replace(/\.exe$/i, '').replace(/:$/, '');
    const aumidLow = String(aumidHint || '').trim().toLowerCase();
    const existingMatching = (this.cachedWindows || []).filter(w => {
      if (!w || !w.hwnd) return false;
      const wp = String(w.proc || w.processName || '').toLowerCase().replace(/\.exe$/i, '');
      return (exeBase && wp === exeBase) || (aumidLow && String(w.aumid || '').toLowerCase() === aumidLow);
    }).length;
    this._pendingMonitorLaunches.push({
      id: `${now}_${Math.random().toString(36).slice(2, 7)}`,
      targetDisplayId: originInfo.display.id,
      topologyGen: this.topologyGen,
      physMon: originInfo.physMon,
      physWork: originInfo.physWork,
      exePathLower: isAbsExe ? rawLower : '',
      exeBase,
      aumidLow,
      launchedPid: Number(launchedPid || 0),
      existingMatching,
      baselineHwnds: mergedBaseline,
      claimedHwnd: null,
      createdAt: now
    });
  }

  _reconcilePendingMonitorLaunches(list) {
    if (!Array.isArray(this._pendingMonitorLaunches) || this._pendingMonitorLaunches.length === 0 || !Array.isArray(list)) {
      return;
    }
    if (this.interactiveMoveActive) {
      return;
    }
    const now = Date.now();
    this._claimedLaunchHwnds ||= new Set();
    for (const h of Array.from(this._claimedLaunchHwnds)) {
      if (!list.some(w => String(w?.hwnd || '') === h)) this._claimedLaunchHwnds.delete(h);
    }
    const remaining = [];
    for (const pending of this._pendingMonitorLaunches) {
      if ((now - pending.createdAt) >= 2400 || pending.topologyGen !== this.topologyGen) continue;
      let handled = false;
      for (const w of list) {
        if (!w || !w.hwnd || w.isMin || w.onCurrentDesktop === false) continue;
        const hwndStr = String(w.hwnd);
        if (pending.baselineHwnds.has(hwndStr) || this._claimedLaunchHwnds.has(hwndStr)) continue;
        const firstSeenAt = this._knownWindowFirstSeen?.get(hwndStr);
        if (Number.isFinite(firstSeenAt) && firstSeenAt < (pending.createdAt - 450)) continue;

        const wPathLow = String(w.path || '').trim().toLowerCase();
        const wProc = String(w.proc || w.processName || '').toLowerCase().replace(/\.exe$/i, '');
        const wPathBase = wPathLow ? path.win32.basename(wPathLow).replace(/\.exe$/i, '') : '';
        const wAumid = String(w.aumid || '').toLowerCase();
        let matches = false;
        if (pending.launchedPid > 0 && Number(w.pid) === pending.launchedPid) {
          matches = true;
        } else if (pending.aumidLow && wAumid === pending.aumidLow) {
          matches = true;
        } else if (pending.exePathLower && wPathLow === pending.exePathLower) {
          matches = true;
        } else if (pending.exeBase === 'ms-settings' && wProc === 'systemsettings') {
          matches = true;
        } else if (pending.exeBase === 'calculator' && (wProc === 'calculatorapp' || wAumid === 'microsoft.windowscalculator_8wekyb3d8bbwe!app')) {
          matches = true;
        } else if (pending.exeBase === 'explorer' && String(w.className || '').toLowerCase() === 'cabinetwclass') {
          matches = true;
        } else if (pending.exeBase && pending.launchedPid === 0 && (wProc === pending.exeBase || wPathBase === pending.exeBase)) {
          matches = true;
        }
        if (!matches) continue;

        this._claimedLaunchHwnds.add(hwndStr);
        pending.claimedHwnd = hwndStr;
        const [sx, sy, sw, sh] = String(w.screen || '').split(',').map(Number);
        const pm = pending.physMon;
        const alreadyOnTarget = (sw > 0 && sh > 0)
          ? (Math.abs(sx - pm.x) <= 8 && Math.abs(sy - pm.y) <= 8)
          : (w.bounds && (w.bounds.right > w.bounds.left) &&
             ((w.bounds.left + w.bounds.right) / 2) >= pm.x && ((w.bounds.left + w.bounds.right) / 2) < (pm.x + pm.width) &&
             ((w.bounds.top + w.bounds.bottom) / 2) >= pm.y && ((w.bounds.top + w.bounds.bottom) / 2) < (pm.y + pm.height));
        if (!alreadyOnTarget && typeof this.mediaController?.moveNewWindowToMonitorAsync === 'function') {
          this.mediaController.moveNewWindowToMonitorAsync(hwndStr, pending.physWork).then((mvRes) => {
            if (mvRes && mvRes.ok === false) {
              console.warn('[TaskbarManager] New launch monitor placement rejected:', hwndStr, mvRes.reason || mvRes.status);
            }
          }).catch((err) => {
            console.warn('[TaskbarManager] New launch monitor placement error:', hwndStr, err?.message || err);
          });
        }
        handled = true;
        break;
      }
      if (!handled) remaining.push(pending);
    }
    this._pendingMonitorLaunches = remaining;
  }

  physWorkToDip(display, physWork) {
    if (!display?.bounds || !Array.isArray(physWork) || physWork.length !== 4) {
      return display?.workArea || display?.bounds || null;
    }
    const sf = Number(display.scaleFactor || 1);
    const bm = this._findBaselineMonitor(display, null);
    let mL, mT;
    if (bm && Array.isArray(bm.mon) && bm.mon.length === 4) {
      [mL, mT] = bm.mon;
    } else {
      const pMon = this._resolveMonitorPhysicalBounds(display, null);
      if (!pMon) return display?.workArea || display?.bounds || null;
      mL = pMon.x;
      mT = pMon.y;
    }
    return {
      x: display.bounds.x + Math.round((physWork[0] - mL) / sf),
      y: display.bounds.y + Math.round((physWork[1] - mT) / sf),
      width: Math.max(120, Math.round((physWork[2] - physWork[0]) / sf)),
      height: Math.max(120, Math.round((physWork[3] - physWork[1]) / sf))
    };
  }

  async applyWorkAreaMode() {
    if (this._workAreaInFlight) {
      this._workAreaPendingReconcile = true;
      return this._workAreaInFlight;
    }
    const runLoop = async () => {
      let lastRes = { ok: true, mode: 'overlay', monitors: [] };
      do {
        this._workAreaPendingReconcile = false;
        lastRes = await this._runWorkAreaMode();
      } while (this._workAreaPendingReconcile);
      return lastRes;
    };
    this._workAreaInFlight = runLoop().finally(() => {
      this._workAreaInFlight = null;
    });
    return this._workAreaInFlight;
  }

  async _runWorkAreaMode() {
    const tbCfg = this.settings.customTaskbar || {};
    if (!tbCfg.enabled) {
      ++this.workAreaGen;
      this.unregisterAllAppBars();
      this.workAreaStatusByDisplay.clear();
      this._lastAppliedWorkAreaKey = null;
      return { ok: true, mode: 'disabled', monitors: [] };
    }

    const displays = screen.getAllDisplays();
    const primary = screen.getPrimaryDisplay();
    const allDisplaysEnabled = tbCfg.allDisplays !== false;
    const activeDisplays = allDisplaysEnabled ? displays : [primary];
    const configuredNativeMode = tbCfg.nativeTaskbar || 'hide';
    const nativeMode = (configuredNativeMode === 'hide' && (!this.isNativeHidden || this._nativeTaskbarFallback))
      ? 'keep'
      : configuredNativeMode;
    const barHeight = this.getWorkAreaReserveHeight(tbCfg);
    const canvasHeight = this.getBarHeight(tbCfg);
    const autoHide = tbCfg.autoHide !== false;
    const isTop = this.getEffectivePosition(tbCfg) === 'top';
    const rawWorkAreaMode = tbCfg.workAreaMode || 'reserved';
    const isTahoeTopMenuBar = this.isMacTahoeDesktop(tbCfg);
    const dockMode = isTahoeTopMenuBar ? this.getMacDockVisibilityMode(tbCfg) : 'always';
    // Mac floating Dock is a compact floating overlay above maximized windows (no full-width bottom AppBar strip);
    // preserve only the primary monitor's top menu bar reservation.
    const reserveMacBottomDock = false;
    const dockReserveHeight = 0;

    // Real per-monitor SHAppBarMessage edge reservation:
    // - When native taskbar is hidden and custom bar is fixed (not autoHide) and reserved: reserve on every active display (top or bottom).
    // - When native bottom taskbar is kept visible and custom bar is fixed at top + reserved: register top AppBar alongside Windows' bottom taskbar.
    // - In Mac Tahoe Desktop mode, reserve only the top edge on the primary display while the bottom Dock floats as an overlay.
    const shouldReserve = (isTahoeTopMenuBar || (rawWorkAreaMode === 'reserved' && !autoHide)) && (
      nativeMode === 'hide' ||
      (nativeMode === 'keep' && isTop)
    );
    const mode = shouldReserve ? 'reserved' : 'overlay';

    const displaySig = displays
      .map(d => `${d.id}:${d.bounds.x},${d.bounds.y},${d.bounds.width},${d.bounds.height}@${d.scaleFactor || 1}`)
      .join(';');
    const fullscreenReleased = Array.from(this.fullscreenWorkAreaReleasedDisplays).sort().join(',');
    const targetKey = `${mode}|${nativeMode}|${allDisplaysEnabled}|${autoHide}|${this._nativePartialVisibility ? 'partial' : 'full'}|${tbCfg.style || 'dock'}|${dockMode}|${dockReserveHeight}|${barHeight}|${canvasHeight}|${isTop}|${fullscreenReleased}|${displaySig}|${primary.id}`;
    if (this._lastAppliedWorkAreaKey === targetKey) {
      return { ok: true, mode, cached: true };
    }
    const gen = ++this.workAreaGen;
    this._lastAppliedWorkAreaKey = targetKey;
    this._lastWorkAreaMutationAt = Date.now();

    if (mode !== 'reserved') {
      if (this.mediaController && typeof this.mediaController.clearAppBarsAsync === 'function') {
        await this.mediaController.clearAppBarsAsync();
      } else {
        this.unregisterAllAppBars();
      }
      if (gen !== this.workAreaGen) return { ok: false, reason: 'stale_workarea_gen' };
      for (const d of displays) {
        const st = this.displayMap.get(d.id);
        if (st) {
          st.reservationMode = 'overlay';
          st.reservedWorkArea = null;
          st.appBarHwnd = null;
        }
        this.workAreaStatusByDisplay.set(d.id, { mode: 'overlay', reservedConfirmed: false, reason: '' });
      }
      this.macDockReservedDisplays.clear();
      this.macDockReservedStatusByDisplay?.clear?.();
      this.updateBounds();
      this.syncMacTopSurfaceSafety(activeDisplays, tbCfg, 'overlay-mode');
      this.broadcastDisplayInfo();
      return { ok: true, mode: 'overlay', monitors: [] };
    }

    const specs = [];
    const specDisplayIds = [];
    const specRoles = [];
    const reservationDisplays = ((isTahoeTopMenuBar || (this._nativePartialVisibility && nativeMode === 'hide' && !isTop))
      ? activeDisplays.filter(display => display.id === primary.id)
      : activeDisplays).filter(display => !this.fullscreenWorkAreaReleasedDisplays.has(display.id));
    for (const display of reservationDisplays) {
      const win = this.windows.get(display.id) || null;
      const { x, y, width, height } = display.bounds;
      const barDip = {
        x,
        y: isTop ? y : (y + height - barHeight),
        width,
        height: barHeight
      };
      const physBar = this.dipToPhysForDisplay(display, win, barDip);
      if (!physBar) continue;
      const bm = this._findBaselineMonitor(display, null);
      specs.push({
        device: bm?.device || '',
        left: physBar.x,
        top: physBar.y,
        right: physBar.x + physBar.width,
        bottom: physBar.y + physBar.height,
        edge: isTop ? 1 : 3,
        hwnd: '0'
      });
      specDisplayIds.push(display.id);
      specRoles.push('bar');
    }
    if (reserveMacBottomDock && dockReserveHeight > 0) {
      const dockResDisplays = activeDisplays.filter(display =>
        !this.fullscreenWorkAreaReleasedDisplays.has(display.id) &&
        (nativeMode === 'hide' || display.id !== primary.id)
      );
      for (const display of dockResDisplays) {
        const dockWin = this.macDockWindows.get(display.id) || this.windows.get(display.id) || null;
        const { x, y, width, height } = display.bounds;
        const dockDip = {
          x,
          y: y + height - dockReserveHeight,
          width,
          height: dockReserveHeight
        };
        const physDock = this.dipToPhysForDisplay(display, dockWin, dockDip);
        if (!physDock) continue;
        const bm = this._findBaselineMonitor(display, null);
        specs.push({
          device: bm?.device || '',
          left: physDock.x,
          top: physDock.y,
          right: physDock.x + physDock.width,
          bottom: physDock.y + physDock.height,
          edge: 3,
          hwnd: '0'
        });
        specDisplayIds.push(display.id);
        specRoles.push('mac-dock');
      }
    }

    if (!this.mediaController || typeof this.mediaController.syncAppBarsAsync !== 'function') {
      for (const d of displays) {
        this.workAreaStatusByDisplay.set(d.id, { mode: 'overlay', reservedConfirmed: false, reason: 'appbar_helper_unavailable' });
      }
      this.syncMacTopSurfaceSafety(activeDisplays, tbCfg, 'appbar-helper-unavailable');
      this.broadcastDisplayInfo();
      return { ok: false, mode: 'overlay', reason: 'appbar_helper_unavailable' };
    }

    let syncRes;
    try {
      syncRes = await this.mediaController.syncAppBarsAsync(specs);
    } catch (err) {
      syncRes = { ok: false, reason: err.message };
    }
    if (gen !== this.workAreaGen) return { ok: false, reason: 'stale_workarea_gen' };
    if (!syncRes?.ok) {
      console.warn('[TaskbarManager] syncAppBarsAsync unconfirmed:', JSON.stringify({ reason: syncRes?.reason, monitors: syncRes?.data?.monitors }));
    }

    const monResults = Array.isArray(syncRes?.data?.monitors) ? syncRes.data.monitors : [];
    const matchedSpecIndices = new Set();
    const matchedBarDisplayIds = new Set();
    const matchedDockDisplayIds = new Set();
    this.macDockReservedDisplays.clear();
    let anyBarUnconfirmed = false;
    let barActualWorkChanged = false;
    let dockActualWorkChanged = false;
    this._lastConfirmedBarWorkByDisplay ||= new Map();
    this._lastConfirmedDockWorkByDisplay ||= new Map();

    const matchSpecIndexForResult = (mr, idx) => {
      if (idx < specs.length && !matchedSpecIndices.has(idx)) {
        const spDirect = specs[idx];
        const devOk = !mr?.device || !spDirect?.device ||
          String(spDirect.device).toLowerCase() === String(mr.device).toLowerCase();
        if (devOk) return idx;
      }
      if (mr?.device && Array.isArray(mr?.requestedWork) && mr.requestedWork.length === 4) {
        const [rl, rt, rr, rb] = mr.requestedWork.map(Number);
        const byReq = specs.findIndex((sp, sIdx) => !matchedSpecIndices.has(sIdx) &&
          sp.device && String(sp.device).toLowerCase() === String(mr.device).toLowerCase() &&
          Math.abs(sp.top - rt) <= 12 && Math.abs(sp.bottom - rb) <= 12 && Math.abs(sp.left - rl) <= 12 && Math.abs(sp.right - rr) <= 12);
        if (byReq >= 0) return byReq;
      }
      if (mr?.device) {
        const idxByDev = specs.findIndex((sp, sIdx) => !matchedSpecIndices.has(sIdx) && sp.device && String(sp.device).toLowerCase() === String(mr.device).toLowerCase());
        if (idxByDev >= 0) return idxByDev;
      }
      if (Array.isArray(mr?.monitor) && mr.monitor.length === 4) {
        const [ml, mt, mrR, mb] = mr.monitor.map(Number);
        const idxByRect = specs.findIndex((sp, sIdx) => !matchedSpecIndices.has(sIdx) && sp.left >= ml - 8 && sp.right <= mrR + 8 && sp.top >= mt - 8 && sp.bottom <= mb + 8);
        if (idxByRect >= 0) return idxByRect;
      }
      if (!matchedSpecIndices.has(idx) && idx < specs.length) return idx;
      return -1;
    };

    monResults.forEach((mr, idx) => {
      const sIdx = matchSpecIndexForResult(mr, idx);
      if (sIdx < 0) return;
      matchedSpecIndices.add(sIdx);
      const dId = specDisplayIds[sIdx];
      const specRole = specRoles[sIdx] || 'bar';
      if (specRole !== 'bar') {
        matchedDockDisplayIds.add(dId);
        const dockConfirmed = Boolean(mr?.reservedConfirmed);
        if (dockConfirmed) this.macDockReservedDisplays.add(dId);
        this.macDockReservedStatusByDisplay?.set?.(dId, {
          mode: dockConfirmed ? 'reserved' : 'overlay',
          reservedConfirmed: dockConfirmed,
          actualWork: mr?.actualWork || null,
          monitor: mr?.monitor || null,
          requestedWork: mr?.requestedWork || null,
          appBarHwnd: mr?.appBarHwnd || null,
          reason: mr?.reason || (dockConfirmed ? '' : (syncRes?.reason || 'workarea_unconfirmed'))
        });
        const nextSig = (dockConfirmed && Array.isArray(mr?.requestedWork)) ? mr.requestedWork.join(',') : 'unconfirmed';
        if (this._lastConfirmedDockWorkByDisplay.get(dId) !== nextSig) {
          this._lastConfirmedDockWorkByDisplay.set(dId, nextSig);
          dockActualWorkChanged = true;
        }
        return;
      }
      matchedBarDisplayIds.add(dId);
      const st = this.displayMap.get(dId);
      const disp = displays.find(d => d.id === dId);
      const confirmed = Boolean(mr?.reservedConfirmed);
      if (!confirmed) anyBarUnconfirmed = true;
      const dipWork = confirmed && disp ? this.physWorkToDip(disp, mr.actualWork) : null;
      if (st) {
        st.reservationMode = confirmed ? 'reserved' : 'overlay';
        st.reservedWorkArea = dipWork;
        st.appBarHwnd = mr?.appBarHwnd || null;
      }
      if (confirmed && disp && Array.isArray(mr?.requestedWork) && mr.requestedWork.length === 4) {
        const win = this.windows.get(dId);
        if (win && !win.isDestroyed() && this.windowController && typeof this.windowController.computeBarBoundsFromPhysicalRect === 'function') {
          const syncedBounds = this.windowController.computeBarBoundsFromPhysicalRect(disp, mr.requestedWork, tbCfg, {
            ...this.getBarBoundsOpts(disp, tbCfg),
            screenToDipRect: typeof screen.screenToDipRect === 'function' ? (r) => screen.screenToDipRect(win, r) : null
          });
          if (syncedBounds) {
            if (st) st.barBounds = syncedBounds;
            this.windowController.commitBounds(dId, win, syncedBounds, disp, 'applyWorkAreaMode:appbar', 'TaskbarManager');
          }
        }
      }
      if (confirmed && Array.isArray(mr?.actualWork) && mr.actualWork.length === 4) {
        const workSig = mr.actualWork.join(',');
        if (this._lastConfirmedBarWorkByDisplay.get(dId) !== workSig) {
          this._lastConfirmedBarWorkByDisplay.set(dId, workSig);
          barActualWorkChanged = true;
        }
      }
      this.workAreaStatusByDisplay.set(dId, {
        mode: confirmed ? 'reserved' : 'overlay',
        reservedConfirmed: confirmed,
        actualWork: mr?.actualWork || null,
        monitor: mr?.monitor || null,
        requestedWork: mr?.requestedWork || null,
        reason: mr?.reason || (confirmed ? '' : (syncRes?.reason || 'workarea_unconfirmed'))
      });
    });

    const barSpecDisplayIds = specDisplayIds.filter((_, i) => specRoles[i] === 'bar');
    const dockSpecDisplayIds = new Set(specDisplayIds.filter((_, i) => specRoles[i] === 'mac-dock'));
    for (const d of displays) {
      if (!dockSpecDisplayIds.has(d.id) && this.macDockReservedStatusByDisplay?.has(d.id)) {
        this.macDockReservedStatusByDisplay.delete(d.id);
        this._lastConfirmedDockWorkByDisplay?.delete(d.id);
        dockActualWorkChanged = true;
      }
      if (!matchedBarDisplayIds.has(d.id)) {
        const st = this.displayMap.get(d.id);
        if (st) {
          st.reservationMode = 'overlay';
          st.reservedWorkArea = null;
          st.appBarHwnd = null;
        }
        this.workAreaStatusByDisplay.set(d.id, {
          mode: 'overlay',
          reservedConfirmed: false,
          reason: barSpecDisplayIds.includes(d.id) ? (syncRes?.reason || 'appbar_missing_result') : 'display_not_active'
        });
      }
    }

    if (barSpecDisplayIds.some(id => !matchedBarDisplayIds.has(id))) anyBarUnconfirmed = true;
    const anyUnconfirmed = anyBarUnconfirmed;
    if (anyUnconfirmed) this._lastAppliedWorkAreaKey = null;
    this.broadcast('taskbar:workarea-status', {
      ok: !anyUnconfirmed,
      mode: anyUnconfirmed ? 'overlay-fallback' : 'reserved',
      monitors: monResults
    });
    if (!this.hasSurfacePopup(primary.id, 'bar')) {
      this.syncMacTopSurfaceSafety(activeDisplays, tbCfg, anyUnconfirmed ? 'reservation-unconfirmed' : 'reservation-confirmed');
      this.scheduleMacTopSurfaceSafetyVerification(activeDisplays, tbCfg, anyUnconfirmed ? 'reservation-unconfirmed' : 'reservation-confirmed');
    }
    if (isTahoeTopMenuBar || dockActualWorkChanged) {
      this.updateBounds();
      if (!anyUnconfirmed && (barActualWorkChanged || dockActualWorkChanged) && specs.length > 0 && (Date.now() - (this._lastMacRefreshAt || 0)) > 1500) {
        this._lastMacRefreshAt = Date.now();
        this.refreshMaximizedWindows();
      }
    }
    this.mediaController?.getRunningWindows?.();
    this.broadcastDisplayInfo();
    return { ok: !anyUnconfirmed, mode: anyUnconfirmed ? 'partial' : 'reserved', monitors: monResults };
  }

  setDesktopWorkArea(left, top, right, bottom) {
    void left; void top; void right; void bottom;
  }

  restoreDesktopWorkArea() {
    this._lastWorkAreaMutationAt = Date.now();
    ++this.workAreaGen;
    if (this.mediaController && typeof this.mediaController.clearAppBarsAsync === 'function') {
      this.mediaController.clearAppBarsAsync().catch(() => { });
    } else if (this.mediaController && typeof this.mediaController.restoreDesktopWorkArea === 'function') {
      this.mediaController.restoreDesktopWorkArea();
    }
  }

  refreshMaximizedWindows() {
    if (this.mediaController && typeof this.mediaController.refreshMaximizedWindows === 'function') {
      this.mediaController.refreshMaximizedWindows();
    }
  }

  // Native Windows Taskbar Manipulation (Shell_TrayWnd + Shell_SecondaryTrayWnd)
  applyNativeTaskbarMode(mode, includeSecondary = true) {
    if (mode === 'keep') {
      this._nativeTaskbarFallback = false;
      this._nativeFallbackReason = '';
      this.restoreNativeTaskbar();
      this.broadcast('taskbar:native-fallback', { active: false, reason: '' });
      return;
    }
    if (mode === 'auto-hide') {
      this.stopWatchdog();
      this.isNativeHidden = false;
      this.isNativeAutoHidden = true;
      this._nativeTaskbarFallback = false;
      this._nativeFallbackReason = '';
      this.writeRecoveryState(false, Boolean(this.workAreaBaseline?.wasAutoHide));
      this.setNativeTaskbarAutoHide(true);
      this.broadcast('taskbar:native-fallback', { active: false, reason: '' });
      return;
    }
    this.isNativeAutoHidden = false;
    this.setNativeTaskbarVisible(false, includeSecondary);
  }

  runInlinePs(ps, isSync = false, cb = null) {
    const b64 = Buffer.from(ps, 'utf16le').toString('base64');
    const args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', b64];
    const { execFile, execFileSync } = require('child_process');
    if (isSync) {
      execFileSync('powershell.exe', args, { timeout: 2500, windowsHide: true });
      return;
    }
    execFile('powershell.exe', args, { windowsHide: true }, (err) => {
      if (typeof cb === 'function') cb(err);
    });
  }

  setNativeTaskbarVisible(show, includeSecondary = true) {
    const requestId = ++this._nativeTaskbarRequestId;
    const visGen = ++this.nativeVisibilityGen;
    const topoAtCall = this.topologyGen;
    const controller = this.mediaController;
    if (!controller || typeof controller.setTaskbarVisibility !== 'function') {
      if (!show) this.handleNativeTaskbarVisibilityFailure('Native taskbar helper is unavailable');
      return Promise.resolve(false);
    }

    const releaseEdge = !show && this.isMacTahoeDesktop();

    return controller.setTaskbarVisibility(show, includeSecondary, releaseEdge).then(async (result) => {
      if (requestId !== this._nativeTaskbarRequestId || visGen !== this.nativeVisibilityGen || topoAtCall !== this.topologyGen) {
        return false;
      }
      const expectedVisible = Boolean(show);
      const primaryHidden = result?.ok === true && result?.primaryVisible === false;
      const verified = show
        ? (result?.ok === true && result.visible === expectedVisible)
        : primaryHidden;
      if (!verified) {
        if (!show) this.handleNativeTaskbarVisibilityFailure(result?.reason || 'Windows did not confirm taskbar visibility');
        return false;
      }

      this.isNativeHidden = !show;
      this._nativePartialVisibility = !show && Boolean(result?.partial);
      this._nativeTaskbarFallback = false;
      this._nativeFallbackReason = '';
      this._fallbackBlockedTopoGen = -1;
      for (const dId of this._getActiveDisplayIds()) {
        this._setDisplayLifecycle(dId, 'native-state-verified', show ? 'native-shown' : 'native-hidden');
      }
      this.writeRecoveryState(!show, Boolean(this.workAreaBaseline?.wasAutoHide));
      this.stopWatchdog();
      this.updateBounds();
      this._lastAppliedWorkAreaKey = null;
      await this.applyWorkAreaMode();
      if (requestId !== this._nativeTaskbarRequestId || visGen !== this.nativeVisibilityGen || topoAtCall !== this.topologyGen) {
        return false;
      }
      this.broadcastDisplayInfo();
      this.broadcast('taskbar:native-fallback', { active: false, reason: '' });
      return true;
    }).catch((err) => {
      console.warn('[TaskbarManager] setNativeTaskbarVisible failed:', err?.message || err);
      if (requestId === this._nativeTaskbarRequestId && visGen === this.nativeVisibilityGen && topoAtCall === this.topologyGen && !show) {
        this.handleNativeTaskbarVisibilityFailure('Native taskbar helper request failed');
      }
      return false;
    });
  }

  handleNativeTaskbarVisibilityFailure(reason) {
    const why = String(reason || 'Native taskbar unavailable');
    console.warn('[TaskbarManager] Activating native taskbar fallback:', why);
    this.stopWatchdog();
    ++this.nativeVisibilityGen;
    ++this._nativeTaskbarRequestId;
    this._fallbackBlockedTopoGen = this.topologyGen;
    this._queuedNativeTransition = null;
    if (this._pendingNativeHideTimer) {
      clearTimeout(this._pendingNativeHideTimer);
      this._pendingNativeHideTimer = null;
    }
    if (this._postAppBarVerifyTimer) {
      clearTimeout(this._postAppBarVerifyTimer);
      this._postAppBarVerifyTimer = null;
    }
    if (this._nativeShownCheckTimer) {
      clearTimeout(this._nativeShownCheckTimer);
      this._nativeShownCheckTimer = null;
    }
    this.isNativeHidden = false;
    this.isNativeAutoHidden = false;
    this._nativePartialVisibility = false;
    this._nativeTaskbarFallback = true;
    this._nativeFallbackReason = why;
    for (const dId of this.windows.keys()) {
      this._setDisplayLifecycle(dId, 'fallback', why);
    }
    this.writeRecoveryState(false, false, null);
    // Keep the independent Mac top bar's AppBar reservation intact when only the bottom native taskbar falls back.
    if (!this.isMacTahoeDesktop()) {
      this.restoreDesktopWorkArea();
    }
    try {
      if (typeof this.mediaController?.setTaskbarVisibility === 'function') {
        this.mediaController.setTaskbarVisibility(true, true, false).catch(() => { });
      } else {
        this.mediaController?.showTaskbar?.();
      }
    } catch (err) {
      console.warn('[TaskbarManager] showTaskbar during fallback failed:', err?.message || err);
    }
    this.updateBounds();
    this._lastAppliedWorkAreaKey = null;
    this.applyWorkAreaMode();
    this.broadcastDisplayInfo();
    this.broadcast('taskbar:native-fallback', { active: true, reason: why });
    // Re-sync bounds once after Explorer finishes restoring native taskbar workArea (~350ms)
    const topoAtFail = this.topologyGen;
    if (this._fallbackBoundsTimer) clearTimeout(this._fallbackBoundsTimer);
    this._fallbackBoundsTimer = setTimeout(() => {
      this._fallbackBoundsTimer = null;
      if (!this.isDestroyed && topoAtFail === this.topologyGen && this._nativeTaskbarFallback) {
        this.updateBounds();
        this.broadcastDisplayInfo();
      }
    }, 350);
  }

  prepareForSuspend() {
    this.pruneCaches('suspend');
    if (!this.isNativeHidden && !this.isNativeAutoHidden) return;
    this.stopWatchdog();
    this.unregisterAllAppBars();
    this.restoreDesktopWorkArea();
    this.restoreNativeTaskbar();
    this._lastAppliedWorkAreaKey = null;
  }

  setNativeTaskbarAutoHide(enable) {
    this.isNativeAutoHidden = Boolean(enable);
    if (this.mediaController && typeof this.mediaController.setNativeTaskbarAutoHide === 'function') {
      this.mediaController.setNativeTaskbarAutoHide(enable);
    }
  }

  restoreNativeTaskbar() {
    this.stopWatchdog();
    ++this._nativeTaskbarRequestId;
    const hadChanges = this.isNativeHidden || this.isNativeAutoHidden;
    const restoreAutoHide = Boolean(this.workAreaBaseline?.wasAutoHide);
    this.isNativeHidden = false;
    this.isNativeAutoHidden = false;
    this._nativePartialVisibility = false;
    const rwLive = Boolean(this.mediaController?.rustWorker?.stdin && !this.mediaController.rustWorker.stdin.destroyed);
    const psLive = Boolean(this.mediaController?.child?.stdin && !this.mediaController.child.stdin.destroyed);
    if (rwLive || psLive) {
      this.mediaController.showTaskbar();
      if (hadChanges) {
        this.mediaController.setNativeTaskbarAutoHide(restoreAutoHide);
      }
    }
    this.writeRecoveryState(false, restoreAutoHide, null);
  }

  restoreForShutdown() {
    if (this._suppressingShutdownRestore) return;
    this._suppressingShutdownRestore = true;
    try {
      this.stopWatchdog();
      try {
        this.mediaController?.clearDwmPreviews?.();
      } catch (err) {
        console.warn('[TaskbarManager] restoreForShutdown clearDwmPreviews error:', err?.message || err);
      }
      const rwLive = Boolean(this.mediaController?.rustWorker?.stdin && !this.mediaController.rustWorker.stdin.destroyed);
      const psLive = Boolean(this.mediaController?.child?.stdin && !this.mediaController.child.stdin.destroyed);
      const mcLive = rwLive || psLive;
      const restoreAutoHide = Boolean(this.workAreaBaseline?.wasAutoHide);
      if (mcLive) {
        // Queue AppBar removal + native restore on the active worker BEFORE stop() sends quit
        try {
          this.mediaController.restoreDesktopWorkArea();
        } catch (err) {
          console.warn('[TaskbarManager] restoreDesktopWorkArea in shutdown failed:', err?.message || err);
        }
        try {
          this.mediaController.showTaskbar();
        } catch (err) {
          console.warn('[TaskbarManager] showTaskbar in shutdown failed:', err?.message || err);
        }
        this.isNativeHidden = false;
        this.isNativeAutoHidden = false;
      } else if (this.isNativeHidden || this.isNativeAutoHidden) {
        // Workers already gone: synchronous Win32 emergency restore of native taskbars
        try {
          const psEmergency = `
$c = @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public class EmerRestore {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc p, IntPtr l);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder b, int max);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
  [DllImport("shell32.dll")] public static extern IntPtr SHAppBarMessage(uint msg, ref APPBARDATA d);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L,T,R,B; }
  [StructLayout(LayoutKind.Sequential)] public struct APPBARDATA { public int cbSize; public IntPtr hWnd; public uint uCallbackMessage; public uint uEdge; public RECT rc; public IntPtr lParam; }
  public static void Run() {
    IntPtr shell = IntPtr.Zero;
    EnumWindows((h, l) => {
      var sb = new StringBuilder(64);
      GetClassName(h, sb, sb.Capacity);
      string cls = sb.ToString();
      if (cls == "Shell_TrayWnd" || cls == "Shell_SecondaryTrayWnd") {
        if (cls == "Shell_TrayWnd") shell = h;
        ShowWindow(h, 5);
        SetWindowPos(h, IntPtr.Zero, 0, 0, 0, 0, 0x0057);
      }
      return true;
    }, IntPtr.Zero);
    if (shell != IntPtr.Zero) {
      var abd = new APPBARDATA();
      abd.cbSize = Marshal.SizeOf(typeof(APPBARDATA));
      abd.hWnd = shell;
      abd.lParam = (IntPtr)${restoreAutoHide ? 1 : 0};
      SHAppBarMessage(10, ref abd);
    }
  }
}
"@
Add-Type -TypeDefinition $c -Language CSharp
[EmerRestore]::Run()`;
          this.runInlinePs(psEmergency, true);
        } catch (psErr) {
          console.warn('[TaskbarManager] emergency synchronous native restore failed:', psErr?.message || psErr);
        }
        this.writeRecoveryState(false, restoreAutoHide, null);
      }
    } catch (err) {
      console.warn('[TaskbarManager] restoreForShutdown error:', err?.message || err);
    }
  }

  registerProcessSafetyHooks() {
    if (this.registeredHooks) return;
    this.registeredHooks = true;

    const safetyRestore = () => {
      this.restoreForShutdown();
    };

    app.on('before-quit', safetyRestore);
    process.on('exit', safetyRestore);
    process.on('SIGINT', () => { safetyRestore(); process.exit(0); });
    process.on('SIGTERM', () => { safetyRestore(); process.exit(0); });
    process.on('uncaughtException', (err) => {
      console.error('[TaskbarManager] Uncaught exception, activating native taskbar recovery:', err);
      this.handleNativeTaskbarVisibilityFailure(err?.message || 'Uncaught main-process exception');
    });
  }

  resolveBackdropToneForDisplay(win, display, bt) {
    if (!bt || !bt.displays || !display) return bt;
    const phys = this._resolveMonitorPhysicalBounds(display, win);
    if (!phys) return bt;
    const px = phys.x;
    const py = phys.y;
    const exact = bt.displays[`${px},${py}`];
    if (exact) return exact;
    for (const [k, val] of Object.entries(bt.displays)) {
      const [kx, ky] = k.split(',').map(Number);
      if (Number.isFinite(kx) && Number.isFinite(ky) && Math.abs(kx - px) <= 8 && Math.abs(ky - py) <= 8) {
        return val;
      }
    }
    return bt;
  }

  handlePowerResume(source = 'resume') {
    const tbCfg = this.settings?.customTaskbar || {};
    if (!tbCfg.enabled) return;
    if (this._resumeCooldownTimer) clearTimeout(this._resumeCooldownTimer);
    this._resumeCooldownTimer = setTimeout(() => {
      this._resumeCooldownTimer = null;
      const cfgNow = this.settings?.customTaskbar || {};
      if (!cfgNow.enabled || this.isScreenLocked) return;
      const topoGen = ++this.topologyGen;
      this._fallbackBlockedTopoGen = -1;
      this._nativeShownRepairAttempts = 0;
      this._nativeShownRepairWindowStart = 0;
      const applyAfterBaseline = () => {
        if (topoGen !== this.topologyGen) return;
        this.createWindows();
        this.updateBounds();
        this.broadcastDisplayInfo();
        this._lastAppliedWorkAreaKey = null;
        this.scheduleNativeTaskbarApply(cfgNow.nativeTaskbar || 'hide', cfgNow.allDisplays !== false);
        this.broadcast('system:power-resumed', { source });
      };
      if (typeof this.mediaController?.requestWorkAreaBaselineAsync === 'function') {
        this.mediaController.requestWorkAreaBaselineAsync().then((res) => {
          if (res && (res.monitors || res.data?.monitors)) this.workAreaBaseline = res.data || res;
          applyAfterBaseline();
        }).catch(applyAfterBaseline);
      } else {
        if (typeof this.mediaController?.requestWorkAreaBaseline === 'function') {
          try { this.mediaController.requestWorkAreaBaseline(); } catch { }
        }
        applyAfterBaseline();
      }
    }, 400);
  }

  triggerStartMenu() {
    this.mediaController?.triggerStartMenu?.();
  }

  sanitizeSearchTitle(raw) {
    const s = String(raw || '').replace(/\.lnk$/i, '').trim();
    if (!s || s.length < 2) return '';
    if (/^ms-resource:/i.test(s) || /^@\{/.test(s)) return '';
    if (/\{[0-9a-f]{8}-[0-9a-f]{4}-/i.test(s) || /^\{[0-9a-f-]{8,}\}$/i.test(s)) return '';
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-/i.test(s)) return '';
    if (/^[a-z0-9_.-]+![a-z0-9_.-]+$/i.test(s)) return '';
    if (/_[a-z0-9]{13}(?:![a-z0-9_.-]+)?$/i.test(s)) return '';
    if (/^microsoft\.windows\.[a-z0-9.]+$/i.test(s)) return '';
    return s;
  }

  getSearchAppsIndex() {
    const now = Date.now();
    if (this._searchAppsCache && this._searchAppsCache.length > 0) {
      if ((now - (this._searchAppsCacheAt || 0)) >= 300000 && !this._searchAppsRefreshing) {
        void this.refreshSearchAppsIndexAsync();
      }
      return this._searchAppsCache;
    }
    try {
      const cacheFile = path.join(app.getPath('userData'), 'search_apps_cache.json');
      if (fs.existsSync(cacheFile)) {
        const cached = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
        if (Array.isArray(cached) && cached.length > 0) {
          this._searchAppsCache = cached.filter(it => it && this.sanitizeSearchTitle(it.title));
          this._searchAppsCacheAt = fs.statSync(cacheFile).mtimeMs || now;
        }
      }
    } catch (err) {
      console.warn('[TaskbarManager] Search disk cache read warning:', err?.message || err);
    }
    if (!this._searchAppsRefreshing) {
      void this.refreshSearchAppsIndexAsync();
    }
    if (this._searchAppsCache && this._searchAppsCache.length > 0) {
      return this._searchAppsCache;
    }
    const fallbackItems = [];
    const seenNames = new Set();
    if (this.uwpCatalog && this.uwpCatalog.size > 0) {
      for (const entry of this.uwpCatalog.values()) {
        const disp = this.sanitizeSearchTitle(entry?.displayName);
        if (!entry || !entry.aumid || !disp) continue;
        const key = disp.toLowerCase();
        if (seenNames.has(key)) continue;
        seenNames.add(key);
        const logoFile = this.resolveUwpLogoFile(entry.installLocation, entry.logoRel);
        fallbackItems.push({
          title: disp,
          kind: 'uwp',
          target: entry.aumid,
          logoFile: logoFile || '',
          subtitle: 'Windows App'
        });
      }
    }
    return fallbackItems;
  }

  async refreshSearchAppsIndexAsync(force = false) {
    if (this._searchAppsRefreshPromise) {
      try { await this._searchAppsRefreshPromise; } catch { }
      if (!force) return this._searchAppsCache || [];
    }
    this._searchAppsRefreshing = true;
    const run = (async () => {
      const items = [];
      const byTitle = new Map();
      const seenTargets = new Set();
      const skipRe = /\b(uninstall|repair|modify|release notes|documentation|manual|readme|help)\b/i;

      const addSearchItem = (candidate) => {
        if (!candidate || !candidate.title || !candidate.target) return;
        const tKey = `${candidate.kind}:${String(candidate.target).toLowerCase()}`;
        const nKey = candidate.title.toLowerCase();
        if (seenTargets.has(tKey)) return;
        const existing = byTitle.get(nKey);
        if (existing) {
          if (!existing.aumid && candidate.aumid) existing.aumid = candidate.aumid;
          if (!existing.logoFile && candidate.logoFile) existing.logoFile = candidate.logoFile;
          if (!existing.iconFile && candidate.iconFile) existing.iconFile = candidate.iconFile;
          if (!existing.resolvedTarget && candidate.resolvedTarget) existing.resolvedTarget = candidate.resolvedTarget;
          if (!existing.searchKeys && candidate.searchKeys) existing.searchKeys = candidate.searchKeys;
          return;
        }
        seenTargets.add(tKey);
        byTitle.set(nKey, candidate);
        items.push(candidate);
      };

      const walkStartMenuAsync = async (dir, depth = 0) => {
        if (!dir || depth > 3) return;
        try {
          const entries = await fs.promises.readdir(dir, { withFileTypes: true });
          for (const ent of entries) {
            const full = path.join(dir, ent.name);
            if (ent.isDirectory()) {
              await walkStartMenuAsync(full, depth + 1);
            } else if (ent.isFile() && /\.(lnk|url)$/i.test(ent.name)) {
              const rawStem = ent.name.replace(/\.(lnk|url)$/i, '');
              const title = this.sanitizeSearchTitle(rawStem);
              if (!title || skipRe.test(title)) continue;
              const sc = this._readShortcutInfo(full);
              const resolvedTarget = sc?.target || '';
              const aumid = sc?.aumid || '';
              const iconFile = sc?.icon || '';
              const extraKeys = resolvedTarget ? path.win32.basename(resolvedTarget, path.extname(resolvedTarget)) : '';
              addSearchItem({
                title,
                kind: 'app',
                target: full,
                resolvedTarget,
                aumid,
                iconFile,
                searchKeys: extraKeys,
                subtitle: sc?.kind === 'url' ? 'Web Shortcut' : 'Application'
              });
            }
          }
        } catch {
          // Directory absent on user machine; non-fatal.
        }
      };

      const pd = process.env.ProgramData || 'C:\\ProgramData';
      const ad = process.env.APPDATA || app.getPath('appData');
      await Promise.all([
        walkStartMenuAsync(path.join(pd, 'Microsoft', 'Windows', 'Start Menu', 'Programs')),
        walkStartMenuAsync(path.join(ad, 'Microsoft', 'Windows', 'Start Menu', 'Programs'))
      ]);

      const aumidLogoMap = new Map();
      if (this.uwpCatalog && this.uwpCatalog.size > 0) {
        for (const entry of this.uwpCatalog.values()) {
          if (entry?.aumid) {
            const lf = this.resolveUwpLogoFile(entry.installLocation, entry.logoRel);
            if (lf) aumidLogoMap.set(String(entry.aumid).toLowerCase(), lf);
          }
        }
      }

      if (typeof this.mediaController?.getStartAppsAsync === 'function') {
        try {
          const startApps = await this.mediaController.getStartAppsAsync();
          for (const sa of (Array.isArray(startApps) ? startApps : [])) {
            const title = this.sanitizeSearchTitle(sa?.name);
            const appId = String(sa?.appId || '').trim();
            if (!title || !appId || skipRe.test(title)) continue;
            const isFilePath = /^[a-z]:\\/i.test(appId) || appId.startsWith('%') || appId.startsWith('{');
            const isUwpAumid = !isFilePath && appId.includes('!');
            const logoFile = isUwpAumid ? (aumidLogoMap.get(appId.toLowerCase()) || '') : '';
            addSearchItem({
              title,
              kind: isUwpAumid ? 'uwp' : 'app',
              target: appId,
              aumid: isUwpAumid ? appId : '',
              logoFile,
              searchKeys: path.win32.basename(appId, path.extname(appId)),
              subtitle: isUwpAumid ? 'Windows App' : 'Application'
            });
          }
        } catch (err) {
          console.warn('[TaskbarManager] getStartAppsAsync failed:', err?.message || err);
        }
      }

      if (this.uwpCatalog && this.uwpCatalog.size > 0) {
        for (const entry of this.uwpCatalog.values()) {
          const disp = this.sanitizeSearchTitle(entry?.displayName);
          if (!entry || !entry.aumid || !disp || skipRe.test(disp)) continue;
          const logoFile = this.resolveUwpLogoFile(entry.installLocation, entry.logoRel);
          addSearchItem({
            title: disp,
            kind: 'uwp',
            target: entry.aumid,
            aumid: entry.aumid,
            logoFile: logoFile || '',
            searchKeys: entry.pkg || '',
            subtitle: 'Windows App'
          });
        }
      }

      items.sort((a, b) => a.title.localeCompare(b.title));
      if (items.length > 0) {
        this._searchAppsCache = items;
        this._searchAppsCacheAt = Date.now();
        try {
          const cacheFile = path.join(app.getPath('userData'), 'search_apps_cache.json');
          await fs.promises.writeFile(cacheFile, JSON.stringify(items), 'utf8');
        } catch (err) {
          console.warn('[TaskbarManager] Search disk cache write warning:', err?.message || err);
        }
      }
      return this._searchAppsCache || items;
    })().finally(() => {
      this._searchAppsRefreshing = false;
      this._searchAppsRefreshPromise = null;
    });
    this._searchAppsRefreshPromise = run;
    return await run;
  }

  async resolveSearchIcon(item) {
    if (!item) return '';
    if (!this._searchIconCache) this._searchIconCache = new BoundedTtlCache(160, 15 * 60 * 1000);
    const cacheKey = `${item.kind}:${item.aumid || item.target || item.title}`;
    const cached = this._searchIconCache.get(cacheKey);
    if (cached && this._isValidIconDataUrl(cached)) return cached;
    if (this._isIconFailureInCooldown(`search|${cacheKey}`)) return '';
    let icon = '';
    try {
      let logoFile = item.logoFile || '';
      const aumidHint = item.aumid || (item.kind === 'uwp' ? item.target : '');
      if (!logoFile && (item.kind === 'uwp' || aumidHint) && this.uwpCatalog && this.uwpCatalog.size > 0) {
        const entry = this.getUwpEntry(aumidHint || item.title);
        if (entry) {
          logoFile = this.resolveUwpLogoFile(entry.installLocation, entry.logoRel) || '';
        }
      }
      if (logoFile && fs.existsSync(logoFile)) {
        const ext = path.extname(logoFile).toLowerCase().replace('.', '') || 'png';
        const mime = ext === 'jpg' ? 'jpeg' : (ext === 'svg' ? 'svg+xml' : ext);
        const candidate = `data:image/${mime};base64,${fs.readFileSync(logoFile).toString('base64')}`;
        if (this._isValidIconDataUrl(candidate)) icon = candidate;
      }
      if (!icon && (item.kind === 'uwp' || aumidHint)) {
        const shellTarget = `shell:AppsFolder\\${aumidHint || item.target}`;
        icon = await this._resolveIconDataUrl(shellTarget, 64);
      }
      if (!icon && item.iconFile) {
        icon = await this._resolveIconDataUrl(item.iconFile, 64);
      }
      if (!icon && item.resolvedTarget) {
        icon = await this._resolveIconDataUrl(item.resolvedTarget, 64);
      }
      if (!icon && item.target) {
        const tgt = String(item.target);
        const nativeTarget = (!tgt.includes('\\') && !tgt.includes(':') && item.kind === 'uwp') ? `shell:AppsFolder\\${tgt}` : tgt;
        icon = await this._resolveIconDataUrl(nativeTarget, 64);
      }
    } catch (err) {
      console.warn('[TaskbarManager] resolveSearchIcon failed:', item?.target, err?.message || err);
    }
    if (icon && this._isValidIconDataUrl(icon)) {
      this._clearIconFailure(`search|${cacheKey}`);
      this._searchIconCache.set(cacheKey, icon);
      return icon;
    }
    this._recordIconFailure(`search|${cacheKey}`);
    return '';
  }

  async queryIntegratedSearch(rawQuery = '', rawCategory = 'all', clientSeq = 0) {
    const queryGen = (this._latestSearchQueryGen = (this._latestSearchQueryGen || 0) + 1);
    const isStaleSearch = () => queryGen !== this._latestSearchQueryGen;
    const q = String(rawQuery || '').trim().toLowerCase();
    const cat = String(rawCategory || 'all').toLowerCase();
    const settingsCatalog = [
      { title: 'Display Settings', subtitle: 'Resolution, scale, multi-monitor layout', kind: 'setting', target: 'ms-settings:display', keys: 'display monitor screen resolution scale dpi' },
      { title: 'Sound Settings', subtitle: 'Output, input, volume mixer', kind: 'setting', target: 'ms-settings:sound', keys: 'sound audio volume speaker mic' },
      { title: 'Wi-Fi & Network', subtitle: 'Wireless networks, Ethernet, VPN', kind: 'setting', target: 'ms-settings:network-wifi', keys: 'wifi network internet ethernet' },
      { title: 'Bluetooth & Devices', subtitle: 'Pair devices, mouse, keyboard', kind: 'setting', target: 'ms-settings:bluetooth', keys: 'bluetooth devices headphones mouse' },
      { title: 'Personalization', subtitle: 'Wallpaper, colors, themes', kind: 'setting', target: 'ms-settings:personalization', keys: 'personalization wallpaper theme background' },
      { title: 'Power & Battery', subtitle: 'Sleep, battery usage, power mode', kind: 'setting', target: 'ms-settings:powersleep', keys: 'power battery sleep energy' },
      { title: 'Notifications', subtitle: 'App alerts and Do Not Disturb', kind: 'setting', target: 'ms-settings:notifications', keys: 'notifications alerts focus dnd' },
      { title: 'Installed Apps', subtitle: 'Manage and uninstall apps', kind: 'setting', target: 'ms-settings:appsfeatures', keys: 'apps programs uninstall features' },
      { title: 'Windows Update', subtitle: 'Check for system updates', kind: 'setting', target: 'ms-settings:windowsupdate', keys: 'update windows security patch' },
      { title: 'Privacy & Security', subtitle: 'Permissions, Windows Security', kind: 'setting', target: 'ms-settings:privacy', keys: 'privacy security permissions' },
      { title: 'Time & Language', subtitle: 'Clock, region, keyboard layout', kind: 'setting', target: 'ms-settings:dateandtime', keys: 'time date clock language region' },
      { title: 'Accessibility', subtitle: 'High contrast, narrator, magnifier', kind: 'setting', target: 'ms-settings:easeofaccess', keys: 'accessibility ease of access contrast' },
      { title: 'MeNotch Settings', subtitle: 'Notch, Taskbar Dock, Liquid Glass', kind: 'setting', target: 'menotch:settings', keys: 'menotch notch taskbar dock liquid glass settings' }
    ];

    const scoreMatch = (text, extra = '') => {
      if (!q) return 1;
      const t = String(text || '').toLowerCase();
      if (t === q) return 110;
      if (t.startsWith(q)) return 88;
      if (t.split(/[\s._-]+/).some(w => w.startsWith(q))) return 72;
      if (t.includes(q)) return 56;
      if (extra && String(extra).toLowerCase().includes(q)) return 32;
      return 0;
    };

    let scoredApps = [];
    if (cat === 'all' || cat === 'apps') {
      const idx = this.getSearchAppsIndex();
      scoredApps = idx
        .filter(item => this.sanitizeSearchTitle(item.title))
        .map(item => ({ item, score: scoreMatch(item.title, item.searchKeys || '') }))
        .filter(x => x.score > 0)
        .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title))
        .slice(0, 8);
    }

    let scoredSettings = [];
    if (cat === 'all' || cat === 'settings') {
      scoredSettings = settingsCatalog
        .map(item => ({ item, score: scoreMatch(item.title, item.keys) }))
        .filter(x => x.score > 0)
        .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title))
        .slice(0, 6);
    }

    let scoredFiles = [];
    if ((cat === 'all' || cat === 'files') && q.length >= 2 && typeof this.mediaController?.searchIndex === 'function') {
      const rawFiles = await this.mediaController.searchIndex(q);
      if (isStaleSearch()) {
        return { stale: true, seq: clientSeq, bestMatch: [], apps: [], files: [], settings: [] };
      }
      scoredFiles = (Array.isArray(rawFiles) ? rawFiles : []).slice(0, 10).map(f => {
        const cleanTitle = this.sanitizeSearchTitle(f.name) || path.win32.basename(f.path || '');
        const dirName = f.path ? path.win32.dirname(f.path) : '';
        const item = {
          title: cleanTitle,
          subtitle: dirName || f.path || '',
          kind: 'file',
          target: f.path || '',
          fileKind: f.kind || ''
        };
        return { item, score: scoreMatch(cleanTitle) };
      }).filter(x => x.item.title && x.item.target);
    }
    if (isStaleSearch()) {
      return { stale: true, seq: clientSeq, bestMatch: [], apps: [], files: [], settings: [] };
    }

    let bestMatch = [];
    if (q) {
      const candidates = [
        ...scoredApps.map(x => ({ ...x, priority: 3 })),
        ...scoredSettings.map(x => ({ ...x, priority: 2 })),
        ...scoredFiles.map(x => ({ ...x, priority: 1 }))
      ].sort((a, b) => b.score - a.score || b.priority - a.priority || a.item.title.localeCompare(b.item.title));
      if (candidates.length > 0) {
        const top = candidates[0].item;
        const topIcon = (top.kind === 'app' || top.kind === 'uwp') ? await this.resolveSearchIcon(top) : '';
        if (isStaleSearch()) {
          return { stale: true, seq: clientSeq, bestMatch: [], apps: [], files: [], settings: [] };
        }
        bestMatch = [{ ...top, icon: topIcon }];
        scoredApps = scoredApps.filter(x => !(x.item.kind === top.kind && x.item.target === top.target));
        scoredSettings = scoredSettings.filter(x => !(x.item.kind === top.kind && x.item.target === top.target));
        scoredFiles = scoredFiles.filter(x => !(x.item.kind === top.kind && x.item.target === top.target));
      }
    }

    const apps = await Promise.all(scoredApps.slice(0, 7).map(async ({ item }) => ({
      ...item,
      icon: await this.resolveSearchIcon(item)
    })));
    if (isStaleSearch()) {
      return { stale: true, seq: clientSeq, bestMatch: [], apps: [], files: [], settings: [] };
    }
    const settings = scoredSettings.slice(0, 5).map(x => x.item);
    const files = scoredFiles.slice(0, 8).map(x => x.item);

    return { seq: clientSeq, bestMatch, apps, files, settings };
  }

  triggerSearch() {
    this.mediaController?.triggerSearch?.();
  }

  triggerChevron() {
    this.mediaController?.triggerChevron?.();
  }

  triggerActionCenter() {
    this.mediaController?.triggerActionCenter?.();
  }

  listenToSubsystems() {
    if (this._subsystemsBound) return;
    if (this.mediaController) {
      this._subsystemsBound = true;
      this._mcListeners = [];
      const bindMc = (ev, fn) => {
        this.mediaController.on(ev, fn);
        this._mcListeners.push([ev, fn]);
      };

      if (this.mediaController.currentMedia && (this.mediaController.currentMedia.active || this.mediaController.currentMedia.title)) {
        this.cachedMedia = this.mediaController.currentMedia;
      }
      if (this.mediaController.currentVolume) {
        this.cachedVolume = this.mediaController.currentVolume;
      }

      bindMc('notification', (notif) => {
        if (!notif) return;
        this.setActivityState({ notification: { ...notif, ts: Date.now() } });
      });

      bindMc('notifications-list', async (list) => {
        const gen = ++this._notifGen;
        const items = Array.isArray(list) ? list : [];
        await this.enrichNotificationsWithIcons(items);
        if (this.isDestroyed || gen !== this._notifGen) return;
        this.cachedNotifications = items;
        this.broadcast('taskbar:notifications-updated', this.cachedNotifications);
      });

      bindMc('notifications-updated', async (payload) => {
        if (!payload) return;
        // Clear sensitive cached notification content immediately if Windows access is denied or revoked.
        if (payload.access === 'denied' || payload.access === 'unspecified') {
          ++this._notifGen;
          this.cachedNotifications = [];
          this.setActivityState({ notification: null });
          this.broadcast('taskbar:notifications-updated', []);
          return;
        }
        if (payload.ok !== true || payload.access !== 'allowed' || !Array.isArray(payload.items)) {
          return;
        }
        const gen = ++this._notifGen;
        const items = payload.items.slice();
        const prevById = new Map((this.cachedNotifications || []).map(x => [String(x?.id || ''), x?.iconData || '']));
        for (const it of items) {
          const prevIco = prevById.get(String(it?.id || ''));
          if (prevIco && !it.iconData) it.iconData = prevIco;
        }
        this.cachedNotifications = items;
        this.broadcast('taskbar:notifications-updated', this.cachedNotifications);
        if (items.some(n => n && !(n.iconData && String(n.iconData).startsWith('data:image')))) {
          await this.enrichNotificationsWithIcons(items);
          if (this.isDestroyed || gen !== this._notifGen) return;
          this.cachedNotifications = items;
          this.broadcast('taskbar:notifications-updated', this.cachedNotifications);
        }
      });

      bindMc('notifications-cleared', () => {
        ++this._notifGen;
        this.cachedNotifications = [];
        this.setActivityState({ notification: null });
        this.broadcast('taskbar:notifications-updated', []);
      });

      bindMc('notification-removed', (id) => {
        ++this._notifGen;
        this.cachedNotifications = (this.cachedNotifications || []).filter(n => String(n?.id) !== String(id));
        if (this.cachedActivityState?.notification && String(this.cachedActivityState.notification.id) === String(id)) {
          this.setActivityState({ notification: null });
        }
        this.broadcast('taskbar:notifications-updated', this.cachedNotifications);
      });

      const onMediaChanged = (data) => {
        this.cachedMedia = data;
        this.broadcast('taskbar:media-updated', data);
      };
      this.mediaController.on('media-changed', onMediaChanged);
      this._mcListeners.push(['media-changed', onMediaChanged]);

      bindMc('volume-changed', (vol) => {
        this.cachedVolume = vol;
        this.broadcast('taskbar:volume-updated', vol);
      });

      bindMc('apps-catalog-changed', (info) => {
        if (typeof this._scheduleCatalogRefresh === 'function') {
          this._scheduleCatalogRefresh(info?.reason || 'native-catalog-changed', info?.pkg || info?.family || '');
        }
      });

      bindMc('wlan-event', () => {
        if (this._wlanRefreshTimer) clearTimeout(this._wlanRefreshTimer);
        this._wlanRefreshTimer = setTimeout(async () => {
          this._wlanRefreshTimer = null;
          if (this.isDestroyed || typeof this.mediaController?.getNetState !== 'function') return;
          try {
            const net = await this.mediaController.getNetState();
            if (net) this.broadcast('taskbar:net-state-updated', net);
          } catch { }
        }, 220);
        if (typeof this._wlanRefreshTimer.unref === 'function') this._wlanRefreshTimer.unref();
      });

      bindMc('radio-changed', (radioEv) => {
        if (radioEv && this._wlanRefreshTimer == null && typeof this.mediaController?.getNetState === 'function') {
          this.mediaController.getNetState().then((net) => {
            if (!this.isDestroyed && net) this.broadcast('taskbar:net-state-updated', net);
          }).catch(() => { });
        }
      });

      bindMc('running-windows-updated', async (windows) => {
        const list = windows || [];
        const prevHwnds = new Set((this.cachedWindows || []).map(w => String(w.hwnd || '')).filter(Boolean));
        const nextHwnds = new Set(list.map(w => String(w.hwnd || '')).filter(Boolean));
        const nowSeen = Date.now();
        this._knownWindowFirstSeen ||= new Map();
        for (const k of nextHwnds) {
          if (!this._knownWindowFirstSeen.has(k)) this._knownWindowFirstSeen.set(k, nowSeen);
        }
        let closedAny = false;
        for (const h of prevHwnds) {
          if (!nextHwnds.has(h)) {
            closedAny = true;
            this.thumbCache.delete(h);
            this.lastValidThumbCache.delete(h);
            this.windowLastScreenMap.delete(h);
          }
        }
        for (const h of Array.from(this._knownWindowFirstSeen.keys())) {
          if (!nextHwnds.has(h) && (nowSeen - (this._knownWindowFirstSeen.get(h) || 0)) > 6000) {
            this._knownWindowFirstSeen.delete(h);
          }
        }
        for (const w of list) {
          const k = String(w.hwnd || '');
          if (!k) continue;
          if (!w.isMin && w.screen && !String(w.screen).startsWith('-32000')) {
            this.windowLastScreenMap.set(k, w.screen);
          } else if (w.isMin && this.windowLastScreenMap.has(k)) {
            w.lastScreen = this.windowLastScreenMap.get(k);
          }
        }
        // Apply valid cached/in-memory icons synchronously so window state publishes without waiting for async extraction
        const dockSz = this._getTargetDockIconSize();
        const needsAsyncIcon = [];
        for (const win of list) {
          if (!this._primeSyncWindowIcon(win, dockSz)) {
            needsAsyncIcon.push({ hwnd: String(win.hwnd || ''), iconKey: win.iconKey || '', win });
          }
        }
        this.cachedWindows = list;
        this._reconcilePendingMonitorLaunches(list);
        if (this.interactiveMoveActive && (Date.now() - (this.interactiveMoveAt || 0) >= 16000)) {
          this.interactiveMoveActive = false;
        }
        if (this.isMacTahoeDesktop(this.settings?.customTaskbar || {}) && !this.interactiveMoveActive) {
          for (const display of screen.getAllDisplays()) this.syncMacDockCoverage(display);
          if (!this.openPopupDisplays.size && !this.macDockOpenPopupDisplays.size) {
            this.syncMacTopSurfaceSafety(screen.getAllDisplays(), this.settings.customTaskbar || {}, 'window-geometry');
          }
        }
        if (closedAny) this.pruneCaches('window-close');
        const winSig = this._computeMainWindowsSig(list);
        if (winSig !== this._lastWindowsSig) {
          this._lastWindowsSig = winSig;
          this.broadcast('taskbar:windows-updated', this.cachedWindows);
        }
        if (needsAsyncIcon.length > 0) {
          this.enrichWindowsWithIcons(needsAsyncIcon.map(x => x.win)).then(() => {
            if (this.isDestroyed || !Array.isArray(this.cachedWindows)) return;
            const resolvedByHwnd = new Map();
            const resolvedByKey = new Map();
            for (const { hwnd, iconKey, win } of needsAsyncIcon) {
              if (!win.icon || !this._isValidIconDataUrl(win.icon)) continue;
              if (hwnd) resolvedByHwnd.set(hwnd, win);
              const ik = win.iconKey || iconKey;
              if (ik && !resolvedByKey.has(ik)) resolvedByKey.set(ik, win);
            }
            if (resolvedByHwnd.size === 0 && resolvedByKey.size === 0) return;
            let anyPatched = false;
            for (const liveWin of this.cachedWindows) {
              const liveHwnd = String(liveWin?.hwnd || '');
              const liveKey = liveWin?.iconKey || '';
              const match = (liveHwnd && resolvedByHwnd.get(liveHwnd)) || (liveKey && resolvedByKey.get(liveKey));
              if (!match || !match.icon) continue;
              const matchRev = match.iconRev || this._nextIconRev();
              if (!liveWin.icon || !this._isValidIconDataUrl(liveWin.icon) || (liveWin.icon !== match.icon && matchRev > (liveWin.iconRev || 0))) {
                liveWin.icon = match.icon;
                liveWin.iconRev = matchRev;
                anyPatched = true;
              }
            }
            if (anyPatched) {
              this._lastWindowsSig = this._computeMainWindowsSig(this.cachedWindows);
              this.broadcast('taskbar:windows-updated', this.cachedWindows);
            }
          }).catch(() => {});
        }
      });

      bindMc('audio-devices-changed', (devices) => {
        this.cachedAudioDevices = devices;
        this.broadcast('taskbar:audio-devices-updated', devices);
      });

      bindMc('battery-changed', (batt) => {
        this.cachedBattery = batt;
        this.broadcast('taskbar:battery-updated', batt);
      });

      bindMc('system-tray-updated', async (trayApps) => {
        const gen = ++this._trayGen;
        const list = trayApps || [];
        await this.enrichTrayApps(list);
        if (this.isDestroyed || gen !== this._trayGen) return;
        this.cachedTrayApps = list;
        const traySig = list.map(t => `${t.pid || ''}:${t.tooltip || t.title || ''}:${t.resolvedPath || t.path || ''}`).join('|');
        if (traySig !== this._lastTraySig) {
          this._lastTraySig = traySig;
          this.broadcast('taskbar:tray-apps-updated', this.cachedTrayApps);
        }
      });

      bindMc('front-window', (front) => {
        this.cachedFrontWindow = front;
        this.broadcast('taskbar:front-window-updated', front);
        const hwndStr = front && front.hwnd ? String(front.hwnd) : '';
        const alreadyKnown = hwndStr && Array.isArray(this.cachedWindows) && this.cachedWindows.some(w => String(w.hwnd) === hwndStr);
        if (!alreadyKnown && typeof this.mediaController.getRunningWindows === 'function') {
          this.mediaController.getRunningWindows();
        }
        try {
          // Preserve mouse-ignore caches across foreground changes to keep top bar hover responsive
          this.onCursorPoint(screen.getCursorScreenPoint());
        } catch { }
      });

      bindMc('backdrop-tone-changed', (bt) => {
        this.cachedBackdropTone = bt;
        const displays = screen.getAllDisplays();
        for (const dId of this._getActiveDisplayIds()) {
          const display = displays.find(d => d.id === dId);
          const win = this.windows.get(dId);
          const dockWin = this.macDockWindows.get(dId);
          const popupTargets = this._getPopupSlotsForDisplay(dId).map(s => s?.window).filter(Boolean);
          const resolvedTone = this.resolveBackdropToneForDisplay(win || dockWin || popupTargets[0], display, bt);
          for (const targetWin of [win, dockWin, ...popupTargets]) {
            if (!targetWin || targetWin.isDestroyed() || !targetWin.webContents || targetWin.webContents.isDestroyed()) continue;
            try {
              targetWin.webContents.send('taskbar:backdrop-tone-updated', resolvedTone);
            } catch (err) {
              console.warn('[TaskbarManager] send backdrop tone failed:', err?.message || err);
            }
          }
          this.applyDisplayGlass(dId);
          this.pushWallpaperBackdropToDock(dId);
        }
      });

      bindMc('fullscreen-changed', (info) => {
        this.handleFullscreenChanged(info);
      });

      bindMc('workarea-baseline', (baseline) => {
        this.workAreaBaseline = baseline || null;
        if (this.isNativeHidden || this.isNativeAutoHidden) {
          this.writeRecoveryState(true, Boolean(baseline?.wasAutoHide), baseline);
        }
      });

      bindMc('helper-ready', () => {
        const tbCfg = this.settings?.customTaskbar || {};
        this._nativeShownRepairAttempts = 0;
        this._nativeShownRepairWindowStart = 0;
        if (typeof this.mediaController?.getRunningWindows === 'function') {
          this.mediaController.getRunningWindows();
        }
        if (typeof this.mediaController?.getSystemTrayApps === 'function') {
          this.mediaController.getSystemTrayApps();
        }
        const continueAfterRecovery = () => {
          if (!tbCfg.enabled) return;
          const incSec = tbCfg.allDisplays !== false;
          const nativeMode = tbCfg.nativeTaskbar || 'hide';
          const topoAtReady = this.topologyGen;
          if (typeof this.mediaController?.requestWorkAreaBaselineAsync === 'function') {
            this.mediaController.requestWorkAreaBaselineAsync().then((res) => {
              if (topoAtReady !== this.topologyGen) return;
              if (res && (res.monitors || res.data?.monitors)) this.workAreaBaseline = res.data || res;
              this.updateBounds();
              this._lastAppliedWorkAreaKey = null;
              this.scheduleNativeTaskbarApply(nativeMode, incSec);
            }).catch(() => {
              if (topoAtReady === this.topologyGen) this.scheduleNativeTaskbarApply(nativeMode, incSec);
            });
          } else {
            try { this.mediaController.requestWorkAreaBaseline(); } catch (err) {
              console.warn('[TaskbarManager] requestWorkAreaBaseline error:', err?.message || err);
            }
            this._lastAppliedWorkAreaKey = null;
            this.scheduleNativeTaskbarApply(nativeMode, incSec);
          }
        };
        const pendingRec = this._pendingStartupRecovery;
        if (pendingRec && !this._startupRecoveryInProgress) {
          this._pendingStartupRecovery = null;
          this._startupRecoveryInProgress = true;
          const runRecovery = async () => {
            try {
              if (typeof this.mediaController?.clearAppBarsAsync === 'function') {
                await this.mediaController.clearAppBarsAsync().catch(() => { });
              }
              if (typeof this.mediaController?.setTaskbarVisibility === 'function') {
                await this.mediaController.setTaskbarVisibility(true, true, false).catch(() => { });
              } else {
                this.mediaController?.showTaskbar?.();
              }
              if (typeof this.mediaController?.setNativeTaskbarAutoHideAsync === 'function') {
                await this.mediaController.setNativeTaskbarAutoHideAsync(Boolean(pendingRec.wasAutoHide)).catch(() => { });
              }
              this.isNativeHidden = false;
              this.isNativeAutoHidden = false;
              this._nativePartialVisibility = false;
              this.writeRecoveryState(false, false, null);
              await new Promise((r) => setTimeout(r, 150));
            } finally {
              this._startupRecoveryInProgress = false;
              const queued = this._queuedAfterStartupRecovery;
              this._queuedAfterStartupRecovery = null;
              const cfgNow = this.settings?.customTaskbar || {};
              if (queued && cfgNow.enabled && !this._nativeTransitionInFlight) {
                this.scheduleNativeTaskbarApply(queued.mode, queued.includeSecondary);
              } else {
                continueAfterRecovery();
              }
            }
          };
          runRecovery().catch(() => {
            this._startupRecoveryInProgress = false;
            continueAfterRecovery();
          });
          return;
        }
        continueAfterRecovery();
      });

      bindMc('helper-crashed', (info) => {
        const reason = info?.reason || 'Native helper exited unexpectedly';
        console.warn('[TaskbarManager] Native helper crashed:', reason);
        if (this.isNativeHidden || this.isNativeAutoHidden || (this.settings?.customTaskbar?.nativeTaskbar || 'hide') === 'hide') {
          this.handleNativeTaskbarVisibilityFailure(reason);
        }
      });

      bindMc('appbar-pos-changed', () => {
        const tbCfg = this.settings?.customTaskbar || {};
        if (!tbCfg.enabled || this._nativeTransitionInFlight) return;
        if (Date.now() - (this._lastWorkAreaMutationAt || 0) < 2200) {
          return; // Ignore AppBar self-echo emitted by our own ABM_SETPOS
        }
        if (this.interactiveMoveActive && (Date.now() - (this.interactiveMoveAt || 0) < 16000)) {
          this._workAreaReconcileAfterDrag = true;
          return;
        }
        if (typeof this.mediaController?.requestWorkAreaBaselineAsync === 'function') {
          this.mediaController.requestWorkAreaBaselineAsync().catch(() => { });
        }
        // Only invalidate & re-sync if live display workArea diverged from confirmed reservations (top bar OR bottom Mac Dock)
        let drifted = this.workAreaStatusByDisplay.size === 0;
        if (!drifted) {
          for (const d of screen.getAllDisplays()) {
            const st = this.workAreaStatusByDisplay.get(d.id);
            if (st?.mode === 'reserved' && st?.reservedConfirmed) {
              if (!this.isMacTopWorkAreaVerified(d.id, d, tbCfg)) { drifted = true; break; }
            }
            const dSt = this.macDockReservedStatusByDisplay?.get?.(d.id);
            if (dSt?.mode === 'reserved' && dSt?.reservedConfirmed && Array.isArray(dSt.requestedWork) && dSt.requestedWork.length === 4) {
              const wa = d.workArea || d.bounds;
              const reqDip = this.physWorkToDip(d, dSt.requestedWork);
              if (wa && reqDip && Math.abs((wa.y + wa.height) - reqDip.y) > 4) {
                drifted = true;
                break;
              }
            }
          }
        }
        this.updateBounds();
        if (drifted && (!this._nativeTaskbarFallback || this.isMacTahoeDesktop(tbCfg))) {
          this._lastAppliedWorkAreaKey = null;
          this.applyWorkAreaMode();
        }
      });

      bindMc('interactive-move-changed', (mv) => {
        const active = Boolean(mv?.active);
        this.interactiveMoveActive = active;
        this.interactiveMoveHwnd = active ? String(mv?.hwnd || '') : '';
        this.interactiveMoveAt = Date.now();
        if (this._interactiveMoveEndTimer) {
          clearTimeout(this._interactiveMoveEndTimer);
          this._interactiveMoveEndTimer = null;
        }
        if (!active) {
          this._interactiveMoveEndTimer = setTimeout(() => {
            this._interactiveMoveEndTimer = null;
            if (this.interactiveMoveActive) return;
            const cfgNow = this.settings?.customTaskbar || {};
            if (!cfgNow.enabled) return;
            if (this._workAreaReconcileAfterDrag) {
              this._workAreaReconcileAfterDrag = false;
              this._lastAppliedWorkAreaKey = null;
              this.applyWorkAreaMode();
            }
            if (this.isMacTahoeDesktop(cfgNow)) {
              for (const d of screen.getAllDisplays()) this.syncMacDockCoverage(d);
              this.syncMacTopSurfaceSafety(screen.getAllDisplays(), cfgNow, 'interactive-move-end');
            }
            if (typeof this.mediaController?.getRunningWindows === 'function') {
              this.mediaController.getRunningWindows();
            }
          }, 90);
          if (typeof this._interactiveMoveEndTimer.unref === 'function') this._interactiveMoveEndTimer.unref();
        }
      });

      bindMc('native-taskbar-shown', (evPayload) => {
        if (evPayload && evPayload.primary === false && (this.settings?.customTaskbar?.allDisplays === false)) {
          return;
        }
        const tbCfg = this.settings?.customTaskbar || {};
        if (!tbCfg.enabled || this._startupRecoveryInProgress || this._nativeTransitionInFlight || !this.isNativeHidden || this._nativeTaskbarFallback) return;
        if ((tbCfg.nativeTaskbar || 'hide') !== 'hide') return;
        if (this._nativeShownCheckTimer) clearTimeout(this._nativeShownCheckTimer);
        const topoAtEvent = this.topologyGen;
        const visibilityAtEvent = this.nativeVisibilityGen;
        let overlayWaitCount = 0;
        const stale = () => visibilityAtEvent !== this.nativeVisibilityGen ||
          topoAtEvent !== this.topologyGen || !this.settings.customTaskbar?.enabled ||
          this._startupRecoveryInProgress || this._nativeTransitionInFlight ||
          !this.isNativeHidden || this._nativeTaskbarFallback;
        const runShownCheck = async () => {
          this._nativeShownCheckTimer = null;
          if (stale()) return;
          if (typeof this.mediaController?.getNativeTaskbarVisibilityAsync === 'function') {
            try {
              let st = await this.mediaController.getNativeTaskbarVisibilityAsync(tbCfg.allDisplays !== false);
              if (!st?.ok || st.primaryVisible == null || stale()) return;
              // Never treat Start Menu / Action Center / Windows Search opening or recent shell flyouts as Explorer rejecting taskbar replacement.
              const recentShellTrigger = (Date.now() - (this._lastShellOverlayTriggerAt || 0)) < 2600;
              if ((st.shellOverlayOpen || recentShellTrigger) && overlayWaitCount < 8) {
                overlayWaitCount++;
                this._nativeShownCheckTimer = setTimeout(runShownCheck, 650);
                return;
              }
              if (st.primaryVisible || (tbCfg.allDisplays !== false && st.partial)) {
                const now = Date.now();
                if (!this._nativeShownRepairWindowStart || (now - this._nativeShownRepairWindowStart) > 20000) {
                  this._nativeShownRepairWindowStart = now;
                  this._nativeShownRepairAttempts = 0;
                }
                const sinceLast = now - (this._lastShellRepair || 0);
                // Bounded recovery: up to 3 repair attempts per 20s window outside shell overlays.
                if ((this._nativeShownRepairAttempts || 0) < 3 && sinceLast >= 450) {
                  this._nativeShownRepairAttempts = (this._nativeShownRepairAttempts || 0) + 1;
                  this._lastShellRepair = now;
                  const all = tbCfg.allDisplays !== false;
                  this._nativeTransitionInFlight = true;
                  try {
                    st = await this.mediaController.setTaskbarVisibility(false, all, this.isMacTahoeDesktop(tbCfg));
                  } finally {
                    this._nativeTransitionInFlight = false;
                  }
                  if (stale() || st?.primaryVisible == null) return;
                  if ((st.primaryVisible === true || (all && st.partial)) && (this._nativeShownRepairAttempts || 0) < 3) {
                    this._nativeShownCheckTimer = setTimeout(runShownCheck, 540);
                    return;
                  }
                } else if ((this._nativeShownRepairAttempts || 0) < 3 && sinceLast < 450) {
                  this._nativeShownCheckTimer = setTimeout(runShownCheck, Math.max(120, 480 - sinceLast));
                  return;
                }
              } else {
                this._nativeShownRepairAttempts = 0;
                this._nativeShownRepairWindowStart = 0;
              }
              if (topoAtEvent === this.topologyGen && st.primaryVisible === true && (this._nativeShownRepairAttempts || 0) >= 3) {
                this.handleNativeTaskbarVisibilityFailure('Native Windows taskbar reappeared; switched to safe overlay mode');
              } else if (topoAtEvent === this.topologyGen && st) {
                const wasPartial = this._nativePartialVisibility;
                this._nativePartialVisibility = Boolean(st.partial);
                if (wasPartial !== this._nativePartialVisibility) {
                  this._lastAppliedWorkAreaKey = null;
                  this.updateBounds();
                  this.applyWorkAreaMode();
                }
              }
            } catch { }
          }
        };
        this._nativeShownCheckTimer = setTimeout(runShownCheck, 360);
      });

      bindMc('shell-taskbar-recreated', () => {
        const tbCfg = this.settings?.customTaskbar || {};
        if (!tbCfg.enabled) return;
        const now = Date.now();
        if ((now - this._lastShellRecreateAt) < 1200 && this._shellRecreateCooldownTimer) return;
        this._lastShellRecreateAt = now;
        if (this._shellRecreateCooldownTimer) clearTimeout(this._shellRecreateCooldownTimer);
        const topoAtCreate = this.topologyGen;
        this._shellRecreateCooldownTimer = setTimeout(async () => {
          this._shellRecreateCooldownTimer = null;
          const cfgNow = this.settings?.customTaskbar || {};
          if (this.isDestroyed || !cfgNow.enabled || topoAtCreate !== this.topologyGen) return;
          this._fallbackBlockedTopoGen = -1;
          this._nativeShownRepairAttempts = 0;
          this._nativeShownRepairWindowStart = 0;
          this._lastConfirmedBarWorkByDisplay?.clear?.();
          this._lastConfirmedDockWorkByDisplay?.clear?.();
          const incSec = cfgNow.allDisplays !== false;
          const nativeMode = cfgNow.nativeTaskbar || 'hide';
          if (typeof this.mediaController?.requestWorkAreaBaselineAsync === 'function') {
            await this.mediaController.requestWorkAreaBaselineAsync().catch(() => { });
          }
          if (this.isDestroyed || topoAtCreate !== this.topologyGen) return;
          this._lastAppliedWorkAreaKey = null;
          this.pruneCaches('explorer-restart');
          this.scheduleNativeTaskbarApply(nativeMode, incSec);
          for (const dId of this._getActiveDisplayIds()) {
            if (this.lastFullscreenByDisplay.get(dId)) continue;
            const w = this.windows.get(dId);
            if (w && !w.isDestroyed()) {
              const barLevel = this.isMacTahoeDesktop(cfgNow) ? 'screen-saver' : 'status';
              this.windowController.commitZOrder(dId, w, true, barLevel, 'shell-taskbar-recreated');
            }
            const dw = this.macDockWindows.get(dId);
            if (dw && !dw.isDestroyed()) {
              this.windowController.commitZOrder(dId, dw, true, 'status', 'shell-taskbar-recreated:mac-dock', 'TaskbarManager', 'mac-dock');
            }
          }
          if (typeof this.mediaController?.getSystemTrayApps === 'function') {
            this.mediaController.getSystemTrayApps();
          }
        }, 1200);
      });

      // Notification listeners are bound earlier above (notifications-list/notification/cleared/removed)

      // Event-driven SetWinEventHook handles real-time opens/closes/focus; 10s safety reconcile only
      if (!this.windowsPollInterval) {
        this.windowsPollInterval = setInterval(() => {
          if (this.isScreenLocked) return;
          if (typeof this.mediaController.getRunningWindows === 'function') {
            this.mediaController.getRunningWindows();
          }
          if ((this.openPopupDisplays.size > 0 || this.macDockOpenPopupDisplays.size > 0) && typeof this.mediaController.getSystemTrayApps === 'function') {
            this.mediaController.getSystemTrayApps();
          }
        }, 10000);
      }

      // Initial baseline + queries (skipped if helper not ready yet; helper-ready triggers authoritative sync)
      setTimeout(() => {
        if (!this.mediaController?.helperReady) return;
        if (typeof this.mediaController.requestWorkAreaBaseline === 'function') {
          this.mediaController.requestWorkAreaBaseline();
        }
        if (typeof this.mediaController.getRunningWindows === 'function') {
          this.mediaController.getRunningWindows();
        }
        if (typeof this.mediaController.getSystemTrayApps === 'function') {
          this.mediaController.getSystemTrayApps();
        }
      }, 250);
    }

    if (this.timerManager && typeof this.timerManager.on === 'function') {
      this.timerManager.on('tick', (data) => {
        this.cachedTimer = data;
        this.broadcast('taskbar:timer-updated', data);
      });
    }
  }

  static fullscreenOwner(coords) {
    const [x, y, width, height] = String(coords || '').split(',').map(Number);
    if ([x, y, width, height].every(Number.isFinite) && width > 0 && height > 0) {
      const center = { x: Math.round(x + width / 2), y: Math.round(y + height / 2) };
      return screen.getDisplayNearestPoint(screen.screenToDipPoint(center));
    }
    return screen.getPrimaryDisplay();
  }

  handleFullscreenChanged({ fullscreen, isD3DGame, screen: fullScreenCoords }) {
    const owner = TaskbarManager.fullscreenOwner(fullScreenCoords);
    let workAreaReservationChanged = false;
    const tbCfgNow = this.settings.customTaskbar || {};
    const isTahoeNow = this.isMacTahoeDesktop(tbCfgNow);
    const primaryIdNow = screen.getPrimaryDisplay().id;
    for (const displayId of this._getActiveDisplayIds()) {
      const win = this.windows.get(displayId);
      const dockWin = this.macDockWindows.get(displayId);
      if ((!win || win.isDestroyed()) && (!dockWin || dockWin.isDestroyed())) continue;
      const display = screen.getAllDisplays().find(d => d.id === displayId);
      if (!display) continue;

      const isAffectedDisplay = displayId === owner.id;

      const hideForFullscreen = Boolean(fullscreen && isAffectedDisplay);
      if (!hideForFullscreen && !this.lastFullscreenByDisplay.has(displayId)) {
        this.lastFullscreenByDisplay.set(displayId, false);
        continue;
      }
      this.lastFullscreenIsD3DByDisplay.set(displayId, Boolean(hideForFullscreen && isD3DGame));
      if (this.lastFullscreenByDisplay.get(displayId) === hideForFullscreen) continue;
      this.lastFullscreenByDisplay.set(displayId, hideForFullscreen);

      // Only release/re-register AppBar reservation for displays that actually own one (primary in Tahoe mode).
      if (!isTahoeNow || displayId === primaryIdNow) {
        const wasReleased = this.fullscreenWorkAreaReleasedDisplays.has(displayId);
        if (hideForFullscreen) this.fullscreenWorkAreaReleasedDisplays.add(displayId);
        else this.fullscreenWorkAreaReleasedDisplays.delete(displayId);
        workAreaReservationChanged ||= wasReleased !== this.fullscreenWorkAreaReleasedDisplays.has(displayId);
      }

      if (hideForFullscreen) {
        this.macDockPeek.delete(displayId);
        this.hoveredDisplays.delete(displayId);
        this.macDockHoveredDisplays.delete(displayId);
        this.hoverPreviewDisplays.delete(displayId);
        this.hoverPreviewSurfaceByDisplay.delete(displayId);
        if (this.hasAnyOpenPopup(displayId)) {
          this.closePopup(displayId, { silentConceal: true, force: true });
        }
        this.openPopupDisplays.delete(displayId);
        this.macDockOpenPopupDisplays.delete(displayId);
        this.doConcealSurface(displayId, 'bar');
        this.doConcealSurface(displayId, 'mac-dock');
        this.windowController.nextTransitionGen(displayId, 'bar');
        this.windowController.nextTransitionGen(displayId, 'mac-dock');
        if (win && !win.isDestroyed()) {
          this.windowController.commitZOrder(displayId, win, false, 'normal', 'fullscreen:enter', 'TaskbarManager', 'bar');
          this.setWinIgnoreMouse(win, displayId, true, 'bar');
          this.windowController.commitVisibility(displayId, win, false, 'fullscreen:enter');
        }
        if (dockWin && !dockWin.isDestroyed()) {
          this.setWinIgnoreMouse(dockWin, displayId, true, 'mac-dock');
          this.windowController.commitZOrder(displayId, dockWin, false, 'normal', 'fullscreen:enter:mac-dock', 'TaskbarManager', 'mac-dock');
          this.windowController.commitVisibility(displayId, dockWin, false, 'fullscreen:enter:mac-dock');
        }
      } else {
        const dockMode = this.getMacDockVisibilityMode(tbCfgNow);
        if (tbCfgNow.enabled) {
          if (win && !win.isDestroyed()) {
            if (isTahoeNow) {
              this.suppressedMacTopDisplays.delete(displayId);
              this.revealSurface(displayId, 'bar');
              this.alignMacMenu(displayId, win);
            } else if (tbCfgNow.autoHide === false) {
              this.revealSurface(displayId, 'bar');
            } else if (!this.suppressedMacTopDisplays.has(displayId)) {
              this.applyDisplayGlass(displayId);
            }
          }
          if (dockWin && !dockWin.isDestroyed()) {
            if (dockMode === 'always') {
              this.macDockCovered.delete(displayId);
              this.macDockPeek.delete(displayId);
              this.revealSurface(displayId, 'mac-dock');
            } else if (dockMode === 'smart') {
              this.syncMacDockCoverage(display);
            } else {
              this.doConcealSurface(displayId, 'mac-dock');
            }
          }
        }
        this.applyDisplayGlass(displayId);
      }
    }
    if (workAreaReservationChanged) {
      this._lastAppliedWorkAreaKey = null;
      void this.applyWorkAreaMode().catch((err) => {
        console.warn('[TaskbarManager] fullscreen work-area transition failed:', err?.message || err);
      });
    }
  }

  registerIpc() {
    if (this._ipcRegistered) return;
    this._ipcRegistered = true;
    ipcMain.handle('taskbar:get-native-diag', async () => {
      return {
        ...this.windowController.getDiagSnapshot(),
        lifecycle: this.getLifecycleSnapshot()
      };
    });
    ipcMain.handle('taskbar:set-native-diag', async (_e, enabled) => {
      this.windowController.setDiagEnabled(Boolean(enabled));
      return {
        ...this.windowController.getDiagSnapshot(),
        lifecycle: this.getLifecycleSnapshot()
      };
    });
    ipcMain.handle('taskbar:clear-native-diag', async () => {
      this.windowController.clearDiag();
      return this.actionResult(true, { cleared: true });
    });
    ipcMain.handle('taskbar:get-settings', async () => {
      return this.buildRendererTaskbarSettings();
    });
    const handleSaveSettingsPatch = async (_event, patch) => {
      if (!patch || typeof patch !== 'object') {
        return this.actionResult(false, null, 'invalid_settings_patch');
      }
      const effectivePatch = (patch.customTaskbar && typeof patch.customTaskbar === 'object') ? patch.customTaskbar : patch;
      if (!this.settings.customTaskbar) this.settings.customTaskbar = {};
      const prevTb = this.settings.customTaskbar;
      if (effectivePatch.nativeTaskbar !== undefined || effectivePatch.enabled !== undefined ||
          effectivePatch.allDisplays !== undefined || effectivePatch.style !== undefined) {
        this._fallbackBlockedTopoGen = -1;
      }
      const mergedTb = {
        ...prevTb,
        ...effectivePatch,
        liquidGlass: { ...(prevTb.liquidGlass || {}), ...(effectivePatch.liquidGlass || {}) },
        widgets: { ...(prevTb.widgets || {}), ...(effectivePatch.widgets || {}) },
        desktopWidgets: {
          ...(prevTb.desktopWidgets || {}),
          ...(effectivePatch.desktopWidgets || {}),
          positions: {
            ...(prevTb.desktopWidgets?.positions || {}),
            ...(effectivePatch.desktopWidgets?.positions || {})
          }
        }
      };
      this.settings = normalizeSettings({ ...this.settings, customTaskbar: mergedTb }, this.settings);
      await this.updateSettings(this.settings);
      if (typeof global.notifySettingsUpdated === 'function') global.notifySettingsUpdated(this.settings);
      if (typeof global.persistSettingsAsync === 'function') global.persistSettingsAsync();
      return this.actionResult(true, this.settings.customTaskbar);
    };
    ipcMain.handle('taskbar:saveSettings', handleSaveSettingsPatch);
    ipcMain.handle('taskbar:save-settings', handleSaveSettingsPatch);
    ipcMain.handle('taskbar:get-windows', () => this.cachedWindows || []);
    const isValidHwnd = (h) => /^\d+$/.test(String(h || '').trim());
    const runWindowControl = async (action, hwnd) => {
      if (!isValidHwnd(hwnd)) {
        return this.actionResult(false, { hwnd: String(hwnd || ''), action }, 'invalid_hwnd');
      }
      const mc = this.mediaController;
      if (!mc) {
        return this.actionResult(false, { hwnd: String(hwnd), action }, 'native_helper_unavailable');
      }
      if (typeof mc.windowActionAsync === 'function') {
        const hwndKey = String(hwnd).trim();
        const result = await mc.windowActionAsync(action, hwndKey);
        if (result?.ok && Array.isArray(this.cachedWindows)) {
          const st = String(result?.data?.state || '');
          const isFg = Boolean(result?.data?.isForeground);
          if (st === 'closed') {
            this.thumbCache.delete(hwndKey);
            this.lastValidThumbCache.delete(hwndKey);
            this.windowLastScreenMap.delete(hwndKey);
            this.cachedWindows = this.cachedWindows.filter(w => String(w?.hwnd || '') !== hwndKey);
            this._lastWindowsSig = '';
            this.broadcast('taskbar:windows-updated', this.cachedWindows);
          } else if (st === 'minimized' || st === 'focused' || st === 'maximized' || st === 'restored') {
            this.cachedWindows = this.cachedWindows.map((w) => {
              const isTarget = String(w?.hwnd || '') === hwndKey;
              if (st === 'minimized') {
                return isTarget ? { ...w, isMin: true, isActive: false } : w;
              }
              if (st === 'focused' || st === 'maximized' || st === 'restored') {
                if (isTarget) {
                  return {
                    ...w,
                    isMin: false,
                    isMax: st === 'maximized' ? true : (st === 'restored' ? false : w.isMax),
                    isActive: isFg ? true : false
                  };
                }
                return isFg ? { ...w, isActive: false } : w;
              }
              return w;
            });
            const winSig = this.cachedWindows.map(w => `${w.hwnd}:${w.hMonitor || ''}:${w.screen || w.lastScreen || ''}:${w.isMin ? 1 : 0}:${w.isMax ? 1 : 0}:${w.isActive ? 1 : 0}:${w.isHung ? 1 : 0}:${w.onCurrentDesktop === false ? 0 : 1}:${w.aumid || ''}:${w.title || ''}`).join('|');
            if (winSig !== this._lastWindowsSig) {
              this._lastWindowsSig = winSig;
              this.broadcast('taskbar:windows-updated', this.cachedWindows);
            }
          }
        }
        if (!result?.ok || action === 'close' || action !== 'focus' || !result?.data?.isForeground) {
          setTimeout(() => {
            if (!this.isDestroyed) mc.getRunningWindows?.();
          }, action === 'close' ? 140 : 90);
        }
        return result;
      }
      return this.actionResult(false, { hwnd: String(hwnd), action }, 'window_action_unsupported');
    };
    ipcMain.handle('taskbar:focus-window', (_event, hwnd) => runWindowControl('focus', hwnd));
    ipcMain.handle('taskbar:activate-or-toggle-window', (_event, hwnd) => runWindowControl('toggle', hwnd));
    ipcMain.handle('taskbar:minimize-window', (_event, hwnd) => runWindowControl('min', hwnd));
    ipcMain.handle('taskbar:maximize-window', (_event, hwnd) => runWindowControl('max', hwnd));
    ipcMain.handle('taskbar:restore-window', (_event, hwnd) => runWindowControl('restore', hwnd));
    ipcMain.handle('taskbar:set-radio', async (_event, kind, on) => {
      if (this.mediaController && typeof this.mediaController.setRadio === 'function') {
        const res = await this.mediaController.setRadio(kind, on);
        const net = (res && res.net)
          ? res.net
          : (typeof this.mediaController.getNetState === 'function' ? await this.mediaController.getNetState() : null);
        const ok = Boolean(res?.ok);
        return {
          ...this.actionResult(ok, { ...(res || {}), net }, ok ? '' : (res?.why || 'radio_toggle_failed')),
          ...(res || {}),
          net
        };
      }
      return { ...this.actionResult(false, null, 'radio_helper_unavailable') };
    });
    ipcMain.handle('taskbar:get-net-state', async () => {
      if (this.mediaController && typeof this.mediaController.getNetState === 'function') {
        const net = await this.mediaController.getNetState();
        const ok = Boolean(net && !net.none);
        return { ...this.actionResult(ok, net, ok ? '' : 'net_state_unavailable'), ...(net || {}) };
      }
      return { ...this.actionResult(false, { none: true }, 'net_helper_unavailable'), none: true };
    });
    ipcMain.handle('taskbar:scan-wifi', async (_event, activeScan = true) => {
      if (this.mediaController && typeof this.mediaController.scanWifiNetworks === 'function') {
        const data = await this.mediaController.scanWifiNetworks(Boolean(activeScan));
        const ok = Boolean(data?.ok !== false);
        return { ...this.actionResult(ok, data, data?.why || ''), ...(data || {}) };
      }
      return { ...this.actionResult(false, { ok: false, on: false, networks: [] }, 'wifi_scanner_unavailable'), ok: false, on: false, networks: [] };
    });
    ipcMain.handle('taskbar:connect-wifi', async (_event, payload) => {
      if (this.mediaController && typeof this.mediaController.connectWifi === 'function') {
        const res = await this.mediaController.connectWifi(payload);
        // Never auto-open Windows Settings; return structured enterprise/credential states cleanly to UI
        return { ...this.actionResult(Boolean(res?.ok), res, res?.why || ''), ...(res || {}) };
      }
      return { ...this.actionResult(false, null, 'wifi_connect_unavailable') };
    });
    ipcMain.handle('taskbar:open-windows-wifi-panel', async () => {
      const flyRes = await this.spawnDetachedChecked('explorer.exe', ['ms-availablenetworks:'], { fallback: 'ms-settings:network-wifi' });
      if (flyRes.ok) {
        return { ...this.actionResult(true, { target: 'network-flyout' }, '', 'ms-settings:network-wifi'), target: 'network-flyout' };
      }
      console.warn('[TaskbarManager] ms-availablenetworks flyout failed, falling back to ms-settings:', flyRes.reason);
      try {
        await shell.openExternal('ms-settings:network-wifi');
        return { ...this.actionResult(true, { target: 'network-settings' }, 'flyout_unavailable_used_settings', 'ms-settings:network-wifi'), target: 'network-settings' };
      } catch (err2) {
        console.warn('[TaskbarManager] ms-settings:network-wifi fallback failed:', err2?.message || err2);
        return this.actionResult(false, null, err2?.message || flyRes.reason || 'Unable to open network panel', 'ms-settings:network-wifi');
      }
    });
    ipcMain.handle('taskbar:disconnect-wifi', async () => {
      if (this.mediaController && typeof this.mediaController.disconnectWifi === 'function') {
        const res = await this.mediaController.disconnectWifi();
        return { ...this.actionResult(Boolean(res?.ok), res, res?.why || ''), ...(res || {}) };
      }
      return this.actionResult(false, null, 'wifi_disconnect_unavailable');
    });
    ipcMain.handle('taskbar:forget-wifi', async (_event, ssid) => {
      if (this.mediaController && typeof this.mediaController.forgetWifi === 'function') {
        const res = await this.mediaController.forgetWifi(ssid);
        return { ...this.actionResult(Boolean(res?.ok), res, res?.why || ''), ...(res || {}) };
      }
      return this.actionResult(false, null, 'wifi_forget_unavailable');
    });
    ipcMain.handle('taskbar:get-bt-devices', async (_event, discoverable = false) => {
      if (this.mediaController && typeof this.mediaController.getBluetoothDevices === 'function') {
        const res = await this.mediaController.getBluetoothDevices(Boolean(discoverable));
        const ok = Boolean(res?.ok !== false);
        return { ...this.actionResult(ok, res, res?.why || ''), ...(res || {}) };
      }
      return { ...this.actionResult(false, { ok: false, on: false, paired: [], available: [], devices: [] }, 'bluetooth_helper_unavailable'), ok: false, on: false, paired: [], available: [], devices: [] };
    });
    ipcMain.handle('taskbar:toggle-bt-device', async (_event, devId, connect) => {
      if (this.mediaController && typeof this.mediaController.toggleBluetoothDevice === 'function') {
        const res = await this.mediaController.toggleBluetoothDevice(devId, connect);
        // Never auto-open Windows Settings on unsupported profiles; let UI present honest feedback + manual Settings button
        return {
          ...this.actionResult(Boolean(res?.ok), res, res?.why || (res?.ok ? '' : 'bt_toggle_failed')),
          ...(res || {})
        };
      }
      return { ...this.actionResult(false, null, 'bluetooth_helper_unavailable'), unsupportedAction: true };
    });
    ipcMain.handle('taskbar:pair-bt-device', async (_event, devId) => {
      if (this.mediaController && typeof this.mediaController.pairBluetoothDevice === 'function') {
        const res = await this.mediaController.pairBluetoothDevice(devId);
        return { ...this.actionResult(Boolean(res?.ok), res, res?.why || ''), ...(res || {}) };
      }
      return { ...this.actionResult(false, null, 'bluetooth_helper_unavailable') };
    });
    ipcMain.handle('taskbar:unpair-bt-device', async (_event, devId) => {
      if (this.mediaController && typeof this.mediaController.unpairBluetoothDevice === 'function') {
        const res = await this.mediaController.unpairBluetoothDevice(devId);
        return { ...this.actionResult(Boolean(res?.ok), res, res?.why || ''), ...(res || {}) };
      }
      return { ...this.actionResult(false, null, 'bluetooth_helper_unavailable') };
    });
    ipcMain.handle('taskbar:inspect-front-menu', async (_event, hwnd = 0) => {
      if (this.mediaController && typeof this.mediaController.inspectFrontMenuAsync === 'function') {
        return await this.mediaController.inspectFrontMenuAsync(hwnd);
      }
      return { hasTarget: false, capabilities: {}, nativeMenus: {} };
    });
    ipcMain.handle('taskbar:invoke-front-menu-cmd', async (_event, hwnd, cmdId) => {
      if (this.mediaController && typeof this.mediaController.invokeFrontMenuCmdAsync === 'function') {
        const res = await this.mediaController.invokeFrontMenuCmdAsync(hwnd, cmdId);
        return this.actionResult(Boolean(res?.ok), res, res?.reason || '');
      }
      return this.actionResult(false, null, 'front_menu_helper_unavailable');
    });
    ipcMain.handle('taskbar:send-target-keys', async (_event, hwnd, vks) => {
      if (this.mediaController && typeof this.mediaController.sendTargetKeysAsync === 'function') {
        const res = await this.mediaController.sendTargetKeysAsync(hwnd, vks);
        return this.actionResult(Boolean(res?.ok), res, res?.reason || '');
      }
      return this.actionResult(false, null, 'target_keys_helper_unavailable');
    });
    ipcMain.handle('taskbar:set-brightness', async (_event, val) => {
      if (this.mediaController && typeof this.mediaController.setBrightnessAsync === 'function') {
        if (this.mediaController.currentBrightnessInfo && this.mediaController.currentBrightnessInfo.supported === false) {
          return this.actionResult(false, { level: Number(val), supported: false }, 'brightness_unsupported', 'ms-settings:display');
        }
        const res = await this.mediaController.setBrightnessAsync(val);
        return this.actionResult(Boolean(res?.ok), res?.data || { level: Number(val) }, res?.reason || '', 'ms-settings:display');
      }
      return this.actionResult(false, null, 'brightness_helper_unavailable', 'ms-settings:display');
    });
    ipcMain.handle('taskbar:get-brightness', async () => {
      if (this.mediaController && typeof this.mediaController.getBrightness === 'function') {
        return await this.mediaController.getBrightness();
      }
      return 100;
    });
    ipcMain.handle('taskbar:set-volume', async (_event, val) => {
      if (this.mediaController && typeof this.mediaController.setVolumeAsync === 'function') {
        const res = await this.mediaController.setVolumeAsync(val);
        return this.actionResult(Boolean(res?.ok), res?.data || { level: Number(val) }, res?.reason || '', 'ms-settings:sound');
      }
      return this.actionResult(false, null, 'volume_helper_unavailable', 'ms-settings:sound');
    });
    ipcMain.handle('taskbar:close-window', (_event, hwnd) => runWindowControl('close', hwnd));
    ipcMain.handle('taskbar:pin-app', async (_event, appData) => {
      if (!appData) return this.actionResult(false, null, 'missing_app_data');
      if (!this.settings.customTaskbar) this.settings.customTaskbar = {};
      if (!Array.isArray(this.settings.customTaskbar.pinnedApps)) {
        this.settings.customTaskbar.pinnedApps = [];
      }
      const list = this.settings.customTaskbar.pinnedApps;
      const incId = String(appData.id || '');
      const incAct = String(appData.action || '').toLowerCase();
      const incAumid = String(appData.aumid || '').toLowerCase();
      const exists = list.some(a =>
        (incId && a.id === incId) ||
        (incAct && String(a.action || '').toLowerCase() === incAct) ||
        (incAct && String(a.resolvedTarget || '').toLowerCase() === incAct) ||
        (incAumid && String(a.aumid || '').toLowerCase() === incAumid)
      );
      if (!exists) {
        const hasValidIncomingIcon = Boolean(appData.iconData && this._isValidIconDataUrl(appData.iconData));
        const newItem = {
          id: appData.id || `app-${Date.now()}`,
          title: appData.title || 'App',
          icon: appData.icon || 'generic',
          iconData: hasValidIncomingIcon ? appData.iconData : null,
          ...(hasValidIncomingIcon ? { iconSource: appData.iconSource === 'custom' ? 'custom' : 'native' } : {}),
          action: appData.action || '',
          ...(appData.aumid ? { aumid: String(appData.aumid) } : {}),
          ...(appData.resolvedTarget ? { resolvedTarget: String(appData.resolvedTarget) } : {})
        };
        await this.enrichPinnedApps([newItem]);
        list.push(newItem);
        await this.updateSettings(this.settings);
        if (typeof global.notifySettingsUpdated === 'function') global.notifySettingsUpdated(this.settings);
        if (typeof global.persistSettingsAsync === 'function') global.persistSettingsAsync();
        return this.actionResult(true, { app: newItem });
      }
      return this.actionResult(false, null, 'already_pinned');
    });
    ipcMain.handle('taskbar:unpin-app', async (_event, identifier) => {
      if (!identifier) return this.actionResult(false, null, 'missing_identifier');
      if (!this.settings.customTaskbar || !Array.isArray(this.settings.customTaskbar.pinnedApps)) {
        return this.actionResult(false, null, 'no_pinned_apps');
      }
      const list = this.settings.customTaskbar.pinnedApps;
      const idx = list.findIndex(a => a.id === identifier || a.action === identifier);
      if (idx !== -1) {
        const [removed] = list.splice(idx, 1);
        await this.updateSettings(this.settings);
        if (typeof global.notifySettingsUpdated === 'function') global.notifySettingsUpdated(this.settings);
        if (typeof global.persistSettingsAsync === 'function') global.persistSettingsAsync();
        return this.actionResult(true, { removed });
      }
      return this.actionResult(false, null, 'app_not_pinned');
    });
    ipcMain.handle('taskbar:save-pinned-apps', async (_event, newPinnedList) => {
      if (!Array.isArray(newPinnedList)) return this.actionResult(false, null, 'invalid_pinned_list');
      if (!this.settings.customTaskbar) this.settings.customTaskbar = {};
      this.settings.customTaskbar.pinnedApps = newPinnedList;
      await this.updateSettings(this.settings);
      if (typeof global.notifySettingsUpdated === 'function') global.notifySettingsUpdated(this.settings);
      if (typeof global.persistSettingsAsync === 'function') global.persistSettingsAsync();
      return this.actionResult(true, { count: newPinnedList.length });
    });
    ipcMain.handle('taskbar:trigger-power-menu', async () => {
      if (this.mediaController && typeof this.mediaController.triggerPowerMenuAsync === 'function') {
        const res = await this.mediaController.triggerPowerMenuAsync();
        return this.actionResult(Boolean(res?.ok), res?.data || { target: 'power-menu' }, res?.reason || '');
      }
      return this.actionResult(false, null, 'power_menu_helper_unavailable');
    });
    ipcMain.on('taskbar:renderer-ready', (event) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      const dId = this.getDisplayIdForWindow(win);
      if (dId !== null) {
        const popupSlotMatch = this._resolvePopupSlotForWindow(win);
        if (popupSlotMatch) {
          this.popupReadyDisplays.add(popupSlotMatch.key);
          this._settlePopupRendererReadyWaiter(popupSlotMatch.key, true, 'ipc:renderer-ready');
          return;
        }
        if (this.cachedActivityState) {
          try { win.webContents.send('taskbar:activity-updated', this.cachedActivityState); } catch { }
        }
        if (this.cachedDarkMode) {
          try { win.webContents.send('taskbar:dark-mode-updated', this.cachedDarkMode); } catch { }
        }
        if (this.macDockWindows.get(dId) === win) {
          try {
            if (Array.isArray(this.cachedWindows)) win.webContents.send('taskbar:windows-updated', this.cachedWindows);
            if (this.cachedFrontWindow) win.webContents.send('taskbar:front-window-updated', this.cachedFrontWindow);
            if (this.cachedRecycleBin) win.webContents.send('taskbar:recycle-bin-updated', this.cachedRecycleBin);
          } catch { }
          return;
        }
        // Each Mac display has two renderers. Only the top bar owns the
        // reservation and starts the Explorer visibility transition.
        if (this.windows.get(dId) !== win || this.readyDisplays.has(dId)) return;
        this.readyDisplays.add(dId);
        this.loadedDisplays.add(dId);
        const curState = this.displayMap.get(dId)?.lifecycleState;
        if (!curState || curState === 'inactive' || curState === 'creating') {
          this._setDisplayLifecycle(dId, 'renderer-ready', 'ipc:renderer-ready');
        }
      }
      const tbCfg = this.settings?.customTaskbar || {};
      const allWindowsReady = this.windows.size > 0 && [...this.windows.keys()].every(id => this.readyDisplays.has(id));
      if (tbCfg.enabled && allWindowsReady) {
        if ((tbCfg.nativeTaskbar || 'hide') === 'hide' && this._nativeTaskbarFallback && this._fallbackBlockedTopoGen === this.topologyGen) {
          for (const dispId of this.windows.keys()) {
            this._setDisplayLifecycle(dispId, 'fallback', 'sync-existing-fallback');
          }
          this.updateBounds();
          this.broadcastDisplayInfo();
          return;
        }
        this.scheduleNativeTaskbarApply(tbCfg.nativeTaskbar || 'hide', tbCfg.allDisplays !== false);
      }
    });
    ipcMain.handle('taskbar:sync-dwm-previews', async (event, slots) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      const slot = this._resolvePopupSlotForWindow(win);
      const dId = slot?.displayId ?? this.getDisplayIdForWindow(win);
      if (!win || win.isDestroyed() || !win.isVisible() || dId === null || !slot || !this.mediaController?.syncDwmPreviews) return [];
      if (!slot.open || slot.phase !== 'VISIBLE' || slot.kind !== 'hover-preview') return [];
      const reqPopupId = slot.anchorReq?.popupId || null;
      const reqClientId = String(slot.anchorReq?.clientReqId || '');
      if (!Array.isArray(slots) || slots.length === 0) {
        if (!this.dwmPreviewOwnerKey || this.dwmPreviewOwnerKey === slot.key) {
          this.dwmPreviewOwnerDisplayId = null;
          this.dwmPreviewOwnerKey = null;
          this.mediaController.clearDwmPreviews();
        }
        return [];
      }
      const liveHwnds = new Set((this.cachedWindows || []).map(w => String(w?.hwnd || '')).filter(Boolean));
      const validSlots = slots.slice(0, 4).filter(s => s && liveHwnds.has(String(s.hwnd || '')));
      if (validSlots.length === 0) {
        if (this.dwmPreviewOwnerKey === slot.key) {
          this.dwmPreviewOwnerDisplayId = null;
          this.dwmPreviewOwnerKey = null;
          this.mediaController.clearDwmPreviews();
        }
        return [];
      }
      this.dwmPreviewOwnerDisplayId = dId;
      this.dwmPreviewOwnerKey = slot.key;
      const winBounds = win.getBounds();
      const owner = screen.getAllDisplays().find(d => d.id === dId);
      if (!owner) return [];
      const sf = Number(owner.scaleFactor || 1);
      const winPhysOrigin = this.dipToPhysForDisplay(owner, win, {
        x: winBounds.x,
        y: winBounds.y,
        width: winBounds.width,
        height: winBounds.height
      });
      if (!winPhysOrigin) return [];
      const physSlots = validSlots.filter(s =>
        s.x >= 0 && s.y >= 0 && s.w >= 4 && s.h >= 4 &&
        s.x + s.w <= winBounds.width + 2 && s.y + s.h <= winBounds.height + 2
      ).map(s => {
        const pxX = winPhysOrigin.x + Math.round((Number(s.x) || 0) * sf);
        const pxY = winPhysOrigin.y + Math.round((Number(s.y) || 0) * sf);
        const pxW = Math.max(4, Math.round((Number(s.w) || 0) * sf));
        const pxH = Math.max(4, Math.round((Number(s.h) || 0) * sf));
        return {
          hwnd: String(s.hwnd),
          x: pxX,
          y: pxY,
          w: pxW,
          h: pxH,
          radius: Math.max(0, Math.round(Number(s.radius ?? 8) * sf))
        };
      });
      const res = await this.mediaController.syncDwmPreviews(physSlots, { ownerHwnd: this.getHwndString(win) || '0' });
      if (!slot.open || slot.phase !== 'VISIBLE' || slot.kind !== 'hover-preview' ||
          slot.anchorReq?.popupId !== reqPopupId || String(slot.anchorReq?.clientReqId || '') !== reqClientId) {
        if (this.dwmPreviewOwnerKey === slot.key) {
          this.dwmPreviewOwnerDisplayId = null;
          this.dwmPreviewOwnerKey = null;
          this.mediaController.clearDwmPreviews();
        }
        return [];
      }
      return res;
    });
    ipcMain.on('taskbar:clear-dwm-previews', (event) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      const slot = this._resolvePopupSlotForWindow(win);
      if (!slot || (this.dwmPreviewOwnerKey && this.dwmPreviewOwnerKey !== slot.key)) {
        return;
      }
      this.dwmPreviewOwnerDisplayId = null;
      this.dwmPreviewOwnerKey = null;
      try {
        this.mediaController?.clearDwmPreviews?.();
      } catch (err) {
        console.warn('[TaskbarManager] clear-dwm-previews failed:', err?.message || err);
      }
    });
    ipcMain.handle('taskbar:get-jump-list', async (_event, targetInfo) => {
      try {
        if (this.mediaController && typeof this.mediaController.getAppJumpList === 'function') {
          return await this.mediaController.getAppJumpList(targetInfo?.exe || '', targetInfo?.title || '');
        }
      } catch (err) {
        console.warn('[TaskbarManager] get-jump-list failed:', err?.message || err);
      }
      return [];
    });
    ipcMain.handle('taskbar:open-widgets', async () => {
      if (this.mediaController && typeof this.mediaController.openWidgetsAsync === 'function') {
        const res = await this.mediaController.openWidgetsAsync();
        return this.actionResult(Boolean(res?.ok), res?.data || { target: 'widgets' }, res?.reason || '');
      }
      return this.actionResult(false, null, 'widgets_helper_unavailable');
    });
    ipcMain.handle('taskbar:search-query', async (_event, payload = {}) => {
      try {
        return await this.queryIntegratedSearch(payload?.query || '', payload?.category || 'all', Number(payload?.seq || 0));
      } catch (err) {
        console.warn('[TaskbarManager] search-query failed:', err?.message || err);
        return { apps: [], files: [], settings: [], ok: false, reason: err?.message || 'search_failed' };
      }
    });
    ipcMain.handle('taskbar:open-search-result', async (_event, item = {}) => {
      try {
        const kind = String(item?.kind || '');
        const target = String(item?.target || '').trim();
        if (!target) return this.actionResult(false, null, 'empty_search_target');
        if (kind === 'setting') {
          if (target === 'menotch:settings') {
            if (typeof global.openSettingsWindow === 'function') {
              global.openSettingsWindow('taskbar');
              return this.actionResult(true, { kind, target });
            }
            return this.actionResult(false, null, 'settings_window_unavailable');
          }
          await shell.openExternal(target);
          return this.actionResult(true, { kind, target });
        }
        if (kind === 'uwp') {
          const proc = spawn('explorer.exe', [`shell:AppsFolder\\${target}`], { detached: true, stdio: 'ignore', shell: false });
          proc.unref();
          return this.actionResult(true, { kind, target });
        }
        const openErr = await shell.openPath(target);
        if (openErr) {
          return this.actionResult(false, { kind, target }, openErr);
        }
        return this.actionResult(true, { kind, target });
      } catch (err) {
        console.warn('[TaskbarManager] open-search-result failed:', err?.message || err);
        return this.actionResult(false, null, err?.message || 'open_search_result_failed');
      }
    });
    ipcMain.handle('taskbar:emergency-restore-native', async () => {
      this._nativeTaskbarFallback = false;
      this._nativeFallbackReason = '';
      // Exit replacement mode before restoring Explorer. Retain the chosen preset for re-enable.
      await this.updateSettings({ ...this.settings,
        customTaskbar: { ...this.settings.customTaskbar, enabled: false }
      });
      this.broadcast('taskbar:native-fallback', { active: false, reason: '' });
      if (typeof global.notifySettingsUpdated === 'function') global.notifySettingsUpdated(this.settings);
      if (typeof global.persistSettingsAsync === 'function') global.persistSettingsAsync();
      return this.actionResult(true, { enabled: false, restoreRequested: true });
    });
    ipcMain.handle('taskbar:open-network-flyout', async () => {
      const flyRes = await this.spawnDetachedChecked('explorer.exe', ['ms-availablenetworks:'], { fallback: 'ms-settings:network-wifi' });
      if (flyRes.ok) {
        return this.actionResult(true, { target: 'ms-availablenetworks:' }, '', 'ms-settings:network-wifi');
      }
      console.warn('[TaskbarManager] ms-availablenetworks failed, falling back to ms-settings:network-wifi:', flyRes.reason);
      try {
        await shell.openExternal('ms-settings:network-wifi');
        return this.actionResult(true, { target: 'ms-settings:network-wifi' }, 'flyout_unavailable_used_settings', 'ms-settings:network-wifi');
      } catch (err2) {
        return this.actionResult(false, null, err2?.message || flyRes.reason || 'network_flyout_failed', 'ms-settings:network-wifi');
      }
    });
    ipcMain.handle('taskbar:open-sound-settings', async () => {
      try {
        await shell.openExternal('ms-settings:sound');
        return { ...this.actionResult(true, { target: 'ms-settings:sound' }, '', 'ms-settings:sound'), target: 'ms-settings:sound' };
      } catch (err) {
        console.warn('[TaskbarManager] open-sound-settings shell.openExternal failed:', err?.message || err);
        return this.actionResult(false, null, err?.message || 'Unable to open sound settings', 'ms-settings:sound');
      }
    });
    ipcMain.handle('taskbar:open-notifications', async () => {
      this._lastShellOverlayTriggerAt = Date.now();
      if (this.mediaController && typeof this.mediaController.triggerActionCenterAsync === 'function') {
        const res = await this.mediaController.triggerActionCenterAsync();
        return { ...this.actionResult(Boolean(res?.ok), res?.data || { target: 'action-center' }, res?.reason || '', 'ms-settings:notifications'), target: 'action-center' };
      }
      try {
        await shell.openExternal('ms-settings:notifications');
        return { ...this.actionResult(true, { target: 'ms-settings:notifications' }, 'action_center_unavailable_used_settings', 'ms-settings:notifications'), target: 'ms-settings:notifications' };
      } catch (err) {
        return this.actionResult(false, null, err?.message || 'Action Center unavailable', 'ms-settings:notifications');
      }
    });
    ipcMain.handle('taskbar:trigger-start', async (event) => {
      if (this._startMenuInFlight) {
        return this.actionResult(false, { target: 'start-menu' }, 'start_trigger_in_flight');
      }
      this._lastShellOverlayTriggerAt = Date.now();
      const now = Date.now();
      if (this._lastStartMenuTriggerAt && (now - this._lastStartMenuTriggerAt) < 260) {
        return this.actionResult(false, { target: 'start-menu' }, 'start_trigger_debounced');
      }
      this._startMenuInFlight = true;
      this._lastStartMenuTriggerAt = now;
      try {
        const senderWin = BrowserWindow.fromWebContents(event.sender);
        const surface = senderWin ? this.getSurfaceForWindow(senderWin) : null;
        let hadFocusablePopup = false;
        if (surface) {
          const targetRole = surface.role === 'popup' ? (surface.popupSurface || 'bar') : surface.role;
          const slot = this._getPopupSlot(surface.displayId, targetRole);
          if (slot?.open) {
            hadFocusablePopup = Boolean(slot.anchorReq?.focusable || slot.kind === 'search' || slot.kind === 'winx-menu' || slot.kind === 'quick-settings');
            this.closePopup(surface.displayId, {
              silentConceal: true,
              expectedPopupId: slot.anchorReq?.popupId,
              expectedClientReqId: slot.anchorReq?.clientReqId,
              callerSurface: targetRole
            });
          }
        }
        if (hadFocusablePopup) {
          await new Promise((r) => setTimeout(r, 35));
        }
        if (this.mediaController && typeof this.mediaController.triggerStartMenuAsync === 'function') {
          const res = await this.mediaController.triggerStartMenuAsync();
          return this.actionResult(Boolean(res?.ok), res?.data || { target: 'start-menu' }, res?.reason || '');
        }
        return this.actionResult(false, null, 'start_helper_unavailable');
      } finally {
        this._startMenuInFlight = false;
      }
    });
    ipcMain.handle('taskbar:trigger-search', async () => {
      if (this.settings.customTaskbar?.searchMode !== 'native') return this.actionResult(false, null, 'integrated_search_selected');
      this._lastShellOverlayTriggerAt = Date.now();
      if (this.mediaController && typeof this.mediaController.triggerSearchAsync === 'function') {
        const res = await this.mediaController.triggerSearchAsync();
        return this.actionResult(Boolean(res?.ok), res?.data || { target: 'windows-search' }, res?.reason || '');
      }
      return this.actionResult(false, null, 'search_helper_unavailable');
    });
    ipcMain.handle('taskbar:trigger-chevron', async () => {
      this._lastShellOverlayTriggerAt = Date.now();
      if (this.mediaController && typeof this.mediaController.triggerChevronAsync === 'function') {
        const res = await this.mediaController.triggerChevronAsync();
        return this.actionResult(Boolean(res?.ok), res?.data || { target: 'chevron' }, res?.reason || '');
      }
      return this.actionResult(false, null, 'chevron_helper_unavailable');
    });
    ipcMain.handle('taskbar:trigger-action-center', async () => {
      this._lastShellOverlayTriggerAt = Date.now();
      if (this.mediaController && typeof this.mediaController.triggerActionCenterAsync === 'function') {
        const res = await this.mediaController.triggerActionCenterAsync();
        return this.actionResult(Boolean(res?.ok), res?.data || { target: 'action-center' }, res?.reason || '', 'ms-settings:notifications');
      }
      return this.actionResult(false, null, 'action_center_helper_unavailable', 'ms-settings:notifications');
    });
    ipcMain.handle('taskbar:set-custom-app-icon', async (_event, appIdOrAction, customIconKey) => {
      if (!appIdOrAction) return this.actionResult(false, null, 'missing_app_id');
      if (!this.settings.customTaskbar) this.settings.customTaskbar = {};
      if (!this.settings.customTaskbar.customIcons) this.settings.customTaskbar.customIcons = {};
      if (customIconKey) {
        this.settings.customTaskbar.customIcons[appIdOrAction] = customIconKey;
      } else {
        delete this.settings.customTaskbar.customIcons[appIdOrAction];
      }
      await this.updateSettings(this.settings);
      if (typeof global.notifySettingsUpdated === 'function') global.notifySettingsUpdated(this.settings);
      if (typeof global.persistSettingsAsync === 'function') global.persistSettingsAsync();
      return this.actionResult(true, { appIdOrAction, customIconKey });
    });
    ipcMain.handle('taskbar:get-tray-apps', async (_event, forceRefresh = false) => {
      if (forceRefresh && this.mediaController && typeof this.mediaController.getSystemTrayAppsAsync === 'function') {
        try {
          await new Promise((resolve) => {
            let done = false;
            const finish = () => {
              if (done) return;
              done = true;
              clearTimeout(timer);
              this.mediaController?.removeListener?.('system-tray-updated', onUpdated);
              resolve();
            };
            const onUpdated = () => setTimeout(finish, 60);
            const timer = setTimeout(finish, 1800);
            if (typeof timer.unref === 'function') timer.unref();
            this.mediaController.once('system-tray-updated', onUpdated);
            this.mediaController.getSystemTrayAppsAsync().catch(() => {});
          });
        } catch (err) {
          console.warn('[TaskbarManager] refresh get-tray-apps failed:', err?.message || err);
        }
      }
      return this.cachedTrayApps || [];
    });
    ipcMain.handle('taskbar:toggle-show-desktop', async () => {
      if (this.mediaController && typeof this.mediaController.toggleShowDesktopAsync === 'function') {
        const res = await this.mediaController.toggleShowDesktopAsync();
        return this.actionResult(Boolean(res?.ok), { via: 'helper', ...(res?.data || {}) }, res?.reason || '');
      }
      try {
        const ps = `$sh = New-Object -ComObject Shell.Application; $sh.ToggleDesktop()`;
        return await new Promise((resolve) => {
          this.runInlinePs(ps, false, (err) => {
            if (err) {
              console.warn('[TaskbarManager] toggle-show-desktop fallback error:', err?.message || err);
              resolve(this.actionResult(false, null, err?.message || 'show_desktop_failed'));
            } else {
              resolve(this.actionResult(true, { via: 'powershell-com' }));
            }
          });
        });
      } catch (err) {
        console.warn('[TaskbarManager] toggle-show-desktop failed:', err?.message || err);
        return this.actionResult(false, null, err?.message || 'show_desktop_failed');
      }
    });
    ipcMain.handle('taskbar:open-task-manager', () => {
      return this.spawnDetachedChecked('taskmgr.exe', []);
    });
    ipcMain.handle('taskbar:get-recycle-bin', async () => {
      if (!this.mediaController || typeof this.mediaController.queryRecycleBinAsync !== 'function') {
        return this.actionResult(false, { itemCount: 0, totalBytes: 0, empty: true }, 'recycle_bin_helper_unavailable');
      }
      const res = await this.mediaController.queryRecycleBinAsync();
      return this.actionResult(Boolean(res?.ok), res?.data || { itemCount: 0, totalBytes: 0, empty: true }, res?.reason || '');
    });
    ipcMain.handle('taskbar:empty-recycle-bin', async () => {
      if (!this.mediaController || typeof this.mediaController.emptyRecycleBinAsync !== 'function') {
        return this.actionResult(false, { itemCount: 0, totalBytes: 0, empty: true }, 'recycle_bin_helper_unavailable');
      }
      const res = await this.mediaController.emptyRecycleBinAsync();
      const data = res?.data || { itemCount: 0, totalBytes: 0, empty: true };
      this.broadcast('taskbar:recycle-bin-updated', data);
      return this.actionResult(Boolean(res?.ok), data, res?.reason || '');
    });
    ipcMain.handle('taskbar:launch-app', async (_event, target, launchOpts = {}) => {
      if (!target) return this.actionResult(false, null, 'empty_launch_target');
      try {
        const t = String(target).trim();
        const lower = t.toLowerCase();
        const lowerBase = path.win32.basename(lower);
        const originInfo = this._resolveOriginatingDisplay(_event, launchOpts);
        const baselineHwnds = new Set((this.cachedWindows || []).map(w => String(w?.hwnd || '')).filter(Boolean));
        const monCenterX = originInfo?.physMon ? Math.round(originInfo.physMon.x + originInfo.physMon.width / 2) : 0;
        const monCenterY = originInfo?.physMon ? Math.round(originInfo.physMon.y + originInfo.physMon.height / 2) : 0;
        const tryMonitorShellExec = async (file, parameters = '', directory = '', verb = '') => {
          if (!originInfo?.physMon || typeof this.mediaController?.launchWithMonitorAsync !== 'function') {
            return { attempted: false, res: null };
          }
          const res = await this.mediaController.launchWithMonitorAsync({
            file,
            parameters,
            directory,
            verb,
            x: monCenterX,
            y: monCenterY,
            showCmd: 1
          });
          return { attempted: true, res };
        };
        const finalizeLaunch = (res, targetHint, aumidHint = '', preHwnds = []) => {
          if (res?.ok) {
            this._registerPendingMonitorLaunch(targetHint, aumidHint, originInfo, baselineHwnds, res.data?.pid || 0, preHwnds);
            setTimeout(() => {
              if (!this.isDestroyed) this.mediaController?.getRunningWindows?.();
            }, 260);
            setTimeout(() => {
              if (!this.isDestroyed && Array.isArray(this._pendingMonitorLaunches) && this._pendingMonitorLaunches.length > 0) {
                this.mediaController?.getRunningWindows?.();
              }
            }, 720);
          }
          return res;
        };

        // 1. Protocol and Shell aliases (supports both short names and full calc.exe stub paths)
        const protocolAliases = {
          'calc': 'calculator:',
          'calc.exe': 'calculator:',
          'calculator': 'calculator:',
          'settings': 'ms-settings:',
          'weather': 'msnweather:',
          'copilot': 'ms-copilot:',
          'store': 'ms-windows-store:',
          'camera': 'microsoft.windows.camera:',
          'photos': 'ms-photos:',
          'clock': 'ms-clock:',
          'alarms': 'ms-clock:',
          'terminal': 'wt.exe',
          'wt': 'wt.exe',
          'notepad': 'notepad.exe',
          'explorer': 'explorer.exe',
          'folder': 'explorer.exe'
        };

        const resolved = protocolAliases[lower] || (lowerBase === 'calc.exe' ? 'calculator:' : t);

        // 2. Web URLs and Protocols (e.g. https://, ms-settings:, calculator:)
        if (resolved.startsWith('http://') || resolved.startsWith('https://')) {
          const { res: monRes } = await tryMonitorShellExec(resolved);
          if (monRes?.ok) return finalizeLaunch(this.actionResult(true, { target: resolved, pid: monRes.data?.pid || 0, via: monRes.data?.via || 'shellexecute_hmonitor', displayId: originInfo?.display?.id }), resolved, '', monRes.data?.preHwnds);
          if (monRes?.status === 'confirmation_timed_out' || monRes?.status === 'outcome_unknown') {
            return this.actionResult(false, { target: resolved, status: monRes.status }, monRes.reason || 'launch_outcome_unknown');
          }
          await shell.openExternal(resolved);
          return finalizeLaunch(this.actionResult(true, { target: resolved, via: 'url', displayId: originInfo?.display?.id }), resolved, '', monRes?.data?.preHwnds);
        }
        if (resolved.startsWith('shell:')) {
          const shellAumid = (/^shell:AppsFolder\\(.+)$/i.exec(resolved)?.[1] || '').trim();
          const { res: monRes } = await tryMonitorShellExec('explorer.exe', resolved);
          if (monRes?.ok) return finalizeLaunch(this.actionResult(true, { target: resolved, pid: monRes.data?.pid || 0, via: monRes.data?.via || 'shellexecute_hmonitor', displayId: originInfo?.display?.id }), resolved, shellAumid, monRes.data?.preHwnds);
          if (monRes?.status === 'confirmation_timed_out' || monRes?.status === 'outcome_unknown') {
            return this.actionResult(false, { target: resolved, status: monRes.status }, monRes.reason || 'launch_outcome_unknown');
          }
          return finalizeLaunch(await this.spawnDetachedChecked('explorer.exe', [resolved]), resolved, shellAumid, monRes?.data?.preHwnds);
        }
        if (resolved.includes(':') && !resolved.includes('\\') && !resolved.includes('/')) {
          const { res: monRes } = await tryMonitorShellExec(resolved);
          if (monRes?.ok) return finalizeLaunch(this.actionResult(true, { target: resolved, pid: monRes.data?.pid || 0, via: monRes.data?.via || 'shellexecute_hmonitor', displayId: originInfo?.display?.id }), resolved, '', monRes.data?.preHwnds);
          if (monRes?.status === 'confirmation_timed_out' || monRes?.status === 'outcome_unknown') {
            return this.actionResult(false, { target: resolved, status: monRes.status }, monRes.reason || 'launch_outcome_unknown');
          }
          await shell.openExternal(resolved);
          return finalizeLaunch(this.actionResult(true, { target: resolved, via: 'protocol', displayId: originInfo?.display?.id }), resolved, '', monRes?.data?.preHwnds);
        }

        // 2b. MSIX / WindowsApps UWP Launcher via shell:AppsFolder\<AUMID>
        const uwpEntry = this.getUwpEntry(resolved);
        if (uwpEntry && uwpEntry.aumid && (lower.includes('\\windowsapps\\') || lowerBase === 'wt.exe' || lowerBase === 'notepad.exe' || lowerBase === 'whatsapp.root.exe' || lowerBase === 'microsoft.cmdpal.ui.exe' || lowerBase === 'mspcmanager.exe' || lowerBase === 'phoneexperiencehost.exe')) {
          const appsTarget = `shell:AppsFolder\\${uwpEntry.aumid}`;
          const { res: monRes } = await tryMonitorShellExec('explorer.exe', appsTarget);
          if (monRes?.ok) return finalizeLaunch(this.actionResult(true, { target: appsTarget, pid: monRes.data?.pid || 0, via: monRes.data?.via || 'shellexecute_hmonitor', displayId: originInfo?.display?.id }), resolved, uwpEntry.aumid, monRes.data?.preHwnds);
          if (monRes?.status === 'confirmation_timed_out' || monRes?.status === 'outcome_unknown') {
            return this.actionResult(false, { target: appsTarget, status: monRes.status }, monRes.reason || 'launch_outcome_unknown');
          }
          return finalizeLaunch(await this.spawnDetachedChecked('explorer.exe', [appsTarget]), resolved, uwpEntry.aumid, monRes?.data?.preHwnds);
        }

        // 3. Known application paths resolver
        let execCmd = resolved;
        if (lower === 'chrome' || lower === 'chrome.exe' || lower === 'browser') {
          const chromePaths = [
            'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
            'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
            `${process.env.LOCALAPPDATA || ''}\\Google\\Chrome\\Application\\chrome.exe`
          ];
          for (const cp of chromePaths) {
            if (fs.existsSync(cp)) { execCmd = cp; break; }
          }
        } else if (lower === 'msedge' || lower === 'msedge.exe' || lower === 'edge') {
          const edgePaths = [
            'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
            'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
          ];
          for (const ep of edgePaths) {
            if (fs.existsSync(ep)) { execCmd = ep; break; }
          }
        }

        if (!path.isAbsolute(execCmd) || !fs.existsSync(execCmd)) {
          const baseName = path.win32.basename(execCmd);
          const resolvedPath = this.resolveAppPath(execCmd) || this.resolveAppPath(baseName);
          if (resolvedPath) execCmd = resolvedPath;
        }

        // 4. Launch executable, WindowsApps alias, shortcut, or document path cleanly with monitor hint
        const execLower = execCmd.toLowerCase();
        const isWindowsAppAlias = execLower.includes('\\windowsapps\\');
        if (isWindowsAppAlias && uwpEntry?.aumid) {
          const appsTarget = `shell:AppsFolder\\${uwpEntry.aumid}`;
          const { res: monRes } = await tryMonitorShellExec('explorer.exe', appsTarget);
          if (monRes?.ok) return finalizeLaunch(this.actionResult(true, { target: appsTarget, pid: monRes.data?.pid || 0, via: monRes.data?.via || 'shellexecute_hmonitor', displayId: originInfo?.display?.id }), execCmd, uwpEntry.aumid, monRes.data?.preHwnds);
          if (monRes?.status === 'confirmation_timed_out' || monRes?.status === 'outcome_unknown') {
            return this.actionResult(false, { target: appsTarget, status: monRes.status }, monRes.reason || 'launch_outcome_unknown');
          }
          return finalizeLaunch(await this.spawnDetachedChecked('explorer.exe', [appsTarget]), execCmd, uwpEntry.aumid, monRes?.data?.preHwnds);
        }
        const execDir = (path.isAbsolute(execCmd) && fs.existsSync(execCmd)) ? path.win32.dirname(execCmd) : '';
        const { res: monExecRes } = await tryMonitorShellExec(execCmd, '', execDir);
        if (monExecRes?.ok) {
          return finalizeLaunch(this.actionResult(true, { target: execCmd, pid: monExecRes.data?.pid || 0, via: monExecRes.data?.via || 'shellexecute_hmonitor', displayId: originInfo?.display?.id }), execCmd, uwpEntry?.aumid || '', monExecRes.data?.preHwnds);
        }
        if (monExecRes?.status === 'confirmation_timed_out' || monExecRes?.status === 'outcome_unknown') {
          return this.actionResult(false, { target: execCmd, status: monExecRes.status }, monExecRes.reason || 'launch_outcome_unknown');
        }
        if (fs.existsSync(execCmd) && (isWindowsAppAlias || execLower.endsWith('.lnk') || execLower.endsWith('.bat') || execLower.endsWith('.cmd') || !execLower.endsWith('.exe'))) {
          const errMsg = await shell.openPath(execCmd);
          if (errMsg) {
            return this.actionResult(false, { target: execCmd }, errMsg);
          }
          return finalizeLaunch(this.actionResult(true, { target: execCmd, via: 'openPath', displayId: originInfo?.display?.id }), execCmd, uwpEntry?.aumid || '', monExecRes?.data?.preHwnds);
        }
        const spRes = await this.spawnDetachedChecked(execCmd, []);
        if (spRes.ok) return finalizeLaunch(spRes, execCmd, uwpEntry?.aumid || '', monExecRes?.data?.preHwnds);
        if (fs.existsSync(execCmd)) {
          const fbErr = await shell.openPath(execCmd);
          if (!fbErr) return finalizeLaunch(this.actionResult(true, { target: execCmd, via: 'openPath', displayId: originInfo?.display?.id }), execCmd, uwpEntry?.aumid || '', monExecRes?.data?.preHwnds);
        }
        return spRes;
      } catch (err) {
        console.warn('[TaskbarManager] Failed to launch:', target, err.message);
        return this.actionResult(false, { target: String(target) }, err.message || 'launch_failed');
      }
    });

    ipcMain.handle('taskbar:open-file-location', (_event, targetPath) => {
      if (!targetPath) return this.actionResult(false, null, 'missing_path');
      try {
        if (fs.existsSync(targetPath)) {
          shell.showItemInFolder(targetPath);
          return this.actionResult(true, { targetPath });
        }
        return this.actionResult(false, { targetPath }, 'path_not_found');
      } catch (err) {
        console.warn('[TaskbarManager] open-file-location failed:', err?.message || err);
        return this.actionResult(false, { targetPath }, err?.message || 'open_file_location_failed');
      }
    });

    ipcMain.handle('taskbar:quit-tray-app', async (_event, procName) => {
      if (!procName) return this.actionResult(false, null, 'missing_process_name');
      const safeProc = String(procName).replace(/[^a-zA-Z0-9._ -]/g, '').trim();
      if (!safeProc) return this.actionResult(false, null, 'invalid_process_name');
      if (this.mediaController && typeof this.mediaController.quitTrayAppAsync === 'function') {
        const res = await this.mediaController.quitTrayAppAsync(safeProc);
        return this.actionResult(Boolean(res?.ok), res?.data || { proc: safeProc }, res?.reason || (res?.ok ? '' : 'tray_quit_unsupported'));
      }
      return this.actionResult(false, { proc: safeProc }, 'tray_quit_unsupported');
    });

    ipcMain.handle('taskbar:activate-tray-app', async (_event, trayPayload) => {
      const pName = String(trayPayload?.name || '').trim();
      const lower = pName.toLowerCase();
      const trayProtocols = {
        'securityhealthsystray': 'windowsdefender:',
        'phoneexperiencehost': 'ms-phone:',
        'copilotapp': 'ms-copilot:',
        'settings': 'ms-settings:'
      };
      if (trayProtocols[lower]) {
        try {
          await shell.openExternal(trayProtocols[lower]);
          return this.actionResult(true, { target: trayProtocols[lower] });
        } catch (err) {
          return this.actionResult(false, { target: trayProtocols[lower] }, err?.message || 'protocol_launch_failed');
        }
      }
      if (lower.includes('nvidia') || lower === 'nvcontainer') {
        const nvCpl = 'C:\\Program Files\\NVIDIA Corporation\\Control Panel Client\\nvcplui.exe';
        if (fs.existsSync(nvCpl)) {
          const nvRes = await this.spawnDetachedChecked(nvCpl, []);
          if (nvRes.ok) return nvRes;
        }
      }
      if (pName && this.mediaController && typeof this.mediaController.activateTrayAppAsync === 'function') {
        const trayRes = await this.mediaController.activateTrayAppAsync(pName);
        if (trayRes?.ok) {
          return this.actionResult(true, { name: pName, ...(trayRes.data || {}) });
        }
      } else if (pName && this.mediaController && typeof this.mediaController.activateTrayApp === 'function') {
        this.mediaController.activateTrayApp(pName);
      }
      if (trayPayload?.aumid) {
        return await this.spawnDetachedChecked('explorer.exe', [`shell:AppsFolder\\${trayPayload.aumid}`]);
      }
      const fallbackPath = trayPayload?.resolvedPath || trayPayload?.cleanPath || trayPayload?.path || '';
      if (fallbackPath && fs.existsSync(fallbackPath)) {
        const openErr = await shell.openPath(fallbackPath);
        if (!openErr) return this.actionResult(true, { target: fallbackPath });
        return this.actionResult(false, { target: fallbackPath }, openErr);
      }
      return this.actionResult(Boolean(pName), { name: pName }, pName ? '' : 'tray_target_not_found');
    });

    ipcMain.handle('taskbar:open-popup', (event, popupReq = {}) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      const surface = this.getSurfaceForWindow(win);
      if (!surface) return this.actionResult(false, null, 'display_not_found');
      const fromMacDock = surface.role === 'mac-dock' || this.macDockWindows.get(surface.displayId) === win;
      return this.openPopup(surface.displayId, {
        ...popupReq,
        anchorSurface: fromMacDock ? 'mac-dock' : 'bar'
      });
    });

    ipcMain.handle('taskbar:resize-popup', (event, sizeReq = {}) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      const dId = this.getDisplayIdForWindow(win);
      if (dId === null) return this.actionResult(false, null, 'display_not_found');
      return this.resizePopup(dId, sizeReq, win);
    });

    ipcMain.handle('taskbar:close-popup', (event, opts = {}) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      const surface = this.getSurfaceForWindow(win);
      if (!surface) return this.actionResult(false, null, 'display_not_found');
      const callerOpts = (opts && typeof opts === 'object') ? { ...opts } : {};
      const resolvedSurface = surface.role === 'popup' ? (surface.popupSurface || 'bar') : surface.role;
      if (!callerOpts.force && !callerOpts.callerSurface && (resolvedSurface === 'bar' || resolvedSurface === 'mac-dock')) {
        callerOpts.callerSurface = resolvedSurface;
      }
      if (!callerOpts.force && callerOpts.expectedPopupId == null && !callerOpts.expectedClientReqId) {
        return { ok: true, rejectedAmbiguousClose: true };
      }
      return this.closePopup(surface.displayId, callerOpts);
    });

    ipcMain.on('taskbar:popup-hover', (event, payload) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      const slot = this._resolvePopupSlotForWindow(win);
      const dId = slot?.displayId ?? this.getDisplayIdForWindow(win);
      if (dId === null) return;
      const hovered = (payload && typeof payload === 'object') ? Boolean(payload.hovered) : Boolean(payload);
      const incomingPopupId = (payload && typeof payload === 'object') ? (payload.popupId ?? null) : null;
      const incomingClientReqId = (payload && typeof payload === 'object') ? String(payload.clientReqId || '') : '';
      const activePopupId = slot?.anchorReq?.popupId || null;
      const activeClientReqId = String(slot?.anchorReq?.clientReqId || '');
      if (!slot || !slot.anchorReq || !slot.open) {
        return;
      }
      if (incomingPopupId != null && incomingPopupId !== activePopupId) {
        return;
      }
      if (incomingClientReqId && incomingClientReqId !== activeClientReqId) {
        return;
      }
      if (slot) slot.hover = hovered;
      const targetRole = slot?.surface || 'bar';
      const ownerWin = targetRole === 'mac-dock' ? this.macDockWindows.get(dId) : this.windows.get(dId);
      if (ownerWin && !ownerWin.isDestroyed() && !ownerWin.webContents.isDestroyed()) {
        try {
          ownerWin.webContents.send('taskbar:popup-state-changed', {
            open: Boolean(slot?.open),
            kind: String(slot?.kind || ''),
            ownerKey: String(slot?.ownerKey || ''),
            anchorSurface: targetRole,
            popupHovered: hovered,
            popupId: activePopupId,
            clientReqId: activeClientReqId
          });
        } catch { }
      }
      if (hovered) {
        if (targetRole === 'mac-dock') {
          this.macDockHoveredDisplays.add(dId);
          const timer = this.macDockHideTimers.get(dId);
          if (timer) { clearTimeout(timer); this.macDockHideTimers.delete(dId); }
          if (this.getMacDockVisibilityMode() === 'auto-hide' || Boolean(this.lastFullscreenByDisplay.get(dId))) {
            this.revealSurface(dId, 'mac-dock');
          }
        } else {
          this.hoveredDisplays.add(dId);
          const timer = this.hideTimers.get(dId);
          if (timer) { clearTimeout(timer); this.hideTimers.delete(dId); }
          this.revealSurface(dId, 'bar');
        }
      } else {
        const tbCfg = this.settings.customTaskbar || {};
        const isMacDesktop = this.isMacTahoeDesktop(tbCfg);
        const isFs = Boolean(this.lastFullscreenByDisplay.get(dId));
        const hideDelay = tbCfg.hideDelay !== undefined ? Number(tbCfg.hideDelay) : 400;
        if (targetRole === 'mac-dock') {
          this.macDockHoveredDisplays.delete(dId);
          if ((this.getMacDockVisibilityMode(tbCfg) === 'auto-hide' || isFs) &&
            !this.hasSurfacePopup(dId, 'mac-dock') && !this.hasSurfacePreview(dId, 'mac-dock')) {
            this.concealSurface(dId, hideDelay, 'mac-dock');
          }
        } else {
          this.hoveredDisplays.delete(dId);
          if (((!isMacDesktop && tbCfg.autoHide !== false) || isFs) &&
            !this.hasSurfacePopup(dId, 'bar') && !this.hasSurfacePreview(dId, 'bar')) {
            this.concealSurface(dId, hideDelay, 'bar');
          }
        }
      }
    });

    ipcMain.on('taskbar:report-dock-rect', (event, rects) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      const dId = this.getDisplayIdForWindow(win);
      if (dId === null || !Array.isArray(rects)) return;
      if (this._resolvePopupSlotForWindow(win)) return;
      const fromMacDock = this.macDockWindows.get(dId) === win;
      const rectMap = fromMacDock ? this.macDockRects : this.dockRects;
      const prevRects = rectMap.get(dId);
      const sameEnough = Array.isArray(prevRects) && prevRects.length === rects.length && rects.every((r, idx) => {
        const p = prevRects[idx];
        return p && Math.abs((p.left || 0) - (r.left || 0)) < 3 && Math.abs((p.top || 0) - (r.top || 0)) < 3 &&
          Math.abs((p.width || 0) - (r.width || 0)) < 3 && Math.abs((p.height || 0) - (r.height || 0)) < 3;
      });
      rectMap.set(dId, rects);
      if (sameEnough) return;
      if (fromMacDock) {
        if (rects[0]?.width > 20) {
          const nextCapW = Math.round(rects[0].width);
          const prevCapW = this.macDockLastCapsuleWidth.get(dId);
          this.macDockLastCapsuleWidth.set(dId, nextCapW);
          const disp = screen.getAllDisplays().find(d => d.id === dId);
          if (disp && win && !win.isDestroyed()) {
            const targetBounds = this.getMacDockBounds(disp, this.settings?.customTaskbar || {});
            const curBounds = win.getBounds();
            if (targetBounds && (!prevCapW || Math.abs(targetBounds.width - curBounds.width) >= 3 || Math.abs(targetBounds.x - curBounds.x) >= 3)) {
              const moved = this.windowController.commitBounds(dId, win, targetBounds, disp, 'reportDockRect:mac-dock', 'TaskbarManager', { isMacDock: true });
              if (moved) {
                this.sendDisplayInfo(win, disp, screen.getPrimaryDisplay().id);
                this.pushWallpaperBackdropToDock(dId, true);
              }
            }
            if (win.isVisible()) {
              let overDock = false;
              try {
                overDock = this.isCursorInsideDockOrPopup(disp, win, screen.getCursorScreenPoint(), this.macDockRects);
              } catch { }
              this.setWinIgnoreMouse(win, dId, !overDock, 'mac-dock');
            }
          }
        }
        return;
      }
      if (!this._dockGlassTimers) this._dockGlassTimers = new Map();
      const prevT = this._dockGlassTimers.get(dId);
      if (prevT) clearTimeout(prevT);
      this._dockGlassTimers.set(dId, setTimeout(() => {
        this._dockGlassTimers.delete(dId);
        this.applyDisplayGlass(dId);
      }, 120));
    });

    ipcMain.on('taskbar:report-mac-activity-rect', (event, rect) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      if (!win || win.isDestroyed()) return;
      const dId = this.getDisplayIdForWindow(win);
      if (dId === null || this.windows.get(dId) !== win) return;
      if (!rect || rect.width <= 4 || rect.height <= 4) {
        if (this.macActivityTriggerRectDip?.displayId === dId) {
          this.macActivityTriggerRectDip = null;
        }
        return;
      }
      const wb = win.getBounds();
      this.macActivityTriggerRectDip = {
        displayId: dId,
        win,
        x: wb.x + Number(rect.left || 0),
        y: wb.y + Number(rect.top || 0),
        width: Number(rect.width),
        height: Number(rect.height)
      };
    });

    ipcMain.on('taskbar:popup-state', (event, isOpen) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      const surface = this.getSurfaceForWindow(win);
      if (surface) {
        const { displayId: dId, role } = surface;
        const ownerSurface = role === 'popup' ? (surface.popupSurface || 'bar') : role;
        const mouseRole = role === 'popup' ? `popup:${ownerSurface}` : role;
        if (isOpen) {
          if (ownerSurface === 'mac-dock') this.macDockOpenPopupDisplays.add(dId);
          else this.openPopupDisplays.add(dId);
          this.setWinIgnoreMouse(win, dId, false, mouseRole);
          this.applyDisplayGlass(dId);
        } else {
          if (ownerSurface === 'mac-dock') this.macDockOpenPopupDisplays.delete(dId);
          else this.openPopupDisplays.delete(dId);
          if (win && !win.isDestroyed()) {
            try {
              win.setFocusable(false);
            } catch (err) {
              console.warn('[TaskbarManager] popup-state setFocusable(false) failed:', err?.message || err);
            }
          }
          setTimeout(() => this.applyDisplayGlass(dId), 120);
        }
      }
    });

    ipcMain.on('taskbar:set-ignore-mouse', (event, ignore) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      if (win && !win.isDestroyed()) {
        const surface = this.getSurfaceForWindow(win);
        if (!surface) return;
        const { displayId: dId, role } = surface;
        if (!ignore) {
          this.setWinIgnoreMouse(win, dId, false, role);
        } else if (!this.hasSurfacePopup(dId, role)) {
          // Verify cursor is genuinely outside interactive dock before allowing pass-through
          const display = screen.getAllDisplays().find(d => d.id === dId);
          const cursor = screen.getCursorScreenPoint();
          const rects = role === 'mac-dock' ? this.macDockRects : this.dockRects;
          if (display && !this.isCursorInsideDockOrPopup(display, win, cursor, rects)) {
            this.setWinIgnoreMouse(win, dId, true, role);
          }
        }
      }
    });

    ipcMain.on('taskbar:expand-canvas', (event, reqHeight, opts) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      if (win && !win.isDestroyed()) {
        this.expandCanvas(win, reqHeight, opts);
      }
    });

    ipcMain.on('taskbar:collapse-canvas', (event) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      if (win && !win.isDestroyed()) {
        this.collapseCanvas(win);
      }
    });

    ipcMain.on('taskbar:hover-state', (event, hovered) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      const surface = this.getSurfaceForWindow(win);
      if (surface && (surface.role === 'bar' || surface.role === 'mac-dock')) {
        this.setHoverState(surface.displayId, hovered, surface.role);
      }
    });

    ipcMain.handle('taskbar:toggle-native', (_event, mode) => {
      const tbCfg = this.settings?.customTaskbar || {};
      this._fallbackBlockedTopoGen = -1;
      this.scheduleNativeTaskbarApply(mode, tbCfg.allDisplays !== false);
      return this.actionResult(true, { mode });
    });
    ipcMain.handle('taskbar:open-notch', (event, opts = {}) => {
      let senderDisplayId = null;
      try {
        const senderWin = BrowserWindow.fromWebContents(event.sender);
        if (senderWin && !senderWin.isDestroyed()) {
          for (const [dId, w] of this.windows.entries()) {
            if (w === senderWin) { senderDisplayId = dId; break; }
          }
          if (senderDisplayId == null) {
            for (const [dId, w] of this.macDockWindows.entries()) {
              if (w === senderWin) { senderDisplayId = dId; break; }
            }
          }
          if (senderDisplayId == null) {
            const slot = this._resolvePopupSlotForWindow(senderWin);
            if (slot) senderDisplayId = slot.displayId;
          }
        }
      } catch { }
      if (typeof global.expandNotchWindow === 'function') {
        const explicit = opts && typeof opts === 'object' ? (opts.explicit !== undefined ? Boolean(opts.explicit) : true) : true;
        global.expandNotchWindow(explicit, {
          displayId: senderDisplayId ?? opts?.displayId,
          fromHover: Boolean(opts?.fromHover),
          toggleIfExplicit: Boolean(opts?.toggleIfExplicit),
          tab: opts?.tab || ''
        });
        return this.actionResult(true, { target: 'notch', displayId: senderDisplayId });
      }
      return this.actionResult(false, null, 'notch_window_unavailable');
    });
    ipcMain.handle('taskbar:collapse-notch', () => {
      if (typeof global.collapseNotchWindow === 'function') {
        global.collapseNotchWindow(false);
        return this.actionResult(true, { target: 'notch', collapsed: true });
      }
      return this.actionResult(false, null, 'notch_window_unavailable');
    });
    ipcMain.handle('taskbar:open-main-notch', (event, arg) => {
      let senderDisplayId = null;
      try {
        const senderWin = BrowserWindow.fromWebContents(event.sender);
        if (senderWin && !senderWin.isDestroyed()) {
          for (const [dId, w] of this.windows.entries()) {
            if (w === senderWin) { senderDisplayId = dId; break; }
          }
          if (senderDisplayId == null) {
            const slot = this._resolvePopupSlotForWindow(senderWin);
            if (slot) senderDisplayId = slot.displayId;
          }
        }
      } catch { }
      const tab = (arg && typeof arg === 'object') ? (arg.tab || '') : String(arg || '');
      if (typeof global.openNotchTab === 'function') {
        global.openNotchTab(tab, { displayId: senderDisplayId });
        return this.actionResult(true, { tab: tab || 'home', displayId: senderDisplayId });
      }
      return this.actionResult(false, null, 'notch_window_unavailable');
    });
    ipcMain.handle('taskbar:open-settings', () => {
      if (typeof global.openSettingsWindow === 'function') {
        global.openSettingsWindow('taskbar');
        return this.actionResult(true, { target: 'menotch-settings' });
      }
      return this.actionResult(false, null, 'settings_window_unavailable');
    });
    ipcMain.handle('taskbar:get-volume', () => {
      return this.mediaController?.currentVolume || this.cachedVolume || { level: 70, muted: false };
    });
    ipcMain.handle('taskbar:get-nightlight', async () => {
      if (this.mediaController && typeof this.mediaController.getNightLightStatus === 'function') {
        try {
          const parsed = await this.mediaController.getNightLightStatus();
          if (parsed && typeof parsed.active === 'boolean') this.isNightLightActive = parsed.active;
        } catch (err) {
          console.warn('[TaskbarManager] getNightLightStatus failed:', err?.message || err);
        }
      }
      return { active: this.isNightLightActive };
    });
    ipcMain.handle('taskbar:toggle-nightlight', async (_event, requestedState) => {
      const stateArg = typeof requestedState === 'boolean' ? (requestedState ? 'on' : 'off') : 'toggle';
      let ok = false;
      if (this.mediaController && typeof this.mediaController.setNightLightStatus === 'function') {
        try {
          const parsed = await this.mediaController.setNightLightStatus(stateArg);
          if (parsed && parsed.success === true) {
            ok = true;
            if (typeof parsed.active === 'boolean') {
              this.isNightLightActive = parsed.active;
            } else if (typeof requestedState === 'boolean') {
              this.isNightLightActive = requestedState;
            }
          }
        } catch (err) {
          console.warn('[TaskbarManager] setNightLightStatus failed:', err?.message || err);
        }
      }
      this.broadcast('taskbar:nightlight-updated', { active: this.isNightLightActive, ok });
      return {
        ...this.actionResult(ok, { active: this.isNightLightActive }, ok ? '' : 'nightlight_unavailable', ok ? null : 'ms-settings:nightlight'),
        active: this.isNightLightActive
      };
    });
    ipcMain.handle('taskbar:get-weather', async () => {
      try {
        if (this.weatherClient && typeof this.weatherClient.getWeather === 'function') {
          const w = await this.weatherClient.getWeather('auto');
          if (w && w.tempC !== null && w.tempC !== undefined) {
            return w;
          }
        }
      } catch (err) {
        console.warn('[TaskbarManager] get-weather failed:', err?.message || err);
      }
      return null;
    });
    ipcMain.handle('taskbar:get-window-thumb', async (_event, hwnd) => {
      if (!hwnd) return '';
      const key = String(hwnd);
      const winInfo = (this.cachedWindows || []).find(w => String(w.hwnd) === key);
      if (winInfo && winInfo.isMin) {
        return this.lastValidThumbCache.get(key) || this.thumbCache.get(key)?.dataUrl || '';
      }
      const cached = this.thumbCache.get(key);
      if (cached && (Date.now() - cached.ts < 1800)) return cached.dataUrl;
      const previewActive = this.hoverPreviewDisplays.size > 0 || Array.from(this.popupSlots.values()).some(s => s?.open && (s?.kind === 'hover-preview' || s?.kind === 'window-flyout'));
      if (!previewActive) {
        return this.lastValidThumbCache.get(key) || '';
      }
      let dataUrl = '';
      try {
        if (this.mediaController && typeof this.mediaController.getWindowThumbnail === 'function') {
          dataUrl = await this.mediaController.getWindowThumbnail(key);
        }
      } catch (err) {
        console.warn('[TaskbarManager] getWindowThumbnail helper failed:', err?.message || err);
      }
      if (!dataUrl && previewActive && desktopCapturer && typeof desktopCapturer.getSources === 'function') {
        try {
          const nowCap = Date.now();
          if (!this._desktopCapturerInFlight && (nowCap - (this._lastDesktopCapturerAt || 0)) >= 600) {
            this._lastDesktopCapturerAt = nowCap;
            this._desktopCapturerInFlight = desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 220, height: 126 } })
              .catch(() => [])
              .finally(() => { this._desktopCapturerInFlight = null; });
          }
          const sources = this._desktopCapturerInFlight ? await this._desktopCapturerInFlight : [];
          const match = Array.isArray(sources) ? sources.find(s => s.id && s.id.startsWith(`window:${key}:`)) : null;
          if (match && match.thumbnail && !match.thumbnail.isEmpty()) {
            const sz = typeof match.thumbnail.getSize === 'function' ? match.thumbnail.getSize() : null;
            const buf = typeof match.thumbnail.toBitmap === 'function' ? match.thumbnail.toBitmap() : null;
            let isUniformBlank = false;
            if (buf && sz && sz.width >= 16 && sz.height >= 16 && buf.length >= sz.width * sz.height * 4) {
              let minL = 255;
              let maxL = 0;
              let sumL = 0;
              let samples = 0;
              for (let gy = 1; gy <= 8; gy++) {
                const py = Math.min(sz.height - 1, Math.floor((gy * sz.height) / 9));
                for (let gx = 1; gx <= 12; gx++) {
                  const px = Math.min(sz.width - 1, Math.floor((gx * sz.width) / 13));
                  const off = (py * sz.width + px) * 4;
                  const lum = (buf[off + 2] + buf[off + 1] + buf[off]) / 3;
                  if (lum < minL) minL = lum;
                  if (lum > maxL) maxL = lum;
                  sumL += lum;
                  samples++;
                }
              }
              const meanL = samples > 0 ? (sumL / samples) : 0;
              const rangeL = maxL - minL;
              if (rangeL <= 8 && (meanL >= 242 || meanL <= 14)) {
                isUniformBlank = true;
              }
            }
            if (!isUniformBlank) {
              dataUrl = match.thumbnail.toDataURL();
            }
          }
        } catch (err) {
          console.warn('[TaskbarManager] desktopCapturer thumbnail failed:', err?.message || err);
        }
      }
      if (dataUrl) {
        this.thumbCache.set(key, { dataUrl, ts: Date.now() });
        this.lastValidThumbCache.set(key, dataUrl);
        return dataUrl;
      }
      return this.lastValidThumbCache.get(key) || '';
    });
    ipcMain.handle('taskbar:set-focusable', (event, focusable) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      if (win && !win.isDestroyed()) {
        try {
          const wantFocus = Boolean(focusable);
          win.setFocusable(wantFocus);
          if (wantFocus) {
            const dId = this.getDisplayIdForWindow(win);
            if (dId !== null) this.setWinIgnoreMouse(win, dId, false);
            if (win.isVisible()) {
              win.focus();
              win.webContents?.focus?.();
            }
          }
          return this.actionResult(true, { focusable: wantFocus });
        } catch (err) {
          console.warn('[TaskbarManager] set-focusable failed:', err?.message || err);
          return this.actionResult(false, null, err?.message || 'set_focusable_failed');
        }
      }
      return this.actionResult(false, null, 'window_not_found');
    });
    ipcMain.on('taskbar:hover-preview-state', (event, payload) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      const slot = this._resolvePopupSlotForWindow(win);
      const dId = slot?.displayId ?? this.getDisplayIdForWindow(win);
      if (dId === null) return;
      const activePopupId = slot?.anchorReq?.popupId || null;
      const activeClientReqId = String(slot?.anchorReq?.clientReqId || '');
      if (payload?.popupId != null && (!activePopupId || payload.popupId !== activePopupId)) {
        return;
      }
      if (payload?.clientReqId && (!activeClientReqId || payload.clientReqId !== activeClientReqId)) {
        return;
      }
      const prevOwner = this.hoverPreviewSurfaceByDisplay.get(dId);
      const targetRole = slot?.surface || (prevOwner === 'mac-dock' ? 'mac-dock' : 'bar');
      if (payload && payload.active) {
        if (!slot || !slot.open || slot.kind !== 'hover-preview') return;
        this.hoverPreviewDisplays.add(dId);
        this.hoverPreviewSurfaceByDisplay.set(dId, targetRole);
        if (payload.bounds) this.hoverPreviewBounds.set(dId, payload.bounds);
        this.setWinIgnoreMouse(win, dId, false, `popup:${targetRole}`);
        this.applyDisplayGlass(dId);
      } else {
        this.hoverPreviewDisplays.delete(dId);
        this.hoverPreviewSurfaceByDisplay.delete(dId);
        this.hoverPreviewBounds.delete(dId);
        this.pruneCaches('hover-preview-close');
        if (slot && (!this.dwmPreviewOwnerKey || this.dwmPreviewOwnerKey === slot.key)) {
          this.dwmPreviewOwnerDisplayId = null;
          this.dwmPreviewOwnerKey = null;
          try {
            this.mediaController?.clearDwmPreviews?.();
          } catch (err) {
            console.warn('[TaskbarManager] hover-preview-state clearDwmPreviews failed:', err?.message || err);
          }
        }
        setTimeout(() => this.applyDisplayGlass(dId), 120);
        const tbCfg = this.settings.customTaskbar || {};
        const isMacDesktop = this.isMacTahoeDesktop(tbCfg);
        const isFs = Boolean(this.lastFullscreenByDisplay.get(dId));
        const hideDelay = tbCfg.hideDelay !== undefined ? Number(tbCfg.hideDelay) : 400;
        if (targetRole === 'mac-dock') {
          if ((this.getMacDockVisibilityMode(tbCfg) === 'auto-hide' || isFs) &&
            !this.macDockHoveredDisplays.has(dId) && !this.hasSurfacePopup(dId, 'mac-dock')) {
            this.concealSurface(dId, hideDelay, 'mac-dock');
          }
        } else if (((!isMacDesktop && tbCfg.autoHide !== false) || isFs) &&
          !this.hoveredDisplays.has(dId) && !this.hasSurfacePopup(dId, 'bar')) {
          this.concealSurface(dId, hideDelay, 'bar');
        }
      }
    });
    ipcMain.handle('taskbar:get-audio-devices', async () => {
      try {
        if (this.mediaController && typeof this.mediaController.getAudioDevicesAsync === 'function') {
          const fresh = await this.mediaController.getAudioDevicesAsync(900);
          if (fresh) {
            this.cachedAudioDevices = fresh;
            return fresh;
          }
        } else if (this.mediaController && typeof this.mediaController.getAudioDevices === 'function') {
          this.mediaController.getAudioDevices();
        }
      } catch (err) {
        console.warn('[TaskbarManager] get-audio-devices failed:', err?.message || err);
      }
      return this.cachedAudioDevices || this.mediaController?.audioDevices || { playback: [], capture: [] };
    });
    ipcMain.handle('taskbar:set-audio-device', async (_event, id) => {
      if (id && this.mediaController && typeof this.mediaController.setAudioDeviceAsync === 'function') {
        const res = await this.mediaController.setAudioDeviceAsync(id);
        return this.actionResult(Boolean(res?.ok), res?.data || { id }, res?.reason || '', 'ms-settings:sound');
      }
      if (id && this.mediaController && typeof this.mediaController.setAudioDevice === 'function') {
        this.mediaController.setAudioDevice(id);
        return this.actionResult(true, { id }, '', 'ms-settings:sound');
      }
      return this.actionResult(false, null, id ? 'audio_helper_unavailable' : 'missing_audio_device_id', 'ms-settings:sound');
    });
    ipcMain.handle('taskbar:trigger-task-view', async () => {
      if (this.mediaController && typeof this.mediaController.triggerTaskViewAsync === 'function') {
        const res = await this.mediaController.triggerTaskViewAsync();
        return this.actionResult(Boolean(res?.ok), res?.data || { target: 'task-view' }, res?.reason || '');
      }
      return this.actionResult(false, null, 'task_view_helper_unavailable');
    });
    ipcMain.handle('taskbar:get-battery-status', async () => {
      if (this.mediaController && typeof this.mediaController.getBatteryStatus === 'function') {
        const res = await this.mediaController.getBatteryStatus();
        if (res) this.cachedBattery = res;
        return res;
      }
      return this.cachedBattery || { available: false, percent: 100, charging: true };
    });
    ipcMain.handle('taskbar:launch-admin', async (_event, target, launchOpts = {}) => {
      const resolved = this.resolveAppPath(target) || String(target || '').trim();
      if (!resolved) return this.actionResult(false, null, 'missing_admin_target');
      const originInfo = this._resolveOriginatingDisplay(_event, launchOpts);
      if (originInfo?.physMon && typeof this.mediaController?.launchWithMonitorAsync === 'function') {
        const isShell = resolved.toLowerCase().startsWith('shell:');
        const res = await this.mediaController.launchWithMonitorAsync({
          file: isShell ? 'explorer.exe' : resolved,
          parameters: isShell ? resolved : '',
          verb: 'runas',
          x: Math.round(originInfo.physMon.x + originInfo.physMon.width / 2),
          y: Math.round(originInfo.physMon.y + originInfo.physMon.height / 2),
          showCmd: 1
        });
        if (res?.ok) return this.actionResult(true, { target: resolved, via: res.data?.via || 'shellexecute_runas' });
      }
      const escaped = resolved.replace(/'/g, "''");
      const psCmd = resolved.toLowerCase().startsWith('shell:')
        ? `Start-Process explorer.exe -ArgumentList '${escaped}' -Verb RunAs`
        : `Start-Process -FilePath '${escaped}' -Verb RunAs`;
      const encoded = Buffer.from(psCmd, 'utf16le').toString('base64');
      try {
        const ch = spawn('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-EncodedCommand', encoded], { detached: true, stdio: 'ignore', shell: false });
        ch.unref();
        return this.actionResult(true, { target: resolved });
      } catch (err) {
        console.warn('[TaskbarManager] launch-admin failed:', err?.message || err);
        return this.actionResult(false, { target: resolved }, err?.message || 'launch_admin_failed');
      }
    });
    ipcMain.handle('taskbar:run-system-action', async (_event, action) => {
      const act = String(action || '').toLowerCase();
      try {
        if (act === 'apps-features') { await shell.openExternal('ms-settings:appsfeatures'); return this.actionResult(true, { action: act }); }
        if (act === 'settings') { await shell.openExternal('ms-settings:'); return this.actionResult(true, { action: act }); }
        if (act === 'powersleep') { await shell.openExternal('ms-settings:powersleep'); return this.actionResult(true, { action: act }); }
        if (act === 'network') { await shell.openExternal('ms-settings:network-wifi'); return this.actionResult(true, { action: act }); }
        if (act === 'sound') { await shell.openExternal('ms-settings:sound'); return this.actionResult(true, { action: act }); }
        if (act === 'taskmgr') { return await this.spawnDetachedChecked('taskmgr.exe', []); }
        if (act === 'explorer') { return await this.spawnDetachedChecked('explorer.exe', []); }
        if (act === 'terminal') {
          const wtRes = await this.spawnDetachedChecked('cmd.exe', ['/c', 'start', '', 'wt.exe']);
          if (wtRes?.ok) return wtRes;
          return await this.spawnDetachedChecked('powershell.exe', []);
        }
        if (act === 'terminal-admin') {
          const enc = Buffer.from("if (Get-Command wt.exe -ErrorAction SilentlyContinue) { Start-Process wt.exe -Verb RunAs } else { Start-Process powershell.exe -Verb RunAs }", 'utf16le').toString('base64');
          return await this.spawnDetachedChecked('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-EncodedCommand', enc]);
        }
        if (act === 'run') {
          if (typeof this.mediaController?.openRunDialogAsync === 'function') {
            const res = await this.mediaController.openRunDialogAsync();
            return this.actionResult(Boolean(res?.ok), { action: act, ...(res?.data || {}) }, res?.reason || '');
          }
          return this.actionResult(false, { action: act }, 'run_dialog_unavailable');
        }
        if (act === 'search') {
          if (this.settings.customTaskbar?.searchMode !== 'native') return this.actionResult(false, null, 'integrated_search_selected');
          if (typeof this.mediaController?.triggerSearchAsync === 'function') {
            const res = await this.mediaController.triggerSearchAsync();
            return this.actionResult(Boolean(res?.ok), { action: act, ...(res?.data || {}) }, res?.reason || '');
          }
          return this.actionResult(false, { action: act }, 'search_unavailable');
        }
        if (act === 'desktop') {
          if (typeof this.mediaController?.toggleShowDesktopAsync === 'function') {
            const res = await this.mediaController.toggleShowDesktopAsync();
            return this.actionResult(Boolean(res?.ok), { action: act, ...(res?.data || {}) }, res?.reason || '');
          }
          return this.actionResult(false, { action: act }, 'show_desktop_unavailable');
        }
        if (act === 'lock') { return await this.spawnDetachedChecked('rundll32.exe', ['user32.dll,LockWorkStation']); }
        if (act === 'sleep') { return await this.spawnDetachedChecked('rundll32.exe', ['powrprof.dll,SetSuspendState', '0,1,0']); }
        if (act === 'signout') { return await this.spawnDetachedChecked('shutdown.exe', ['/l']); }
        if (act === 'restart') { return await this.spawnDetachedChecked('shutdown.exe', ['/r', '/t', '0']); }
        if (act === 'shutdown') { return await this.spawnDetachedChecked('shutdown.exe', ['/s', '/t', '0']); }
        return this.actionResult(false, { action: act }, 'unknown_system_action');
      } catch (err) {
        console.warn('[TaskbarManager] run-system-action failed:', act, err?.message || err);
        return this.actionResult(false, { action: act }, err?.message || 'system_action_failed');
      }
    });
    ipcMain.handle('taskbar:get-notifications', async () => {
      const gen = this._notifGen;
      const scheduleBgEnrich = (items) => {
        if (!Array.isArray(items) || items.length === 0) return;
        const needsIcons = items.some(n => n && !(n.iconData && String(n.iconData).startsWith('data:image')));
        if (!needsIcons) return;
        if (this._notifIconEnrichInFlight) {
          this._notifIconEnrichPending = true;
          return;
        }
        this._notifIconEnrichInFlight = true;
        this._notifIconEnrichPending = false;
        const passGen = this._notifGen;
        this.enrichNotificationsWithIcons(items).then(() => {
          if (!this.isDestroyed && passGen === this._notifGen) {
            this.broadcast('taskbar:notifications-updated', this.cachedNotifications);
          }
        }).catch(() => {}).finally(() => {
          this._notifIconEnrichInFlight = false;
          if (!this.isDestroyed && this._notifIconEnrichPending) {
            this._notifIconEnrichPending = false;
            scheduleBgEnrich(this.cachedNotifications);
          }
        });
      };
      try {
        if (this.mediaController && typeof this.mediaController.getNotificationsAsync === 'function') {
          const rustRes = await this.mediaController.getNotificationsAsync();
          if (rustRes && rustRes.ok === true && rustRes.access === 'allowed' && Array.isArray(rustRes.items)) {
            const items = rustRes.items.slice();
            const prevById = new Map((this.cachedNotifications || []).map(x => [String(x?.id || ''), x?.iconData || '']));
            for (const it of items) {
              const prevIco = prevById.get(String(it?.id || ''));
              if (prevIco && !it.iconData) it.iconData = prevIco;
            }
            if (gen === this._notifGen) {
              this.cachedNotifications = items;
            }
            scheduleBgEnrich(items);
            return this.cachedNotifications;
          }
          // Respect Windows notification privacy: clear cache and do NOT bypass via PS fallback.
          if (rustRes && (rustRes.access === 'denied' || rustRes.access === 'unspecified')) {
            ++this._notifGen;
            this.cachedNotifications = [];
            this.setActivityState({ notification: null });
            this.broadcast('taskbar:notifications-updated', []);
            return [];
          }
          // If Rust is still doing its initial async refresh ('pending'), return cached list immediately
          // (even when empty) and let the incoming 'notifications-updated' push deliver fresh items
          // without blocking on legacy PowerShell fallback.
          if (rustRes && rustRes.access === 'pending') {
            if (Array.isArray(this.cachedNotifications) && this.cachedNotifications.length > 0) {
              scheduleBgEnrich(this.cachedNotifications);
            }
            return Array.isArray(this.cachedNotifications) ? this.cachedNotifications : [];
          }
        }
        if (Array.isArray(this.cachedNotifications) && this.cachedNotifications.length > 0) {
          scheduleBgEnrich(this.cachedNotifications);
          return this.cachedNotifications;
        }
        if (this.mediaController && typeof this.mediaController.getActiveNotifications === 'function') {
          const list = await this.mediaController.getActiveNotifications(false);
          const items = Array.isArray(list) ? list : [];
          if (gen === this._notifGen) {
            this.cachedNotifications = items;
          }
          scheduleBgEnrich(items);
          return this.cachedNotifications;
        }
      } catch (err) {
        console.warn('[TaskbarManager] get-notifications failed:', err?.message || err);
      }
      return this.mediaController?.activeNotifications || this.cachedNotifications || [];
    });
    ipcMain.handle('taskbar:get-dark-mode', async () => {
      if (this.mediaController && typeof this.mediaController.getDarkModeAsync === 'function') {
        const res = await this.mediaController.getDarkModeAsync();
        this.cachedDarkMode = res;
        return res;
      }
      return this.cachedDarkMode || { ok: false, dark: true };
    });
    ipcMain.handle('taskbar:set-dark-mode', async (_event, wantDark) => {
      if (this.mediaController && typeof this.mediaController.setDarkModeAsync === 'function') {
        const res = await this.mediaController.setDarkModeAsync(wantDark);
        this.cachedDarkMode = res;
        this.broadcast('taskbar:dark-mode-updated', res);
        return res;
      }
      return { ok: false, dark: true, reason: 'helper_unavailable' };
    });
    ipcMain.handle('taskbar:get-power-mode', async () => {
      if (this.mediaController && typeof this.mediaController.getPowerPlan === 'function') {
        const res = await this.mediaController.getPowerPlan();
        const mode = String(res?.mode || res?.plan || 'balanced');
        return { success: res?.ok !== false, ok: res?.ok !== false, mode };
      }
      return { success: false, ok: false, mode: 'balanced' };
    });
    ipcMain.handle('taskbar:set-power-mode', async (_event, mode) => {
      if (this.mediaController && typeof this.mediaController.setPowerPlan === 'function') {
        const res = await this.mediaController.setPowerPlan(mode);
        const nextMode = String(res?.mode || mode || 'balanced');
        return { success: res?.ok !== false, ok: res?.ok !== false, mode: nextMode };
      }
      return { success: false, ok: false, mode: String(mode || 'balanced') };
    });
    ipcMain.handle('taskbar:get-activity-state', () => {
      return this.cachedActivityState || { notification: null, download: null, toast: null, timer: null };
    });
    ipcMain.handle('taskbar:get-calendar-events', () => {
      return this.calendarManager ? this.calendarManager.getEvents() : [];
    });
    ipcMain.handle('taskbar:add-calendar-event', (_event, payload = {}) => {
      if (!this.calendarManager) return [];
      const next = this.calendarManager.addEvent(payload.title, payload.date, payload.time, payload.tag);
      this.broadcast('taskbar:calendar-updated', next);
      return next;
    });
    ipcMain.handle('taskbar:delete-calendar-event', (_event, id) => {
      if (!this.calendarManager) return [];
      const next = this.calendarManager.deleteEvent(id);
      this.broadcast('taskbar:calendar-updated', next);
      return next;
    });
    ipcMain.handle('taskbar:get-shell-icon', async (_event, target, sizePx = 96) => {
      if (this.mediaController && typeof this.mediaController.getShellIconAsync === 'function') {
        return await this.mediaController.getShellIconAsync(target, sizePx);
      }
      return { ok: false, iconData: '' };
    });
    ipcMain.handle('taskbar:get-glass-capabilities', () => {
      return this.glassBackend ? this.glassBackend.probeCapabilities(this.settings?.customTaskbar || {}) : { activeBackend: 'css-fallback' };
    });
    ipcMain.handle('taskbar:get-wallpaper-backdrop', async (event) => {
      if (!this.glassBackend) return null;
      const win = BrowserWindow.fromWebContents(event.sender);
      const dId = this.getDisplayIdForWindow(win) || screen.getPrimaryDisplay().id;
      const disp = screen.getAllDisplays().find(d => d.id === dId) || screen.getPrimaryDisplay();
      const targetWin = (win && !win.isDestroyed()) ? win : this.macDockWindows.get(dId);
      if (!targetWin || targetWin.isDestroyed()) return null;
      return await this.glassBackend.getWallpaperBackdropForDock(disp, targetWin.getBounds());
    });
    ipcMain.on('taskbar:notify-popup-hovered', (event, payload) => {
      const pWin = BrowserWindow.fromWebContents(event.sender);
      const slot = this._resolvePopupSlotForWindow(pWin);
      const dId = slot?.displayId ?? this.getDisplayIdForWindow(pWin);
      if (dId === null || dId === undefined) return;
      const hovered = (payload && typeof payload === 'object') ? Boolean(payload.hovered) : Boolean(payload);
      const incomingPopupId = (payload && typeof payload === 'object') ? (payload.popupId ?? null) : null;
      const incomingClientReqId = (payload && typeof payload === 'object') ? String(payload.clientReqId || '') : '';
      const activeReq = slot?.anchorReq;
      if (!slot || !activeReq || !slot.open) return;
      const activePopupId = activeReq?.popupId || null;
      const activeClientReqId = String(activeReq?.clientReqId || '');
      if (incomingPopupId != null && incomingPopupId !== activePopupId) return;
      if (incomingClientReqId && incomingClientReqId !== activeClientReqId) return;
      const barWin = this.windows.get(dId);
      if (barWin && !barWin.isDestroyed() && !barWin.webContents.isDestroyed()) {
        barWin.webContents.send('taskbar:mac-activity-popup-hover', { hovered });
      }
    });
    ipcMain.on('taskbar:popup-content-ready', (event, payload = {}) => {
      const pid = payload?.popupId;
      if (!pid || !this._pendingPopupContentResolvers) return;
      const win = BrowserWindow.fromWebContents(event.sender);
      const slot = this._resolvePopupSlotForWindow(win);
      if (!slot) return;
      const activeReq = slot.anchorReq;
      if (!activeReq || activeReq.popupId !== pid) return;
      if (payload?.clientReqId && activeReq.clientReqId && payload.clientReqId !== activeReq.clientReqId) return;
      const settleStatus = payload?.ok === false ? 'failed' : 'confirmed';
      this._settlePopupContentWaiter(pid, settleStatus, {
        kind: payload?.kind || '',
        reason: String(payload?.reason || '')
      });
    });
    ipcMain.handle('taskbar:clear-notifications', () => {
      if (!this.mediaController?.clearAllNotifications) {
        return this.actionResult(false, null, 'notifications_helper_unavailable', 'ms-settings:notifications');
      }
      try {
        this.mediaController.clearAllNotifications();
        return this.actionResult(true, { cleared: true });
      } catch (err) {
        console.warn('[TaskbarManager] clear-notifications failed:', err?.message || err);
        return this.actionResult(false, null, err?.message || 'clear_notifications_failed', 'ms-settings:notifications');
      }
    });
    ipcMain.handle('taskbar:remove-notification', (_event, id) => {
      if (!this.mediaController?.removeNotification) {
        return this.actionResult(false, { id }, 'notifications_helper_unavailable');
      }
      try {
        this.mediaController.removeNotification(id);
        return this.actionResult(true, { id });
      } catch (err) {
        console.warn('[TaskbarManager] remove-notification failed:', err?.message || err);
        return this.actionResult(false, { id }, err?.message || 'remove_notification_failed');
      }
    });
    ipcMain.handle('taskbar:get-brightness-info', async () => {
      try {
        if (this.mediaController && typeof this.mediaController.getBrightnessInfo === 'function') {
          return await this.mediaController.getBrightnessInfo();
        }
      } catch (err) {
        console.warn('[TaskbarManager] get-brightness-info failed:', err?.message || err);
      }
      return this.mediaController?.currentBrightnessInfo || { supported: true, level: this.mediaController?.currentBrightness ?? 100 };
    });
    ipcMain.handle('taskbar:get-hotspot', async () => {
      try {
        if (this.mediaController && typeof this.mediaController.getHotspotState === 'function') {
          return await this.mediaController.getHotspotState();
        }
      } catch (err) {
        console.warn('[TaskbarManager] get-hotspot failed:', err?.message || err);
      }
      return { available: false, on: false };
    });
    ipcMain.handle('taskbar:toggle-hotspot', async (_event, on) => {
      try {
        if (this.mediaController && typeof this.mediaController.toggleHotspot === 'function') {
          const res = await this.mediaController.toggleHotspot(Boolean(on));
          return {
            ...this.actionResult(Boolean(res?.ok), res, res?.why || (res?.ok ? '' : 'hotspot_toggle_failed'), !res?.ok ? 'ms-settings:network-mobilehotspot' : null),
            ...(res || {})
          };
        }
      } catch (err) {
        console.warn('[TaskbarManager] toggle-hotspot failed:', err?.message || err);
      }
      return this.actionResult(false, null, 'hotspot_helper_unavailable', 'ms-settings:network-mobilehotspot');
    });
    ipcMain.handle('taskbar:get-vpn-list', async () => {
      try {
        if (this.mediaController && typeof this.mediaController.getVpnList === 'function') {
          return await this.mediaController.getVpnList();
        }
      } catch (err) {
        console.warn('[TaskbarManager] get-vpn-list failed:', err?.message || err);
      }
      return { connections: [] };
    });
    ipcMain.handle('taskbar:toggle-vpn', async (_event, name, connect) => {
      try {
        if (this.mediaController && typeof this.mediaController.toggleVpn === 'function') {
          const res = await this.mediaController.toggleVpn(name, connect);
          return {
            ...this.actionResult(Boolean(res?.ok), res, res?.why || (res?.ok ? '' : 'vpn_toggle_failed'), !res?.ok ? 'ms-settings:network-vpn' : null),
            ...(res || {})
          };
        }
      } catch (err) {
        console.warn('[TaskbarManager] toggle-vpn failed:', err?.message || err);
      }
      return this.actionResult(false, null, 'vpn_helper_unavailable', 'ms-settings:network-vpn');
    });
    ipcMain.handle('taskbar:trigger-clipboard', async () => {
      if (typeof this.mediaController?.triggerClipboardAsync === 'function') {
        const res = await this.mediaController.triggerClipboardAsync();
        return this.actionResult(Boolean(res?.ok), { target: 'clipboard', ...(res?.data || {}) }, res?.reason || '');
      }
      return this.actionResult(false, null, 'clipboard_helper_unavailable');
    });
    ipcMain.handle('taskbar:trigger-emoji', async () => {
      if (typeof this.mediaController?.triggerEmojiAsync === 'function') {
        const res = await this.mediaController.triggerEmojiAsync();
        return this.actionResult(Boolean(res?.ok), { target: 'emoji', ...(res?.data || {}) }, res?.reason || '');
      }
      return this.actionResult(false, null, 'emoji_helper_unavailable');
    });
    ipcMain.handle('taskbar:trigger-cast', async () => {
      if (typeof this.mediaController?.triggerCastAsync === 'function') {
        const res = await this.mediaController.triggerCastAsync();
        return this.actionResult(Boolean(res?.ok), { target: 'cast', ...(res?.data || {}) }, res?.reason || 'ms-settings-connectabledevices:devicediscovery');
      }
      return this.actionResult(false, null, 'cast_helper_unavailable', 'ms-settings-connectabledevices:devicediscovery');
    });
    ipcMain.handle('taskbar:open-touch-keyboard', async () => {
      try {
        const tabTip = path.join(process.env.CommonProgramFiles || 'C:\\Program Files\\Common Files', 'microsoft shared', 'ink', 'TabTip.exe');
        if (fs.existsSync(tabTip)) {
          const ttRes = await this.spawnDetachedChecked(tabTip, []);
          if (ttRes.ok) return ttRes;
        }
      } catch (err) {
        console.warn('[TaskbarManager] TabTip launch failed:', err?.message || err);
      }
      try {
        await shell.openExternal('ms-settings:easeofaccess-keyboard');
        return this.actionResult(false, null, 'tabtip_not_found_opened_settings', 'ms-settings:easeofaccess-keyboard');
      } catch (err2) {
        return this.actionResult(false, null, err2?.message || 'touch_keyboard_unavailable', 'ms-settings:easeofaccess-keyboard');
      }
    });
    ipcMain.handle('taskbar:open-system-tool', async (_event, tool) => {
      const k = String(tool || '').toLowerCase();
      try {
        if (k === 'magnifier') { return await this.spawnDetachedChecked('magnify.exe', []); }
        if (k === 'narrator') { return await this.spawnDetachedChecked('narrator.exe', []); }
        if (k === 'osk') { return await this.spawnDetachedChecked('osk.exe', []); }
        if (k === 'project') { return await this.spawnDetachedChecked('displayswitch.exe', []); }
        const settingsMap = {
          highcontrast: 'ms-settings:easeofaccess-highcontrast',
          'a11y-keyboard': 'ms-settings:easeofaccess-keyboard',
          a11y: 'ms-settings:easeofaccess',
          nearby: 'ms-settings:nearbysharing',
          location: 'ms-settings:privacy-location',
          display: 'ms-settings:display',
          'vpn-settings': 'ms-settings:network-vpn',
          'hotspot-settings': 'ms-settings:network-mobilehotspot',
          'ms-settings:yourinfo': 'ms-settings:yourinfo'
        };
        if (settingsMap[k] || k.startsWith('ms-settings:')) {
          const uri = settingsMap[k] || k;
          await shell.openExternal(uri);
          return this.actionResult(true, { tool: k, uri });
        }
        return this.actionResult(false, { tool: k }, 'unknown_system_tool');
      } catch (err) {
        console.warn('[TaskbarManager] open-system-tool failed:', k, err?.message || err);
        return this.actionResult(false, { tool: k }, err?.message || 'open_system_tool_failed');
      }
    });
  }
}

module.exports = TaskbarManager;
