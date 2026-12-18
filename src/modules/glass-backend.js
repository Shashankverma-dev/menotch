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
        requestedSignature: '',
        inFlightPromise: null,
        pendingDesiredMaterial: null,
        activePopupId: null,
        cancelledPopupId: null,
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
      st.requestedSignature = '';
      st.pendingDesiredMaterial = null;
      st.state = 'UNINITIALIZED';
      st.lastError = reason;
    }
  }

  removeWindow(hwnd) {
    if (!hwnd) return;
    this.windowStates.delete(String(hwnd));
  }

  invalidateAll(reason = 'global_invalidation') {
    for (const st of this.windowStates.values()) {
      st.generation += 1;
      st.sig = '';
      st.requestedSignature = '';
      st.pendingDesiredMaterial = null;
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
    const nativeOptIn = process.env.MENOTCH_NATIVE_ACRYLIC === '1';
    const isMacStyle = String(tbCfg?.style || tbCfg?.look || '').toLowerCase() === 'macos-tahoe-dock';
    const helperReady = Boolean(this.mediaController?.helperReady);

    const nativeAcrylicAvailable = Boolean(
      nativeOptIn &&
      isMacStyle &&
      supportsSwcaAcrylic &&
      osTransparency &&
      !highContrast &&
      !isRemoteSession &&
      !perfMode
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
    const glassMode = String(tbCfg?.macDockGlassMode || tbCfg?.liquidGlass?.finish || 'adaptive');
    // Only use bright pearl acrylic when explicitly selected; adaptive mode stays cool translucent crystal glass even on light backdrops
    if (glassMode === 'pearl') {
      return role === 'bar' ? '64EFF4FA' : '82F2F6FC';
    }
    if (tone === 'light') {
      return role === 'bar' ? '5C0E1422' : '76101728';
    }
    if (glassMode === 'clear') {
      return role === 'bar' ? '320E1420' : (tone === 'busy' ? '54121926' : '42101622');
    }
    if (glassMode === 'tinted' && tbCfg?.macDockTintColor) {
      const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(tbCfg.macDockTintColor).trim());
      if (m) {
        const opVal = Math.max(0.24, Math.min(0.68, (Number(tbCfg?.macDockOpacity ?? 68) / 100) * 0.72));
        const a = Math.round(opVal * 255).toString(16).padStart(2, '0').toUpperCase();
        return `${a}${m[3].toUpperCase()}${m[2].toUpperCase()}${m[1].toUpperCase()}`;
      }
    }
    if (tone === 'busy') {
      return role === 'bar' ? '620D1320' : '7A0F1524';
    }
    return role === 'bar' ? '4A0D121E' : '660F1524';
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

  cancelPendingForHwnd(hwnd, expectedPopupId = null) {
    if (!hwnd) return;
    const rec = this.windowStates?.get?.(String(hwnd));
    if (!rec) return;
    if (rec.pendingDesiredMaterial) {
      const pendingPid = rec.pendingDesiredMaterial.meta?.popupId ?? null;
      if (expectedPopupId == null || pendingPid === expectedPopupId) {
        rec.pendingDesiredMaterial = null;
      }
    }
    if (expectedPopupId != null && rec.activePopupId === expectedPopupId) {
      rec.cancelledPopupId = expectedPopupId;
    }
  }

  async applyWindowBackdrop(win, hwnd, role, tbCfg = {}, backdropTone = null, meta = null) {
    const scope = (meta && typeof meta === 'object') ? meta : null;
    const scopePopupId = scope?.popupId ?? null;
    const scopeClientReqId = String(scope?.clientReqId || '');
    if (!hwnd || !this.mediaController || typeof this.mediaController.setNativeAcrylicAsync !== 'function') {
      if (!scope?.isCurrent || scope.isCurrent()) {
        this._notifyRenderer(win, {
          active: false,
          state: 'FALLBACK_ACTIVE',
          role,
          backend: 'css-fallback',
          reason: 'helper_missing',
          hwnd,
          popupId: scopePopupId,
          clientReqId: scopeClientReqId
        });
      }
      return {
        active: false,
        state: 'FALLBACK_ACTIVE',
        backend: 'css-fallback',
        success: false,
        nativeError: 'helper_missing',
        hwnd,
        popupId: scopePopupId,
        clientReqId: scopeClientReqId
      };
    }

    const rec = this._getOrCreateState(hwnd);
    const caps = this.probeCapabilities(tbCfg);
    // Win32/Chromium DWM frames rounded 12px-24px transparent popups with an 8px corner radius
    // under SWCA AccentState=4, leaving dark rectangular slabs at the four corners. Render both
    // optical bar/dock surfaces and rounded popups via Chromium transparent alpha + optical glass
    // unless MENOTCH_NATIVE_ACRYLIC=1 explicitly opts in.
    const nativePopupOptIn = process.env.MENOTCH_NATIVE_ACRYLIC === '1';
    const shouldEnable = Boolean(nativePopupOptIn && caps.nativeAcrylicAvailable && role === 'popup');
    const cp = shouldEnable && caps.supportsDwmRoundCorners ? 2 : 0;
    const hex = shouldEnable ? this.resolveAbgrTint(role, tbCfg, backdropTone) : '00000000';
    const desiredSig = shouldEnable ? `1|${cp}|${hex}` : 'off';

    if (rec.sig === desiredSig && ((shouldEnable && rec.backend === 'native-swca-hybrid' && rec.state === 'ACTIVE') || (!shouldEnable && rec.backend === 'css-fallback' && rec.state === 'FALLBACK_ACTIVE')) && !rec.lastError) {
      return {
        active: shouldEnable,
        state: rec.state,
        backend: rec.backend,
        cornerPref: cp,
        abgrHex: hex,
        generation: rec.generation,
        hwnd,
        popupId: scopePopupId,
        clientReqId: scopeClientReqId,
        cached: true
      };
    }

    if (rec.inFlightPromise) {
      if (rec.requestedSignature === desiredSig && rec.activePopupId === scopePopupId) {
        rec.pendingDesiredMaterial = null;
        return rec.inFlightPromise;
      }
      rec.pendingDesiredMaterial = { win, hwnd, role, tbCfg, backdropTone, meta: scope };
      return rec.inFlightPromise;
    }

    const executeOne = async (targetWin, targetHwnd, targetRole, targetCfg, targetTone, targetMeta = null) => {
      const m = (targetMeta && typeof targetMeta === 'object') ? targetMeta : null;
      const pid = m?.popupId ?? null;
      const crid = String(m?.clientReqId || '');
      const isScopeValid = () => {
        if (!targetWin || targetWin.isDestroyed()) return false;
        if (pid != null && rec.cancelledPopupId === pid) return false;
        if (typeof m?.isCurrent === 'function' && !m.isCurrent()) return false;
        return true;
      };
      if (!isScopeValid()) {
        return {
          active: false,
          state: 'CANCELLED',
          backend: rec.backend,
          generation: rec.generation,
          hwnd: targetHwnd,
          popupId: pid,
          clientReqId: crid,
          cancelled: true
        };
      }
      rec.activePopupId = pid;
      if (pid != null && rec.cancelledPopupId === pid) {
        rec.cancelledPopupId = null;
      }
      const c = this.probeCapabilities(targetCfg);
      const enable = Boolean(process.env.MENOTCH_NATIVE_ACRYLIC === '1' && c.nativeAcrylicAvailable && targetRole === 'popup');

      if (!enable) {
        rec.requestedSignature = 'off';
        const neverEnabledNative = rec.backend === 'css-fallback' && rec.appliedMaterial === 'none' && (!rec.sig || rec.sig === 'off');
        if (neverEnabledNative) {
          rec.sig = 'off';
          rec.state = 'FALLBACK_ACTIVE';
          rec.lastError = '';
          this._notifyRenderer(targetWin, {
            active: false,
            state: 'FALLBACK_ACTIVE',
            role: targetRole,
            backend: 'css-fallback',
            generation: rec.generation,
            hwnd: targetHwnd,
            popupId: pid,
            clientReqId: crid
          });
          return {
            active: false,
            state: 'FALLBACK_ACTIVE',
            backend: 'css-fallback',
            success: true,
            capabilities: c,
            hwnd: targetHwnd,
            popupId: pid,
            clientReqId: crid
          };
        }
        const gen = ++rec.generation;
        rec.state = 'APPLYING';
        const offRes = await this.mediaController.setNativeAcrylicAsync(targetHwnd, false, 0, '00000000', gen, 1500);
        if (gen !== rec.generation || !isScopeValid()) {
          return {
            active: false,
            state: isScopeValid() ? rec.state : 'CANCELLED',
            stale: true,
            cancelled: !isScopeValid(),
            generation: gen,
            hwnd: targetHwnd,
            popupId: pid,
            clientReqId: crid
          };
        }
        rec.sig = 'off';
        rec.state = 'FALLBACK_ACTIVE';
        rec.backend = 'css-fallback';
        rec.lastError = offRes?.nativeError || '';
        rec.appliedCornerPreference = 0;
        rec.appliedMaterial = 'none';
        this._notifyRenderer(targetWin, {
          active: false,
          state: 'FALLBACK_ACTIVE',
          role: targetRole,
          backend: 'css-fallback',
          generation: gen,
          hwnd: targetHwnd,
          popupId: pid,
          clientReqId: crid
        });
        return {
          active: false,
          state: 'FALLBACK_ACTIVE',
          backend: 'css-fallback',
          success: Boolean(offRes?.success),
          capabilities: c,
          hwnd: targetHwnd,
          popupId: pid,
          clientReqId: crid
        };
      }

      const cornerPref = c.supportsDwmRoundCorners ? 2 : 0;
      const abgrHex = this.resolveAbgrTint(targetRole, targetCfg, targetTone);
      const sig = `1|${cornerPref}|${abgrHex}`;
      rec.requestedSignature = sig;

      if (rec.sig === sig && rec.backend === 'native-swca-hybrid' && !rec.lastError) {
        rec.state = 'ACTIVE';
        return {
          active: true,
          state: 'ACTIVE',
          backend: 'native-swca-hybrid',
          cornerPref,
          abgrHex,
          generation: rec.generation,
          hwnd: targetHwnd,
          popupId: pid,
          clientReqId: crid,
          cached: true
        };
      }

      const gen = ++rec.generation;
      rec.state = 'APPLYING';
      const ack = await this.mediaController.setNativeAcrylicAsync(targetHwnd, true, cornerPref, abgrHex, gen, 2000);
      if (gen !== rec.generation || !isScopeValid()) {
        return {
          active: false,
          state: isScopeValid() ? rec.state : 'CANCELLED',
          stale: true,
          cancelled: !isScopeValid(),
          generation: gen,
          hwnd: targetHwnd,
          popupId: pid,
          clientReqId: crid
        };
      }

      if (ack && ack.success) {
        rec.state = 'ACTIVE';
        rec.sig = sig;
        rec.backend = 'native-swca-hybrid';
        rec.lastError = '';
        rec.appliedCornerPreference = ack.appliedCornerPreference;
        rec.appliedMaterial = ack.appliedMaterial;
        this._notifyRenderer(targetWin, {
          active: true,
          state: 'ACTIVE',
          role: targetRole,
          backend: 'native-swca-hybrid',
          requestId: ack.requestId,
          generation: gen,
          cornerPref: ack.appliedCornerPreference,
          abgrHex,
          hwnd: targetHwnd,
          popupId: pid,
          clientReqId: crid
        });
        return {
          active: true,
          state: 'ACTIVE',
          backend: 'native-swca-hybrid',
          cornerPref: ack.appliedCornerPreference,
          abgrHex,
          requestId: ack.requestId,
          generation: gen,
          hwnd: targetHwnd,
          popupId: pid,
          clientReqId: crid,
          success: true
        };
      }

      rec.state = 'FAILED';
      rec.sig = '';
      rec.backend = 'css-fallback';
      rec.lastError = ack?.nativeError || 'native_acrylic_ack_failed';
      rec.appliedCornerPreference = 0;
      rec.appliedMaterial = 'none';
      console.warn(`[GlassBackend] Native acrylic failed hwnd=${targetHwnd} gen=${gen}: ${rec.lastError}`);
      rec.state = 'FALLBACK_ACTIVE';
      this._notifyRenderer(targetWin, {
        active: false,
        state: 'FALLBACK_ACTIVE',
        role: targetRole,
        backend: 'css-fallback',
        generation: gen,
        nativeError: rec.lastError,
        hwnd: targetHwnd,
        popupId: pid,
        clientReqId: crid
      });
      return {
        active: false,
        state: 'FALLBACK_ACTIVE',
        backend: 'css-fallback',
        generation: gen,
        hwnd: targetHwnd,
        popupId: pid,
        clientReqId: crid,
        success: false,
        nativeError: rec.lastError
      };
    };

    const runner = (async () => {
      let result = await executeOne(win, hwnd, role, tbCfg, backdropTone, scope);
      while (rec.pendingDesiredMaterial) {
        const nextReq = rec.pendingDesiredMaterial;
        rec.pendingDesiredMaterial = null;
        if (!nextReq.win || nextReq.win.isDestroyed()) break;
        if (typeof nextReq.meta?.isCurrent === 'function' && !nextReq.meta.isCurrent()) continue;
        result = await executeOne(nextReq.win, nextReq.hwnd, nextReq.role, nextReq.tbCfg, nextReq.backdropTone, nextReq.meta);
      }
      return result;
    })();

    let trackedPromise;
    trackedPromise = runner.finally(() => {
      if (rec.inFlightPromise === trackedPromise) {
        rec.inFlightPromise = null;
      }
    });
    rec.inFlightPromise = trackedPromise;
    return trackedPromise;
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
