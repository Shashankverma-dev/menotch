// =============================================================================
// MeNotch: Unified Capability-Driven Native Glass & Wallpaper Backdrop Backend
// Coordinates Backend A (Win32 SWCA AccentState=4 + DWMWA_WINDOW_CORNER_PREFERENCE),
// Backend B (Wallpaper-backed WebGL2 Snell/Fresnel Optical Shader for Pill Dock),
// and Backend C (Safe CSS/Solid Fallback under RDP, High Contrast, or OS Transparency Off).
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
    this.appliedSigs = new Map(); // hwnd -> sig
    this.wallpaperCache = {
      path: '',
      mtimeMs: 0,
      img: null,
      width: 0,
      height: 0
    };
    this.cropCache = new Map(); // key -> { dataUrl, key }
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
      nativeAcrylicAvailable,
      activeBackend: nativeAcrylicAvailable ? 'native-swca-hybrid' : 'css-fallback'
    };
  }

  // Win32 COLORREF (0xAABBGGRR) tailored by backdrop tone and glass mode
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

  applyWindowBackdrop(win, hwnd, role, tbCfg = {}, backdropTone = null) {
    if (!hwnd || !this.mediaController || typeof this.mediaController.setNativeAcrylic !== 'function') {
      return { active: false, backend: 'css-fallback' };
    }
    const caps = this.probeCapabilities(tbCfg);
    // Only apply native Win32 Acrylic + DWM corner clip on full-width Mac top bar & tight Mac popups
    const shouldEnable = Boolean(caps.nativeAcrylicAvailable && (role === 'bar' || role === 'popup'));
    if (!shouldEnable) {
      if (this.appliedSigs.get(hwnd) !== 'off') {
        this.appliedSigs.set(hwnd, 'off');
        this.mediaController.setNativeAcrylic(hwnd, false, 0, '00000000');
      }
      if (win && !win.isDestroyed()) {
        try { win.webContents.send('taskbar:native-acrylic-state', { active: false, role, backend: 'css-fallback' }); } catch {}
      }
      return { active: false, backend: 'css-fallback', capabilities: caps };
    }

    const cornerPref = role === 'bar' ? 1 : (caps.supportsDwmRoundCorners ? 2 : 0); // 1=DONOTROUND, 2=ROUND
    const abgrHex = this.resolveAbgrTint(role, tbCfg, backdropTone);
    const sig = `1|${cornerPref}|${abgrHex}`;
    if (this.appliedSigs.get(hwnd) !== sig) {
      this.appliedSigs.set(hwnd, sig);
      this.mediaController.setNativeAcrylic(hwnd, true, cornerPref, abgrHex);
    }
    if (win && !win.isDestroyed()) {
      try { win.webContents.send('taskbar:native-acrylic-state', { active: true, role, backend: 'native-swca-hybrid', abgrHex }); } catch {}
    }
    return { active: true, backend: 'native-swca-hybrid', cornerPref, abgrHex };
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
      // Simulate Windows "Fill" (cover) wallpaper scaling onto the target display bounds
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
    this.appliedSigs.clear();
    this.cropCache.clear();
    this.wallpaperCache = { path: '', mtimeMs: 0, img: null, width: 0, height: 0 };
  }
}

module.exports = GlassBackend;
