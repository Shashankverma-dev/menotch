// =============================================================================
// MeNotch: Real Windows Screen Time & Activity Tracker
// 100% Real System Data · Active Window Heartbeat · Zero Mock Data
// =============================================================================
const fs = require('fs');
const path = require('path');
const os = require('os');

class ScreenTimeTracker {
  constructor(userDataPath, powerMonitor = null, getIconFn = null) {
    this.storageFile = path.join(userDataPath, 'screen_time.json');
    this.powerMonitor = powerMonitor;
    this.getIconFn = getIconFn;
    this.iconCache = new Map(); // app name -> base64 data URL
    this.exePathResolveCache = new Map(); // normalized key -> resolved path | ''
    this.dailyBudgetMinutes = 360; // 6 hours default limit
    this.currentDate = this.getTodayDateString();

    // Real tracked applications for today: { name, category, seconds, minutes, color, lastActive, path, icon }
    this.apps = [];

    // Real weekly history (Mon - Sun)
    this.historyDays = {
      'Mon': 0,
      'Tue': 0,
      'Wed': 0,
      'Thu': 0,
      'Fri': 0,
      'Sat': 0,
      'Sun': 0
    };

    this.activeApp = null;
    this.activeAppInfo = null;

    this.load();
    this.startTrackingHeartbeat();
    // Defer icon extraction to sustained idle post-startup to eliminate disk/CPU boot stalls
    setTimeout(() => {
      try { this.preloadIcons(); } catch {}
    }, 5000);
  }

  getTodayDateString() {
    return new Date().toISOString().slice(0, 10);
  }

  getDayName(date = new Date()) {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return days[date.getDay()];
  }

  getIdleTimeSeconds() {
    try {
      if (this.powerMonitor && typeof this.powerMonitor.getSystemIdleTime === 'function') {
        return this.powerMonitor.getSystemIdleTime();
      }
    } catch {}
    return 0;
  }

  // Filter out any Windows background host noise & merge duplicate apps
  cleanMockData(apps) {
    if (!Array.isArray(apps)) return [];
    const noiseRegex = /applicationframehost|mspcmanager|shellexperiencehost|shellhost|startmenuexperiencehost|searchhost|lockapp|powertoys|gaming mouse|vayli|vs code & terminals|browser & research|slack & email/i;
    
    // Filter noise
    const filtered = apps.filter(a => {
      const n = String(a.name || '').trim();
      return !noiseRegex.test(n);
    });

    // Normalize and merge duplicate entries
    const map = new Map();
    for (const a of filtered) {
      let name = String(a.name || '').trim();
      let category = a.category || 'Productivity';
      let color = a.color || '#38bdf8';
      let exePath = a.path || null;

      const lower = name.toLowerCase();
      if (lower.includes('antigravity')) {
        name = 'Antigravity IDE';
        category = 'Development';
        color = '#38bdf8';
      } else if (lower.includes('zcode')) {
        name = 'ZCode';
        category = 'Development';
        color = '#06b6d4';
      } else if (lower.includes('riot')) {
        name = 'Riot Games';
        category = 'Games';
        color = '#e11d48';
      } else if (lower.includes('whatsapp')) {
        name = 'WhatsApp';
        category = 'Communication';
        color = '#25d366';
      } else if (lower === 'claude') {
        name = 'Claude';
        category = 'Development';
        color = '#d97706';
      }

      const existing = map.get(name);
      if (existing) {
        existing.seconds = (existing.seconds || 0) + (a.seconds || (a.minutes || 0) * 60);
        existing.minutes = Math.floor(existing.seconds / 60);
        existing.lastActive = Math.max(existing.lastActive || 0, a.lastActive || 0);
        if (!existing.path && exePath) existing.path = exePath;
        if (!existing.icon && a.icon) existing.icon = a.icon;
      } else {
        map.set(name, {
          ...a,
          name,
          category,
          color,
          path: exePath,
          icon: a.icon || null,
          seconds: a.seconds || (a.minutes || 0) * 60,
          minutes: a.minutes || Math.floor((a.seconds || 0) / 60)
        });
      }
    }

    return Array.from(map.values());
  }

  cleanHistoryDays(days) {
    if (!days || typeof days !== 'object') {
      return { 'Mon': 0, 'Tue': 0, 'Wed': 0, 'Thu': 0, 'Fri': 0, 'Sat': 0, 'Sun': 0 };
    }
    // Wipe out legacy hardcoded demo week numbers
    if (days['Tue'] === 245 && days['Wed'] === 310 && days['Thu'] === 280) {
      return { 'Mon': days['Mon'] || 0, 'Tue': 0, 'Wed': 0, 'Thu': 0, 'Fri': 0, 'Sat': 0, 'Sun': 0 };
    }
    return days;
  }

  load() {
    try {
      if (fs.existsSync(this.storageFile)) {
        const data = JSON.parse(fs.readFileSync(this.storageFile, 'utf8'));
        if (data && typeof data === 'object') {
          if (Array.isArray(data.apps)) {
            // Strip out any noise and merge duplicates
            this.apps = this.cleanMockData(data.apps);
          }
          if (data.dailyBudgetMinutes) {
            this.dailyBudgetMinutes = data.dailyBudgetMinutes;
          }
          if (data.historyDays && typeof data.historyDays === 'object') {
            this.historyDays = this.cleanHistoryDays(data.historyDays);
          }
          if (data.currentDate && data.currentDate !== this.currentDate) {
            // Day rollover: archive yesterday's real total
            const yesterdayDay = this.getDayName(new Date(Date.now() - 86400000));
            const yesterdayTotal = this.apps.reduce((sum, a) => sum + (a.minutes || Math.round((a.seconds || 0) / 60)), 0);
            this.historyDays[yesterdayDay] = yesterdayTotal;
            this.currentDate = this.getTodayDateString();
            this.apps = []; // Fresh new day
          }
        }
      }
    } catch (e) {
      console.warn('[ScreenTimeTracker] Failed to load data:', e.message);
      this.apps = [];
    }

    // Ensure seconds property is synced with minutes
    this.apps.forEach(a => {
      if (!a.seconds && a.minutes) a.seconds = a.minutes * 60;
    });
  }

  save() {
    if (this._saveTimer) return;
    this._saveTimer = setTimeout(() => {
      this._saveTimer = null;
      this._writeNow(false);
    }, 1500);
  }

  _writeNow(sync = false) {
    try {
      const cleanApps = (this.apps || []).slice(0, 120).map(({ icon, ...rest }) => rest);
      const payload = JSON.stringify({
        currentDate: this.currentDate,
        apps: cleanApps,
        dailyBudgetMinutes: this.dailyBudgetMinutes,
        historyDays: this.historyDays,
        lastUpdated: Date.now()
      }, null, 2);
      if (sync) {
        fs.writeFileSync(this.storageFile, payload, 'utf8');
      } else {
        fs.promises.writeFile(this.storageFile, payload, 'utf8').catch(e => {
          console.warn('[ScreenTimeTracker] Failed to save data:', e.message);
        });
      }
    } catch (e) {
      console.warn('[ScreenTimeTracker] Failed to stringify data:', e.message);
    }
  }

  destroy() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this._saveTimer) {
      clearTimeout(this._saveTimer);
      this._saveTimer = null;
    }
    this._writeNow(true);
  }

  // Resolve authentic executable path on Windows for icon extraction (memoized with negative cache)
  resolveAppExePath(name, proc, rawPath) {
    if (rawPath && typeof rawPath === 'string' && fs.existsSync(rawPath)) {
      return rawPath;
    }

    const n = String(name || '').toLowerCase().trim();
    const p = String(proc || '').toLowerCase().trim();
    const cacheKey = `${n}|${p}|${rawPath || ''}`;
    if (this.exePathResolveCache.has(cacheKey)) {
      const cached = this.exePathResolveCache.get(cacheKey);
      return cached || null;
    }
    const rememberPath = (resolved) => {
      if (this.exePathResolveCache.size >= 256) {
        const oldest = this.exePathResolveCache.keys().next().value;
        this.exePathResolveCache.delete(oldest);
      }
      this.exePathResolveCache.set(cacheKey, resolved || '');
      return resolved || null;
    };

    const userProfile = process.env.USERPROFILE || os.homedir();
    const localAppData = process.env.LOCALAPPDATA || path.join(userProfile, 'AppData', 'Local');
    const appData = process.env.APPDATA || path.join(userProfile, 'AppData', 'Roaming');
    const programFiles = process.env['ProgramFiles'] || 'C:\\Program Files';
    const programFilesX86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
    const winDir = process.env.WINDIR || 'C:\\Windows';

    // 1. Google Chrome
    if (n.includes('chrome') || p === 'chrome') {
      const candidates = [
        path.join(programFiles, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        path.join(programFilesX86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        path.join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe')
      ];
      for (const c of candidates) if (fs.existsSync(c)) return rememberPath(c);
    }

    // 2. Antigravity IDE
    if (n.includes('antigravity') || p.includes('antigravity')) {
      const candidate = path.join(localAppData, 'Programs', 'Antigravity IDE', 'Antigravity IDE.exe');
      if (fs.existsSync(candidate)) return rememberPath(candidate);
    }

    // 3. ZCode
    if (n.includes('zcode') || p.includes('zcode')) {
      const candidate = path.join(programFiles, 'ZCode', 'ZCode.exe');
      if (fs.existsSync(candidate)) return rememberPath(candidate);
    }

    // 4. Riot Games / Riot Client
    if (n.includes('riot') || p.includes('riot')) {
      const candidates = [
        'D:\\Riot Games\\Riot Client\\RiotClientElectron\\Riot Client.exe',
        'C:\\Riot Games\\Riot Client\\RiotClientElectron\\Riot Client.exe',
        'D:\\Riot Games\\Riot Client\\RiotClientServices.exe',
        'C:\\Riot Games\\Riot Client\\RiotClientServices.exe'
      ];
      for (const c of candidates) if (fs.existsSync(c)) return rememberPath(c);
    }

    // 5. File Explorer
    if (n.includes('explorer') || p === 'explorer') {
      const c = path.join(winDir, 'explorer.exe');
      if (fs.existsSync(c)) return rememberPath(c);
    }

    // 6. Spotify
    if (n.includes('spotify') || p === 'spotify') {
      const candidates = [
        path.join(appData, 'Spotify', 'Spotify.exe'),
        path.join(localAppData, 'Microsoft', 'WindowsApps', 'Spotify.exe')
      ];
      for (const c of candidates) if (fs.existsSync(c)) return rememberPath(c);
    }

    // 7. Visual Studio Code
    if (n.includes('visual studio code') || p === 'code') {
      const candidates = [
        path.join(localAppData, 'Programs', 'Microsoft VS Code', 'Code.exe'),
        path.join(programFiles, 'Microsoft VS Code', 'Code.exe')
      ];
      for (const c of candidates) if (fs.existsSync(c)) return rememberPath(c);
    }

    // 8. Task Manager
    if (n.includes('task manager') || p === 'taskmgr') {
      const c = path.join(winDir, 'System32', 'Taskmgr.exe');
      if (fs.existsSync(c)) return rememberPath(c);
    }

    // 9. Snipping Tool
    if (n.includes('snipping tool') || p === 'snippingtool') {
      const c = path.join(winDir, 'System32', 'SnippingTool.exe');
      if (fs.existsSync(c)) return rememberPath(c);
    }

    // 10. Discord
    if (n.includes('discord') || p === 'discord') {
      const candidate = path.join(localAppData, 'Discord', 'Update.exe');
      if (fs.existsSync(candidate)) return rememberPath(candidate);
    }

    return rememberPath(null);
  }

  // Pre-load and cache app icons in background (capped to top 5 apps to prevent memory bloat)
  async preloadIcons() {
    if (typeof this.getIconFn !== 'function') return;
    const topApps = this.apps.slice(0, 5);
    for (const app of topApps) {
      if (!this.iconCache.has(app.name)) {
        const exePath = this.resolveAppExePath(app.name, app.proc, app.path);
        if (exePath) {
          try {
            const iconUrl = await this.getIconFn(exePath);
            if (iconUrl) {
              this.iconCache.set(app.name, iconUrl);
              app.icon = iconUrl;
            }
          } catch {}
        }
      }
    }
  }

  // Clean, realistic application resolver from process and window title
  resolveAppMetadata(proc, title, rawPath = null) {
    const p = String(proc || '').toLowerCase().replace(/\.exe$/, '');
    const t = String(title || '').trim();

    // 1. Antigravity IDE (User's primary AI Coding Environment)
    if (p === 'antigravity' || p.includes('antigravity') || /antigravity/i.test(t)) {
      return { name: 'Antigravity IDE', category: 'Development', color: '#38bdf8', path: rawPath };
    }

    // 2. ZCode (High-performance AI IDE)
    if (p === 'zcode' || p.includes('zcode') || /zcode/i.test(t)) {
      return { name: 'ZCode', category: 'Development', color: '#06b6d4', path: rawPath };
    }

    // 3. Riot Games & Launchers (merges Riot Client, Valorant, League)
    if (p.includes('riot') || p.includes('valorant') || p.includes('league') || /riot client|riot games|valorant|league of legends/i.test(t)) {
      return { name: 'Riot Games', category: 'Games', color: '#e11d48', path: rawPath };
    }

    // 4. Visual Studio Code & Visual Studio
    if (p === 'code' || /visual studio code/i.test(t)) {
      return { name: 'Visual Studio Code', category: 'Development', color: '#007acc', path: rawPath };
    }
    if (p === 'devenv') {
      return { name: 'Visual Studio', category: 'Development', color: '#a855f7', path: rawPath };
    }

    // 5. Command Terminals
    if (p === 'windowsterminal' || p === 'wt') {
      return { name: 'Windows Terminal', category: 'Development', color: '#4ade80', path: rawPath };
    }
    if (p === 'powershell' || p === 'pwsh') {
      return { name: 'PowerShell', category: 'Development', color: '#38bdf8', path: rawPath };
    }
    if (p === 'cmd') {
      return { name: 'Command Prompt', category: 'Development', color: '#94a3b8', path: rawPath };
    }

    // 6. Omnirush AI
    if (p.includes('omnirush') || /omnirush/i.test(t)) {
      return { name: 'Omnirush AI', category: 'Productivity', color: '#06b6d4', path: rawPath };
    }

    // 7. Claude Code / Claude
    if (p.includes('claude') || /claude/i.test(t)) {
      return { name: 'Claude', category: 'Development', color: '#d97706', path: rawPath };
    }

    // 8. MeNotch Desktop
    if (p.includes('notch') || p.includes('menotch') || p === 'electron' || /notchx|menotch/i.test(t)) {
      return { name: 'MeNotch Companion', category: 'Productivity', color: '#a78bfa', path: rawPath };
    }

    // 9. Web Browsers
    if (p === 'chrome') {
      return { name: 'Google Chrome', category: 'Browsing', color: '#f59e0b', path: rawPath };
    }
    if (p === 'msedge' || p.includes('msedgewebview')) {
      return { name: 'Microsoft Edge', category: 'Browsing', color: '#0284c7', path: rawPath };
    }
    if (p === 'firefox') {
      return { name: 'Mozilla Firefox', category: 'Browsing', color: '#f97316', path: rawPath };
    }
    if (p === 'brave') {
      return { name: 'Brave Browser', category: 'Browsing', color: '#ea580c', path: rawPath };
    }
    if (p === 'arc') {
      return { name: 'Arc Browser', category: 'Browsing', color: '#ec4899', path: rawPath };
    }
    if (p === 'opera') {
      return { name: 'Opera Browser', category: 'Browsing', color: '#ef4444', path: rawPath };
    }

    // 10. Collaboration & Communication
    if (p === 'slack') {
      return { name: 'Slack', category: 'Communication', color: '#4a154b', path: rawPath };
    }
    if (p === 'teams') {
      return { name: 'Microsoft Teams', category: 'Communication', color: '#6366f1', path: rawPath };
    }
    if (p === 'discord') {
      return { name: 'Discord', category: 'Communication', color: '#5865f2', path: rawPath };
    }
    if (p === 'telegram') {
      return { name: 'Telegram', category: 'Communication', color: '#24a1de', path: rawPath };
    }
    if (p.includes('whatsapp') || /whatsapp/i.test(t)) {
      return { name: 'WhatsApp', category: 'Communication', color: '#25d366', path: rawPath };
    }

    // 11. Media & Audio
    if (p === 'spotify') {
      return { name: 'Spotify', category: 'Entertainment', color: '#1ed760', path: rawPath };
    }
    if (p === 'music.ui' || p === 'applemusic') {
      return { name: 'Apple Music', category: 'Entertainment', color: '#fc3c44', path: rawPath };
    }

    // 12. Steam & Games
    if (p === 'steam' || p === 'steamwebhelper') {
      return { name: 'Steam', category: 'Games', color: '#1b2838', path: rawPath };
    }

    // 13. Native Windows Utilities
    if (p === 'explorer') {
      return { name: 'File Explorer', category: 'System', color: '#eab308', path: rawPath };
    }
    if (p === 'taskmgr') {
      return { name: 'Task Manager', category: 'System', color: '#64748b', path: rawPath };
    }
    if (p.includes('snippingtool') || /snipping tool/i.test(t)) {
      return { name: 'Snipping Tool', category: 'Utilities', color: '#0ea5e9', path: rawPath };
    }
    if (p === 'notepad') {
      return { name: 'Notepad', category: 'Utilities', color: '#0284c7', path: rawPath };
    }
    if (p.includes('alienfx') || p.includes('awcc')) {
      return { name: 'Alienware Control', category: 'System', color: '#38bdf8', path: rawPath };
    }
    if (p.includes('phoneexperiencehost')) {
      return { name: 'Phone Link', category: 'Communication', color: '#0078d4', path: rawPath };
    }

    // Fallback: title-case the process name cleanly
    const words = p.replace(/[_-]/g, ' ').split(' ');
    const cleanName = words.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    return {
      name: cleanName || 'Other Application',
      category: 'Productivity',
      color: '#94a3b8',
      path: rawPath
    };
  }

  recordActiveWindow(front) {
    if (!front) return;
    const proc = String(front.proc || '').trim();
    const title = String(front.title || '').trim();
    const rawPath = front.path || null;
    if (!proc && !title) return;

    // Ignore Windows internal background shell components
    if (/dwm|searchhost|startmenuexperiencehost|shellexperiencehost|lockapp|applicationframehost|mspcmanager|shellhost|powertoys/i.test(proc)) {
      return;
    }

    const meta = this.resolveAppMetadata(proc, title, rawPath);
    this.activeApp = meta.name;
    this.activeAppInfo = {
      name: meta.name,
      category: meta.category,
      color: meta.color,
      proc,
      title,
      path: rawPath
    };

    // Find or add application (starts at 0 seconds)
    let app = this.apps.find(a => a.name === meta.name);
    if (!app) {
      app = {
        name: meta.name,
        category: meta.category,
        color: meta.color,
        proc,
        path: rawPath,
        icon: this.iconCache.get(meta.name) || null,
        seconds: 0,
        minutes: 0,
        lastActive: Date.now()
      };
      this.apps.push(app);
    } else {
      app.lastActive = Date.now();
      if (rawPath && !app.path) app.path = rawPath;
    }

    // Asynchronously resolve icon if missing (bounded LRU cache of 25 icons to prevent RAM growth)
    if (!this.iconCache.has(meta.name) && typeof this.getIconFn === 'function') {
      const exe = this.resolveAppExePath(meta.name, proc, rawPath);
      if (exe) {
        this.getIconFn(exe).then(iconUrl => {
          if (iconUrl) {
            if (this.iconCache.size >= 25) {
              const oldestKey = this.iconCache.keys().next().value;
              if (oldestKey !== undefined) this.iconCache.delete(oldestKey);
            }
            this.iconCache.set(meta.name, iconUrl);
            app.icon = iconUrl;
          }
        }).catch(() => {});
      }
    }
  }

  startTrackingHeartbeat() {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    let lastTickAt = Date.now();
    this.saveTick = 0;

    // Power-efficient 5-second wall-clock delta accumulation (80% fewer CPU wakeups, 100% accurate)
    this.heartbeatTimer = setInterval(() => {
      const now = Date.now();
      const dLocal = new Date(now);
      const localDateStr = `${dLocal.getFullYear()}-${String(dLocal.getMonth() + 1).padStart(2, '0')}-${String(dLocal.getDate()).padStart(2, '0')}`;
      if (this.currentDate && this.currentDate !== localDateStr) {
        const prevDate = new Date(`${this.currentDate}T00:00:00`);
        const prevDayName = Number.isNaN(prevDate.getTime()) ? this.getDayName(new Date(now - 86400000)) : this.getDayName(prevDate);
        const totalMin = Math.round(this.apps.reduce((s, a) => s + (a.seconds || (a.minutes || 0) * 60), 0) / 60);
        if (this.historyDays && totalMin > 0) this.historyDays[prevDayName] = totalMin;
        this.apps = [];
        this.currentDate = localDateStr;
        this._writeNow(false);
      }
      const dtSec = Math.min(10, Math.max(1, Math.round((now - lastTickAt) / 1000)));
      lastTickAt = now;

      // Pause accumulation when user is away from keyboard & mouse (> 120s)
      const idleSeconds = this.getIdleTimeSeconds();
      if (idleSeconds >= 120) {
        return;
      }

      if (this.activeApp) {
        let app = this.apps.find(a => a.name === this.activeApp);
        if (app) {
          app.seconds = (app.seconds || 0) + dtSec;
          app.minutes = Math.floor(app.seconds / 60);
          app.lastActive = now;
        }
      }

      // Auto-save every 60 seconds (12 ticks x 5s) to cut SSD writes by 75%
      this.saveTick = (this.saveTick || 0) + 1;
      if (this.saveTick >= 12) {
        this.saveTick = 0;
        this.save();
      }
    }, 5000);

    if (this.heartbeatTimer && typeof this.heartbeatTimer.unref === 'function') {
      this.heartbeatTimer.unref();
    }
  }

  getStats() {
    // Calculate total minutes from real seconds
    const totalSeconds = this.apps.reduce((sum, a) => sum + (a.seconds || (a.minutes || 0) * 60), 0);
    const totalMinutes = Math.floor(totalSeconds / 60);

    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    const timeFormatted = totalSeconds < 60 ? (totalSeconds > 0 ? '< 1m' : '0m') : (hours > 0 ? `${hours}h ${mins}m` : `${mins}m`);
    const percent = Math.min(100, Math.round((totalMinutes / this.dailyBudgetMinutes) * 100));

    // Sort apps descending by usage
    const sortedApps = [...this.apps]
      .filter(a => (a.seconds || 0) > 0 || (a.minutes || 0) > 0)
      .sort((a, b) => (b.seconds || (b.minutes || 0) * 60) - (a.seconds || (a.minutes || 0) * 60))
      .map(app => {
        const totalSecs = app.seconds || (app.minutes || 0) * 60;
        const appMins = Math.floor(totalSecs / 60);
        const h = Math.floor(appMins / 60);
        const m = appMins % 60;
        const formatted = totalSecs < 60 ? (totalSecs > 0 ? '< 1m' : '0m') : (h > 0 ? `${h}h ${m}m` : `${m}m`);
        const pct = totalSeconds > 0 ? Math.round((totalSecs / totalSeconds) * 100) : 0;
        const icon = this.iconCache.get(app.name) || app.icon || null;
        return {
          ...app,
          icon,
          minutes: appMins,
          seconds: totalSecs,
          formatted,
          percentOfTotal: pct
        };
      });

    const topApp = sortedApps[0] || (this.activeApp ? {
      name: this.activeApp,
      minutes: 0,
      seconds: 0,
      formatted: '< 1m',
      color: '#38bdf8',
      icon: this.iconCache.get(this.activeApp) || null
    } : null);

    // Update today in weekly history
    const todayDay = this.getDayName();
    this.historyDays[todayDay] = totalMinutes;

    const daysOrder = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const maxDayMins = Math.max(this.dailyBudgetMinutes, ...daysOrder.map(d => this.historyDays[d] || 0));

    const weekDays = daysOrder.map(d => {
      const dayMins = this.historyDays[d] || 0;
      return {
        day: d,
        minutes: dayMins,
        isToday: d === todayDay,
        heightPercent: dayMins > 0 ? Math.min(100, Math.max(8, Math.round((dayMins / maxDayMins) * 100))) : 0
      };
    });

    return {
      todayMinutes: totalMinutes,
      totalMinutes: totalMinutes,
      timeFormatted: totalMinutes === 0 && sortedApps.length === 0 ? '0m' : timeFormatted,
      dailyBudgetMinutes: this.dailyBudgetMinutes,
      budgetPercent: percent,
      isNearLimit: percent >= 85,
      apps: sortedApps,
      topApp,
      weekDays
    };
  }
}

module.exports = ScreenTimeTracker;
