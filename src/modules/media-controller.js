// =============================================================================
// MeNotch: Native Windows Media, Focus & Game Mode Session Manager
// =============================================================================
const { spawn } = require('child_process');
const path = require('path');
const { EventEmitter } = require('events');

class MediaSessionController extends EventEmitter {
  constructor() {
    super();
    this.child = null;
    this.scriptPath = path.join(__dirname, 'media-session.ps1');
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
    this.currentNet = { wifi: { on: true, hasAdapter: true, ssid: '', bars: 4 }, bt: { on: true, devices: [] }, airplaneOn: false, internetLevel: 'None' };
    this.currentBrightness = 100;
    this.currentBrightnessInfo = { supported: true, level: 100 };
    this.osTransparency = true;
    this.isFullScreen = false;
    this.lastFront = null;
    this.lastIsD3D = false;
    this.isGameActive = false;
    this.isStopping = false;
    this.restartTimer = null;
    this.pendingCommands = [];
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

      this.child.stdout.on('data', chunk => {
        if (this.pendingCommands && this.pendingCommands.length > 0) {
          const toSend = [...this.pendingCommands];
          this.pendingCommands = [];
          for (const cmd of toSend) {
            this.sendCommand(cmd);
          }
        }
        this.buffer += chunk.toString('utf8');
        let newlineIndex;
        while ((newlineIndex = this.buffer.indexOf('\n')) !== -1) {
          const line = this.buffer.slice(0, newlineIndex).trim();
          this.buffer = this.buffer.slice(newlineIndex + 1);
          if (line) {
            this.handleMessage(line);
          }
        }
        if (this.buffer.length > 256000) {
          this.buffer = '';
        }
      });

      this.child.on('error', err => {
        console.warn('[MediaController] Error:', err.message);
        this.child = null;
        if (!this.isStopping) {
          if (this.restartTimer) clearTimeout(this.restartTimer);
          this.restartTimer = setTimeout(() => {
            if (!this.isStopping) this.start();
          }, 4000);
        }
      });

      this.child.on('exit', () => {
        this.child = null;
        if (!this.isStopping) {
          if (this.restartTimer) clearTimeout(this.restartTimer);
          this.restartTimer = setTimeout(() => {
            if (!this.isStopping) this.start();
          }, 4000);
        }
      });
    } catch (e) {
      console.warn('[MediaController] Spawn failed:', e.message);
    }
  }

  sendCommand(cmd) {
    if (this.child && this.child.stdin && !this.child.stdin.destroyed && this.child.stdin.writable) {
      try {
        this.child.stdin.write(cmd + '\n');
      } catch (e) { }
    } else {
      if (!this.pendingCommands) this.pendingCommands = [];
      this.pendingCommands.push(cmd);
    }
  }

  play() { this.sendCommand('play'); }
  pause() { this.sendCommand('pause'); }
  toggle() { this.sendCommand('toggle'); }
  next() { this.sendCommand('next'); }
  previous() { this.sendCommand('previous'); }
  seek(posMs) { this.sendCommand('seek ' + Math.round(posMs)); }
  setVolume(pct) { this.sendCommand(`vol ${Math.round(pct)}`); }
  toggleMute() { this.sendCommand(this.currentVolume.muted ? 'mute 0' : 'mute 1'); }
  triggerStartMenu() { this.sendCommand('start_menu'); }
  triggerSearch() { this.sendCommand(`win_chord ${0x53}`); }
  triggerChevron() { this.sendCommand(`win_chord ${0x42}`); }
  triggerActionCenter() { this.sendCommand('action_center'); }
  hideTaskbar(includeSecondary = true) { this.sendCommand(`taskbar_hide ${includeSecondary ? 1 : 0}`); }
  showTaskbar() { this.sendCommand('taskbar_show'); }
  setDesktopWorkArea(left, top, right, bottom) {
    this.sendCommand(`workarea_set ${Math.round(left)} ${Math.round(top)} ${Math.round(right)} ${Math.round(bottom)}`);
  }
  setDesktopWorkAreas(flatCoords = []) {
    if (Array.isArray(flatCoords) && flatCoords.length >= 4) {
      this.sendCommand(`workarea_set_all ${flatCoords.map(n => Math.round(n)).join(' ')}`);
    }
  }
  requestWorkAreaBaseline() {
    this.sendCommand('workarea_baseline_get');
  }
  restoreDesktopWorkArea() {
    this.sendCommand('workarea_restore');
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
  getRunningWindows() {
    this.sendCommand('windows_get');
  }
  getSystemTrayApps() {
    this.sendCommand('tray_get');
  }
  activateTrayApp(procName) {
    if (procName) this.sendCommand(`tray_activate ${procName}`);
  }
  toggleShowDesktop() {
    this.sendCommand('show_desktop');
  }
  triggerTaskView() {
    this.sendCommand('task_view');
  }
  openRunDialog() {
    this.sendCommand('run_dialog');
  }
  getBatteryStatus() {
    return this._requestResponse('battery_get', 'battery-changed', 1200, { available: false, percent: 100, charging: true });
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
    const key = String(hwnd);
    return new Promise((resolve) => {
      let done = false;
      const onThumb = (res) => {
        if (!done && res && String(res.hwnd) === key) {
          done = true;
          this.removeListener('window-thumb', onThumb);
          clearTimeout(timer);
          resolve(res.dataUrl || '');
        }
      };
      const timer = setTimeout(() => {
        if (!done) {
          done = true;
          this.removeListener('window-thumb', onThumb);
          resolve('');
        }
      }, 650);
      this.on('window-thumb', onThumb);
      this.sendCommand(`win_thumb ${key}`);
    });
  }
  refreshMaximizedWindows() {
    this.sendCommand('workarea_refresh_windows');
  }
  setNativeTaskbarAutoHide(enable) {
    this.sendCommand(`taskbar_autohide ${enable ? 1 : 0}`);
  }
  getNightLightStatus() {
    return this._requestResponse('nl_get', 'nl-state', 1500, { success: false, active: false });
  }
  setNightLightStatus(stateArg = 'toggle') {
    return this._requestResponse(`nl_set ${stateArg}`, 'nl-state', 1500, { success: false, active: false });
  }
  getPowerPlan() {
    return this._requestResponse('power_get', 'power-mode', 1500, { success: false, mode: 'balanced' });
  }
  setPowerPlan(mode = 'balanced') {
    return this._requestResponse(`power_set ${mode}`, 'power-mode', 1500, { success: false, mode });
  }
  trimWorkingSet(pid) { if (pid) this.sendCommand(`trim ${pid}`); }
  setEfficiencyMode(pid, enable) { if (pid !== undefined) this.sendCommand(`eco ${pid} ${enable ? 1 : 0}`); }
  getAudioDevices() { this.sendCommand('endpoints'); }
  getAudioDevicesAsync(timeoutMs = 900) {
    return this._requestResponse('endpoints', 'audio-devices-changed', timeoutMs, () => this.audioDevices);
  }
  setAudioDevice(id) { if (id) this.sendCommand(`set_endpoint ${id}`); }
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
    return new Promise((resolve) => {
      let resolved = false;
      const done = (payload) => {
        if (resolved) return;
        resolved = true;
        this.removeListener(eventName, onEv);
        clearTimeout(timer);
        resolve(payload);
      };
      const onEv = (data) => done(data);
      const timer = setTimeout(() => done(typeof fallback === 'function' ? fallback() : fallback), timeoutMs);
      this.once(eventName, onEv);
      this.sendCommand(cmd);
    });
  }

  getNetState() {
    return this._requestResponse('net', 'net-changed', 1200, () => this.currentNet);
  }

  setRadio(kind, on) {
    return this._requestResponse(`radio ${kind} ${on ? 1 : 0}`, 'radio-changed', 2500, { kind, on: Boolean(on), ok: false });
  }

  scanWifiNetworks() {
    return this._requestResponse('wifi_scan', 'wifi-list', 4500, { on: false, hasAdapter: true, networks: [] });
  }

  connectWifi(ssidOrPayload) {
    if (!ssidOrPayload) return Promise.resolve({ ok: false });
    const raw = (typeof ssidOrPayload === 'object')
      ? JSON.stringify(ssidOrPayload)
      : String(ssidOrPayload);
    const b64 = Buffer.from(raw, 'utf8').toString('base64');
    const ssidLabel = (typeof ssidOrPayload === 'object') ? (ssidOrPayload.ssid || '') : String(ssidOrPayload);
    return this._requestResponse(`wifi_connect ${b64}`, 'wifi-connect', 9000, { ok: false, ssid: ssidLabel });
  }

  disconnectWifi() {
    return this._requestResponse('wifi_disconnect', 'wifi-connect', 3000, { ok: false, disconnected: false });
  }

  forgetWifi(ssid) {
    if (!ssid) return Promise.resolve({ ok: false });
    const b64 = Buffer.from(String(ssid), 'utf8').toString('base64');
    return this._requestResponse(`wifi_forget ${b64}`, 'wifi-forget', 3000, { ok: false, ssid });
  }

  getBluetoothDevices() {
    return this._requestResponse('bt_list', 'bt-list', 3500, { on: false, devices: [] });
  }

  toggleBluetoothDevice(id, connect) {
    if (!id) return Promise.resolve({ ok: false, fallbackSettings: true });
    const b64 = Buffer.from(String(id), 'utf8').toString('base64');
    return this._requestResponse(`bt_toggle_dev ${b64} ${connect ? 1 : 0}`, 'bt-toggle-dev', 5000, { ok: false, fallbackSettings: true });
  }

  getBrightnessInfo() {
    return this._requestResponse(
      'bright',
      'brightness-info-changed',
      1200,
      () => this.currentBrightnessInfo || { supported: true, level: this.currentBrightness }
    );
  }

  getBrightness() {
    return this.getBrightnessInfo().then((info) => Number(info?.level ?? this.currentBrightness));
  }

  setBrightness(pct) {
    const val = Math.max(0, Math.min(100, Math.round(pct)));
    this.currentBrightness = val;
    this.sendCommand(`bright ${val}`);
  }

  getHotspotState() {
    return this._requestResponse('hotspot_get', 'hotspot-state', 2000, { available: false, on: false });
  }

  toggleHotspot(on) {
    return this._requestResponse(`hotspot_set ${on ? 1 : 0}`, 'hotspot-set', 4500, { ok: false, fallbackSettings: true });
  }

  getVpnList() {
    return this._requestResponse('vpn_list', 'vpn-list', 2500, { connections: [] });
  }

  toggleVpn(name, connect) {
    if (!name) return Promise.resolve({ ok: false, fallbackSettings: true });
    const b64 = Buffer.from(String(name), 'utf8').toString('base64');
    return this._requestResponse(`vpn_toggle ${b64} ${connect ? 1 : 0}`, 'vpn-toggle', 6000, { ok: false, fallbackSettings: true });
  }

  triggerClipboard() { this.sendCommand(`win_chord ${0x56}`); }
  triggerEmoji() { this.sendCommand(`win_chord ${0xBE}`); }
  triggerCast() { this.sendCommand(`win_chord ${0x4B}`); }
  triggerPowerMenu() { this.sendCommand('power_menu'); }
  openWidgets() { this.sendCommand('open_widgets'); }
  showDesktop() { this.sendCommand('show_desktop'); }

  syncDwmPreviews(slots) {
    if (!Array.isArray(slots) || slots.length === 0) {
      this.clearDwmPreviews();
      return Promise.resolve([]);
    }
    const b64 = Buffer.from(JSON.stringify(slots), 'utf8').toString('base64');
    return this._requestResponse(`dwm_preview_sync ${b64}`, 'dwm-preview-status', 450, []);
  }

  clearDwmPreviews() {
    this.sendCommand('dwm_preview_clear');
  }

  getAppJumpList(exe, title) {
    const reqId = `jl_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const b64 = Buffer.from(JSON.stringify({ exe: exe || '', title: title || '' }), 'utf8').toString('base64');
    return new Promise((resolve) => {
      let settled = false;
      const cleanup = () => {
        this.removeListener('jump-list', onMsg);
        clearTimeout(t);
      };
      const onMsg = (payload) => {
        if (payload && payload.reqId === reqId && !settled) {
          settled = true;
          cleanup();
          resolve(Array.isArray(payload.items) ? payload.items : []);
        }
      };
      const t = setTimeout(() => {
        if (!settled) {
          settled = true;
          cleanup();
          resolve([]);
        }
      }, 1500);
      this.on('jump-list', onMsg);
      this.sendCommand(`jump_list ${reqId} ${b64}`);
    });
  }
  getActiveNotifications(force = false) {
    const now = Date.now();
    if (!force && this._lastNotifsQueryTime && (now - this._lastNotifsQueryTime < 45000) && this.activeNotifications) {
      return Promise.resolve(this.activeNotifications);
    }
    return new Promise((resolve) => {
      this._lastNotifsQueryTime = now;
      let resolved = false;
      const onList = (list) => {
        if (!resolved) {
          resolved = true;
          this.removeListener('notifications-list', onList);
          clearTimeout(timer);
          resolve(list);
        }
      };
      const timer = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          this.removeListener('notifications-list', onList);
          resolve(this.activeNotifications || []);
        }
      }, 800);
      this.once('notifications-list', onList);
      this.sendCommand('notifs_get');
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

      if (data.helper_ready) {
        this.emit('helper-ready');
        return;
      }

      if (data.shell_taskbar_recreated) {
        this.emit('shell-taskbar-recreated');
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

      if (data.wifi_forget) {
        this.emit('wifi-forget', data.wifi_forget);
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

      // 0. Active Notifications list
      if (data.notifications_list) {
        const freshList = Array.isArray(data.notifications_list) ? data.notifications_list : [];
        const existingMap = new Map();
        freshList.forEach(n => {
          if (n && n.id) existingMap.set(String(n.id), n);
        });
        (this.activeNotifications || []).forEach(n => {
          if (n && n.id && !existingMap.has(String(n.id))) {
            freshList.unshift(n);
            existingMap.set(String(n.id), n);
          }
        });
        this.activeNotifications = freshList;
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
      if (data.title !== undefined) {
        let artUrl = null;
        if (data.art) {
          const buf = Buffer.from(data.art.slice(0, 8), 'base64');
          const type = buf[0] === 0x89 ? 'image/png' : buf[0] === 0xff ? 'image/jpeg' : 'image/png';
          artUrl = `data:${type};base64,${data.art}`;
        }

        this.currentMedia = {
          active: Boolean(data.playing || data.title),
          title: data.title || '',
          artist: data.artist || '',
          album: data.album || '',
          playing: Boolean(data.playing),
          duration: Number(data.duration || 0),
          position: Number(data.position || 0),
          app: data.app || 'Music',
          art: artUrl || this.currentMedia.art
        };

        this.emit('media-changed', this.currentMedia);
      }
    } catch (e) {
      // ignore non-json log lines
    }
  }

  get pid() {
    return (this.child && !this.child.killed) ? this.child.pid : null;
  }

  stop() {
    this.isStopping = true;
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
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
      try { ch.once('exit', cancelForce); } catch (_) { }
      try {
        this.sendCommand('quit');
        if (ch.stdin && !ch.stdin.destroyed) {
          ch.stdin.end();
        }
      } catch (_) { }
      forceTimer = setTimeout(() => {
        forceTimer = null;
        try { if (!ch.killed) ch.kill(); } catch (_) { }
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

