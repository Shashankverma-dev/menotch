// =============================================================================
// MeNotch: Native Windows Media, Focus & Game Mode Session Manager
// =============================================================================
const { spawn } = require('child_process');
const path = require('path');
const { StringDecoder } = require('string_decoder');
const { EventEmitter } = require('events');

class MediaSessionController extends EventEmitter {
  constructor() {
    super();
    this.child = null;
    this.scriptPath = path.join(__dirname, 'media-session.ps1');
    this.fastWorker = null;
    this.fastScriptPath = path.join(__dirname, 'fast-shell-worker.ps1');
    this.fastWorkerReady = false;
    this.fastBuffer = '';
    this.fastRestartTimer = null;
    this._fastPendingRequests = new Map();
    this.buffer = '';
    this.currentMedia = {
      active: false,
      title: '',
      artist: '',
      album: '',
      playing: false,
      duration: 0,
      position: 0,
      art: null
    };
    this.currentVolume = { level: 50, muted: false };
    this.audioDevices = { defaultId: '', devices: [] };
    this.activeNotifications = [];
    this.currentNet = { wifi: { on: false, hasAdapter: false, ssid: '', bars: 0, unknown: true }, bt: { on: false, hasAdapter: false, devices: [], unknown: true }, airplaneOn: false, internetLevel: 'Unknown' };
    this.currentBrightness = null;
    this.currentBrightnessInfo = { supported: false, level: null, unknown: true };
    this.osTransparency = true;
    this.isFullScreen = false;
    this.isInteractiveMove = false;
    this.lastFront = null;
    this.lastIsD3D = false;
    this.isGameActive = false;
    this.isStopping = false;
    this.restartTimer = null;
    this.pendingCommands = [];
    this.helperReady = false;
    this._helperReadyWaiters = new Set();
    this._pendingRequests = new Map();
    this._reqSeq = 0;
    this._dwmPreviewGen = 0;
  }

  checkGameMode(isD3D = false) {
    const front = this.lastFront;
    if (!front) return;

    const proc = String(front.proc || '').toLowerCase();
    const path = String(front.path || '').toLowerCase();
    const title = String(front.title || '').toLowerCase();

    // 1. Screenshot utilities, system shells, desktop managers & office tools: NEVER trigger game mode!
    const screenshotAndSystemApps = [
      'screenclippinghost', 'snippingtool', 'screensketch', 'snippingtoolapp',
      'shellexperiencehost', 'startmenuexperiencehost', 'searchhost', 'lockapp',
      'taskmgr', 'applicationframehost', 'systemsettings', 'explorer',
      'progman', 'workerw', 'shell_traywnd', 'gameoverlayui', 'gamebar', 'gamebarftserver',
      'sharex', 'lightshot', 'flameshot', 'greenshot', 'powerpnt', 'zoom', 'obs64'
    ];

    // 2. Everyday apps, terminals & web browsers: NEVER trigger game mode!
    const everydayApps = [
      'chrome', 'msedge', 'firefox', 'opera', 'brave', 'vivaldi',
      'code', 'devenv', 'idea64', 'antigravity', 'electron', 'notepad', 'notepad++',
      'vlc', 'mpc-hc', 'potplayer', 'wmplayer', 'spotify', 'discord',
      'slack', 'teams', 'telegram', 'whatsapp', 'cmd', 'powershell', 'conhost',
      'windowsterminal', 'settings'
    ];

    const blacklisted = [...screenshotAndSystemApps, ...everydayApps];
    if (blacklisted.includes(proc) || title.includes('snipping tool') || title.includes('snip & sketch') || title.includes('screen clipping')) {
      if (this.isGameActive) {
        this.isGameActive = false;
        this.emit('game-mode-changed', false);
      }
      return;
    }

    // 3. Genuine Game Detection
    let isGame = false;
    const gameDirs = [
      'steamapps\\common',
      'steam',
      'epic games',
      'riot games',
      'ubisoft',
      'battle.net',
      'ea games',
      'origin games',
      'xboxgames',
      'gog galaxy',
      'genshin',
      'hoyoplay',
      'honkai',
      'starrail',
      'zenless',
      'wukong',
      'forza',
      'gameloop'
    ];
    const hasGameDir = gameDirs.some(dir => path.includes(dir));

    const isGameExe = (
      proc.endsWith('-shipping') ||
      proc.endsWith('shipping') ||
      proc.includes('win64') ||
      proc.includes('win32') ||
      proc.includes('game') ||
      proc === 'hd-player' ||
      proc === 'robloxplayerbeta' ||
      proc === 'cs2' ||
      proc === 'dota2' ||
      proc === 'gta5' ||
      proc === 'rdr2' ||
      proc === 'eldenring' ||
      proc === 'cyberpunk2077' ||
      proc === 'r5apex' ||
      proc === 'valorant' ||
      proc.includes('fortnite') ||
      proc === 'overwatch' ||
      proc === 'rocketleague' ||
      proc === 'palworld' ||
      proc === 'helldivers2' ||
      proc === 'tslgame' ||
      proc.includes('callofduty') ||
      proc.includes('warzone') ||
      proc === 'destiny2' ||
      proc === 'leagueoflegends' ||
      proc === 'fifa' ||
      proc.includes('fc2') ||
      (proc === 'javaw' && title.includes('minecraft'))
    );

    if (hasGameDir || isGameExe) {
      isGame = true;
    } else if (Boolean(isD3D) && this.isFullScreen && proc && !blacklisted.includes(proc)) {
      isGame = true;
    }

    if (isGame !== this.isGameActive) {
      this.isGameActive = isGame;
      this.emit('game-mode-changed', isGame);
    }
  }

  start() {
    if (this.child) return;

    try {
      this.launchUtcIso = this.launchUtcIso || new Date().toISOString();
      this.child = spawn('powershell.exe', [
        '-NoProfile',
        '-ExecutionPolicy', 'Bypass',
        '-File', this.scriptPath,
        '-ParentPid', String(process.pid),
        '-LaunchUtc', this.launchUtcIso
      ], {
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe']
      });

      this.child.stderr?.on('data', chunk => {
        const msg = chunk.toString('utf8').trim();
        if (msg) console.warn('[MediaController PS stderr]', msg.slice(0, 400));
      });

      this.child.stdin.on('error', () => { });

      const stdoutDecoder = new StringDecoder('utf8');
      this.child.stdout.on('data', chunk => {
        this.buffer += stdoutDecoder.write(chunk);
        let newlineIndex;
        while ((newlineIndex = this.buffer.indexOf('\n')) !== -1) {
          const line = this.buffer.slice(0, newlineIndex).trim();
          this.buffer = this.buffer.slice(newlineIndex + 1);
          if (line) {
            this.handleMessage(line);
          }
        }
        if (this.buffer.length > 6 * 1024 * 1024) {
          this.buffer = '';
        }
      });

      this.child.on('error', err => {
        console.warn('[MediaController] Error:', err.message);
        this.child = null;
        this.helperReady = false;
        this._resolveHelperReadyWaiters(false);
        this._failAllPendingRequests(err?.message || 'helper_error');
        this.emit('native-glass-invalidated', 'helper_error');
        if (!this.isStopping) {
          this.emit('helper-crashed', { reason: err.message || 'helper-error' });
          if (this.restartTimer) clearTimeout(this.restartTimer);
          this.restartTimer = setTimeout(() => {
            if (!this.isStopping) this.start();
          }, 4000);
        }
      });

      this.child.on('exit', (code, signal) => {
        this.child = null;
        this.helperReady = false;
        this._resolveHelperReadyWaiters(false);
        this._failAllPendingRequests(`helper_exited:${code ?? signal ?? 'unknown'}`);
        this.emit('native-glass-invalidated', 'helper_exit');
        if (!this.isStopping) {
          this.emit('helper-crashed', { code, signal, reason: `helper-exited:${code ?? signal ?? 'unknown'}` });
          if (this.restartTimer) clearTimeout(this.restartTimer);
          this.restartTimer = setTimeout(() => {
            if (!this.isStopping) this.start();
          }, 4000);
        }
      });
    } catch (e) {
      console.warn('[MediaController] Spawn failed:', e.message);
    }
    this._startFastWorker();
  }

  _startFastWorker() {
    if (this.fastWorker || this.isStopping) return;
    try {
      const fw = spawn('powershell.exe', [
        '-NoProfile',
        '-ExecutionPolicy', 'Bypass',
        '-File', this.fastScriptPath,
        '-ParentPid', String(process.pid)
      ], {
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe']
      });
      this.fastWorker = fw;
      fw.stderr?.on('data', chunk => {
        const msg = chunk.toString('utf8').trim();
        if (msg) console.warn('[MediaController FastWorker stderr]', msg.slice(0, 300));
      });
      fw.stdin.on('error', () => {});
      const fastDecoder = new StringDecoder('utf8');
      fw.stdout.on('data', chunk => {
        this.fastBuffer += fastDecoder.write(chunk);
        let nl;
        while ((nl = this.fastBuffer.indexOf('\n')) !== -1) {
          const line = this.fastBuffer.slice(0, nl).trim();
          this.fastBuffer = this.fastBuffer.slice(nl + 1);
          if (line) this._handleFastMessage(line);
        }
        if (this.fastBuffer.length > 256000) this.fastBuffer = '';
      });
      const failFast = (reason) => {
        if (this.fastWorker === fw) this.fastWorker = null;
        this.fastWorkerReady = false;
        for (const [reqId, entry] of this._fastPendingRequests.entries()) {
          try { if (entry.timer) clearTimeout(entry.timer); } catch {}
          try {
            const fbData = typeof entry.fallback === 'function' ? entry.fallback() : entry.fallback;
            entry.resolve({ ok: false, data: fbData, reason, timedOut: false, reqId });
          } catch {}
        }
        this._fastPendingRequests.clear();
        if (!this.isStopping) {
          if (this.fastRestartTimer) clearTimeout(this.fastRestartTimer);
          this.fastRestartTimer = setTimeout(() => {
            if (!this.isStopping) this._startFastWorker();
          }, 2500);
          if (typeof this.fastRestartTimer.unref === 'function') this.fastRestartTimer.unref();
        }
      };
      fw.on('error', (err) => failFast(err?.message || 'fast_worker_error'));
      fw.on('exit', (code, signal) => failFast(`fast_worker_exited:${code ?? signal ?? 'unknown'}`));
    } catch (e) {
      console.warn('[MediaController] FastWorker spawn failed:', e.message);
    }
  }

  _handleFastMessage(line) {
    try {
      const data = JSON.parse(line);
      if (data.fast_worker_ready) {
        this.fastWorkerReady = true;
        if (data.structDiag) {
          this.fastStructDiag = data.structDiag;
          if (data.structDiag.valid === false) {
            console.warn('[MediaController] FastWorker Win32 INPUT size mismatch:', JSON.stringify(data.structDiag));
          }
        }
        return;
      }
      if (data.reply && data.reply.reqId) {
        const rep = data.reply;
        const entry = this._fastPendingRequests.get(rep.reqId);
        if (entry) {
          this._fastPendingRequests.delete(rep.reqId);
          try { if (entry.timer) clearTimeout(entry.timer); } catch {}
          try {
            entry.resolve({
              ok: Boolean(rep.ok),
              status: String(rep.status || (rep.ok ? 'completed' : 'rejected')),
              data: rep.data !== undefined ? rep.data : null,
              reason: String(rep.reason || ''),
              timedOut: String(rep.status || '') === 'confirmation_timed_out',
              reqId: rep.reqId
            });
          } catch {}
        }
        return;
      }
      if (data.window_action_result) {
        this.emit('window-action-result', data.window_action_result);
      }
    } catch {}
  }

  _sendFastRequest(cmd, timeoutMs = 2000, fallback = null, prefix = 'fast', allowSlowFallback = true, slowOpts = {}) {
    if (!cmd) {
      const fbData = typeof fallback === 'function' ? fallback() : fallback;
      return Promise.resolve({ ok: false, status: 'not_dispatched', data: fbData, reason: 'invalid_command', timedOut: false });
    }
    const fw = this.fastWorker;
    if (!this.isStopping && this.fastWorkerReady && fw && fw.stdin && !fw.stdin.destroyed && fw.stdin.writable) {
      if (this._fastPendingRequests.size >= 48) {
        const fbData = typeof fallback === 'function' ? fallback() : fallback;
        return Promise.resolve({ ok: false, status: 'not_dispatched', data: fbData, reason: 'fast_queue_saturated', timedOut: false });
      }
      if (this._pendingRequests.size >= 96) {
      const fbData = typeof fallback === 'function' ? fallback() : fallback;
      return { ok: false, data: fbData, reason: 'request_queue_full', timedOut: false };
    }
    const reqId = this._nextReqId(prefix);
      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          const entry = this._fastPendingRequests.get(reqId);
          if (!entry) return;
          this._fastPendingRequests.delete(reqId);
          const fbData = typeof fallback === 'function' ? fallback() : fallback;
          resolve({ ok: false, status: 'confirmation_timed_out', data: fbData, reason: 'timeout', timedOut: true, reqId });
        }, Math.max(200, Number(timeoutMs || 2000)));
        if (typeof timer.unref === 'function') timer.unref();
        this._fastPendingRequests.set(reqId, { resolve, timer, fallback });
        try {
          fw.stdin.write(`r ${reqId} ${cmd}\n`);
        } catch (e) {
          const entry = this._fastPendingRequests.get(reqId);
          if (entry) {
            this._fastPendingRequests.delete(reqId);
            clearTimeout(entry.timer);
            const fbData = typeof fallback === 'function' ? fallback() : fallback;
            resolve({ ok: false, status: 'not_dispatched', data: fbData, reason: e?.message || 'fast_write_failed', timedOut: false, reqId });
          }
        }
      });
    }
    if (!allowSlowFallback) {
      const fbData = typeof fallback === 'function' ? fallback() : fallback;
      return Promise.resolve({ ok: false, status: 'not_dispatched', data: fbData, reason: 'fast_worker_unavailable', timedOut: false });
    }
    return this._sendRequest(cmd, timeoutMs, fallback, prefix, slowOpts);
  }

  _resolveHelperReadyWaiters(ready) {
    if (!this._helperReadyWaiters || this._helperReadyWaiters.size === 0) return;
    for (const finish of Array.from(this._helperReadyWaiters)) {
      try { finish(Boolean(ready)); } catch { }
    }
    this._helperReadyWaiters.clear();
  }

  waitForHelperReady(timeoutMs = 15000) {
    if (this.helperReady && this.child && this.child.stdin && !this.child.stdin.destroyed && this.child.stdin.writable) {
      return Promise.resolve(true);
    }
    if (this.isStopping || !this.child) {
      return Promise.resolve(false);
    }
    return new Promise((resolve) => {
      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this._helperReadyWaiters.delete(done);
        resolve(Boolean(ok));
      };
      const timer = setTimeout(() => done(false), Math.max(250, Number(timeoutMs || 15000)));
      if (typeof timer.unref === 'function') timer.unref();
      this._helperReadyWaiters.add(done);
    });
  }

  _enqueuePendingCommand(cmd) {
    if (!this.pendingCommands) this.pendingCommands = [];
    const trimmed = String(cmd || '').trim();
    if (!trimmed) return;
    const op = trimmed.split(/\s+/)[0];
    if (op === 'windows_get' || op === 'tray_get' || op === 'workarea_baseline_get' ||
        op === 'endpoints' || op === 'net' || op === 'bright') {
      if (this.pendingCommands.some(c => c.split(/\s+/)[0] === op)) return;
    } else if (op === 'raw_mouse_watch' || op === 'idle_pause' || op === 'taskbar_hide' || op === 'taskbar_show') {
      this.pendingCommands = this.pendingCommands.filter(c => c.split(/\s+/)[0] !== op);
    }
    if (this.pendingCommands.length >= 64) {
      this.pendingCommands.shift();
    }
    this.pendingCommands.push(trimmed);
  }

  sendCommand(cmd) {
    if (!cmd) return;
    if (this.helperReady && this.child && this.child.stdin && !this.child.stdin.destroyed && this.child.stdin.writable) {
      try {
        this.child.stdin.write(cmd + '\n');
      } catch (e) {
        console.warn('[MediaController] stdin write failed:', e?.message || e);
      }
    } else if (!this.isStopping) {
      this._enqueuePendingCommand(cmd);
    }
  }

  _nextReqId(prefix = 'r') {
    this._reqSeq = (this._reqSeq + 1) % 100000000;
    return `${prefix}_${this._reqSeq}_${Date.now().toString(36)}`;
  }

  _failAllPendingRequests(reason = 'native_helper_unavailable') {
    if (!this._pendingRequests || this._pendingRequests.size === 0) return;
    for (const [reqId, entry] of this._pendingRequests.entries()) {
      try { if (entry.timer) clearTimeout(entry.timer); } catch {}
      try {
        const fbData = typeof entry.fallback === 'function' ? entry.fallback() : entry.fallback;
        entry.resolve({ ok: false, data: fbData, reason, timedOut: false, reqId });
      } catch {}
    }
    this._pendingRequests.clear();
  }

  async _sendRequest(cmd, timeoutMs = 3000, fallback = null, prefix = 'req', opts = {}) {
    if (!cmd) {
      const fbData = typeof fallback === 'function' ? fallback() : fallback;
      return { ok: false, data: fbData, reason: 'invalid_command', timedOut: false };
    }
    if (this.isStopping || !this.child || !this.child.stdin || this.child.stdin.destroyed || !this.child.stdin.writable) {
      const fbData = typeof fallback === 'function' ? fallback() : fallback;
      return { ok: false, data: fbData, reason: 'native_helper_unavailable', timedOut: false };
    }
    if (!this.helperReady) {
      if (!opts || !opts.waitForReady) {
        const fbData = typeof fallback === 'function' ? fallback() : fallback;
        return { ok: false, data: fbData, reason: 'helper_not_ready', timedOut: false };
      }
      const ready = await this.waitForHelperReady(opts.readyTimeoutMs || 16000);
      if (!ready || this.isStopping || !this.helperReady || !this.child || !this.child.stdin || this.child.stdin.destroyed || !this.child.stdin.writable) {
        const fbData = typeof fallback === 'function' ? fallback() : fallback;
        return { ok: false, data: fbData, reason: 'helper_not_ready', timedOut: false };
      }
    }
    if (this._pendingRequests.size >= 96) {
      const fbData = typeof fallback === 'function' ? fallback() : fallback;
      return { ok: false, data: fbData, reason: 'request_queue_full', timedOut: false };
    }
    const reqId = this._nextReqId(prefix);
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        const entry = this._pendingRequests.get(reqId);
        if (!entry) return;
        this._pendingRequests.delete(reqId);
        const fbData = typeof fallback === 'function' ? fallback() : fallback;
        resolve({ ok: false, data: fbData, reason: 'timeout', timedOut: true, reqId });
      }, Math.max(200, Number(timeoutMs || 3000)));
      if (typeof timer.unref === 'function') timer.unref();
      this._pendingRequests.set(reqId, { resolve, timer, fallback });
      try {
        this.child.stdin.write(`r ${reqId} ${cmd}\n`);
      } catch (e) {
        const entry = this._pendingRequests.get(reqId);
        if (entry) {
          this._pendingRequests.delete(reqId);
          clearTimeout(entry.timer);
          const fbData = typeof fallback === 'function' ? fallback() : fallback;
          resolve({ ok: false, data: fbData, reason: e?.message || 'write_failed', timedOut: false, reqId });
        }
      }
    });
  }

  play() { this.sendCommand('play'); }
  pause() { this.sendCommand('pause'); }
  toggle() { this.sendCommand('toggle'); }
  next() { this.sendCommand('next'); }
  previous() { this.sendCommand('previous'); }
  seek(posMs) { this.sendCommand('seek ' + Math.round(posMs)); }
  setVolume(pct) { this.sendCommand(`vol ${Math.round(pct)}`); }
  setVolumeAsync(pct) { return this._sendRequest(`vol ${Math.round(pct)}`, 1500, { level: Math.round(pct) }, 'vol'); }
  toggleMute() { this.sendCommand(this.currentVolume.muted ? 'mute 0' : 'mute 1'); }
  toggleMuteAsync() {
    const nextMute = !this.currentVolume.muted;
    return this._sendRequest(`mute ${nextMute ? 1 : 0}`, 1500, { muted: nextMute }, 'mute');
  }
  extendNativeShownCooldown(ms = 2600) {
    const val = Math.max(400, Math.min(8000, Math.round(Number(ms) || 2600)));
    this.sendCommand(`native_cooldown ${val}`);
  }
  triggerStartMenu() { this.extendNativeShownCooldown(2600); this._sendFastRequest('start_menu', 2600, { target: 'start-menu' }, 'start', true, { waitForReady: true, readyTimeoutMs: 6000 }).catch(() => {}); }
  triggerStartMenuAsync() { this.extendNativeShownCooldown(2600); return this._sendFastRequest('start_menu', 2600, { target: 'start-menu' }, 'start', true, { waitForReady: true, readyTimeoutMs: 6000 }); }
  triggerSearch() { this.extendNativeShownCooldown(2200); this._sendFastRequest(`win_chord ${0x53}`, 2000, { target: 'search' }, 'search').catch(() => {}); }
  triggerSearchAsync() { this.extendNativeShownCooldown(2200); return this._sendFastRequest(`win_chord ${0x53}`, 2000, { target: 'search' }, 'search'); }
  searchIndex(query) {
    const q = String(query || '').trim();
    if (q.length < 2) return Promise.resolve([]);
    const b64 = Buffer.from(q, 'utf8').toString('base64');
    return this._sendRequest(`search_index ${b64}`, 3200, { items: [] }, 'sq')
      .then((res) => {
        if (Array.isArray(res?.data?.items)) return res.data.items;
        return Array.isArray(res?.data) ? res.data : [];
      });
  }
  getStartAppsAsync() {
    return this._sendRequest('get_start_apps', 9000, { items: [] }, 'apps')
      .then((res) => (Array.isArray(res?.data?.items) ? res.data.items : []));
  }
  triggerChevron() { this.extendNativeShownCooldown(2400); this._sendFastRequest(`win_chord ${0x42}`, 2000, { target: 'tray-chevron' }, 'chev').catch(() => {}); }
  triggerChevronAsync() { this.extendNativeShownCooldown(2400); return this._sendFastRequest(`win_chord ${0x42}`, 2000, { target: 'tray-chevron' }, 'chev'); }
  triggerActionCenter() { this.extendNativeShownCooldown(2400); this._sendFastRequest('action_center', 2000, { target: 'action-center' }, 'ac').catch(() => {}); }
  triggerActionCenterAsync() { this.extendNativeShownCooldown(2400); return this._sendFastRequest('action_center', 2000, { target: 'action-center' }, 'ac'); }
  hideTaskbar(includeSecondary = true, _releaseEdge = false) {
    this.sendCommand(`taskbar_hide ${includeSecondary ? 1 : 0} 0`);
  }
  showTaskbar() { this.sendCommand('taskbar_show'); }
  setTaskbarVisibility(visible, includeSecondary = true, releaseEdge = false) {
    const cmd = visible ? 'taskbar_show' : `taskbar_hide ${includeSecondary ? 1 : 0} ${releaseEdge ? 1 : 0}`;
    return this._sendRequest(
      cmd,
      9000,
      { ok: false, visible: Boolean(visible), total: 0, visibleCount: 0, reason: 'native_timeout' },
      'vis',
      { waitForReady: true, readyTimeoutMs: 16000 }
    )
      .then((res) => ({
        ok: Boolean(res.ok && res.data?.ok !== false),
        visible: res.data?.visible !== undefined ? Boolean(res.data.visible) : Boolean(visible),
        total: Number(res.data?.total || 0),
        visibleCount: Number(res.data?.visibleCount || 0),
        primaryTotal: Number(res.data?.primaryTotal || 0),
        primaryVisible: res.data?.primaryVisible !== undefined ? Boolean(res.data.primaryVisible) : null,
        secondaryTotal: Number(res.data?.secondaryTotal || 0),
        secondaryVisible: Number(res.data?.secondaryVisible || 0),
        partial: Boolean(res.data?.partial),
        releaseEdge: Boolean(res.data?.releaseEdge),
        reason: res.reason || res.data?.reason || '',
        timedOut: Boolean(res.timedOut)
      }));
  }
  getNativeTaskbarVisibilityAsync(includeSecondary = true) {
    return this._sendRequest(
      `taskbar_visibility_get ${includeSecondary ? 1 : 0}`,
      3500,
      { ok: false, total: 0, visibleCount: 0, visible: true, reason: 'native_timeout' },
      'vis_get',
      { waitForReady: true, readyTimeoutMs: 16000 }
    )
      .then((res) => ({
        ok: Boolean(res.ok && res.data?.ok !== false),
        total: Number(res.data?.total || 0),
        visibleCount: Number(res.data?.visibleCount || 0),
        visible: Boolean(res.data?.visible),
        primaryTotal: Number(res.data?.primaryTotal || 0),
        primaryVisible: res.data?.primaryVisible !== undefined ? Boolean(res.data.primaryVisible) : null,
        secondaryTotal: Number(res.data?.secondaryTotal || 0),
        secondaryVisible: Number(res.data?.secondaryVisible || 0),
        partial: Boolean(res.data?.partial),
        reason: res.reason || res.data?.reason || ''
      }));
  }
  syncAppBarsAsync(bars = []) {
    if (!Array.isArray(bars) || bars.length === 0) {
      return this.clearAppBarsAsync().then((res) => ({
        ok: Boolean(res.ok),
        data: { monitors: [] },
        reason: res.reason || ''
      }));
    }
    const payload = bars.map((b) => ({
      device: b.device,
      edge: b.edge,
      // AppBarSpec is a physical screen rectangle.  Do not collapse this to
      // abstract width/height: that loses negative monitor coordinates and
      // makes the PowerShell host receive an invalid 0x0 reservation.
      left: Math.round(Number(b.left) || 0),
      top: Math.round(Number(b.top) || 0),
      right: Math.round(Number(b.right) || 0),
      bottom: Math.round(Number(b.bottom) || 0),
      hwnd: b.hwnd ? String(b.hwnd) : '0',
    }));
    const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64');
    return this._sendRequest(`appbar_sync ${b64}`, 6000, { monitors: [] }, 'ab_sync', { waitForReady: true, readyTimeoutMs: 16000 });
  }
  pruneResources() {
    this.sendCommand('prune_resources');
  }
  queryRecycleBinAsync() {
    return this._sendRequest('recycle_bin_query', 3000, { itemCount: 0, totalBytes: 0, empty: true }, 'rb_q');
  }
  emptyRecycleBinAsync() {
    return this._sendRequest('recycle_bin_empty', 5000, { itemCount: 0, totalBytes: 0, empty: true }, 'rb_e');
  }
  clearAppBarsAsync() {
    return this._sendRequest('appbar_clear', 2500, { removed: 0 }, 'ab_clr', { waitForReady: true, readyTimeoutMs: 16000 });
  }
  requestWorkAreaBaseline() {
    this.sendCommand('workarea_baseline_get');
  }
  requestWorkAreaBaselineAsync() {
    return this._sendRequest(
      'workarea_baseline_get',
      2500,
      () => this.workAreaBaseline || { monitors: [], origAutoHide: false },
      'wb',
      { waitForReady: true, readyTimeoutMs: 16000 }
    );
  }
  restoreDesktopWorkArea() {
    this.sendCommand('appbar_clear');
  }
  restoreDesktopWorkAreaAsync() {
    return this.clearAppBarsAsync();
  }
  setRawMouseWatch(enable, epoch = 0, notchHwnd = '0') {
    const en = Boolean(enable);
    const ep = Math.max(0, Math.round(Number(epoch) || 0));
    const hw = /^\d+$/.test(String(notchHwnd || '').trim()) ? String(notchHwnd).trim() : '0';
    this._rawMouseWatchState = { enable: en, epoch: ep, notchHwnd: hw };
    this.sendCommand(`raw_mouse_watch ${en ? '1' : '0'} ${ep} ${hw}`);
  }
  setIdlePaused(paused) {
    this.sendCommand(`idle_pause ${paused ? '1' : '0'}`);
  }
  registerAppBar(hwnd, left, top, right, bottom, edge = 3) {
    if (hwnd) this.sendCommand(`appbar_register ${hwnd} ${Math.round(left)} ${Math.round(top)} ${Math.round(right)} ${Math.round(bottom)} ${edge}`);
  }
  unregisterAppBar(hwnd) {
    if (hwnd) this.sendCommand(`appbar_unregister ${hwnd}`);
  }
  setWindowGlass(hwnd, enabled, rects = [], radius = 16, topFlush = false, gradientColorHex = '0A101622') {
    if (!hwnd) return;
    if (!enabled || !Array.isArray(rects) || rects.length === 0) {
      this.sendCommand(`window_glass ${hwnd} 0`);
      return;
    }
    const flatRects = [];
    for (const r of rects) {
      if (!r) continue;
      flatRects.push(Math.round(r.x), Math.round(r.y), Math.round(r.w), Math.round(r.h));
    }
    if (flatRects.length < 4) {
      this.sendCommand(`window_glass ${hwnd} 0`);
      return;
    }
    const colHex = String(gradientColorHex || '0A101622').replace(/^0x/i, '');
    this.sendCommand(`window_glass ${hwnd} 1 ${Math.round(radius)} ${topFlush ? 1 : 0} ${colHex} ${flatRects.join(' ')}`);
  }
  setNativeAcrylic(hwnd, enabled, cornerPref = 0, gradientColorHex = '38201814', generation = 0) {
    this.setNativeAcrylicAsync(hwnd, enabled, cornerPref, gradientColorHex, generation).catch(() => {});
  }
  setNativeAcrylicAsync(hwnd, enabled, cornerPref = 0, gradientColorHex = '38201814', generation = 0, timeoutMs = 2000) {
    if (!hwnd) {
      return Promise.resolve({
        requestId: '',
        windowHandle: 0,
        generation: Number(generation) || 0,
        success: false,
        backend: 'css-fallback',
        nativeError: 'missing_hwnd',
        appliedCornerPreference: 0,
        appliedMaterial: 'none'
      });
    }
    const en = enabled ? 1 : 0;
    const cp = enabled ? Math.round(Number(cornerPref) || 0) : 0;
    const colHex = enabled ? String(gradientColorHex || '38201814').replace(/^0x/i, '') : '00000000';
    const gen = Math.max(0, Math.round(Number(generation) || 0));
    const fallback = {
      requestId: '',
      windowHandle: Number(hwnd) || 0,
      generation: gen,
      success: false,
      backend: 'css-fallback',
      nativeError: 'native_helper_unavailable',
      appliedCornerPreference: cp,
      appliedMaterial: 'none'
    };
    return this._sendRequest(`native_acrylic ${hwnd} ${en} ${cp} ${colHex} ${gen}`, timeoutMs, fallback, 'acrylic')
      .then((res) => {
        const d = (res && res.data && typeof res.data === 'object') ? res.data : fallback;
        const ok = Boolean(res?.ok && d.success !== false);
        return {
          requestId: String(d.requestId || res?.reqId || ''),
          windowHandle: Number(d.windowHandle ?? hwnd) || 0,
          generation: Number(d.generation ?? gen) || 0,
          success: ok,
          backend: ok ? String(d.backend || 'native-swca-hybrid') : 'css-fallback',
          nativeError: ok ? '' : String(d.nativeError || res?.reason || 'native_acrylic_failed'),
          appliedCornerPreference: Number(d.appliedCornerPreference ?? cp) || 0,
          appliedMaterial: String(d.appliedMaterial || (ok ? 'ACCENT_ENABLE_ACRYLICBLURBEHIND' : 'none'))
        };
      });
  }
  clipWindowRegionAsync(hwnd, widthPx, heightPx, radiusPx = 12) {
    if (!hwnd || !this.helperReady) return Promise.resolve({ ok: false, reason: 'helper_unavailable' });
    const w = Math.max(0, Math.round(Number(widthPx) || 0));
    const h = Math.max(0, Math.round(Number(heightPx) || 0));
    const r = Math.max(0, Math.round(Number(radiusPx) || 0));
    return this._sendRequest(`clip_rgn ${hwnd} ${w} ${h} ${r}`, 1200, { ok: false }, 'clip');
  }
  getRunningWindows() {
    this.sendCommand('windows_get');
  }
  getSystemTrayApps() {
    this.sendCommand('tray_get');
  }
  activateTrayApp(procName) {
    if (procName) this.sendCommand(`tray_activate ${procName}`);
  }
  activateTrayAppAsync(procName) {
    if (!procName) return Promise.resolve({ ok: false, data: null, reason: 'missing_proc' });
    return this._sendRequest(`tray_activate ${procName}`, 2000, { proc: procName }, 'tray');
  }
  quitTrayAppAsync(procName) {
    if (!procName) return Promise.resolve({ ok: false, data: null, reason: 'missing_proc' });
    return this._sendRequest(`tray_quit ${procName}`, 2000, { proc: procName, closed: false }, 'tquit');
  }
  toggleShowDesktop() { this._sendFastRequest('show_desktop', 2000, { target: 'show-desktop' }, 'desk').catch(() => {}); }
  toggleShowDesktopAsync() { return this._sendFastRequest('show_desktop', 2000, { target: 'show-desktop' }, 'desk'); }
  triggerTaskView() { this.extendNativeShownCooldown(2200); this._sendFastRequest('task_view', 2000, { target: 'task-view' }, 'tv').catch(() => {}); }
  triggerTaskViewAsync() { this.extendNativeShownCooldown(2200); return this._sendFastRequest('task_view', 2000, { target: 'task-view' }, 'tv'); }
  openRunDialog() { this.sendCommand('run_dialog'); }
  openRunDialogAsync() { return this._sendRequest('run_dialog', 2000, { target: 'run-dialog' }, 'run'); }
  getBatteryStatus() {
    return this._sendRequest('battery_get', 1500, { available: false, percent: 100, charging: true }, 'bat')
      .then((res) => res.data || { available: false, percent: 100, charging: true });
  }
  launchWithMonitorAsync(spec = {}) {
    if (!spec?.file) return Promise.resolve({ ok: false, data: null, reason: 'missing_launch_file' });
    const b64 = Buffer.from(JSON.stringify(spec), 'utf8').toString('base64');
    return this._sendFastRequest(`launch_mon ${b64}`, 3000, { target: String(spec.file) }, 'lmon', false);
  }
  moveNewWindowToMonitorAsync(hwnd, workBounds) {
    if (!hwnd || !workBounds) return Promise.resolve({ ok: false, data: null, reason: 'invalid_move_args' });
    const wx = Math.round(Number(workBounds.x) || 0);
    const wy = Math.round(Number(workBounds.y) || 0);
    const ww = Math.max(320, Math.round(Number(workBounds.width) || 800));
    const wh = Math.max(220, Math.round(Number(workBounds.height) || 600));
    return this._sendFastRequest(`move_new_window ${hwnd} ${wx} ${wy} ${ww} ${wh}`, 1600, { hwnd: String(hwnd), moved: false }, 'mwin', false);
  }
  windowActionAsync(action, hwnd, timeoutMs = 4000) {
    const cmdMap = {
      focus: 'window_focus',
      min: 'window_min',
      max: 'window_max',
      restore: 'window_restore',
      close: 'window_close',
      toggle: 'window_toggle'
    };
    const cmd = cmdMap[action];
    if (!cmd || !hwnd) {
      return Promise.resolve({ ok: false, data: null, reason: 'invalid_window_action', fallback: null });
    }
    const localReqId = this._nextReqId('wa');
    return this._sendFastRequest(`${cmd} ${hwnd} ${localReqId}`, timeoutMs, { hwnd: String(hwnd), action, state: '', isForeground: false }, 'wa')
      .then((res) => ({
        ok: Boolean(res.ok),
        status: String(res.status || (res.timedOut ? 'confirmation_timed_out' : (res.ok ? 'completed' : 'rejected'))),
        data: {
          hwnd: String(hwnd),
          action,
          state: String(res.data?.state || ''),
          isForeground: Boolean(res.data?.isForeground)
        },
        reason: res.reason || (res.ok ? '' : 'action_failed'),
        fallback: null
      }));
  }
  toggleWindow(hwnd) {
    if (hwnd) this.sendCommand(`window_toggle ${hwnd}`);
  }
  focusWindow(hwnd) {
    if (hwnd) this.sendCommand(`window_focus ${hwnd}`);
  }
  minimizeWindow(hwnd) {
    if (hwnd) this.sendCommand(`window_min ${hwnd}`);
  }
  maximizeWindow(hwnd) {
    if (hwnd) this.sendCommand(`window_max ${hwnd}`);
  }
  restoreWindow(hwnd) {
    if (hwnd) this.sendCommand(`window_restore ${hwnd}`);
  }
  closeWindow(hwnd) {
    if (hwnd) this.sendCommand(`window_close ${hwnd}`);
  }
  getWindowThumbnail(hwnd) {
    if (!hwnd) return Promise.resolve('');
    return this._sendRequest(`win_thumb ${String(hwnd)}`, 900, { dataUrl: '' }, 'thumb')
      .then((res) => String(res?.data?.dataUrl || ''));
  }
  refreshMaximizedWindows() {
    this.sendCommand('workarea_refresh_windows');
  }
  setNativeTaskbarAutoHide(enable) {
    this.sendCommand(`taskbar_autohide ${enable ? 1 : 0}`);
  }
  setNativeTaskbarAutoHideAsync(enable) {
    return this._sendRequest(`taskbar_autohide ${enable ? 1 : 0}`, 2500, { autoHide: Boolean(enable) }, 'ah');
  }
  getDarkModeAsync() {
    return this._sendRequest('dark_mode_get', 3500, { ok: false, dark: true }, 'dm_get')
      .then((res) => res?.data || { ok: false, dark: true });
  }
  setDarkModeAsync(wantDark) {
    const arg = wantDark === 'toggle' ? 'toggle' : (wantDark ? '1' : '0');
    return this._sendRequest(`dark_mode_set ${arg}`, 3500, { ok: false, dark: Boolean(wantDark) }, 'dm_set')
      .then((res) => res?.data || { ok: false, dark: Boolean(wantDark) });
  }
  sendWindowToBottom(hwnd) {
    if (!hwnd) return Promise.resolve({ ok: false });
    return this._sendRequest(`window_bottom ${hwnd}`, 1200, { ok: false }, 'wbot')
      .then((res) => res?.data || { ok: false });
  }
  getShellIconAsync(target, sizePx = 96) {
    const raw = String(target || '').trim();
    if (!raw) return Promise.resolve({ ok: false, iconData: '' });
    const b64 = Buffer.from(raw, 'utf8').toString('base64');
    return this._sendRequest(`shell_icon ${b64} ${Math.round(sizePx)}`, 3500, { iconData: '' }, 'sico')
      .then((res) => ({ ok: Boolean(res.ok && res.data?.iconData), iconData: res.data?.iconData || '' }));
  }
  getWindowIconAsync(hwnd, meta = {}, sizePx = 96) {
    const hwndStr = String(hwnd || '').trim();
    if (!/^\d+$/.test(hwndStr) || hwndStr === '0') {
      return Promise.resolve({ ok: false, iconData: '' });
    }
    const payload = {
      path: String(meta?.path || ''),
      aumid: String(meta?.aumid || ''),
      relaunchIcon: String(meta?.relaunchIcon || '')
    };
    const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64');
    return this._sendRequest(`window_icon ${hwndStr} ${Math.round(sizePx)} ${b64}`, 3500, { iconData: '' }, 'wico')
      .then((res) => ({ ok: Boolean(res.ok && res.data?.iconData), iconData: res.data?.iconData || '' }));
  }
  clearNativeIconCache(matchSubstring = '') {
    const needle = String(matchSubstring || '').trim();
    if (needle) {
      const b64 = Buffer.from(needle, 'utf8').toString('base64');
      return this._sendRequest(`clear_icon_cache ${b64}`, 1500, { cleared: false }, 'cic');
    }
    return this._sendRequest('clear_icon_cache', 1500, { cleared: false }, 'cic');
  }
  getNightLightStatus() {
    return this._sendRequest('nl_get', 1500, { success: false, active: false }, 'nl_g')
      .then((res) => res.data || { success: false, active: false });
  }
  setNightLightStatus(stateArg = 'toggle') {
    return this._sendRequest(`nl_set ${stateArg}`, 1500, { success: false, active: false }, 'nl_s')
      .then((res) => res.data || { success: false, active: false });
  }
  getPowerPlan() {
    return this._sendRequest('power_get', 1500, { success: false, mode: 'balanced' }, 'pm_g')
      .then((res) => res.data || { success: false, mode: 'balanced' });
  }
  setPowerPlan(mode = 'balanced') {
    return this._sendRequest(`power_set ${mode}`, 1500, { success: false, mode }, 'pm_s')
      .then((res) => res.data || { success: false, mode });
  }
  setEfficiencyMode(pid, enable) { if (pid !== undefined) this.sendCommand(`eco ${pid} ${enable ? 1 : 0}`); }
  getAudioDevices() { this.sendCommand('endpoints'); }
  getAudioDevicesAsync(timeoutMs = 1500) {
    return this._sendRequest('endpoints', timeoutMs, () => this.audioDevices, 'ep')
      .then((res) => (res.ok && res.data) ? res.data : (this.audioDevices || { defaultId: '', devices: [] }));
  }
  setAudioDevice(id) { if (id) this.sendCommand(`set_endpoint ${id}`); }
  setAudioDeviceAsync(id) {
    if (!id) return Promise.resolve({ ok: false, data: null, reason: 'missing_endpoint_id' });
    return this._sendRequest(`set_endpoint ${id}`, 2000, { id }, 'ep_s');
  }
  setDeviceVolume(flow, id, volume) {
    if (id && volume !== undefined) {
      const flowStr = flow === 'capture' ? 'capture' : 'render';
      this.sendCommand(`dev_vol ${flowStr} ${id} ${Math.round(volume)}`);
      if (this.audioDevices) {
        const list = flowStr === 'capture' ? this.audioDevices.capture : this.audioDevices.playback;
        const dev = list?.find(d => d.id === id);
        if (dev) dev.volume = Math.round(volume);
      }
    }
  }
  setDeviceMute(flow, id, mute) {
    if (id && mute !== undefined) {
      const flowStr = flow === 'capture' ? 'capture' : 'render';
      this.sendCommand(`dev_mute ${flowStr} ${id} ${mute ? 1 : 0}`);
      if (this.audioDevices) {
        const list = flowStr === 'capture' ? this.audioDevices.capture : this.audioDevices.playback;
        const dev = list?.find(d => d.id === id);
        if (dev) dev.muted = Boolean(mute);
      }
    }
  }

  _requestResponse(cmd, eventName, timeoutMs = 4500, fallback = null) {
    return this._sendRequest(cmd, timeoutMs, fallback, 'rr').then((res) => {
      if (res.data !== null && res.data !== undefined) return res.data;
      return typeof fallback === 'function' ? fallback() : fallback;
    });
  }

  getNetState() {
    return this._sendRequest('net', 2500, () => this.currentNet, 'net')
      .then((res) => (res.ok && res.data) ? res.data : this.currentNet);
  }

  setRadio(kind, on) {
    return this._sendRequest(`radio ${kind} ${on ? 1 : 0}`, 4500, { kind, on: Boolean(on), ok: false }, 'rad')
      .then((res) => res.data || { kind, on: Boolean(on), ok: false, why: res.reason });
  }

  pairBluetoothDevice(id) {
    if (!id) return Promise.resolve({ ok: false, why: 'missing_device_id' });
    const b64 = Buffer.from(String(id), 'utf8').toString('base64');
    return this._sendRequest(`bt_pair ${b64} 0`, 6500, { id, ok: false, paired: false, why: 'pairing_timeout' }, 'btp')
      .then((res) => res.data || { id, ok: false, paired: false, why: res.reason });
  }

  unpairBluetoothDevice(id) {
    if (!id) return Promise.resolve({ ok: false, why: 'missing_device_id' });
    const b64 = Buffer.from(String(id), 'utf8').toString('base64');
    return this._sendRequest(`bt_pair ${b64} 1`, 4500, { id, ok: false, paired: true, unpair: true, why: 'unpair_timeout' }, 'btu')
      .then((res) => res.data || { id, ok: false, paired: true, unpair: true, why: res.reason });
  }

  inspectFrontMenuAsync(hwnd = 0) {
    const h = String(hwnd || '0').trim();
    const arg = /^\d+$/.test(h) ? h : '0';
    return this._sendFastRequest(`front_menu_inspect ${arg}`, 900, { hasTarget: false, capabilities: {}, nativeMenus: {} }, 'fmi', false)
      .then((res) => res?.data || { hasTarget: false, capabilities: {}, nativeMenus: {} });
  }

  invokeFrontMenuCmdAsync(hwnd, cmdId) {
    const h = String(hwnd || '').trim();
    const cid = Math.round(Number(cmdId) || 0);
    if (!/^\d+$/.test(h) || h === '0' || cid <= 0) {
      return Promise.resolve({ ok: false, reason: 'invalid_front_menu_cmd' });
    }
    return this._sendFastRequest(`front_menu_cmd ${h} ${cid}`, 1200, { ok: false }, 'fmc', false)
      .then((res) => ({ ok: Boolean(res?.ok), reason: res?.reason || '', status: res?.status || '' }));
  }

  sendTargetKeysAsync(hwnd, vks = []) {
    const h = String(hwnd || '').trim();
    const list = Array.isArray(vks) ? vks.map(v => Math.round(Number(v) || 0)).filter(v => v > 0 && v < 256) : [];
    if (!/^\d+$/.test(h) || h === '0' || list.length === 0) {
      return Promise.resolve({ ok: false, reason: 'invalid_target_keys' });
    }
    return this._sendFastRequest(`target_keys ${h} ${list.join(' ')}`, 1400, { ok: false }, 'tk', false)
      .then((res) => ({ ok: Boolean(res?.ok), reason: res?.reason || '', status: res?.status || '' }));
  }

  scanWifiNetworks(activeScan = true) {
    return this._sendRequest(`wifi_scan ${activeScan ? 1 : 0}`, 9500, { ok: false, on: false, hasAdapter: true, networks: [], why: 'scan_timeout' }, 'wscan')
      .then((res) => res.data || { ok: false, on: false, hasAdapter: true, networks: [], why: res.reason });
  }

  connectWifi(ssidOrPayload) {
    if (!ssidOrPayload) return Promise.resolve({ ok: false });
    const raw = (typeof ssidOrPayload === 'object')
      ? JSON.stringify(ssidOrPayload)
      : String(ssidOrPayload);
    const b64 = Buffer.from(raw, 'utf8').toString('base64');
    const ssidLabel = (typeof ssidOrPayload === 'object') ? (ssidOrPayload.ssid || '') : String(ssidOrPayload);
    return this._sendRequest(`wifi_connect ${b64}`, 11500, { ok: false, ssid: ssidLabel, why: 'connect_timeout' }, 'wconn')
      .then((res) => res.data || { ok: false, ssid: ssidLabel, why: res.reason });
  }

  disconnectWifi() {
    return this._sendRequest('wifi_disconnect', 3500, { ok: false, disconnected: false }, 'wdisc')
      .then((res) => res.data || { ok: false, disconnected: false });
  }

  forgetWifi(ssid) {
    if (!ssid) return Promise.resolve({ ok: false });
    const b64 = Buffer.from(String(ssid), 'utf8').toString('base64');
    return this._sendRequest(`wifi_forget ${b64}`, 3500, { ok: false, ssid }, 'wfgt')
      .then((res) => res.data || { ok: false, ssid });
  }

  getBluetoothDevices(includeDiscoverable = false) {
    return this._sendRequest(`bt_list ${includeDiscoverable ? 1 : 0}`, 5500, { ok: false, on: false, paired: [], available: [], devices: [], why: 'bt_scan_timeout' }, 'btl')
      .then((res) => res.data || { ok: false, on: false, paired: [], available: [], devices: [], why: res.reason });
  }

  toggleBluetoothDevice(id, connect) {
    if (!id) return Promise.resolve({ ok: false, unsupportedAction: true, why: 'missing_device_id' });
    const b64 = Buffer.from(String(id), 'utf8').toString('base64');
    return this._sendRequest(`bt_toggle_dev ${b64} ${connect ? 1 : 0}`, 6000, { ok: false, id, unsupportedAction: true, why: 'bt_toggle_timeout' }, 'btt')
      .then((res) => res.data || { ok: false, id, unsupportedAction: true, why: res.reason });
  }

  getBrightnessInfo() {
    return this._sendRequest(
      'bright',
      1500,
      () => this.currentBrightnessInfo || { supported: true, level: this.currentBrightness },
      'brg'
    ).then((res) => res.data || this.currentBrightnessInfo || { supported: true, level: this.currentBrightness });
  }

  getBrightness() {
    return this.getBrightnessInfo().then((info) => Number(info?.level ?? this.currentBrightness));
  }

  setBrightness(pct) {
    const val = Math.max(0, Math.min(100, Math.round(pct)));
    this.currentBrightness = val;
    this.sendCommand(`bright ${val}`);
  }

  setBrightnessAsync(pct) {
    const val = Math.max(0, Math.min(100, Math.round(pct)));
    this.currentBrightness = val;
    return this._sendRequest(`bright ${val}`, 1500, { level: val, supported: this.currentBrightnessInfo?.supported ?? true }, 'brs');
  }

  getHotspotState() {
    return this._sendRequest('hotspot_get', 2500, { available: false, on: false }, 'hsg')
      .then((res) => res.data || { available: false, on: false });
  }

  toggleHotspot(on) {
    return this._sendRequest(`hotspot_set ${on ? 1 : 0}`, 5000, { ok: false, fallbackSettings: true }, 'hss')
      .then((res) => res.data || { ok: false, fallbackSettings: true });
  }

  getVpnList() {
    return this._sendRequest('vpn_list', 3000, { connections: [] }, 'vpnl')
      .then((res) => res.data || { connections: [] });
  }

  toggleVpn(name, connect) {
    if (!name) return Promise.resolve({ ok: false, fallbackSettings: true });
    const b64 = Buffer.from(String(name), 'utf8').toString('base64');
    return this._sendRequest(`vpn_toggle ${b64} ${connect ? 1 : 0}`, 6500, { ok: false, fallbackSettings: true }, 'vpnt')
      .then((res) => res.data || { ok: false, fallbackSettings: true });
  }

  triggerClipboard() { this.sendCommand(`win_chord ${0x56}`); }
  triggerClipboardAsync() { return this._sendRequest(`win_chord ${0x56}`, 2000, { target: 'clipboard' }, 'clip'); }
  triggerEmoji() { this.sendCommand(`win_chord ${0xBE}`); }
  triggerEmojiAsync() { return this._sendRequest(`win_chord ${0xBE}`, 2000, { target: 'emoji' }, 'emoji'); }
  triggerCast() { this.sendCommand(`win_chord ${0x4B}`); }
  triggerCastAsync() { return this._sendRequest(`win_chord ${0x4B}`, 2000, { target: 'cast' }, 'cast'); }
  triggerPowerMenu() { this.extendNativeShownCooldown(2200); this._sendFastRequest('power_menu', 2000, { target: 'power-menu' }, 'pm').catch(() => {}); }
  triggerPowerMenuAsync() { this.extendNativeShownCooldown(2200); return this._sendFastRequest('power_menu', 2000, { target: 'power-menu' }, 'pm'); }
  openWidgets() { this.extendNativeShownCooldown(2200); this._sendFastRequest('open_widgets', 2000, { target: 'widgets' }, 'wdg').catch(() => {}); }
  openWidgetsAsync() { this.extendNativeShownCooldown(2200); return this._sendFastRequest('open_widgets', 2000, { target: 'widgets' }, 'wdg'); }
  showDesktop() { this.toggleShowDesktop(); }

  syncDwmPreviews(slots, opts = {}) {
    if (!Array.isArray(slots) || slots.length === 0) {
      this.clearDwmPreviews();
      return Promise.resolve([]);
    }
    const gen = ++this._dwmPreviewGen;
    const ownerHwnd = opts?.ownerHwnd ? String(opts.ownerHwnd) : '0';
    const b64 = Buffer.from(JSON.stringify({ gen, ownerHwnd, slots }), 'utf8').toString('base64');
    return this._sendRequest(`dwm_preview_sync ${b64}`, 650, [], 'dwm')
      .then((res) => {
        if (gen !== this._dwmPreviewGen) return [];
        return Array.isArray(res?.data) ? res.data : [];
      });
  }

  clearDwmPreviews() {
    const gen = ++this._dwmPreviewGen;
    this.sendCommand(`dwm_preview_clear ${gen}`);
  }

  getAppJumpList(exe, title) {
    const localReqId = this._nextReqId('jl');
    const b64 = Buffer.from(JSON.stringify({ exe: exe || '', title: title || '' }), 'utf8').toString('base64');
    return this._sendRequest(`jump_list ${localReqId} ${b64}`, 1800, { items: [] }, 'jl')
      .then((res) => (Array.isArray(res?.data?.items) ? res.data.items : []));
  }
  getActiveNotifications(force = false) {
    const now = Date.now();
    if (!force && this._lastNotifsQueryTime && (now - this._lastNotifsQueryTime < 45000) && this.activeNotifications) {
      return Promise.resolve(this.activeNotifications);
    }
    return this._sendRequest('notifs_get', 1200, () => ({ count: this.activeNotifications?.length || 0 }), 'notifs')
      .then((res) => {
        if (res?.ok) this._lastNotifsQueryTime = Date.now();
        return this.activeNotifications || [];
      });
  }
  clearAllNotifications() {
    this.activeNotifications = [];
    this.sendCommand('notifs_clear');
  }
  removeNotification(id) {
    if (id !== undefined && id !== null) {
      this.activeNotifications = this.activeNotifications.filter(n => String(n.id) !== String(id));
      this.sendCommand(`notifs_remove ${id}`);
    }
  }

  handleMessage(line) {
    try {
      const data = JSON.parse(line);

      if (data.reply && data.reply.reqId) {
        const rep = data.reply;
        const entry = this._pendingRequests.get(rep.reqId);
        if (entry) {
          this._pendingRequests.delete(rep.reqId);
          try { if (entry.timer) clearTimeout(entry.timer); } catch {}
          try {
            entry.resolve({
              ok: Boolean(rep.ok),
              data: rep.data !== undefined ? rep.data : null,
              reason: String(rep.reason || ''),
              timedOut: false,
              reqId: rep.reqId
            });
          } catch {}
        }
        return;
      }

      if (data.helper_ready) {
        this.helperReady = true;
        this._resolveHelperReadyWaiters(true);
        if (this.pendingCommands && this.pendingCommands.length > 0) {
          const toFlush = [...this.pendingCommands];
          this.pendingCommands = [];
          for (const queuedCmd of toFlush) {
            this.sendCommand(queuedCmd);
          }
        }
        if (this._rawMouseWatchState?.enable) {
          this.setRawMouseWatch(
            true,
            this._rawMouseWatchState.epoch || 0,
            this._rawMouseWatchState.notchHwnd || '0'
          );
        }
        this.emit('native-glass-invalidated', 'helper_ready');
        this.emit('helper-ready');
        return;
      }

      if (data.raw_mouse_down) {
        this.emit('raw-mouse-down', data.raw_mouse_down);
        return;
      }

      if (data.appbar_pos_changed) {
        this.emit('appbar-pos-changed');
        return;
      }

      if (data.interactive_move && typeof data.interactive_move === 'object') {
        const mv = {
          active: Boolean(data.interactive_move.active),
          hwnd: String(data.interactive_move.hwnd || ''),
          screen: String(data.interactive_move.screen || ''),
          ts: Date.now()
        };
        this.isInteractiveMove = mv.active;
        this.emit('interactive-move-changed', mv);
        return;
      }

      if (data.shell_taskbar_recreated) {
        this.emit('shell-taskbar-recreated');
        return;
      }

      if (data.native_taskbar_shown) {
        this.emit('native-taskbar-shown', {
          primary: data.primary !== false
        });
        return;
      }

      if (data.taskbar_visibility) {
        this.emit('taskbar-visibility', data.taskbar_visibility);
        return;
      }

      if (data.window_action_result) {
        this.emit('window-action-result', data.window_action_result);
        return;
      }

      if (data.apps_catalog_changed) {
        this.emit('apps-catalog-changed', data.apps_catalog_changed);
        return;
      }

      if (data.workarea_baseline) {
        this.workAreaBaseline = data.workarea_baseline;
        this.emit('workarea-baseline', data.workarea_baseline);
        return;
      }

      // 0. Native Windows Radios & Net Status
      if (data.net) {
        this.currentNet = data.net;
        this.emit('net-changed', this.currentNet);
        return;
      }

      if (data.radio) {
        this.emit('radio-changed', data.radio);
        return;
      }

      if (data.wifi_list) {
        this.emit('wifi-list', data.wifi_list);
        return;
      }

      if (data.wifi_connect) {
        this.emit('wifi-connect', data.wifi_connect);
        return;
      }

      if (data.backdrop_tone) {
        this.emit('backdrop-tone-changed', data.backdrop_tone);
        return;
      }

      if (data.notch_backdrop_tone) {
        this.emit('notch-backdrop-tone-changed', data.notch_backdrop_tone);
        return;
      }

      if (data.wifi_forget) {
        this.emit('wifi-forget', data.wifi_forget);
        return;
      }

      if (data.search_index_results) {
        this.emit('search-index-results', data.search_index_results);
        return;
      }

      if (data.battery) {
        this.emit('battery-changed', data.battery);
        return;
      }

      if (data.bt_list) {
        this.emit('bt-list', data.bt_list);
        return;
      }

      if (data.bt_toggle_dev) {
        this.emit('bt-toggle-dev', data.bt_toggle_dev);
        return;
      }

      if (data.bt_pair) {
        this.emit('bt-pair', data.bt_pair);
        return;
      }

      if (data.wlan_event) {
        this.emit('wlan-event', data.wlan_event);
        return;
      }

      // 0b. Hardware Display Brightness
      if (data.brightnessInfo !== undefined) {
        const lvl = Number(data.brightnessInfo?.level ?? this.currentBrightness ?? 100);
        const supported = Boolean(data.brightnessInfo?.supported);
        this.currentBrightness = lvl;
        this.currentBrightnessInfo = { supported, level: lvl };
        this.emit('brightness-changed', this.currentBrightness);
        this.emit('brightness-info-changed', this.currentBrightnessInfo);
        return;
      }

      if (data.brightness !== undefined) {
        this.currentBrightness = Number(data.brightness);
        this.currentBrightnessInfo = { supported: true, level: this.currentBrightness };
        this.emit('brightness-changed', this.currentBrightness);
        this.emit('brightness-info-changed', this.currentBrightnessInfo);
        return;
      }

      if (data.os_transparency !== undefined) {
        this.osTransparency = Boolean(data.os_transparency);
        this.emit('os-transparency-changed', this.osTransparency);
        return;
      }

      if (data.hotspot) {
        this.emit('hotspot-state', data.hotspot);
        return;
      }

      if (data.hotspot_set) {
        this.emit('hotspot-set', data.hotspot_set);
        return;
      }

      if (data.vpn_list) {
        this.emit('vpn-list', data.vpn_list);
        return;
      }

      if (data.vpn_toggle) {
        this.emit('vpn-toggle', data.vpn_toggle);
        return;
      }

      // 0. Active Notifications list (authoritative live snapshot from Windows)
      if (data.notifications_list) {
        const freshList = Array.isArray(data.notifications_list) ? data.notifications_list : [];
        const seenIds = new Set();
        const deduped = [];
        for (const n of freshList) {
          if (!n || n.id === undefined || n.id === null) continue;
          const sid = String(n.id);
          if (seenIds.has(sid)) continue;
          seenIds.add(sid);
          deduped.push(n);
          if (deduped.length >= 50) break;
        }
        this.activeNotifications = deduped;
        this.emit('notifications-list', this.activeNotifications);
        return;
      }

      if (data.notifications_cleared) {
        this.activeNotifications = [];
        this.emit('notifications-cleared');
        return;
      }

      if (data.notification_removed !== undefined) {
        this.activeNotifications = this.activeNotifications.filter(n => String(n.id) !== String(data.notification_removed));
        this.emit('notification-removed', data.notification_removed);
        return;
      }

      // 0. Audio endpoints / output devices
      if (data.audioDevices) {
        this.audioDevices = data.audioDevices;
        this.emit('audio-devices-changed', this.audioDevices);
        return;
      }

      // 0. Native System Notifications
      if (data.notification) {
        if (!this.activeNotifications.some(n => String(n.id) === String(data.notification.id))) {
          this.activeNotifications.unshift(data.notification);
        }
        this.emit('notification', data.notification);
        return;
      }

      // 1. Front window (for Focus Guard and Game Detection)
      if (data.front) {
        this.lastFront = data.front;
        this.checkGameMode(this.lastIsD3D);
        this.emit('front-window', data.front);
        return;
      }

      // Live Running Windows List (for Taskbar)
      if (data.windows) {
        this.emit('running-windows-updated', data.windows);
        return;
      }

      // Live System Tray Apps (for Taskbar Overflow)
      if (data.tray_apps) {
        this.emit('system-tray-updated', data.tray_apps);
        return;
      }

      if (data.win_thumb) {
        this.emit('window-thumb', data.win_thumb);
        return;
      }

      if (data.dwm_preview_status !== undefined) {
        this.emit('dwm-preview-status', data.dwm_preview_status);
        return;
      }

      if (data.jump_list) {
        this.emit('jump-list', data.jump_list);
        return;
      }

      if (data.nl_state) {
        this.emit('nl-state', data.nl_state);
        return;
      }

      if (data.power_mode) {
        this.emit('power-mode', data.power_mode);
        return;
      }

      // 2. Hardware volume
      if ('volume' in data) {
        this.currentVolume = {
          level: Number(data.volume),
          muted: Boolean(data.muted)
        };
        this.emit('volume-changed', this.currentVolume);
        return;
      }

      // 3. Fullscreen / Game Mode
      if ('fullscreen' in data) {
        this.isFullScreen = Boolean(data.fullscreen);
        this.lastIsD3D = Boolean(data.isD3DGame);
        this.checkGameMode(this.lastIsD3D);
        this.emit('fullscreen-changed', {
          fullscreen: this.isFullScreen,
          isD3DGame: this.lastIsD3D,
          screen: data.screen || ''
        });
        return;
      }

      // 4. Media playback status
      if (data.active === false && data.title === undefined) {
        this.currentMedia = {
          active: false,
          title: '',
          artist: '',
          album: '',
          playing: false,
          duration: 0,
          position: 0,
          art: null
        };
        this.emit('media-changed', this.currentMedia);
        return;
      }
      if (data.title !== undefined) {
        let artUrl = null;
        if (data.art) {
          const buf = Buffer.from(data.art.slice(0, 8), 'base64');
          const type = buf[0] === 0x89 ? 'image/png' : buf[0] === 0xff ? 'image/jpeg' : 'image/png';
          artUrl = `data:${type};base64,${data.art}`;
        }
        const sameTrack = Boolean(
          this.currentMedia.title &&
          this.currentMedia.title === (data.title || '') &&
          this.currentMedia.artist === (data.artist || '')
        );

        this.currentMedia = {
          active: Boolean(data.playing || data.title),
          title: data.title || '',
          artist: data.artist || '',
          album: data.album || '',
          playing: Boolean(data.playing),
          duration: Number(data.duration || 0),
          position: Number(data.position || 0),
          app: data.app || 'Music',
          art: artUrl || (sameTrack ? this.currentMedia.art : null)
        };

        this.emit('media-changed', this.currentMedia);
      }
    } catch (e) {
      if (typeof line === 'string' && line.trim().startsWith('{')) {
        console.warn('[MediaController] Malformed JSON line from helper:', e?.message || e);
      }
    }
  }

  get pid() {
    return (this.child && !this.child.killed) ? this.child.pid : null;
  }

  stop() {
    try { if (this.helperReady) this.setRawMouseWatch(false, 0, '0'); } catch {}
    this.isStopping = true;
    this.helperReady = false;
    this.fastWorkerReady = false;
    this._resolveHelperReadyWaiters(false);
    this._failAllPendingRequests('controller_stopped');
    for (const [reqId, entry] of this._fastPendingRequests.entries()) {
      try { if (entry.timer) clearTimeout(entry.timer); } catch {}
      try {
        const fbData = typeof entry.fallback === 'function' ? entry.fallback() : entry.fallback;
        entry.resolve({ ok: false, data: fbData, reason: 'controller_stopped', timedOut: false, reqId });
      } catch {}
    }
    this._fastPendingRequests.clear();
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.fastRestartTimer) {
      clearTimeout(this.fastRestartTimer);
      this.fastRestartTimer = null;
    }
    if (this.fastWorker) {
      const fw = this.fastWorker;
      let fwTimer = null;
      const cancelFw = () => { if (fwTimer) { clearTimeout(fwTimer); fwTimer = null; } };
      try { fw.once('exit', cancelFw); } catch {}
      try {
        if (fw.stdin && !fw.stdin.destroyed && fw.stdin.writable) {
          fw.stdin.write('quit\n');
          fw.stdin.end();
        }
      } catch {}
      fwTimer = setTimeout(() => {
        fwTimer = null;
        try { if (!fw.killed) fw.kill(); } catch {}
      }, 600);
      if (typeof fwTimer.unref === 'function') fwTimer.unref();
      this.fastWorker = null;
    }
    if (this.child) {
      const ch = this.child;
      let forceTimer = null;
      const cancelForce = () => {
        if (forceTimer) {
          clearTimeout(forceTimer);
          forceTimer = null;
        }
      };
      try {
        ch.once('exit', cancelForce);
      } catch (err) {
        console.warn('[MediaController] stop listener failed:', err?.message || err);
      }
      try {
        if (ch.stdin && !ch.stdin.destroyed && ch.stdin.writable) {
          ch.stdin.write('quit\n');
          ch.stdin.end();
        }
      } catch (err) {
        console.warn('[MediaController] graceful quit failed:', err?.message || err);
      }
      forceTimer = setTimeout(() => {
        forceTimer = null;
        try {
          if (!ch.killed) ch.kill();
        } catch (err) {
          console.warn('[MediaController] force kill failed:', err?.message || err);
        }
      }, 1200);
      if (typeof forceTimer.unref === 'function') forceTimer.unref();
      this.child = null;
    }
    this.removeAllListeners();
  }

  dispose() {
    this.stop();
  }
}

module.exports = MediaSessionController;

