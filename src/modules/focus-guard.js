// =============================================================================
// MeNotch: Focus Guard (TwoCode Mindful Interceptor - 100% Free / No Paywall)
// =============================================================================
const { app, ipcMain, BrowserWindow, screen } = require('electron');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const SITES = {
  youtube: { name: 'YouTube', title: /youtube/i },
  tiktok: { name: 'TikTok', title: /tiktok/i },
  instagram: { name: 'Instagram', title: /instagram/i },
  x: { name: 'X', title: /(\s\/\sx$|twitter)/i },
  reddit: { name: 'Reddit', title: /reddit/i },
  facebook: { name: 'Facebook', title: /facebook/i },
  netflix: { name: 'Netflix', title: /netflix/i, proc: /netflix/i },
  twitch: { name: 'Twitch', title: /twitch/i },
  discord: { name: 'Discord', title: /discord/i, proc: /^discord$/i }
};

const BROWSER = /^(chrome|msedge|firefox|brave|opera|opera_gx|vivaldi|arc|librewolf|waterfox|thorium|floorp|zen|iexplore)$/i;
const BROWSER_NAME = /\s[-–—]\s(google chrome|microsoft.?\s?edge|mozilla firefox|brave|opera|vivaldi|arc|zen browser)\s*$/i;
const OURS = /^(menotch|notchx|twocode|electron)$/i;

class FocusGuardManager {
  constructor(userDataPath, onEventCallback, mediaController = null) {
    this.storageFile = path.join(userDataPath, 'focus-guard.json');
    this.configFile = path.join(userDataPath, 'focus-guard-config.json');
    this.onEvent = onEventCallback || (() => {});
    this.mediaController = mediaController;

    this.config = {
      on: false, // Disabled by default (opt-in via Settings to prevent unexpected fullscreen lockups)
      sites: ['youtube', 'tiktok', 'instagram', 'x', 'reddit'],
      custom: '',
      wait: 5,
      allow: 60, // 60 min (1 hr) default re-intercept interval
      lang: 'en'
    };

    this.win = null;
    this.asking = null;
    this.autoDismissTimer = null;
    this.allowed = new Map();
    this.lastAsk = new Map();

    this.load();
    this.setupIPC();
  }

  load() {
    try {
      if (fs.existsSync(this.configFile)) {
        const saved = JSON.parse(fs.readFileSync(this.configFile, 'utf8'));
        this.config = { ...this.config, ...saved };
      }
    } catch (e) {
      console.warn('[FocusGuard] Failed to load config:', e.message);
    }
  }

  save() {
    try {
      fs.writeFileSync(this.configFile, JSON.stringify(this.config, null, 2), 'utf8');
    } catch (e) {
      console.warn('[FocusGuard] Failed to save config:', e.message);
    }
  }

  today() {
    return new Date().toISOString().slice(0, 10);
  }

  stats() {
    try {
      if (fs.existsSync(this.storageFile)) {
        const s = JSON.parse(fs.readFileSync(this.storageFile, 'utf8'));
        if (s.day === this.today()) return s;
      }
    } catch {}
    return { day: this.today(), asked: 0, back: 0, anyway: 0 };
  }

  recordStat(key) {
    const s = this.stats();
    s[key] = (s[key] || 0) + 1;
    try {
      fs.writeFileSync(this.storageFile, JSON.stringify(s, null, 2), 'utf8');
    } catch {}
    return s;
  }

  match(front) {
    if (!front) return null;
    const proc = String(front.proc || '');
    const raw = String(front.title || '');
    const isBrowser = BROWSER.test(proc);
    const title = raw.replace(BROWSER_NAME, '');

    for (const id of this.config.sites) {
      const s = SITES[id];
      if (!s) continue;
      if ((isBrowser && s.title.test(title)) || (s.proc && s.proc.test(proc))) {
        return { id, name: s.name };
      }
    }

    if (this.config.custom) {
      const words = String(this.config.custom).split(',').map(w => w.trim().toLowerCase()).filter(w => w.length >= 2);
      for (const word of words) {
        if ((isBrowser && title.toLowerCase().includes(word)) || proc.toLowerCase().includes(word)) {
          return { id: 'custom:' + word, name: word[0].toUpperCase() + word.slice(1) };
        }
      }
    }
    return null;
  }

  onFrontWindow(front) {
    if (!this.config.on || !front) return;
    if (OURS.test(String(front.proc || ''))) return;

    const hit = this.match(front);
    if (!hit) return;

    if ((this.allowed.get(hit.id) || 0) > Date.now()) return;
    if (Date.now() - (this.lastAsk.get(hit.id) || 0) < 3000) return;

    this.ask(hit, front);
  }

  ask(hit, front) {
    if (this.win && !this.win.isDestroyed()) return;

    this.asking = { ...hit, hwnd: front.hwnd };
    this.lastAsk.set(hit.id, Date.now());
    this.recordStat('asked');

    const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    this.win = new BrowserWindow({
      ...d.bounds,
      frame: false,
      transparent: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      show: false,
      hasShadow: false,
      backgroundColor: '#00000000',
      webPreferences: {
        preload: path.join(__dirname, '../renderer/guard-preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    });

    this.win.setAlwaysOnTop(true, 'screen-saver');
    this.win.loadFile(path.join(__dirname, '../renderer/guard.html'), {
      query: {
        name: hit.name,
        wait: String(this.config.wait),
        allow: String(this.config.allow),
        lang: this.config.lang
      }
    });

    this.win.once('ready-to-show', () => {
      if (!this.win || this.win.isDestroyed()) return;
      this.win.showInactive();
    });

    if (this.autoDismissTimer) clearTimeout(this.autoDismissTimer);
    // Safety watchdog: auto-close after 60 seconds if user has not selected an action
    this.autoDismissTimer = setTimeout(() => {
      if (this.win && !this.win.isDestroyed()) {
        this.choose('anyway');
      }
    }, 60000);

    this.win.on('closed', () => {
      if (this.autoDismissTimer) {
        clearTimeout(this.autoDismissTimer);
        this.autoDismissTimer = null;
      }
      this.win = null;
      this.asking = null;
    });
  }

  choose(kind) {
    if (this.autoDismissTimer) {
      clearTimeout(this.autoDismissTimer);
      this.autoDismissTimer = null;
    }
    const a = this.asking;
    if (!a) return;

    if (kind === 'anyway') {
      const allowMins = Number(this.config.allow) || 60;
      const durationMs = allowMins * 60000;
      this.allowed.set(a.id, Date.now() + durationMs);
      this.recordStat('anyway');
      this.onEvent({ kind: 'anyway', name: a.name, allow: allowMins });
      if (a.id !== 'test') {
        setTimeout(() => {
          this.onEvent({ kind: 'expired', name: a.name, allow: allowMins });
        }, durationMs);
      }
    } else {
      if (a.hwnd) this.minimize(a.hwnd);
      this.recordStat('back');
      this.onEvent({ kind: 'back', name: a.name });
    }

    this.asking = null;
    try {
      if (this.win && !this.win.isDestroyed()) this.win.close();
    } catch {}
  }

  setMediaController(mediaController) {
    this.mediaController = mediaController;
  }

  minimize(hwnd) {
    const handle = parseInt(hwnd, 10);
    if (!Number.isInteger(handle) || handle <= 0) return;
    if (this.mediaController && typeof this.mediaController.sendCommand === 'function') {
      this.mediaController.sendCommand(`min ${handle}`);
      return;
    }
    const script = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class WinMini {
  [DllImport("user32.dll")]
  public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
}
"@
[WinMini]::ShowWindow([IntPtr]${handle}, 6) # SW_MINIMIZE = 6
`;
    execFile('powershell.exe', ['-NoProfile', '-Command', script], { windowsHide: true }, () => {});
  }

  setupIPC() {
    try { ipcMain.removeHandler('guard:get-config'); } catch {}
    try { ipcMain.removeHandler('guard:set-config'); } catch {}
    try { ipcMain.removeHandler('guard:get-stats'); } catch {}
    ipcMain.handle('guard:get-config', () => this.config);
    ipcMain.handle('guard:set-config', (_e, newConfig) => {
      if (newConfig && typeof newConfig === 'object') {
        this.config = {
          ...this.config,
          ...newConfig,
          sites: Array.isArray(newConfig.sites) ? newConfig.sites : this.config.sites
        };
        this.save();
      }
      return this.config;
    });

    ipcMain.handle('guard:get-stats', () => this.stats());

    ipcMain.on('guard:choice', (_e, kind) => {
      this.choose(kind);
    });
  }

  destroy() {
    if (this.autoDismissTimer) {
      clearTimeout(this.autoDismissTimer);
      this.autoDismissTimer = null;
    }
    if (this.win && !this.win.isDestroyed()) {
      try { this.win.destroy(); } catch {}
      this.win = null;
    }
    this.asking = null;
  }
}

module.exports = FocusGuardManager;

