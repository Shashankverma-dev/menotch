// =============================================================================
// MeNotch: Acknowledged Capability-Driven Native Glass & Material Coordinator
// State machine per HWND:
//   UNINITIALIZED -> PROBING -> APPLYING -> ACTIVE | FAILED -> FALLBACK_ACTIVE
// Coordinates Backend A (Win32 SWCA AccentState=4 + DWMWA_BORDER_COLOR=NONE + DWMWCP),
// Backend B (Wallpaper-backed WebGL2 Snell/Fresnel Optical Shader for Pill Dock),
// and Backend C (Safe CSS/Solid Fallback under failures, RDP, High Contrast, or OS Off).
// =============================================================================
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { nativeImage, systemPreferences } = require('electron');

function parseWinBuild() {
  const parts = String(os.release() || '').split('.');
  return Number(parts[2]) || 0;
}

class GlassBackend {
  constructor(options = {}) {
    this.mediaController = options.mediaController || null;
    // hwnd -> { state, generation, sig, backend, lastError, appliedCornerPreference, appliedMaterial }
    this.windowStates = new Map();
    this.wallpaperCache = { path: '', mtimeMs: 0, img: null, width: 0, height: 0 };
    this.cropCache = new Map();
    this._onHelperInvalidated = (reason) => this.invalidateAll(`helper:${reason}`);
    if (this.mediaController && typeof this.mediaController.on === 'function') {
      this.mediaController.on('native-glass-invalidated', this._onHelperInvalidated);
    }
  }

  _getOrCreateState(hwnd) {
    const key = String(hwnd);
    let st = this.windowStates.get(key);
    if (!st) {
      st = {
        state: 'UNINITIALIZED',
        generation: 0,
        sig: '',
        backend: 'css-fallback',
        lastError: '',
        appliedCornerPreference: 0,
        appliedMaterial: 'none'
      };
      this.windowStates.set(key, st);
    }
    return st;
  }

  getWindowMaterialState(hwnd) {
    if (!hwnd) return null;
    const st = this.windowStates.get(String(hwnd));
    return st ? { ...st } : null;
  }

  invalidateWindow(hwnd, reason = 'window_changed') {
    if (!hwnd) return;
    const st = this.windowStates.get(String(hwnd));
    if (st) {
      st.generation += 1;
      st.sig = '';
      st.state = 'UNINITIALIZED';
      st.lastError = reason;
    }
  }

  invalidateAll(reason = 'global_invalidation') {
    for (const st of this.windowStates.values()) {
      st.generation += 1;
      st.sig = '';
      st.state = 'UNINITIALIZED';
      st.lastError = reason;
    }
  }

  probeCapabilities(tbCfg = {}) {
    const winBuild = parseWinBuild();
    const supportsSwcaAcrylic = process.platform === 'win32' && winBuild >= 18362;
    const supportsDwmRoundCorners = process.platform === 'win32' && winBuild >= 22000;
    const osTransparency = this.mediaController?.osTransparency !== false;
    const highContrast = Boolean(systemPreferences?.isInvertedColorScheme?.());
    const sessionName = String(process.env.SESSIONNAME || '').toUpperCase();
    const isRemoteSession = sessionName.startsWith('RDP-');
    const perfMode = Boolean(tbCfg?.macDockPerformanceMode || tbCfg?.liquidGlass?.performanceMode);
    const nativeOptOut = process.env.MENOTCH_NATIVE_ACRYLIC === '0';
    const isMacStyle = String(tbCfg?.style || tbCfg?.look || '').toLowerCase() === 'macos-tahoe-dock';
    const helperReady = Boolean(this.mediaController?.helperReady);

    const nativeAcrylicAvailable = Boolean(
      isMacStyle &&
      supportsSwcaAcrylic &&
      osTransparency &&
      !highContrast &&
      !isRemoteSession &&
      !perfMode &&
      !nativeOptOut
    );

    return {
      winBuild,
      supportsSwcaAcrylic,
      supportsDwmRoundCorners,
      osTransparency,
      highContrast,
      isRemoteSession,
      perfMode,
      helperReady,
      nativeAcrylicAvailable,
      activeBackend: nativeAcrylicAvailable ? 'native-swca-hybrid' : 'css-fallback'
    };
  }

  resolveAbgrTint(role, tbCfg = {}, backdropTone = null) {
    const tone = String(backdropTone?.tone || 'dark');
    const glassMode = String(tbCfg?.macDockGlassMode || 'adaptive');
    if (tone === 'light') {
      return role === 'bar' ? '62EFF4FA' : '8AF2F6FC';
    }
    if (glassMode === 'clear') {
      return role === 'bar' ? '261E1612' : '38201814';
    }
    if (tone === 'busy') {
      return role === 'bar' ? '441D1510' : '541E1612';
    }
    return role === 'bar' ? '34221812' : '46241812';
  }

  _notifyRenderer(win, payload) {
    if (win && !win.isDestroyed() && !win.webContents.isDestroyed()) {
      try {
        win.webContents.send('taskbar:native-acrylic-state', payload);
      } catch (err) {
        console.warn('[GlassBackend] notifyRenderer failed:', err?.message || err);
      }
    }
  }

  async applyWindowBackdrop(win, hwnd, role, tbCfg = {}, backdropTone = null) {
    if (!hwnd || !this.mediaController || typeof this.mediaController.setNativeAcrylicAsync !== 'function') {
      this._notifyRenderer(win, { active: false, state: 'FALLBACK_ACTIVE', role, backend: 'css-fallback', reason: 'helper_missing' });
      return { active: false, state: 'FALLBACK_ACTIVE', backend: 'css-fallback', success: false, nativeError: 'helper_missing' };
    }

    const rec = this._getOrCreateState(hwnd);
    rec.state = 'PROBING';
    const caps = this.probeCapabilities(tbCfg);
    const shouldEnable = Boolean(caps.nativeAcrylicAvailable && (role === 'bar' || role === 'popup'));

    if (!shouldEnable) {
      if (rec.sig === 'off' && (rec.state === 'FALLBACK_ACTIVE' || rec.backend === 'css-fallback')) {
        this._notifyRenderer(win, { active: false, state: 'FALLBACK_ACTIVE', role, backend: 'css-fallback', generation: rec.generation });
        return { active: false, state: 'FALLBACK_ACTIVE', backend: 'css-fallback', success: true, capabilities: caps };
      }
      const gen = ++rec.generation;
      rec.state = 'APPLYING';
      rec.backend = 'css-fallback';
      rec.appliedMaterial = 'none';
      const offRes = await this.mediaController.setNativeAcrylicAsync(hwnd, false, 0, '00000000', gen, 1500);
      if (gen !== rec.generation) {
        return { active: false, state: rec.state, stale: true, generation: gen };
      }
      rec.sig = 'off';
      rec.state = 'FALLBACK_ACTIVE';
      rec.backend = 'css-fallback';
      rec.lastError = offRes?.nativeError || '';
      rec.appliedCornerPreference = 0;
      rec.appliedMaterial = 'none';
      this._notifyRenderer(win, { active: false, state: 'FALLBACK_ACTIVE', role, backend: 'css-fallback', generation: gen });
      return { active: false, state: 'FALLBACK_ACTIVE', backend: 'css-fallback', success: Boolean(offRes?.success), capabilities: caps };
    }

    const cornerPref = role === 'bar' ? 1 : (caps.supportsDwmRoundCorners ? 2 : 0);
    const abgrHex = this.resolveAbgrTint(role, tbCfg, backdropTone);
    const sig = `1|${cornerPref}|${abgrHex}`;

    if (rec.state === 'ACTIVE' || rec.backend === 'native-swca-hybrid') {
      // Wait: rec.state was temporarily 'PROBING' above, compare prior active state stored via sig & backend
      if (rec.sig === sig && rec.backend === 'native-swca-hybrid' && !rec.lastError) {
        rec.state = 'ACTIVE';
        this._notifyRenderer(win, {
          active: true,
          state: 'ACTIVE',
          role,
          backend: 'native-swca-hybrid',
          generation: rec.generation,
          abgrHex,
          appliedCornerPreference: rec.appliedCornerPreference
        });
        return {
          active: true,
          state: 'ACTIVE',
          backend: 'native-swca-hybrid',
          cornerPref,
          abgrHex,
          generation: rec.generation,
          cached: true
        };
      }
    }

    const gen = ++rec.generation;
    rec.state = 'APPLYING';
    const ack = await this.mediaController.setNativeAcrylicAsync(hwnd, true, cornerPref, abgrHex, gen, 2000);
    if (gen !== rec.generation) {
      return { active: rec.backend === 'native-swca-hybrid', state: rec.state, stale: true, generation: gen };
    }

    if (ack && ack.success) {
      rec.state = 'ACTIVE';
      rec.sig = sig;
      rec.backend = 'native-swca-hybrid';
      rec.lastError = '';
      rec.appliedCornerPreference = ack.appliedCornerPreference;
      rec.appliedMaterial = ack.appliedMaterial;
      this._notifyRenderer(win, {
        active: true,
        state: 'ACTIVE',
        role,
        backend: 'native-swca-hybrid',
        requestId: ack.requestId,
        generation: gen,
        cornerPref: ack.appliedCornerPreference,
        abgrHex
      });
      return {
        active: true,
        state: 'ACTIVE',
        backend: 'native-swca-hybrid',
        cornerPref: ack.appliedCornerPreference,
        abgrHex,
        requestId: ack.requestId,
        generation: gen,
        success: true
      };
    }

    rec.state = 'FAILED';
    rec.sig = '';
    rec.backend = 'css-fallback';
    rec.lastError = ack?.nativeError || 'native_acrylic_ack_failed';
    rec.appliedCornerPreference = 0;
    rec.appliedMaterial = 'none';
    console.warn(`[GlassBackend] Native acrylic failed hwnd=${hwnd} gen=${gen}: ${rec.lastError}`);
    rec.state = 'FALLBACK_ACTIVE';
    this._notifyRenderer(win, {
      active: false,
      state: 'FALLBACK_ACTIVE',
      role,
      backend: 'css-fallback',
      generation: gen,
      nativeError: rec.lastError
    });
    return {
      active: false,
      state: 'FALLBACK_ACTIVE',
      backend: 'css-fallback',
      generation: gen,
      success: false,
      nativeError: rec.lastError
    };
  }

  resolveWallpaperFileAsync() {
    return new Promise((resolve) => {
      const appData = process.env.APPDATA || '';
      const transcoded = appData ? path.join(appData, 'Microsoft', 'Windows', 'Themes', 'TranscodedWallpaper') : '';
      if (transcoded && fs.existsSync(transcoded)) {
        return resolve(transcoded);
      }
      execFile('reg.exe', ['query', 'HKCU\\Control Panel\\Desktop', '/v', 'WallPaper'], { windowsHide: true, timeout: 1500 }, (err, stdout) => {
        if (!err && stdout) {
          const m = /WallPaper\s+REG_SZ\s+(.+)/i.exec(stdout);
          const p = m ? m[1].trim() : '';
          if (p && fs.existsSync(p)) return resolve(p);
        }
        resolve('');
      });
    });
  }

  async ensureWallpaperLoaded() {
    const wpPath = await this.resolveWallpaperFileAsync();
    if (!wpPath) return null;
    try {
      const stat = fs.statSync(wpPath);
      if (this.wallpaperCache.path === wpPath && this.wallpaperCache.mtimeMs === stat.mtimeMs && this.wallpaperCache.img) {
        return this.wallpaperCache;
      }
      const img = nativeImage.createFromPath(wpPath);
      if (!img || img.isEmpty()) return null;
      const sz = img.getSize();
      if (!sz || sz.width < 16 || sz.height < 16) return null;
      this.wallpaperCache = { path: wpPath, mtimeMs: stat.mtimeMs, img, width: sz.width, height: sz.height };
      this.cropCache.clear();
      return this.wallpaperCache;
    } catch {
      return null;
    }
  }

  async getWallpaperBackdropForDock(display, dockBounds) {
    if (!display || !dockBounds) return null;
    const wp = await this.ensureWallpaperLoaded();
    if (!wp || !wp.img) return null;

    const db = display.bounds;
    const relX = Math.max(0, Math.min(1, (dockBounds.x - db.x) / Math.max(1, db.width)));
    const relY = Math.max(0, Math.min(1, (dockBounds.y - db.y) / Math.max(1, db.height)));
    const relW = Math.max(0.05, Math.min(1 - relX, dockBounds.width / Math.max(1, db.width)));
    const relH = Math.max(0.03, Math.min(1 - relY, dockBounds.height / Math.max(1, db.height)));

    const key = `${display.id}|${wp.mtimeMs}|${Math.round(relX * 100)}|${Math.round(relY * 100)}|${Math.round(relW * 100)}|${Math.round(relH * 100)}`;
    if (this.cropCache.has(key)) return this.cropCache.get(key);

    try {
      const scale = Math.max(db.width / wp.width, db.height / wp.height);
      const visW = db.width / scale;
      const visH = db.height / scale;
      const offX = (wp.width - visW) / 2;
      const offY = (wp.height - visH) / 2;

      const cropRect = {
        x: Math.max(0, Math.min(wp.width - 8, Math.round(offX + relX * visW))),
        y: Math.max(0, Math.min(wp.height - 8, Math.round(offY + relY * visH))),
        width: Math.max(8, Math.round(relW * visW)),
        height: Math.max(8, Math.round(relH * visH))
      };
      cropRect.width = Math.min(cropRect.width, wp.width - cropRect.x);
      cropRect.height = Math.min(cropRect.height, wp.height - cropRect.y);
      if (cropRect.width < 4 || cropRect.height < 4) return null;

      const cropped = wp.img.crop(cropRect).resize({ width: 280, height: 32, quality: 'good' });
      const dataUrl = `data:image/jpeg;base64,${cropped.toJPEG(82).toString('base64')}`;
      const res = { dataUrl, key, displayId: display.id };
      if (this.cropCache.size > 16) this.cropCache.clear();
      this.cropCache.set(key, res);
      return res;
    } catch {
      return null;
    }
  }

  dispose() {
    if (this.mediaController && typeof this.mediaController.off === 'function' && this._onHelperInvalidated) {
      this.mediaController.off('native-glass-invalidated', this._onHelperInvalidated);
    }
    this.windowStates.clear();
    this.cropCache.clear();
    this.wallpaperCache = { path: '', mtimeMs: 0, img: null, width: 0, height: 0 };
  }
}

module.exports = GlassBackend;
