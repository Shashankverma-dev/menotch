// =============================================================================
// MeNotch: Windows Custom Taskbar & Floating Dock Manager
// Multi-Display, Auto-Hide in Apps, Zero-Lag Hardware-Accelerated Shell Integrator
// =============================================================================
const { app, BrowserWindow, screen, ipcMain, shell, desktopCapturer } = require('electron');
const path = require('path');
const fs = require('fs');
const { exec, execSync, spawn } = require('child_process');
const TaskbarWindowController = require('./taskbar-window-controller');

// Cache for native Windows Shell extracted executable icons (bounded LRU)
const MAX_ICON_CACHE = 150;
const iconCache = new Map();
function setBoundedIconCache(key, val) {
  if (!key || !val) return;
  if (iconCache.has(key)) iconCache.delete(key);
  iconCache.set(key, val);
  if (iconCache.size > MAX_ICON_CACHE) {
    const oldest = iconCache.keys().next().value;
    if (oldest !== undefined) iconCache.delete(oldest);
  }
}

class TaskbarManager {
  constructor(options = {}) {
    this.windows = new Map(); // displayId -> BrowserWindow
    this.revealedDisplays = new Set();
    this.hideTimers = new Map();
    this.hoveredDisplays = new Set();
    this.settings = options.settings || {};
    this.mediaController = options.mediaController || null;
    this.timerManager = options.timerManager || null;
    this.systemMonitor = options.systemMonitor || null;
    this.weatherClient = options.weatherClient || null;
    this.cachedVolume = null;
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
    this.openPopupDisplays = new Set();
    this.hoverPreviewDisplays = new Set();
    this.hoverPreviewBounds = new Map();
    this.displayStates = new Map(); // HIDDEN | REVEALING | VISIBLE | HIDING | FULLSCREEN
    this.lastFullscreenIsD3DByDisplay = new Map();
    this.windowLastScreenMap = new Map();
    this.lastValidThumbCache = new Map();
    this.ignoreMouseState = new Map();
    this.lastFullscreenByDisplay = new Map();
    this.lastGlassSigByDisplay = new Map();
    this.cachedAudioDevices = null;
    this.cachedBattery = null;
    this.thumbWarmTick = 0;
    this.uwpCatalog = new Map();
    this.uwpCatalogLoaded = false;
    this.uwpIconCache = new Map();
    this.thumbCache = new Map();
    this.readyDisplays = new Set();
    this.loadedDisplays = new Set();
    this._pendingNativeHideTimer = null;
    this.workAreaBaseline = null;
    this._suppressingShutdownRestore = false;
    this.windowController = new TaskbarWindowController();
  }

  getRecoveryFilePath() {
    const dir = path.join(process.env.APPDATA || app.getPath('appData'), 'menotch');
    try { fs.mkdirSync(dir, { recursive: true }); } catch (_) { }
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
        wasAutoHide: Boolean(baseline?.wasAutoHide ?? wasAutoHide),
        ...(origWorkAreas ? { origWorkAreas } : {}),
        updatedAt: Date.now()
      }));
    } catch (_) { }
  }

  checkAndRecoverNativeTaskbar() {
    try {
      const p = this.getRecoveryFilePath();
      if (!fs.existsSync(p)) return;
      const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
      if (raw && raw.nativeHidden) {
        console.warn('[TaskbarManager] Detected prior unclean exit with hidden native taskbar; restoring Shell_TrayWnd...');
        if (Array.isArray(raw.origWorkAreas) && raw.origWorkAreas.length > 0 && typeof this.mediaController?.setDesktopWorkAreas === 'function') {
          const flat = [];
          for (const m of raw.origWorkAreas) {
            if (Array.isArray(m?.work) && m.work.length === 4) {
              flat.push(m.work[0], m.work[1], m.work[2], m.work[3]);
            }
          }
          if (flat.length >= 4) this.mediaController.setDesktopWorkAreas(flat);
        } else {
          this.restoreDesktopWorkArea();
        }
        this.setNativeTaskbarVisible(true);
        if (raw.wasAutoHide !== undefined) {
          this.setNativeTaskbarAutoHide(Boolean(raw.wasAutoHide));
        }
        this.writeRecoveryState(false, false, null);
      }
    } catch (_) { }
  }

  isStubOrBlankIcon(dataUrl) {
    if (!dataUrl || typeof dataUrl !== 'string') return true;
    return dataUrl.length < 620;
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
      const priorityTags = ['targetsize-48', 'targetsize-64', 'targetsize-32', 'scale-200', 'scale-150', 'scale-125', 'scale-100', 'targetsize-24'];
      for (const tag of priorityTags) {
        const match = candidates.find(f => f.toLowerCase().includes(tag) && !f.toLowerCase().includes('contrast'));
        if (match) return path.join(dir, match);
      }
      if (fs.existsSync(fullBase)) return fullBase;
      if (candidates.length > 0) return path.join(dir, candidates[0]);
    } catch (_) { }
    return '';
  }

  getUwpEntry(target) {
    if (!target || this.uwpCatalog.size === 0) return null;
    const raw = String(target).trim();
    const lower = raw.toLowerCase();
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
    if (entry.iconData) return entry.iconData;
    const logoFile = this.resolveUwpLogoFile(entry.installLocation, entry.logoRel);
    if (logoFile && fs.existsSync(logoFile)) {
      try {
        const buf = fs.readFileSync(logoFile);
        if (buf && buf.length > 200) {
          entry.iconData = `data:image/png;base64,${buf.toString('base64')}`;
          return entry.iconData;
        }
      } catch (_) { }
    }
    return null;
  }

  initUwpCatalog() {
    if (this.uwpCatalogLoaded) return;
    this.uwpCatalogLoaded = true;
    const indexRecords = (records) => {
      if (!Array.isArray(records)) return;
      for (const item of records) {
        if (!item || !item.pkg) continue;
        const rec = {
          pkg: item.pkg,
          family: item.fam,
          aumid: item.aumid,
          logoRel: item.logo,
          installLocation: item.loc,
          displayName: item.disp,
          exe: item.exe,
          iconData: null
        };
        const keys = new Set([
          this.normalizeUwpLookupKey(item.pkg),
          this.normalizeUwpLookupKey(item.pkg.replace(/^Microsoft\.(Windows)?/i, '')),
          this.normalizeUwpLookupKey(item.disp),
          this.normalizeUwpLookupKey(item.exe),
          item.pkg.toLowerCase()
        ]);
        for (const k of keys) {
          if (k && !this.uwpCatalog.has(k)) this.uwpCatalog.set(k, rec);
        }
      }
    };

    const cachePath = (() => {
      try { return path.join(app.getPath('userData'), 'uwp_catalog_cache.json'); } catch (_) { return ''; }
    })();

    try {
      if (cachePath && fs.existsSync(cachePath)) {
        const stat = fs.statSync(cachePath);
        const ageMs = Date.now() - stat.mtimeMs;
        const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
        if (Array.isArray(cached) && cached.length > 0 && ageMs < 24 * 60 * 60 * 1000) {
          indexRecords(cached);
          return;
        }
      }
    } catch (_) { }

    setTimeout(() => {
      try {
        const { execFile } = require('child_process');
        const ps = [
          'Get-AppxPackage | Where-Object { $_.InstallLocation -and -not $_.IsFramework } | ForEach-Object {',
          '  $loc = $_.InstallLocation; $fam = $_.PackageFamilyName; $pkg = $_.Name;',
          '  $man = Join-Path $loc "AppxManifest.xml";',
          '  if (Test-Path -LiteralPath $man) {',
          '    try {',
          '      [xml]$x = Get-Content -LiteralPath $man -Raw;',
          '      $appEl = $x.Package.Applications.Application | Select-Object -First 1;',
          '      $appId = if ($appEl.Id) { $appEl.Id } else { "App" };',
          '      $ve = $appEl.VisualElements;',
          '      $logo = if ($ve.Square44x44Logo) { $ve.Square44x44Logo } elseif ($ve.Square150x150Logo) { $ve.Square150x150Logo } else { "" };',
          '      $disp = if ($ve.DisplayName -and $ve.DisplayName -notmatch "^ms-resource:") { $ve.DisplayName } else { $pkg };',
          '      $exe = if ($appEl.Executable) { [System.IO.Path]::GetFileNameWithoutExtension($appEl.Executable) } else { "" };',
          '      [PSCustomObject]@{ pkg=$pkg; fam=$fam; aumid="$fam!$appId"; logo=$logo; loc=$loc; disp=$disp; exe=$exe } | ConvertTo-Json -Compress',
          '    } catch {}',
          '  }',
          '}'
        ].join('; ');
        execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', ps], { timeout: 15000, maxBuffer: 4 * 1024 * 1024 }, async (err, stdout) => {
          if (err || !stdout) return;
          const items = [];
          for (const line of stdout.split(/\r?\n/)) {
            const trim = line.trim();
            if (!trim.startsWith('{')) continue;
            try {
              const item = JSON.parse(trim);
              if (item && item.pkg) items.push(item);
            } catch (_) { }
          }
          if (items.length > 0) {
            indexRecords(items);
            if (cachePath) {
              try { fs.writeFileSync(cachePath, JSON.stringify(items), 'utf8'); } catch (_) { }
            }
          }
          if (this.settings?.customTaskbar?.pinnedApps) {
            await this.enrichPinnedApps(this.settings.customTaskbar.pinnedApps);
            this.broadcast('taskbar:settings-updated', this.settings.customTaskbar);
          }
          if (Array.isArray(this.cachedWindows) && this.cachedWindows.length > 0) {
            await this.enrichWindowsWithIcons(this.cachedWindows);
            this.broadcast('taskbar:windows-updated', this.cachedWindows);
          }
          if (Array.isArray(this.cachedTrayApps) && this.cachedTrayApps.length > 0) {
            await this.enrichTrayApps(this.cachedTrayApps);
            this.broadcast('taskbar:tray-apps-updated', this.cachedTrayApps);
          }
        });
      } catch (_) { }
    }, 3500);
  }

  resolveAppPath(target) {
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

  async enrichWindowsWithIcons(windows) {
    if (!Array.isArray(windows)) return windows;
    for (const win of windows) {
      win.proc = win.proc || win.processName || '';
      win.processName = win.processName || win.proc || '';
      if (win.iconDataUrl) {
        win.icon = win.iconDataUrl;
      }
      // Prefer high-res AppxManifest logo for UWP / ApplicationFrameHost / WindowsApps windows (AUMID-aware)
      const uwpHint = (win.proc && win.proc.toLowerCase() === 'applicationframehost') ? (win.aumid || win.title) : (win.aumid || win.path || win.proc);
      const uwpIcon = this.getUwpIconDataUrl(uwpHint) || this.getUwpIconDataUrl(win.title);
      if (uwpIcon && (this.isStubOrBlankIcon(win.icon) || (win.path || '').toLowerCase().includes('\\windowsapps\\') || (win.proc || '').toLowerCase() === 'applicationframehost')) {
        win.icon = uwpIcon;
      }

      if (!win.icon || this.isStubOrBlankIcon(win.icon)) {
        const targetPath = (win.path && fs.existsSync(win.path)) ? win.path : this.resolveAppPath(win.proc || win.processName);
        if (targetPath) {
          if (!iconCache.has(targetPath)) {
            let cachedUrl = '';
            try {
              const icon = await app.getFileIcon(targetPath, { size: 'large' });
              if (icon && !icon.isEmpty()) {
                const url = icon.toDataURL();
                if (!this.isStubOrBlankIcon(url)) cachedUrl = url;
              }
            } catch (_) { }
            setBoundedIconCache(targetPath, cachedUrl);
          }
          win.icon = iconCache.get(targetPath) || win.icon || null;
        }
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
        if (!iconCache.has(targetPath)) {
          let cachedUrl = '';
          try {
            const icon = await app.getFileIcon(targetPath, { size: 'large' });
            if (icon && !icon.isEmpty()) {
              const url = icon.toDataURL();
              if (!this.isStubOrBlankIcon(url)) cachedUrl = url;
            }
          } catch (_) { }
          setBoundedIconCache(targetPath, cachedUrl);
        }
        appItem.icon = iconCache.get(targetPath) || null;
      }
    }
    return trayApps;
  }

  async enrichPinnedApps(pinnedApps) {
    if (!Array.isArray(pinnedApps)) return pinnedApps;
    for (const appItem of pinnedApps) {
      const target = appItem.action || appItem.id || '';
      if (appItem.iconData && this.isStubOrBlankIcon(appItem.iconData)) {
        appItem.iconData = null;
      }
      if (target.toLowerCase() === 'c:\\windows\\system32\\calc.exe') {
        appItem.action = 'calculator:';
      }
      const uwpIcon = this.getUwpIconDataUrl(appItem.action || appItem.id || appItem.title);
      if (uwpIcon) {
        appItem.iconData = uwpIcon;
        continue;
      }
      const resolvedPath = this.resolveAppPath(target);
      const iconPath = resolvedPath || (path.isAbsolute(target) && fs.existsSync(target) ? target : null);
      if (iconPath && iconPath.toLowerCase() !== 'c:\\windows\\system32\\calc.exe') {
        if (!iconCache.has(iconPath)) {
          let cachedUrl = '';
          try {
            const icon = await app.getFileIcon(iconPath, { size: 'large' });
            if (icon && !icon.isEmpty()) {
              const url = icon.toDataURL();
              if (!this.isStubOrBlankIcon(url)) cachedUrl = url;
            }
          } catch (_) { }
          setBoundedIconCache(iconPath, cachedUrl);
        }
        const realIcon = iconCache.get(iconPath);
        if (realIcon) {
          appItem.iconData = realIcon;
        }
        if (resolvedPath && (!appItem.action || appItem.action.startsWith('http') || !appItem.action.includes(':\\'))) {
          appItem.action = resolvedPath;
        }
      }
    }
    return pinnedApps;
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

    const getTopologySig = () => screen.getAllDisplays()
      .map(d => `${d.id}:${d.bounds.x},${d.bounds.y},${d.bounds.width},${d.bounds.height}@${d.scaleFactor || 1}`)
      .join(';');
    this._lastDisplayTopologySig = getTopologySig();

    const scheduleDisplaySync = (recreate = false, forceTopology = false) => {
      if (this._displaySyncTimer) clearTimeout(this._displaySyncTimer);
      this._displaySyncTimer = setTimeout(() => {
        this._displaySyncTimer = null;
        const nextTopo = getTopologySig();
        const topoChanged = forceTopology || nextTopo !== this._lastDisplayTopologySig;
        this._lastDisplayTopologySig = nextTopo;

        if (!topoChanged && !recreate) {
          // Ignore self-triggered display-metrics-changed caused solely by workArea updates
          return;
        }

        if (recreate) {
          this.createWindows();
        } else {
          this.updateBounds();
        }
        this._lastAppliedWorkAreaKey = null;
        const tbCfg = this.settings?.customTaskbar || {};
        if (tbCfg.enabled) {
          this.applyNativeTaskbarMode(tbCfg.nativeTaskbar || 'hide', tbCfg.allDisplays !== false);
          this.applyWorkAreaMode();
        }
      }, 220);
    };

    screen.on('display-added', () => {
      console.log('[TaskbarManager] Display added, reconfiguring taskbars');
      scheduleDisplaySync(true, true);
    });

    screen.on('display-removed', (_e, oldDisplay) => {
      console.log('[TaskbarManager] Display removed:', oldDisplay?.id);
      if (oldDisplay && this.windows.has(oldDisplay.id)) {
        const win = this.windows.get(oldDisplay.id);
        if (win && !win.isDestroyed()) win.destroy();
        this.windows.delete(oldDisplay.id);
        this.revealedDisplays.delete(oldDisplay.id);
        this.hoveredDisplays.delete(oldDisplay.id);
      }
      scheduleDisplaySync(false, true);
    });

    screen.on('display-metrics-changed', (_e, _d, changedMetrics = []) => {
      const relevant = !Array.isArray(changedMetrics) || changedMetrics.some(m => m === 'bounds' || m === 'scaleFactor' || m === 'rotation');
      scheduleDisplaySync(relevant, relevant);
    });
  }

  getBarHeight(tbCfg = {}) {
    const style = String(tbCfg.style || 'dock').toLowerCase();
    const theme = String(tbCfg.theme || '').toLowerCase();
    const isEdge = style === 'edge-to-edge' || style === 'full' || style === 'connected' || theme === 'win11-bar' || theme === 'cyber-status';
    const customH = Number(tbCfg.barHeight);
    if (Number.isFinite(customH) && customH >= 38 && customH <= 64) {
      return isEdge ? customH : (customH + 16);
    }
    if (isEdge) {
      return tbCfg.size === 'compact' ? 38 : (tbCfg.size === 'roomy' ? 56 : 48);
    }
    return tbCfg.size === 'compact' ? 54 : (tbCfg.size === 'roomy' ? 72 : 64);
  }

  async updateSettings(newSettings) {
    this.settings = newSettings;
    const tbCfg = this.settings.customTaskbar || {};
    if (tbCfg.pinnedApps) {
      await this.enrichPinnedApps(tbCfg.pinnedApps);
    }
    if (tbCfg.enabled) {
      this.createWindows();
      for (const [dId, win] of this.windows.entries()) {
        if (win && !win.isDestroyed() && !win.isVisible() && !this.lastFullscreenByDisplay.get(dId)) {
          this.windowController.commitVisibility(dId, win, true, 'updateSettings');
        }
      }
      this.updateBounds();
      const nativeMode = tbCfg.nativeTaskbar || 'hide';
      const incSec = tbCfg.allDisplays !== false;
      if (this.readyDisplays.size > 0 || this.loadedDisplays.size > 0) {
        this.applyNativeTaskbarMode(nativeMode, incSec);
      } else {
        this.scheduleNativeTaskbarApply(nativeMode, incSec);
      }
      this.applyWorkAreaMode();
      this.broadcast('taskbar:settings-updated', tbCfg);
      if (tbCfg.autoHide === false) {
        for (const [displayId] of this.windows.entries()) {
          const timer = this.hideTimers.get(displayId);
          if (timer) { clearTimeout(timer); this.hideTimers.delete(displayId); }
          if (!this.lastFullscreenByDisplay.get(displayId)) {
            this.revealTaskbar(displayId);
          }
        }
      } else {
        for (const [displayId] of this.windows.entries()) {
          if (!this.hoveredDisplays.has(displayId) && !this.openPopupDisplays.has(displayId) && !this.hoverPreviewDisplays.has(displayId)) {
            this.concealTaskbar(displayId, 0);
          }
        }
      }
      for (const [displayId] of this.windows.entries()) {
        this.applyDisplayGlass(displayId);
      }
    } else {
      this.hide();
    }
  }

  broadcast(channel, data) {
    for (const win of this.windows.values()) {
      if (win && !win.isDestroyed() && win.webContents && !win.webContents.isDestroyed()) {
        try {
          win.webContents.send(channel, data);
        } catch (_) { }
      }
    }
  }

  show() {
    this.createWindows();
    for (const [dId, win] of this.windows.entries()) {
      if (win && !win.isDestroyed()) {
        this.windowController.commitVisibility(dId, win, true, 'show');
      }
    }
    this.updateBounds();
    const tbCfg = this.settings.customTaskbar || {};
    this._lastAppliedWorkAreaKey = null;
    this.scheduleNativeTaskbarApply(tbCfg.nativeTaskbar || 'hide', tbCfg.allDisplays !== false);
  }

  scheduleNativeTaskbarApply(mode, includeSecondary = true) {
    if (mode === 'keep') {
      this.applyNativeTaskbarMode('keep', false);
      this._lastAppliedWorkAreaKey = null;
      this.applyWorkAreaMode();
      return;
    }
    if (this.readyDisplays.size > 0 || this.loadedDisplays.size > 0) {
      this.applyNativeTaskbarMode(mode, includeSecondary);
      this._lastAppliedWorkAreaKey = null;
      this.applyWorkAreaMode();
      return;
    }
    if (this._pendingNativeHideTimer) clearTimeout(this._pendingNativeHideTimer);
    this._pendingNativeHideTimer = setTimeout(() => {
      this._pendingNativeHideTimer = null;
      const tbCfg = this.settings?.customTaskbar || {};
      if (tbCfg.enabled && this.windows.size > 0) {
        this.applyNativeTaskbarMode(tbCfg.nativeTaskbar || 'hide', tbCfg.allDisplays !== false);
        this.applyWorkAreaMode();
      }
    }, 950);
  }

  hide() {
    this.stopWatchdog();
    if (this._pendingNativeHideTimer) {
      clearTimeout(this._pendingNativeHideTimer);
      this._pendingNativeHideTimer = null;
    }
    for (const timer of this.hideTimers.values()) clearTimeout(timer);
    this.hideTimers.clear();
    for (const [dId, win] of this.windows.entries()) {
      if (win && !win.isDestroyed()) {
        this.windowController.nextTransitionGen(dId);
        this.windowController.commitVisibility(dId, win, false, 'hide');
      }
    }
    this.revealedDisplays.clear();
    this.hoveredDisplays.clear();
    this.hoverPreviewDisplays.clear();
    this.readyDisplays.clear();
    try { this.mediaController?.clearDwmPreviews?.(); } catch (_) { }
    this.unregisterAllAppBars();
    this.restoreDesktopWorkArea();
    this.restoreNativeTaskbar();
    this._lastAppliedWorkAreaKey = null;
  }

  destroy() {
    this.stopWatchdog();
    if (this._pendingNativeHideTimer) {
      clearTimeout(this._pendingNativeHideTimer);
      this._pendingNativeHideTimer = null;
    }
    if (this.windowsPollInterval) {
      clearInterval(this.windowsPollInterval);
      this.windowsPollInterval = null;
    }
    try { this.mediaController?.clearDwmPreviews?.(); } catch (_) { }
    if (this.mediaController && Array.isArray(this._mcListeners)) {
      for (const [ev, fn] of this._mcListeners) {
        try { this.mediaController.removeListener(ev, fn); } catch (_) { }
      }
      this._mcListeners = [];
      this._subsystemsBound = false;
    }
    for (const timer of this.hideTimers.values()) clearTimeout(timer);
    this.hideTimers.clear();
    this.unregisterAllAppBars();
    for (const win of this.windows.values()) {
      if (win && !win.isDestroyed()) {
        win.destroy();
      }
    }
    this.windows.clear();
    this.revealedDisplays.clear();
    this.hoveredDisplays.clear();
    this.openPopupDisplays.clear();
    this.hoverPreviewDisplays.clear();
    this.hoverPreviewBounds.clear();
    this.dockRects.clear();
    this.restoreForShutdown();
    this._lastAppliedWorkAreaKey = null;
  }

  getHwndString(win) {
    if (!win || win.isDestroyed()) return null;
    try {
      const handle = win.getNativeWindowHandle();
      if (process.arch === 'x64' || process.arch === 'arm64') {
        return handle.readBigInt64LE(0).toString();
      }
      return handle.readInt32LE(0).toString();
    } catch (_) {
      return null;
    }
  }

  unregisterAllAppBars() {
    if (!this.mediaController || typeof this.mediaController.unregisterAppBar !== 'function') return;
    for (const win of this.windows.values()) {
      const hwnd = this.getHwndString(win);
      if (hwnd) {
        this.mediaController.unregisterAppBar(hwnd);
      }
    }
  }

  startWatchdog() {
    if (this.watchdogInterval) return;
    // Ultra-lightweight 60s safety check only; primary native suppression is 0ms event-driven via SetWinEventHook + TaskbarCreated
    this.watchdogInterval = setInterval(() => {
      if (this.isScreenLocked) return;
      const tbCfg = this.settings?.customTaskbar || {};
      if (tbCfg.enabled && (tbCfg.nativeTaskbar || 'hide') === 'hide' && this.windows.size > 0) {
        if (this.mediaController && typeof this.mediaController.hideTaskbar === 'function') {
          this.mediaController.hideTaskbar(tbCfg.allDisplays !== false);
        }
      }
    }, 60000);
  }

  stopWatchdog() {
    if (this.watchdogInterval) {
      clearInterval(this.watchdogInterval);
      this.watchdogInterval = null;
    }
  }

  createWindows() {
    const tbCfg = this.settings.customTaskbar || {};
    const allDisplays = tbCfg.allDisplays !== false;
    const displays = allDisplays ? screen.getAllDisplays() : [screen.getPrimaryDisplay()];
    const barHeight = this.getBarHeight(tbCfg);
    const isTop = tbCfg.position === 'top';
    const autoHide = tbCfg.autoHide !== false;
    const htmlPath = path.join(__dirname, '../renderer/taskbar.html');

    const activeDisplayIds = new Set(displays.map(d => d.id));
    for (const [id, win] of this.windows.entries()) {
      if (!activeDisplayIds.has(id)) {
        if (win && !win.isDestroyed()) win.destroy();
        this.windows.delete(id);
        this.revealedDisplays.delete(id);
        this.hoveredDisplays.delete(id);
      }
    }

    for (const display of displays) {
      if (this.windows.has(display.id)) {
        const existing = this.windows.get(display.id);
        if (existing && !existing.isDestroyed()) {
          continue;
        }
      }

      const spawnBounds = this.windowController.computeStaticCanvasBounds(display, tbCfg) || {
        x: display.bounds.x,
        y: isTop ? display.bounds.y : (display.bounds.y + display.bounds.height - Math.min(660, Math.max(120, display.bounds.height - 20))),
        width: display.bounds.width,
        height: Math.min(660, Math.max(120, display.bounds.height - 20))
      };
      const { x, y: winY, width, height: spawnHeight } = spawnBounds;

      const win = new BrowserWindow({
        title: `MeNotch Taskbar - Display ${display.id}`,
        x,
        y: winY,
        width,
        height: spawnHeight,
        frame: false,
        transparent: true,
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
          backgroundThrottling: false
        }
      });

      try {
        this.windowController.commitZOrder(display.id, win, true, 'status', 'createWindows');
        win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
      } catch (_) { }

      win.loadFile(htmlPath);

      // Initial click-through: keep ignoreMouseState synchronized with BrowserWindow
      const dId = display.id;
      this.setWinIgnoreMouse(win, dId, true);
      const primaryDisplay = screen.getPrimaryDisplay();
      win.webContents.on('did-finish-load', () => {
        if (!win.isDestroyed()) {
          win.webContents.send('taskbar:display-info', {
            id: display.id,
            isPrimary: display.id === primaryDisplay.id,
            bounds: display.bounds
          });
          win.webContents.send('taskbar:settings-updated', this.settings.customTaskbar || {});
          if (this.cachedMedia) win.webContents.send('taskbar:media-updated', this.cachedMedia);
          if (this.cachedTimer) win.webContents.send('taskbar:timer-updated', this.cachedTimer);
          if (this.cachedVolume) win.webContents.send('taskbar:volume-updated', this.cachedVolume);
          if (this.cachedBackdropTone) win.webContents.send('taskbar:backdrop-tone-updated', this.cachedBackdropTone);
          if (autoHide) {
            win.webContents.send('taskbar:set-revealed', false);
          } else {
            win.webContents.send('taskbar:set-revealed', true);
            this.revealedDisplays.add(dId);
            this.setWinIgnoreMouse(win, dId, false);
          }
        }
      });

      win.on('blur', () => {
        if (win && !win.isDestroyed()) {
          try { win.setFocusable(false); } catch (_) { }
        }
      });

      win.on('closed', () => {
        const hwnd = this.getHwndString(win);
        if (hwnd && this.mediaController && typeof this.mediaController.unregisterAppBar === 'function') {
          this.mediaController.unregisterAppBar(hwnd);
        }
        this.windows.delete(dId);
        this.revealedDisplays.delete(dId);
        this.hoveredDisplays.delete(dId);
        this.loadedDisplays.delete(dId);
        this.readyDisplays.delete(dId);
        this.windowController.resetDisplay(dId);
      });

      this.windows.set(dId, win);
      console.log(`[TaskbarManager] Taskbar dock spawned for display ${dId} at:`, spawnBounds);
    }
  }

  setWinBoundsIfChanged(win, nextBounds, eventName = 'setWinBoundsIfChanged') {
    if (!win || win.isDestroyed() || !nextBounds) return;
    const displayId = this.getDisplayIdForWindow(win);
    const display = screen.getAllDisplays().find(d => d.id === displayId) || screen.getPrimaryDisplay();
    this.windowController.commitBounds(displayId, win, nextBounds, display, eventName, 'TaskbarManager');
  }

  updateBounds() {
    const tbCfg = this.settings.customTaskbar || {};
    for (const [displayId, win] of this.windows.entries()) {
      if (!win || win.isDestroyed()) continue;
      const display = screen.getAllDisplays().find(d => d.id === displayId);
      if (!display) continue;
      const nextBounds = this.windowController.computeStaticCanvasBounds(display, tbCfg);
      if (nextBounds) {
        this.windowController.commitBounds(displayId, win, nextBounds, display, 'updateBounds', 'TaskbarManager');
      }
    }
  }

  setWinIgnoreMouse(win, displayId, ignore) {
    if (!win || win.isDestroyed()) return;
    if (this.ignoreMouseState.get(displayId) === ignore) return;
    this.ignoreMouseState.set(displayId, ignore);
    try {
      // Pure pass-through without { forward: true } prevents OS WM_MOUSEMOVE forwarding floods
      win.setIgnoreMouseEvents(Boolean(ignore));
    } catch (_) { }
  }

  getDisplayIdForWindow(win) {
    for (const [displayId, w] of this.windows.entries()) {
      if (w === win) return displayId;
    }
    return null;
  }

  applyDisplayGlass(displayId) {
    if (!this.mediaController || typeof this.mediaController.setWindowGlass !== 'function') return;
    const win = this.windows.get(displayId);
    const hwnd = this.getHwndString(win);
    if (!hwnd) return;

    // Default Chromium DirectComposition glass: skip Win32 SetWindowRgn / SetWindowCompositionAttribute
    // unless MENOTCH_NATIVE_ACRYLIC=1 is explicitly opted in (prevents hybrid-GPU desktop flicker).
    if (process.env.MENOTCH_NATIVE_ACRYLIC !== '1') {
      const prevSig = this.lastGlassSigByDisplay.get(displayId);
      if (prevSig && prevSig !== 'off') {
        this.lastGlassSigByDisplay.set(displayId, 'off');
        this.mediaController.setWindowGlass(hwnd, false);
      } else {
        this.lastGlassSigByDisplay.set(displayId, 'off');
      }
      return;
    }

    const tbCfg = this.settings.customTaskbar || {};
    const lgCfg = tbCfg.liquidGlass || {};
    const osTransOk = this.mediaController?.osTransparency !== false;
    const glassOn = Boolean(tbCfg.enabled && tbCfg.theme === 'liquid-glass' && lgCfg.enabled !== false && osTransOk);
    const popupOpen = this.openPopupDisplays.has(displayId) || this.hoverPreviewDisplays.has(displayId);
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
    const display = screen.getAllDisplays().find(d => d.id === displayId);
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

  expandCanvas(win, requestedHeight = 520, options = {}) {
    if (!win || win.isDestroyed()) return;
    const asTooltip = Boolean(options?.asTooltip);
    let targetDisplay = null;
    for (const [displayId, w] of this.windows.entries()) {
      if (w === win) {
        if (!asTooltip) {
          this.openPopupDisplays.add(displayId);
        }
        this.setWinIgnoreMouse(w, displayId, false);
        targetDisplay = screen.getAllDisplays().find(d => d.id === displayId);
        break;
      }
    }
    if (!targetDisplay) targetDisplay = screen.getPrimaryDisplay();
    const canvasHeight = this.windowController.getCanvasHeightForDisplay(targetDisplay);
    try {
      if (win.webContents && !win.webContents.isDestroyed()) {
        win.webContents.send('taskbar:canvas-resized', { height: canvasHeight });
      }
    } catch (_) { }
  }

  collapseCanvas(win) {
    if (!win || win.isDestroyed()) return;
    for (const [displayId, w] of this.windows.entries()) {
      if (w === win) {
        this.openPopupDisplays.delete(displayId);
        break;
      }
    }
    try {
      if (win.webContents && !win.webContents.isDestroyed()) {
        win.webContents.send('taskbar:request-geometry');
      }
    } catch (_) { }
  }

  isCursorInsideDockOrPopup(display, win, cursor) {
    if (!win || win.isDestroyed()) return false;
    if (this.openPopupDisplays.has(display.id)) return true;
    try {
      const b = win.getBounds();
      const lx = cursor.x - b.x;
      const ly = cursor.y - b.y;
      if (lx < -8 || lx > b.width + 8 || ly < -8 || ly > b.height + 8) return false;
      if (this.hoverPreviewDisplays.has(display.id)) {
        const hp = this.hoverPreviewBounds.get(display.id);
        if (hp && hp.width > 10 && hp.height > 10) {
          if (lx >= (hp.left - 14) && lx <= (hp.right + 14) &&
            ly >= (hp.top - 12) && ly <= (hp.bottom + 24)) {
            return true;
          }
        }
      }
      const rects = this.dockRects.get(display.id);
      if (Array.isArray(rects) && rects.length > 0) {
        const validRects = rects.filter(r => r && r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < b.height);
        if (validRects.length > 0) {
          const pad = 8;
          return validRects.some(r =>
            lx >= (r.left - pad) && lx <= (r.right + pad) &&
            ly >= (r.top - pad) && ly <= (r.bottom + pad)
          );
        }
      }
      // Fallback before first geometry report: center/full band
      const isFull = (this.settings.customTaskbar?.style === 'full' || this.settings.customTaskbar?.style === 'edge-to-edge' || this.settings.customTaskbar?.theme === 'win11-bar');
      if (isFull) return true;
      const centerMargin = Math.max(0, (b.width - 780) / 2);
      return lx >= centerMargin && lx <= (b.width - centerMargin);
    } catch (_) {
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

    const barHeight = this.getBarHeight(tbCfg);
    const isTop = tbCfg.position === 'top';
    const distFromEdge = isTop
      ? (cursor.y - display.bounds.y)
      : ((display.bounds.y + display.bounds.height) - cursor.y);

    const isFs = Boolean(this.lastFullscreenByDisplay.get(display.id));
    const isD3DFs = Boolean(this.lastFullscreenIsD3DByDisplay.get(display.id));
    if (isFs) {
      if (!isD3DFs && tbCfg.fullscreenEdgeReveal !== false) {
        const triggerSensitivity = Math.max(4, Number(tbCfg.revealSensitivity || 4));
        const hideDelay = tbCfg.hideDelay !== undefined ? Number(tbCfg.hideDelay) : 350;
        if (distFromEdge <= triggerSensitivity) {
          this.revealTaskbar(display.id);
        } else if (distFromEdge > (barHeight + 20) && !this.openPopupDisplays.has(display.id) && !this.hoverPreviewDisplays.has(display.id)) {
          if (this.revealedDisplays.has(display.id)) {
            this.concealTaskbar(display.id, hideDelay);
          }
        }
      }
    } else if (tbCfg.autoHide !== false) {
      const triggerSensitivity = Math.max(8, tbCfg.revealSensitivity ? Number(tbCfg.revealSensitivity) : 8);
      const hideDelay = tbCfg.hideDelay !== undefined ? Number(tbCfg.hideDelay) : 400;

      if (distFromEdge <= triggerSensitivity) {
        this.revealTaskbar(display.id);
      } else if (distFromEdge > (barHeight + 20) && !this.openPopupDisplays.has(display.id) && !this.hoverPreviewDisplays.has(display.id)) {
        if (this.revealedDisplays.has(display.id)) {
          this.concealTaskbar(display.id, hideDelay);
        }
      }
    }

    // Authoritative main-process geometric hit-testing with symmetric entry/exit hysteresis:
    // prevents rapid WS_EX_TRANSPARENT / WM_SETCURSOR cursor flicker on fast dock/popup edge grazes.
    if (!this._exitIgnoreTimers) this._exitIgnoreTimers = new Map();
    if (!this._enterIgnoreTimers) this._enterIgnoreTimers = new Map();
    const dx = Number.isFinite(this._lastCursorX) ? (cursor.x - this._lastCursorX) : 0;
    const dy = Number.isFinite(this._lastCursorY) ? (cursor.y - this._lastCursorY) : 0;
    const cursorDeltaSq = dx * dx + dy * dy;
    this._lastCursorX = cursor.x;
    this._lastCursorY = cursor.y;

    const setIgnoreWithHysteresis = (win, dId, wantIgnore) => {
      if (!wantIgnore) {
        const exitT = this._exitIgnoreTimers.get(dId);
        if (exitT) {
          clearTimeout(exitT);
          this._exitIgnoreTimers.delete(dId);
        }
        if (this.ignoreMouseState.get(dId) === false) return;
        const isFastSweep = (this.ignoreMouseState.get(dId) === true) && cursorDeltaSq > 576;
        if (isFastSweep) {
          if (!this._enterIgnoreTimers.has(dId)) {
            const enterT = setTimeout(() => {
              this._enterIgnoreTimers.delete(dId);
              if (win && !win.isDestroyed()) {
                this.setWinIgnoreMouse(win, dId, false);
              }
            }, 30);
            this._enterIgnoreTimers.set(dId, enterT);
          }
          return;
        }
        const enterT = this._enterIgnoreTimers.get(dId);
        if (enterT) {
          clearTimeout(enterT);
          this._enterIgnoreTimers.delete(dId);
        }
        this.setWinIgnoreMouse(win, dId, false);
        return;
      }
      const enterT = this._enterIgnoreTimers.get(dId);
      if (enterT) {
        clearTimeout(enterT);
        this._enterIgnoreTimers.delete(dId);
      }
      if (this.ignoreMouseState.get(dId) === true) return;
      if (this._exitIgnoreTimers.has(dId)) return;
      const t = setTimeout(() => {
        this._exitIgnoreTimers.delete(dId);
        if (win && !win.isDestroyed()) {
          this.setWinIgnoreMouse(win, dId, true);
        }
      }, 130);
      this._exitIgnoreTimers.set(dId, t);
    };

    for (const [dId, win] of this.windows.entries()) {
      if (!win || win.isDestroyed()) continue;
      if (tbCfg.autoHide !== false && !this.revealedDisplays.has(dId) && !this.openPopupDisplays.has(dId) && !this.hoverPreviewDisplays.has(dId)) {
        setIgnoreWithHysteresis(win, dId, true);
        continue;
      }
      if (dId === display.id) {
        const overInteractive = this.isCursorInsideDockOrPopup(display, win, cursor);
        setIgnoreWithHysteresis(win, dId, !overInteractive);
      } else if (!this.openPopupDisplays.has(dId) && !this.hoverPreviewDisplays.has(dId)) {
        setIgnoreWithHysteresis(win, dId, true);
      }
    }
  }

  revealTaskbar(displayId) {
    const isFs = Boolean(this.lastFullscreenByDisplay.get(displayId));
    const isD3D = Boolean(this.lastFullscreenIsD3DByDisplay.get(displayId));
    if (isFs && (isD3D || this.settings?.customTaskbar?.fullscreenEdgeReveal === false)) return;
    const timer = this.hideTimers.get(displayId);
    if (timer) {
      clearTimeout(timer);
      this.hideTimers.delete(displayId);
    }
    const gen = this.windowController.nextTransitionGen(displayId);
    this.displayStates.set(displayId, 'VISIBLE');
    if (this.revealedDisplays.has(displayId)) return;
    this.revealedDisplays.add(displayId);

    const win = this.windows.get(displayId);
    if (win && !win.isDestroyed() && win.webContents && !win.webContents.isDestroyed()) {
      this.windowController.commitVisibility(displayId, win, true, 'revealTaskbar');
      this.windowController.commitZOrder(displayId, win, true, 'status', 'revealTaskbar');
      win.webContents.send('taskbar:set-revealed', true);
      this.setWinIgnoreMouse(win, displayId, false);
      setTimeout(() => {
        if (this.windowController.isTransitionCurrent(displayId, gen)) {
          this.applyDisplayGlass(displayId);
        }
      }, 180);
    }
  }

  concealTaskbar(displayId, delay = 400) {
    if (this.hoveredDisplays.has(displayId) || this.openPopupDisplays.has(displayId) || this.hoverPreviewDisplays.has(displayId)) return;

    if (delay > 0) {
      if (this.hideTimers.has(displayId)) return;
      this.displayStates.set(displayId, 'HIDING');
      const t = setTimeout(() => {
        this.hideTimers.delete(displayId);
        this.doConceal(displayId);
      }, delay);
      this.hideTimers.set(displayId, t);
    } else {
      this.doConceal(displayId);
    }
  }

  doConceal(displayId) {
    if (this.hoveredDisplays.has(displayId) || this.openPopupDisplays.has(displayId) || this.hoverPreviewDisplays.has(displayId)) {
      this.displayStates.set(displayId, 'VISIBLE');
      return;
    }
    const gen = this.windowController.nextTransitionGen(displayId);
    this.revealedDisplays.delete(displayId);
    this.displayStates.set(displayId, this.lastFullscreenByDisplay.get(displayId) ? 'FULLSCREEN' : 'HIDDEN');
    try { this.mediaController?.clearDwmPreviews?.(); } catch (_) { }

    const win = this.windows.get(displayId);
    if (win && !win.isDestroyed() && win.webContents && !win.webContents.isDestroyed()) {
      win.webContents.send('taskbar:set-revealed', false);
      this.setWinIgnoreMouse(win, displayId, true);
      setTimeout(() => {
        if (!this.windowController.isTransitionCurrent(displayId, gen)) return;
        if (!this.revealedDisplays.has(displayId)) {
          if (this.lastFullscreenByDisplay.get(displayId) && win && !win.isDestroyed()) {
            this.windowController.commitZOrder(displayId, win, false, 'normal', 'doConceal:fullscreen');
            this.windowController.commitVisibility(displayId, win, false, 'doConceal:fullscreen');
          }
          this.applyDisplayGlass(displayId);
        }
      }, 220);
    }
  }

  setHoverState(displayId, hovered) {
    if (hovered) {
      this.hoveredDisplays.add(displayId);
      const timer = this.hideTimers.get(displayId);
      if (timer) {
        clearTimeout(timer);
        this.hideTimers.delete(displayId);
      }
      this.revealTaskbar(displayId);
    } else {
      this.hoveredDisplays.delete(displayId);
      const tbCfg = this.settings.customTaskbar || {};
      const hideDelay = tbCfg.hideDelay !== undefined ? Number(tbCfg.hideDelay) : 400;
      if (tbCfg.autoHide !== false) {
        this.concealTaskbar(displayId, hideDelay);
      }
    }
  }

  // Per-Monitor Desktop Work Area Management (Per-Monitor V2 DPI physical SPI_SETWORKAREA)
  applyWorkAreaMode() {
    const tbCfg = this.settings.customTaskbar || {};
    if (!tbCfg.enabled) {
      this.unregisterAllAppBars();
      this.restoreDesktopWorkArea();
      this._lastAppliedWorkAreaKey = null;
      return;
    }

    const displays = screen.getAllDisplays();
    const primary = screen.getPrimaryDisplay();
    const allDisplaysEnabled = tbCfg.allDisplays !== false;
    const activeDisplays = allDisplaysEnabled ? displays : [primary];
    const nativeMode = tbCfg.nativeTaskbar || 'hide';
    const barHeight = this.getBarHeight(tbCfg);
    const autoHide = tbCfg.autoHide !== false;
    const isTop = tbCfg.position === 'top';
    const rawWorkAreaMode = tbCfg.workAreaMode || 'reserved';

    // When native bottom taskbar is kept active, Windows manages its native work area unless custom bar is docked at top
    const mode = nativeMode === 'keep'
      ? ((!autoHide && isTop && rawWorkAreaMode === 'reserved') ? 'keep-top-reserved' : 'overlay')
      : (autoHide ? 'full-screen' : rawWorkAreaMode);

    const displaySig = displays
      .map(d => `${d.id}:${d.bounds.x},${d.bounds.y},${d.bounds.width},${d.bounds.height}@${d.scaleFactor || 1}`)
      .join(';');
    const targetKey = `${mode}|${nativeMode}|${allDisplaysEnabled}|${autoHide}|${tbCfg.style || 'dock'}|${barHeight}|${isTop}|${displaySig}`;
    if (this._lastAppliedWorkAreaKey === targetKey) {
      return;
    }
    this._lastAppliedWorkAreaKey = targetKey;

    this.unregisterAllAppBars();

    if (mode === 'overlay') {
      this.restoreDesktopWorkArea();
      return;
    }

    const toPhysRect = (win, dipRect) => {
      try {
        if (typeof screen.dipToScreenRect === 'function') {
          return screen.dipToScreenRect(win && !win.isDestroyed() ? win : null, {
            x: Math.round(dipRect.x),
            y: Math.round(dipRect.y),
            width: Math.round(dipRect.width),
            height: Math.round(dipRect.height)
          });
        }
      } catch (_) { }
      const d = screen.getDisplayNearestPoint({ x: Math.round(dipRect.x), y: Math.round(dipRect.y) });
      const sf = d?.scaleFactor || 1;
      return {
        x: Math.round(dipRect.x * sf),
        y: Math.round(dipRect.y * sf),
        width: Math.round(dipRect.width * sf),
        height: Math.round(dipRect.height * sf)
      };
    };

    const flatRects = [];
    for (const display of activeDisplays) {
      const win = this.windows.get(display.id) || null;
      const { x, y, width, height } = display.bounds;

      let dipTarget;
      if (mode === 'reserved') {
        dipTarget = {
          x,
          y: isTop ? (y + barHeight) : y,
          width,
          height: Math.max(120, height - barHeight)
        };
      } else if (mode === 'keep-top-reserved') {
        const wa = display.workArea || display.bounds;
        const topEdge = y + barHeight;
        dipTarget = {
          x: wa.x,
          y: Math.max(wa.y, topEdge),
          width: wa.width,
          height: Math.max(120, (wa.y + wa.height) - Math.max(wa.y, topEdge))
        };
      } else {
        dipTarget = { x, y, width, height };
      }

      const phys = toPhysRect(win, dipTarget);
      flatRects.push(phys.x, phys.y, phys.x + phys.width, phys.y + phys.height);
    }

    if (flatRects.length >= 4) {
      if (typeof this.mediaController?.setDesktopWorkAreas === 'function') {
        this.mediaController.setDesktopWorkAreas(flatRects);
      } else {
        this.setDesktopWorkArea(flatRects[0], flatRects[1], flatRects[2], flatRects[3]);
      }
    }
  }

  setDesktopWorkArea(left, top, right, bottom) {
    if (this.mediaController && typeof this.mediaController.setDesktopWorkArea === 'function') {
      this.mediaController.setDesktopWorkArea(left, top, right, bottom);
    }
  }

  restoreDesktopWorkArea() {
    if (this.mediaController && typeof this.mediaController.restoreDesktopWorkArea === 'function') {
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
      this.restoreNativeTaskbar();
      return;
    }
    if (mode === 'auto-hide') {
      this.stopWatchdog();
      this.isNativeHidden = false;
      this.isNativeAutoHidden = true;
      this.writeRecoveryState(true, Boolean(this.workAreaBaseline?.wasAutoHide));
      this.setNativeTaskbarAutoHide(true);
      return;
    }
    this.isNativeAutoHidden = false;
    this.setNativeTaskbarVisible(false, includeSecondary);
    this.startWatchdog();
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
    this.isNativeHidden = !show;
    this.writeRecoveryState(!show, Boolean(this.workAreaBaseline?.wasAutoHide));
    if (this.mediaController && typeof this.mediaController.hideTaskbar === 'function') {
      if (show) {
        this.mediaController.showTaskbar();
      } else {
        this.mediaController.hideTaskbar(includeSecondary);
      }
      return;
    }
  }

  setNativeTaskbarAutoHide(enable) {
    this.isNativeAutoHidden = Boolean(enable);
    if (this.mediaController && typeof this.mediaController.setNativeTaskbarAutoHide === 'function') {
      this.mediaController.setNativeTaskbarAutoHide(enable);
    }
  }

  restoreNativeTaskbar() {
    this.stopWatchdog();
    const hadChanges = this.isNativeHidden || this.isNativeAutoHidden;
    this.isNativeHidden = false;
    this.isNativeAutoHidden = false;
    if (this.mediaController && this.mediaController.child && this.mediaController.child.stdin && !this.mediaController.child.stdin.destroyed) {
      this.mediaController.showTaskbar();
      if (hadChanges) {
        this.mediaController.setNativeTaskbarAutoHide(false);
      }
    }
    this.writeRecoveryState(false, false, null);
  }

  restoreForShutdown() {
    if (this._suppressingShutdownRestore) return;
    this._suppressingShutdownRestore = true;
    try {
      this.stopWatchdog();
      try { this.mediaController?.clearDwmPreviews?.(); } catch (_) { }
      const mcLive = Boolean(this.mediaController?.child && this.mediaController.child.stdin && !this.mediaController.child.stdin.destroyed);
      if (mcLive) {
        // Queue async restore via live PS child; do NOT prematurely clear recovery file before PS processes it
        // (PS `quit` + StartSentinel restores & clears native-taskbar-recovery.json deterministically)
        try { this.mediaController.restoreDesktopWorkArea(); } catch (_) { }
        try { this.mediaController.showTaskbar(); } catch (_) { }
        this.isNativeHidden = false;
        this.isNativeAutoHidden = false;
      } else if (this.isNativeHidden || this.isNativeAutoHidden) {
        // PS child already gone: synchronous Win32 emergency restore
        this.writeRecoveryState(false, false, null);
      }
    } catch (_) { }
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
      console.error('[TaskbarManager] Uncaught exception, restoring native taskbar:', err);
      safetyRestore();
    });
  }

  triggerStartMenu() {
    this.mediaController?.triggerStartMenu?.();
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

      bindMc('running-windows-updated', async (windows) => {
        const list = windows || [];
        for (const w of list) {
          const k = String(w.hwnd || '');
          if (!k) continue;
          if (!w.isMin && w.screen && !String(w.screen).startsWith('-32000')) {
            this.windowLastScreenMap.set(k, w.screen);
          } else if (w.isMin && this.windowLastScreenMap.has(k)) {
            w.lastScreen = this.windowLastScreenMap.get(k);
          }
        }
        await this.enrichWindowsWithIcons(list);
        this.cachedWindows = list;
        const winSig = list.map(w => `${w.hwnd}:${w.isMin ? 1 : 0}:${w.isMax ? 1 : 0}:${w.isActive ? 1 : 0}:${w.isHung ? 1 : 0}:${w.onCurrentDesktop === false ? 0 : 1}:${w.aumid || ''}:${w.title || ''}`).join('|');
        if (winSig !== this._lastWindowsSig) {
          this._lastWindowsSig = winSig;
          this.broadcast('taskbar:windows-updated', this.cachedWindows);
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
        const list = trayApps || [];
        await this.enrichTrayApps(list);
        this.cachedTrayApps = list;
        const traySig = list.map(t => `${t.pid || ''}:${t.tooltip || t.title || ''}:${t.resolvedPath || t.path || ''}`).join('|');
        if (traySig !== this._lastTraySig) {
          this._lastTraySig = traySig;
          this.broadcast('taskbar:tray-apps-updated', this.cachedTrayApps);
        }
      });

      bindMc('front-window', (front) => {
        this.broadcast('taskbar:front-window-updated', front);
        const hwndStr = front && front.hwnd ? String(front.hwnd) : '';
        const alreadyKnown = hwndStr && Array.isArray(this.cachedWindows) && this.cachedWindows.some(w => String(w.hwnd) === hwndStr);
        if (!alreadyKnown && typeof this.mediaController.getRunningWindows === 'function') {
          this.mediaController.getRunningWindows();
        }
      });

      bindMc('backdrop-tone-changed', (bt) => {
        this.cachedBackdropTone = bt;
        this.broadcast('taskbar:backdrop-tone-updated', bt);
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
        if (!tbCfg.enabled) return;
        const incSec = tbCfg.allDisplays !== false;
        const nativeMode = tbCfg.nativeTaskbar || 'hide';
        try { this.mediaController.requestWorkAreaBaseline(); } catch (_) { }
        this.applyNativeTaskbarMode(nativeMode, incSec);
        this._lastAppliedWorkAreaKey = null;
        this.applyWorkAreaMode();
      });

      bindMc('shell-taskbar-recreated', () => {
        const tbCfg = this.settings?.customTaskbar || {};
        if (!tbCfg.enabled) return;
        const incSec = tbCfg.allDisplays !== false;
        const nativeMode = tbCfg.nativeTaskbar || 'hide';
        const reassert = () => {
          if (nativeMode !== 'keep') {
            this.applyNativeTaskbarMode(nativeMode, incSec);
          }
          this._lastAppliedWorkAreaKey = null;
          this.applyWorkAreaMode();
          for (const [dId, w] of this.windows.entries()) {
            if (w && !w.isDestroyed() && !this.lastFullscreenByDisplay.get(dId)) {
              this.windowController.commitZOrder(dId, w, true, 'status', 'shell-taskbar-recreated');
            }
          }
          if (typeof this.mediaController?.getSystemTrayApps === 'function') {
            this.mediaController.getSystemTrayApps();
          }
        };
        reassert();
        setTimeout(reassert, 450);
        setTimeout(reassert, 1200);
      });

      bindMc('notifications-list', (list) => {
        this.broadcast('taskbar:notifications-updated', list || []);
      });
      bindMc('notification', () => {
        this.broadcast('taskbar:notifications-updated', this.mediaController.activeNotifications || []);
      });
      bindMc('notifications-cleared', () => {
        this.broadcast('taskbar:notifications-updated', []);
      });
      bindMc('notification-removed', () => {
        this.broadcast('taskbar:notifications-updated', this.mediaController.activeNotifications || []);
      });

      // Event-driven SetWinEventHook handles real-time opens/closes/focus; 10s safety reconcile only
      if (!this.windowsPollInterval) {
        this.windowsPollInterval = setInterval(() => {
          if (this.isScreenLocked) return;
          if (typeof this.mediaController.getRunningWindows === 'function') {
            this.mediaController.getRunningWindows();
          }
          if (this.openPopupDisplays.size > 0 && typeof this.mediaController.getSystemTrayApps === 'function') {
            this.mediaController.getSystemTrayApps();
          }
        }, 10000);
      }

      // Initial baseline + queries
      setTimeout(() => {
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

  handleFullscreenChanged({ fullscreen, isD3DGame, screen: fullScreenCoords }) {
    for (const [displayId, win] of this.windows.entries()) {
      if (!win || win.isDestroyed()) continue;
      const display = screen.getAllDisplays().find(d => d.id === displayId);
      if (!display) continue;

      let isAffectedDisplay = true;
      if (fullScreenCoords && typeof fullScreenCoords === 'string' && fullScreenCoords.includes(',')) {
        const [fl, ft, fw, fh] = fullScreenCoords.split(',').map(Number);
        let physBounds = display.bounds;
        try {
          if (typeof screen.dipToScreenRect === 'function') {
            physBounds = screen.dipToScreenRect(win, display.bounds);
          }
        } catch (_) { }
        const cx = fl + (fw / 2);
        const cy = ft + (fh / 2);
        isAffectedDisplay = (
          (Math.abs(physBounds.x - fl) < 60 && Math.abs(physBounds.y - ft) < 60) ||
          (cx >= physBounds.x && cx <= (physBounds.x + physBounds.width) && cy >= physBounds.y && cy <= (physBounds.y + physBounds.height))
        );
      }

      const hideForFullscreen = Boolean(fullscreen && isAffectedDisplay);
      this.lastFullscreenIsD3DByDisplay.set(displayId, Boolean(hideForFullscreen && isD3DGame));
      if (this.lastFullscreenByDisplay.get(displayId) === hideForFullscreen) continue;
      this.lastFullscreenByDisplay.set(displayId, hideForFullscreen);

      if (hideForFullscreen) {
        this.hoveredDisplays.delete(displayId);
        this.hoverPreviewDisplays.delete(displayId);
        this.openPopupDisplays.delete(displayId);
        this.doConceal(displayId);
        this.windowController.nextTransitionGen(displayId);
        this.windowController.commitZOrder(displayId, win, false, 'normal', 'fullscreen:enter');
        this.setWinIgnoreMouse(win, displayId, true);
        this.windowController.commitVisibility(displayId, win, false, 'fullscreen:enter');
      } else {
        const tbCfg = this.settings.customTaskbar || {};
        if (tbCfg.enabled) {
          this.windowController.commitVisibility(displayId, win, true, 'fullscreen:exit');
          this.windowController.commitZOrder(displayId, win, true, 'status', 'fullscreen:exit');
        }
        if (tbCfg.enabled && tbCfg.autoHide === false) {
          this.revealTaskbar(displayId);
        } else {
          this.applyDisplayGlass(displayId);
        }
      }
    }
  }

  registerIpc() {
    ipcMain.handle('taskbar:get-native-diag', async () => {
      return this.windowController.getDiagSnapshot();
    });
    ipcMain.handle('taskbar:set-native-diag', async (_e, enabled) => {
      this.windowController.setDiagEnabled(Boolean(enabled));
      return this.windowController.getDiagSnapshot();
    });
    ipcMain.handle('taskbar:clear-native-diag', async () => {
      this.windowController.clearDiag();
      return true;
    });
    ipcMain.handle('taskbar:get-settings', async () => {
      const tbCfg = this.settings.customTaskbar || {};
      if (tbCfg.pinnedApps && Array.isArray(tbCfg.pinnedApps)) {
        await this.enrichPinnedApps(tbCfg.pinnedApps);
      }
      return tbCfg;
    });
    const handleSaveSettingsPatch = async (_event, patch) => {
      if (!patch || typeof patch !== 'object') return false;
      const effectivePatch = (patch.customTaskbar && typeof patch.customTaskbar === 'object') ? patch.customTaskbar : patch;
      if (!this.settings.customTaskbar) this.settings.customTaskbar = {};
      Object.assign(this.settings.customTaskbar, effectivePatch);
      await this.updateSettings(this.settings);
      if (typeof global.notifySettingsUpdated === 'function') global.notifySettingsUpdated(this.settings);
      if (typeof global.persistSettingsAsync === 'function') global.persistSettingsAsync();
      return true;
    };
    ipcMain.handle('taskbar:saveSettings', handleSaveSettingsPatch);
    ipcMain.handle('taskbar:save-settings', handleSaveSettingsPatch);
    ipcMain.handle('taskbar:get-windows', () => this.cachedWindows || []);
    ipcMain.handle('taskbar:focus-window', (_event, hwnd) => {
      if (this.mediaController && typeof this.mediaController.focusWindow === 'function') {
        this.mediaController.focusWindow(hwnd);
        return true;
      }
      return false;
    });
    ipcMain.handle('taskbar:minimize-window', (_event, hwnd) => {
      if (this.mediaController && typeof this.mediaController.minimizeWindow === 'function') {
        this.mediaController.minimizeWindow(hwnd);
        return true;
      }
      return false;
    });
    ipcMain.handle('taskbar:maximize-window', (_event, hwnd) => {
      if (this.mediaController && typeof this.mediaController.maximizeWindow === 'function') {
        this.mediaController.maximizeWindow(hwnd);
        return true;
      }
      return false;
    });
    ipcMain.handle('taskbar:restore-window', (_event, hwnd) => {
      if (this.mediaController && typeof this.mediaController.restoreWindow === 'function') {
        this.mediaController.restoreWindow(hwnd);
        return true;
      }
      return false;
    });
    ipcMain.handle('taskbar:set-radio', async (_event, kind, on) => {
      if (this.mediaController && typeof this.mediaController.setRadio === 'function') {
        const res = await this.mediaController.setRadio(kind, on);
        const net = typeof this.mediaController.getNetState === 'function'
          ? await this.mediaController.getNetState()
          : null;
        return { ...(res || {}), net };
      }
      return { ok: false };
    });
    ipcMain.handle('taskbar:get-net-state', async () => {
      if (this.mediaController && typeof this.mediaController.getNetState === 'function') {
        return await this.mediaController.getNetState();
      }
      return { none: true };
    });
    ipcMain.handle('taskbar:scan-wifi', async () => {
      if (this.mediaController && typeof this.mediaController.scanWifiNetworks === 'function') {
        return await this.mediaController.scanWifiNetworks();
      }
      return { on: false, networks: [] };
    });
    ipcMain.handle('taskbar:connect-wifi', async (_event, payload) => {
      if (this.mediaController && typeof this.mediaController.connectWifi === 'function') {
        const res = await this.mediaController.connectWifi(payload);
        if (res?.enterprise) {
          try {
            const netProc = spawn('explorer.exe', ['ms-availablenetworks:'], { detached: true, stdio: 'ignore', shell: false });
            netProc.unref();
          } catch (_) {
            shell.openExternal('ms-settings:network-wifi').catch(() => { });
          }
        }
        return res;
      }
      return { ok: false };
    });
    ipcMain.handle('taskbar:open-windows-wifi-panel', () => {
      try {
        const netProc = spawn('explorer.exe', ['ms-availablenetworks:'], { detached: true, stdio: 'ignore', shell: false });
        netProc.unref();
        return true;
      } catch (_) {
        shell.openExternal('ms-settings:network-wifi').catch(() => { });
        return false;
      }
    });
    ipcMain.handle('taskbar:disconnect-wifi', async () => {
      if (this.mediaController && typeof this.mediaController.disconnectWifi === 'function') {
        return await this.mediaController.disconnectWifi();
      }
      return { ok: false };
    });
    ipcMain.handle('taskbar:forget-wifi', async (_event, ssid) => {
      if (this.mediaController && typeof this.mediaController.forgetWifi === 'function') {
        return await this.mediaController.forgetWifi(ssid);
      }
      return { ok: false };
    });
    ipcMain.handle('taskbar:get-bt-devices', async () => {
      if (this.mediaController && typeof this.mediaController.getBluetoothDevices === 'function') {
        return await this.mediaController.getBluetoothDevices();
      }
      return { on: false, devices: [] };
    });
    ipcMain.handle('taskbar:toggle-bt-device', async (_event, devId, connect) => {
      if (this.mediaController && typeof this.mediaController.toggleBluetoothDevice === 'function') {
        const res = await this.mediaController.toggleBluetoothDevice(devId, connect);
        if (res?.fallbackSettings) {
          shell.openExternal('ms-settings:bluetooth').catch(() => { });
        }
        return res;
      }
      return { ok: false, fallbackSettings: true };
    });
    ipcMain.handle('taskbar:set-brightness', (_event, val) => {
      if (this.mediaController && typeof this.mediaController.setBrightness === 'function') {
        this.mediaController.setBrightness(val);
        return true;
      }
      return false;
    });
    ipcMain.handle('taskbar:get-brightness', async () => {
      if (this.mediaController && typeof this.mediaController.getBrightness === 'function') {
        return await this.mediaController.getBrightness();
      }
      return 100;
    });
    ipcMain.handle('taskbar:set-volume', (_event, val) => {
      if (this.mediaController && typeof this.mediaController.setVolume === 'function') {
        this.mediaController.setVolume(val);
        return true;
      }
      return false;
    });
    ipcMain.handle('taskbar:close-window', (_event, hwnd) => {
      if (this.mediaController && typeof this.mediaController.closeWindow === 'function') {
        this.mediaController.closeWindow(hwnd);
        return true;
      }
      return false;
    });
    ipcMain.handle('taskbar:pin-app', async (_event, appData) => {
      if (!appData) return false;
      if (!this.settings.customTaskbar) this.settings.customTaskbar = {};
      if (!Array.isArray(this.settings.customTaskbar.pinnedApps)) {
        this.settings.customTaskbar.pinnedApps = [];
      }
      const list = this.settings.customTaskbar.pinnedApps;
      const exists = list.some(a => (appData.id && a.id === appData.id) || (appData.action && a.action === appData.action));
      if (!exists) {
        const newItem = {
          id: appData.id || `app-${Date.now()}`,
          title: appData.title || 'App',
          icon: appData.icon || 'generic',
          iconData: appData.iconData || null,
          action: appData.action || ''
        };
        await this.enrichPinnedApps([newItem]);
        list.push(newItem);
        await this.updateSettings(this.settings);
        if (typeof global.notifySettingsUpdated === 'function') global.notifySettingsUpdated(this.settings);
        if (typeof global.persistSettingsAsync === 'function') global.persistSettingsAsync();
        return true;
      }
      return false;
    });
    ipcMain.handle('taskbar:unpin-app', async (_event, identifier) => {
      if (!identifier) return false;
      if (!this.settings.customTaskbar || !Array.isArray(this.settings.customTaskbar.pinnedApps)) return false;
      const list = this.settings.customTaskbar.pinnedApps;
      const idx = list.findIndex(a => a.id === identifier || a.action === identifier);
      if (idx !== -1) {
        list.splice(idx, 1);
        await this.updateSettings(this.settings);
        if (typeof global.notifySettingsUpdated === 'function') global.notifySettingsUpdated(this.settings);
        if (typeof global.persistSettingsAsync === 'function') global.persistSettingsAsync();
        return true;
      }
      return false;
    });
    ipcMain.handle('taskbar:save-pinned-apps', async (_event, newPinnedList) => {
      if (!Array.isArray(newPinnedList)) return false;
      if (!this.settings.customTaskbar) this.settings.customTaskbar = {};
      this.settings.customTaskbar.pinnedApps = newPinnedList;
      await this.updateSettings(this.settings);
      if (typeof global.notifySettingsUpdated === 'function') global.notifySettingsUpdated(this.settings);
      if (typeof global.persistSettingsAsync === 'function') global.persistSettingsAsync();
      return true;
    });
    ipcMain.handle('taskbar:trigger-power-menu', () => {
      if (this.mediaController && typeof this.mediaController.triggerPowerMenu === 'function') {
        this.mediaController.triggerPowerMenu();
      }
      return true;
    });
    ipcMain.on('taskbar:renderer-ready', (event) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      const dId = this.getDisplayIdForWindow(win);
      if (dId !== null) {
        this.readyDisplays.add(dId);
        this.loadedDisplays.add(dId);
      }
      if (this._pendingNativeHideTimer) {
        clearTimeout(this._pendingNativeHideTimer);
        this._pendingNativeHideTimer = null;
      }
      const tbCfg = this.settings?.customTaskbar || {};
      if (tbCfg.enabled) {
        this.applyNativeTaskbarMode(tbCfg.nativeTaskbar || 'hide', tbCfg.allDisplays !== false);
        this._lastAppliedWorkAreaKey = null;
        this.applyWorkAreaMode();
      }
    });
    ipcMain.handle('taskbar:sync-dwm-previews', async (event, slots) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      if (!win || win.isDestroyed() || !this.mediaController?.syncDwmPreviews) return [];
      if (!Array.isArray(slots) || slots.length === 0) {
        this.mediaController.clearDwmPreviews();
        return [];
      }
      const winBounds = win.getBounds();
      const physSlots = slots.slice(0, 4).map(s => {
        const dipRect = {
          x: Math.round(winBounds.x + (Number(s.x) || 0)),
          y: Math.round(winBounds.y + (Number(s.y) || 0)),
          width: Math.max(4, Math.round(Number(s.w) || 0)),
          height: Math.max(4, Math.round(Number(s.h) || 0))
        };
        let pr = dipRect;
        let sf = 1;
        try {
          const disp = screen.getDisplayMatching(dipRect);
          if (disp && Number(disp.scaleFactor) > 0) sf = Number(disp.scaleFactor);
          if (typeof screen.dipToScreenRect === 'function') {
            pr = screen.dipToScreenRect(win, dipRect);
          }
        } catch (_) { }
        return {
          hwnd: String(s.hwnd),
          x: pr.x,
          y: pr.y,
          w: pr.width,
          h: pr.height,
          radius: Math.max(0, Math.round(Number(s.radius ?? 8) * sf))
        };
      });
      return await this.mediaController.syncDwmPreviews(physSlots);
    });
    ipcMain.on('taskbar:clear-dwm-previews', () => {
      try { this.mediaController?.clearDwmPreviews?.(); } catch (_) { }
    });
    ipcMain.handle('taskbar:get-jump-list', async (_event, targetInfo) => {
      try {
        if (this.mediaController && typeof this.mediaController.getAppJumpList === 'function') {
          return await this.mediaController.getAppJumpList(targetInfo?.exe || '', targetInfo?.title || '');
        }
      } catch (_) { }
      return [];
    });
    ipcMain.handle('taskbar:open-widgets', () => {
      try { this.mediaController?.openWidgets?.(); } catch (_) { }
      return true;
    });
    ipcMain.handle('taskbar:emergency-restore-native', async () => {
      this.restoreDesktopWorkArea();
      this.unregisterAllAppBars();
      this.restoreNativeTaskbar();
      if (!this.settings.customTaskbar) this.settings.customTaskbar = {};
      this.settings.customTaskbar.nativeTaskbar = 'keep';
      if (typeof global.notifySettingsUpdated === 'function') global.notifySettingsUpdated(this.settings);
      if (typeof global.persistSettingsAsync === 'function') global.persistSettingsAsync();
      return true;
    });
    ipcMain.handle('taskbar:open-network-flyout', () => {
      try {
        const netProc = spawn('explorer.exe', ['ms-availablenetworks:'], { detached: true, stdio: 'ignore', shell: false });
        netProc.unref();
      } catch (_) {
        shell.openExternal('ms-settings:network-wifi').catch(() => { });
      }
      return true;
    });
    ipcMain.handle('taskbar:open-sound-settings', () => {
      shell.openExternal('ms-settings:sound').catch(() => {
        exec('start ms-settings:sound', () => { });
      });
      return true;
    });
    ipcMain.handle('taskbar:open-notifications', () => {
      this.triggerActionCenter();
      return true;
    });
    ipcMain.handle('taskbar:trigger-start', () => {
      this.triggerStartMenu();
      return true;
    });
    ipcMain.handle('taskbar:trigger-search', () => {
      this.triggerSearch();
      return true;
    });
    ipcMain.handle('taskbar:trigger-chevron', () => {
      this.triggerChevron();
      return true;
    });
    ipcMain.handle('taskbar:trigger-action-center', () => {
      this.triggerActionCenter();
      return true;
    });
    ipcMain.handle('taskbar:set-custom-app-icon', async (_event, appIdOrAction, customIconKey) => {
      if (!appIdOrAction) return false;
      if (!this.settings.customTaskbar) this.settings.customTaskbar = {};
      if (!this.settings.customTaskbar.customIcons) this.settings.customTaskbar.customIcons = {};
      this.settings.customTaskbar.customIcons[appIdOrAction] = customIconKey;
      await this.updateSettings(this.settings);
      if (typeof global.notifySettingsUpdated === 'function') global.notifySettingsUpdated(this.settings);
      if (typeof global.persistSettingsAsync === 'function') global.persistSettingsAsync();
      return true;
    });
    ipcMain.handle('taskbar:get-tray-apps', () => this.cachedTrayApps || []);
    ipcMain.handle('taskbar:toggle-show-desktop', () => {
      if (this.mediaController && typeof this.mediaController.toggleShowDesktop === 'function') {
        this.mediaController.toggleShowDesktop();
      } else {
        const ps = `$sh = New-Object -ComObject Shell.Application; $sh.ToggleDesktop();`;
        exec(`powershell -NoProfile -Command "${ps}"`, () => { });
      }
      return true;
    });
    ipcMain.handle('taskbar:open-task-manager', () => {
      exec('start "" taskmgr.exe', () => { });
      return true;
    });
    ipcMain.handle('taskbar:launch-app', (_event, target) => {
      if (!target) return false;
      try {
        const t = String(target).trim();
        const lower = t.toLowerCase();
        const lowerBase = path.win32.basename(lower);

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
          shell.openExternal(resolved);
          return true;
        }
        if (resolved.startsWith('shell:')) {
          const c = spawn('explorer.exe', [resolved], { detached: true, stdio: 'ignore', shell: false });
          c.unref();
          return true;
        }
        if (resolved.includes(':') && !resolved.includes('\\') && !resolved.includes('/')) {
          shell.openExternal(resolved);
          return true;
        }

        // 2b. MSIX / WindowsApps UWP Launcher via shell:AppsFolder\<AUMID>
        const uwpEntry = this.getUwpEntry(resolved);
        if (uwpEntry && uwpEntry.aumid && (lower.includes('\\windowsapps\\') || lowerBase === 'wt.exe' || lowerBase === 'notepad.exe' || lowerBase === 'whatsapp.root.exe' || lowerBase === 'microsoft.cmdpal.ui.exe' || lowerBase === 'mspcmanager.exe' || lowerBase === 'phoneexperiencehost.exe')) {
          const uwpChild = spawn('explorer.exe', [`shell:AppsFolder\\${uwpEntry.aumid}`], { detached: true, stdio: 'ignore', shell: false });
          uwpChild.unref();
          return true;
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

        // 4. Launch executable, WindowsApps alias, shortcut, or document path cleanly (never shell:true on spaced paths)
        const execLower = execCmd.toLowerCase();
        const isWindowsAppAlias = execLower.includes('\\windowsapps\\');
        if (isWindowsAppAlias && uwpEntry?.aumid) {
          const uwpChild = spawn('explorer.exe', [`shell:AppsFolder\\${uwpEntry.aumid}`], { detached: true, stdio: 'ignore', shell: false });
          uwpChild.unref();
        } else if (fs.existsSync(execCmd) && (isWindowsAppAlias || execLower.endsWith('.lnk') || execLower.endsWith('.bat') || execLower.endsWith('.cmd') || !execLower.endsWith('.exe'))) {
          shell.openPath(execCmd).then(errMsg => {
            if (errMsg) {
              exec(`start "" "${execCmd}"`, () => { });
            }
          }).catch(() => {
            exec(`start "" "${execCmd}"`, () => { });
          });
        } else {
          try {
            const child = spawn(execCmd, [], { detached: true, stdio: 'ignore', shell: false });
            child.on('error', () => {
              shell.openPath(execCmd).catch(() => {
                exec(`start "" "${execCmd}"`, () => { });
              });
            });
            child.unref();
          } catch (_) {
            exec(`start "" "${execCmd}"`, () => { });
          }
        }
        return true;
      } catch (err) {
        console.warn('[TaskbarManager] Failed to launch:', target, err.message);
        return false;
      }
    });

    ipcMain.handle('taskbar:open-file-location', (_event, targetPath) => {
      if (!targetPath) return false;
      try {
        if (fs.existsSync(targetPath)) {
          shell.showItemInFolder(targetPath);
          return true;
        }
      } catch (_) { }
      return false;
    });

    ipcMain.handle('taskbar:quit-tray-app', (_event, procName) => {
      if (!procName) return false;
      const safeProc = String(procName).replace(/[^a-zA-Z0-9._ -]/g, '').trim();
      if (!safeProc) return false;
      const exeName = safeProc.toLowerCase().endsWith('.exe') ? safeProc : `${safeProc}.exe`;
      exec(`taskkill /IM "${exeName}" /T`, () => { });
      return true;
    });

    ipcMain.handle('taskbar:activate-tray-app', (_event, trayPayload) => {
      const pName = String(trayPayload?.name || '').trim();
      const lower = pName.toLowerCase();
      // Route native Windows/known tray apps directly when no visible window is exposed
      const trayProtocols = {
        'securityhealthsystray': 'windowsdefender:',
        'phoneexperiencehost': 'ms-phone:',
        'copilotapp': 'ms-copilot:',
        'settings': 'ms-settings:'
      };
      if (trayProtocols[lower]) {
        shell.openExternal(trayProtocols[lower]).catch(() => { });
        return true;
      }
      if (lower.includes('nvidia') || lower === 'nvcontainer') {
        const nvCpl = 'C:\\Program Files\\NVIDIA Corporation\\Control Panel Client\\nvcplui.exe';
        if (fs.existsSync(nvCpl)) {
          try {
            const ch = spawn(nvCpl, [], { detached: true, stdio: 'ignore', shell: false });
            ch.unref();
            return true;
          } catch (_) { }
        }
      }
      if (pName && this.mediaController && typeof this.mediaController.activateTrayApp === 'function') {
        this.mediaController.activateTrayApp(pName);
      }
      if (trayPayload?.aumid) {
        const uwpChild = spawn('explorer.exe', [`shell:AppsFolder\\${trayPayload.aumid}`], { detached: true, stdio: 'ignore', shell: false });
        uwpChild.unref();
        return true;
      }
      const fallbackPath = trayPayload?.resolvedPath || trayPayload?.cleanPath || trayPayload?.path || '';
      if (fallbackPath && fs.existsSync(fallbackPath)) {
        shell.openPath(fallbackPath).catch(() => {
          try {
            const ch = spawn(fallbackPath, [], { detached: true, stdio: 'ignore', shell: false });
            ch.unref();
          } catch (_) { }
        });
      }
      return true;
    });

    ipcMain.on('taskbar:report-dock-rect', (event, rects) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      const dId = this.getDisplayIdForWindow(win);
      if (dId === null || !Array.isArray(rects)) return;
      const prevRects = this.dockRects.get(dId);
      const sameEnough = Array.isArray(prevRects) && prevRects.length === rects.length && rects.every((r, idx) => {
        const p = prevRects[idx];
        return p && Math.abs((p.left || 0) - (r.left || 0)) < 3 && Math.abs((p.top || 0) - (r.top || 0)) < 3 &&
          Math.abs((p.width || 0) - (r.width || 0)) < 3 && Math.abs((p.height || 0) - (r.height || 0)) < 3;
      });
      this.dockRects.set(dId, rects);
      if (sameEnough) return;
      if (!this._dockGlassTimers) this._dockGlassTimers = new Map();
      const prevT = this._dockGlassTimers.get(dId);
      if (prevT) clearTimeout(prevT);
      this._dockGlassTimers.set(dId, setTimeout(() => {
        this._dockGlassTimers.delete(dId);
        this.applyDisplayGlass(dId);
      }, 120));
    });

    ipcMain.on('taskbar:popup-state', (event, isOpen) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      const dId = this.getDisplayIdForWindow(win);
      if (dId !== null) {
        if (isOpen) {
          this.openPopupDisplays.add(dId);
          this.setWinIgnoreMouse(win, dId, false);
          this.applyDisplayGlass(dId);
        } else {
          this.openPopupDisplays.delete(dId);
          if (win && !win.isDestroyed()) {
            try { win.setFocusable(false); } catch (_) { }
          }
          setTimeout(() => this.applyDisplayGlass(dId), 120);
        }
      }
    });

    ipcMain.on('taskbar:set-ignore-mouse', (event, ignore) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      if (win && !win.isDestroyed()) {
        const dId = this.getDisplayIdForWindow(win);
        if (dId === null) return;
        if (!ignore) {
          this.setWinIgnoreMouse(win, dId, false);
        } else if (!this.openPopupDisplays.has(dId)) {
          // Verify cursor is genuinely outside interactive dock before allowing pass-through
          const display = screen.getAllDisplays().find(d => d.id === dId);
          const cursor = screen.getCursorScreenPoint();
          if (display && !this.isCursorInsideDockOrPopup(display, win, cursor)) {
            this.setWinIgnoreMouse(win, dId, true);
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
      if (win) {
        for (const [dId, w] of this.windows.entries()) {
          if (w === win) {
            this.setHoverState(dId, hovered);
            break;
          }
        }
      }
    });

    ipcMain.handle('taskbar:toggle-native', (_event, mode) => {
      const tbCfg = this.settings?.customTaskbar || {};
      this.applyNativeTaskbarMode(mode, tbCfg.allDisplays !== false);
      this._lastAppliedWorkAreaKey = null;
      this.applyWorkAreaMode();
      return true;
    });
    ipcMain.handle('taskbar:open-notch', () => {
      if (typeof global.expandNotchWindow === 'function') {
        global.expandNotchWindow();
      }
      return true;
    });
    ipcMain.handle('taskbar:open-settings', () => {
      if (typeof global.openSettingsWindow === 'function') {
        global.openSettingsWindow('taskbar');
      }
      return true;
    });
    ipcMain.handle('taskbar:get-volume', () => {
      return this.mediaController?.currentVolume || this.cachedVolume || { level: 70, muted: false };
    });
    ipcMain.handle('taskbar:get-nightlight', async () => {
      if (this.mediaController && typeof this.mediaController.getNightLightStatus === 'function') {
        try {
          const parsed = await this.mediaController.getNightLightStatus();
          if (parsed && typeof parsed.active === 'boolean') this.isNightLightActive = parsed.active;
        } catch (_) { }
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
        } catch (_) { }
      }
      if (!ok) {
        shell.openExternal('ms-settings:nightlight').catch(() => { });
      }
      this.broadcast('taskbar:nightlight-updated', { active: this.isNightLightActive, ok });
      return { active: this.isNightLightActive, ok, fallbackSettings: !ok };
    });
    ipcMain.handle('taskbar:get-weather', async () => {
      try {
        if (this.weatherClient && typeof this.weatherClient.getWeather === 'function') {
          const w = await this.weatherClient.getWeather('auto');
          if (w && w.tempC !== null && w.tempC !== undefined) {
            return w;
          }
        }
      } catch (_) { }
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
      let dataUrl = '';
      try {
        if (this.mediaController && typeof this.mediaController.getWindowThumbnail === 'function') {
          dataUrl = await this.mediaController.getWindowThumbnail(key);
        }
      } catch (_) { }
      if (!dataUrl && desktopCapturer && typeof desktopCapturer.getSources === 'function') {
        try {
          const sources = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 220, height: 126 } });
          const match = sources.find(s => s.id && s.id.startsWith(`window:${key}:`));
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
        } catch (_) { }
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
            win.focus();
          }
        } catch (_) { }
      }
      return true;
    });
    ipcMain.on('taskbar:hover-preview-state', (event, payload) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      const dId = this.getDisplayIdForWindow(win);
      if (dId === null) return;
      if (payload && payload.active) {
        this.hoverPreviewDisplays.add(dId);
        if (payload.bounds) this.hoverPreviewBounds.set(dId, payload.bounds);
        this.setWinIgnoreMouse(win, dId, false);
        this.applyDisplayGlass(dId);
      } else {
        this.hoverPreviewDisplays.delete(dId);
        this.hoverPreviewBounds.delete(dId);
        try { this.mediaController?.clearDwmPreviews?.(); } catch (_) { }
        setTimeout(() => this.applyDisplayGlass(dId), 120);
        const tbCfg = this.settings.customTaskbar || {};
        if ((tbCfg.autoHide !== false || this.lastFullscreenByDisplay.get(dId)) && !this.hoveredDisplays.has(dId) && !this.openPopupDisplays.has(dId)) {
          const hideDelay = tbCfg.hideDelay !== undefined ? Number(tbCfg.hideDelay) : 400;
          this.concealTaskbar(dId, hideDelay);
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
      } catch (_) { }
      return this.cachedAudioDevices || this.mediaController?.audioDevices || { playback: [], capture: [] };
    });
    ipcMain.handle('taskbar:set-audio-device', (_event, id) => {
      if (id && this.mediaController && typeof this.mediaController.setAudioDevice === 'function') {
        this.mediaController.setAudioDevice(id);
        return true;
      }
      return false;
    });
    ipcMain.handle('taskbar:trigger-task-view', () => {
      if (this.mediaController && typeof this.mediaController.triggerTaskView === 'function') {
        this.mediaController.triggerTaskView();
        return true;
      }
      return false;
    });
    ipcMain.handle('taskbar:get-battery-status', async () => {
      if (this.mediaController && typeof this.mediaController.getBatteryStatus === 'function') {
        const res = await this.mediaController.getBatteryStatus();
        if (res) this.cachedBattery = res;
        return res;
      }
      return this.cachedBattery || { available: false, percent: 100, charging: true };
    });
    ipcMain.handle('taskbar:launch-admin', (_event, target) => {
      const resolved = this.resolveAppPath(target) || String(target || '').trim();
      if (!resolved) return false;
      const escaped = resolved.replace(/'/g, "''");
      const psCmd = resolved.toLowerCase().startsWith('shell:')
        ? `Start-Process explorer.exe -ArgumentList '${escaped}' -Verb RunAs`
        : `Start-Process -FilePath '${escaped}' -Verb RunAs`;
      const encoded = Buffer.from(psCmd, 'utf16le').toString('base64');
      try {
        const ch = spawn('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-EncodedCommand', encoded], { detached: true, stdio: 'ignore', shell: false });
        ch.unref();
        return true;
      } catch (_) {
        return false;
      }
    });
    ipcMain.handle('taskbar:run-system-action', (_event, action) => {
      const act = String(action || '').toLowerCase();
      try {
        if (act === 'apps-features') { shell.openExternal('ms-settings:appsfeatures').catch(() => { }); return true; }
        if (act === 'settings') { shell.openExternal('ms-settings:').catch(() => { }); return true; }
        if (act === 'powersleep') { shell.openExternal('ms-settings:powersleep').catch(() => { }); return true; }
        if (act === 'network') { shell.openExternal('ms-settings:network-wifi').catch(() => { }); return true; }
        if (act === 'sound') { shell.openExternal('ms-settings:sound').catch(() => { }); return true; }
        if (act === 'taskmgr') { spawn('cmd.exe', ['/c', 'start', 'taskmgr.exe'], { detached: true, stdio: 'ignore', shell: false }).unref(); return true; }
        if (act === 'explorer') { spawn('explorer.exe', [], { detached: true, stdio: 'ignore', shell: false }).unref(); return true; }
        if (act === 'terminal') {
          spawn('cmd.exe', ['/c', 'start', '', 'wt.exe'], { detached: true, stdio: 'ignore', shell: false }).unref();
          return true;
        }
        if (act === 'terminal-admin') {
          const enc = Buffer.from("Start-Process wt.exe -Verb RunAs", 'utf16le').toString('base64');
          spawn('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-EncodedCommand', enc], { detached: true, stdio: 'ignore', shell: false }).unref();
          return true;
        }
        if (act === 'run') { this.mediaController?.openRunDialog?.(); return true; }
        if (act === 'search') { this.mediaController?.triggerSearch?.(); return true; }
        if (act === 'desktop') { this.mediaController?.toggleShowDesktop?.(); return true; }
        if (act === 'lock') { spawn('rundll32.exe', ['user32.dll,LockWorkStation'], { detached: true, stdio: 'ignore', shell: false }).unref(); return true; }
        if (act === 'sleep') { spawn('rundll32.exe', ['powrprof.dll,SetSuspendState', '0,1,0'], { detached: true, stdio: 'ignore', shell: false }).unref(); return true; }
        if (act === 'signout') { spawn('shutdown.exe', ['/l'], { detached: true, stdio: 'ignore', shell: false }).unref(); return true; }
        if (act === 'restart') { spawn('shutdown.exe', ['/r', '/t', '0'], { detached: true, stdio: 'ignore', shell: false }).unref(); return true; }
        if (act === 'shutdown') { spawn('shutdown.exe', ['/s', '/t', '0'], { detached: true, stdio: 'ignore', shell: false }).unref(); return true; }
      } catch (_) { }
      return false;
    });
    ipcMain.handle('taskbar:get-notifications', async () => {
      try {
        if (this.mediaController && typeof this.mediaController.getActiveNotifications === 'function') {
          return await this.mediaController.getActiveNotifications(false);
        }
      } catch (_) { }
      return this.mediaController?.activeNotifications || [];
    });
    ipcMain.handle('taskbar:clear-notifications', () => {
      try {
        this.mediaController?.clearAllNotifications?.();
      } catch (_) { }
      return true;
    });
    ipcMain.handle('taskbar:remove-notification', (_event, id) => {
      try {
        this.mediaController?.removeNotification?.(id);
      } catch (_) { }
      return true;
    });
    ipcMain.handle('taskbar:get-brightness-info', async () => {
      try {
        if (this.mediaController && typeof this.mediaController.getBrightnessInfo === 'function') {
          return await this.mediaController.getBrightnessInfo();
        }
      } catch (_) { }
      return this.mediaController?.currentBrightnessInfo || { supported: true, level: this.mediaController?.currentBrightness ?? 100 };
    });
    ipcMain.handle('taskbar:get-hotspot', async () => {
      try {
        if (this.mediaController && typeof this.mediaController.getHotspotState === 'function') {
          return await this.mediaController.getHotspotState();
        }
      } catch (_) { }
      return { available: false, on: false };
    });
    ipcMain.handle('taskbar:toggle-hotspot', async (_event, on) => {
      try {
        if (this.mediaController && typeof this.mediaController.toggleHotspot === 'function') {
          const res = await this.mediaController.toggleHotspot(Boolean(on));
          if (!res?.ok || res?.fallbackSettings) {
            shell.openExternal('ms-settings:network-mobilehotspot').catch(() => { });
          }
          return res;
        }
      } catch (_) { }
      shell.openExternal('ms-settings:network-mobilehotspot').catch(() => { });
      return { ok: false, fallbackSettings: true };
    });
    ipcMain.handle('taskbar:get-vpn-list', async () => {
      try {
        if (this.mediaController && typeof this.mediaController.getVpnList === 'function') {
          return await this.mediaController.getVpnList();
        }
      } catch (_) { }
      return { connections: [] };
    });
    ipcMain.handle('taskbar:toggle-vpn', async (_event, name, connect) => {
      try {
        if (this.mediaController && typeof this.mediaController.toggleVpn === 'function') {
          const res = await this.mediaController.toggleVpn(name, connect);
          if (!res?.ok && res?.fallbackSettings) {
            shell.openExternal('ms-settings:network-vpn').catch(() => { });
          }
          return res;
        }
      } catch (_) { }
      shell.openExternal('ms-settings:network-vpn').catch(() => { });
      return { ok: false, fallbackSettings: true };
    });
    ipcMain.handle('taskbar:trigger-clipboard', () => {
      try { this.mediaController?.triggerClipboard?.(); } catch (_) { }
      return true;
    });
    ipcMain.handle('taskbar:trigger-emoji', () => {
      try { this.mediaController?.triggerEmoji?.(); } catch (_) { }
      return true;
    });
    ipcMain.handle('taskbar:trigger-cast', () => {
      try { this.mediaController?.triggerCast?.(); } catch (_) { }
      return true;
    });
    ipcMain.handle('taskbar:open-touch-keyboard', () => {
      try {
        const tabTip = path.join(process.env.CommonProgramFiles || 'C:\\Program Files\\Common Files', 'microsoft shared', 'ink', 'TabTip.exe');
        if (fs.existsSync(tabTip)) {
          spawn(tabTip, [], { detached: true, stdio: 'ignore', shell: false }).unref();
          return true;
        }
      } catch (_) { }
      shell.openExternal('ms-settings:easeofaccess-keyboard').catch(() => { });
      return false;
    });
    ipcMain.handle('taskbar:open-system-tool', (_event, tool) => {
      const k = String(tool || '').toLowerCase();
      try {
        if (k === 'magnifier') { spawn('magnify.exe', [], { detached: true, stdio: 'ignore', shell: false }).unref(); return true; }
        if (k === 'narrator') { spawn('narrator.exe', [], { detached: true, stdio: 'ignore', shell: false }).unref(); return true; }
        if (k === 'osk') { spawn('osk.exe', [], { detached: true, stdio: 'ignore', shell: false }).unref(); return true; }
        if (k === 'project') { spawn('displayswitch.exe', [], { detached: true, stdio: 'ignore', shell: false }).unref(); return true; }
        if (k === 'highcontrast') { shell.openExternal('ms-settings:easeofaccess-highcontrast').catch(() => { }); return true; }
        if (k === 'a11y-keyboard') { shell.openExternal('ms-settings:easeofaccess-keyboard').catch(() => { }); return true; }
        if (k === 'a11y') { shell.openExternal('ms-settings:easeofaccess').catch(() => { }); return true; }
        if (k === 'nearby') { shell.openExternal('ms-settings:nearbysharing').catch(() => { }); return true; }
        if (k === 'location') { shell.openExternal('ms-settings:privacy-location').catch(() => { }); return true; }
        if (k === 'display') { shell.openExternal('ms-settings:display').catch(() => { }); return true; }
        if (k === 'vpn-settings') { shell.openExternal('ms-settings:network-vpn').catch(() => { }); return true; }
        if (k === 'hotspot-settings') { shell.openExternal('ms-settings:network-mobilehotspot').catch(() => { }); return true; }
      } catch (_) { }
      return false;
    });
  }
}

module.exports = TaskbarManager;
