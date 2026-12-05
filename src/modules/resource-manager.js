// =============================================================================
// MeNotch: NotchPixel Adaptive Resource Engine (Memory, CPU & Task Management)
// Reverse-Engineered from NotchPixel.App (TrimIfIdle, WarmingUp, PowerService)
// =============================================================================

class NotchPixelResourceManager {
  constructor(options = {}) {
    this.app = options.app;
    this.mediaController = options.mediaController;
    this.systemMonitor = options.systemMonitor;
    this.taskbarManager = options.taskbarManager || null;
    this.getMainWindow = options.getMainWindow || (() => null);

    // NotchPixel exact timing constants
    this.SOFT_IDLE_SECONDS = 5.0;       // NotchPixel: _trimSoon latch after 5s of quiet
    this.DEEP_IDLE_SECONDS = 120.0;     // NotchPixel: EmptyWorkingSet every 120s (2 min) of quiet
    this.MAINTENANCE_SECONDS = 600.0;   // NotchPixel: Full GC + working set trim every 10 min

    this._quietSince = Date.now();
    this._lastTrimAt = 0;
    this._lastMaintenanceAt = Date.now();
    this._isSoftIdle = false;
    this._isDeepIdle = false;
    this._isGameInFront = false;
    this._isOnBattery = false;

    this._watchdogInterval = null;
    this._allPids = new Set();
  }

  setBatteryMode(onBattery) {
    this._isOnBattery = Boolean(onBattery);
    this.SOFT_IDLE_SECONDS = this._isOnBattery ? 3.0 : 5.0;
  }

  init() {
    // Collect own PID
    this._allPids.add(process.pid);

    // Initial check of priority across all processes
    setTimeout(() => {
      this.disableEfficiencyModeAll();
    }, 3500);

    // Adaptive resource loop running every 3.5 seconds
    this._watchdogInterval = setInterval(() => {
      this._onWatchdogTick();
    }, 3500);
  }

  _sendToRenderer(channel, ...args) {
    try {
      const win = typeof this.getMainWindow === 'function' ? this.getMainWindow() : null;
      if (win && !win.isDestroyed() && win.webContents && !win.webContents.isDestroyed()) {
        win.webContents.send(channel, ...args);
      }
    } catch { }
  }

  // Equivalent to NotchPixel's WarmingUp() method: instantly wake & warm caches
  warmingUp() {
    const wasIdle = this._isSoftIdle || this._isDeepIdle;
    this._quietSince = Date.now();
    this._isSoftIdle = false;
    this._isDeepIdle = false;

    if (wasIdle) {
      this._sendToRenderer('notch:idle-state', false);
      // Re-assert normal priority and disable power throttling on wake
      this.disableEfficiencyModeAll();
      if (this.systemMonitor && typeof this.systemMonitor.setIntervalRate === 'function') {
        this.systemMonitor.setIntervalRate(3500);
      }
    }
  }

  touchActivity() {
    this.warmingUp();
  }

  // NotchPixel TrimIfIdle implementation
  _onWatchdogTick() {
    const now = Date.now();
    const quietSeconds = (now - this._quietSince) / 1000.0;

    // 0. Fullscreen Game / Exclusive 3D App Active: update telemetry at 1-second live rate for Cyber Game Bar HUD
    if (this._isGameInFront) {
      if (this.systemMonitor && typeof this.systemMonitor.setIntervalRate === 'function') {
        this.systemMonitor.setIntervalRate(1000);
      }
      return;
    }

    // 1. Stage 1: Soft Idle (3s battery / 5s AC quiet)
    if (quietSeconds >= this.SOFT_IDLE_SECONDS && !this._isSoftIdle) {
      this._isSoftIdle = true;
      this._sendToRenderer('notch:idle-state', true);
      // Pause hardware telemetry completely when collapsed & idle (0% CPU, 0 IPC)
      if (this.systemMonitor && !this.systemMonitor.isExpanded && !this.systemMonitor.isGameActive) {
        if (typeof this.systemMonitor.pause === 'function') {
          this.systemMonitor.pause();
        }
      }
    }

    // 2. Stage 2: Deep Idle (120 seconds quiet) -> Lean Memory Trim
    const secondsSinceLastTrim = (now - this._lastTrimAt) / 1000.0;
    if (quietSeconds >= this.DEEP_IDLE_SECONDS && secondsSinceLastTrim >= this.DEEP_IDLE_SECONDS) {
      this._isDeepIdle = true;
      this._lastTrimAt = now;
      this.trimAllProcesses(false);
    }

    // 3. Stage 3: Periodic 10-Minute Deep Maintenance (600 seconds) -> Full GC + Cache Clear
    const secondsSinceMaintenance = (now - this._lastMaintenanceAt) / 1000.0;
    if (secondsSinceMaintenance >= this.MAINTENANCE_SECONDS) {
      this._lastMaintenanceAt = now;
      this.trimAllProcesses(true);
    }
  }

  // Set normal process priority across all processes in MeNotch process group
  disableEfficiencyModeAll() {
    this._collectAllPids();
    const os = require('os');
    for (const pid of this._allPids) {
      if (pid) {
        try {
          os.setPriority(pid, os.constants.priority.PRIORITY_NORMAL);
        } catch (_) {}
      }
    }
  }

  // Safe memory cleanup: invoke V8 GC, notify renderer to release cached assets, and clear HTTP cache on deep maintenance
  // Never calls EmptyWorkingSet which causes Windows page fault freezes
  trimAllProcesses(clearHttpCache = false) {
    // 1. V8 garbage collection
    if (global.gc) {
      try { global.gc(); } catch (_) { }
    }

    // 2. Instruct renderer to drop unused cached canvas/DOM nodes
    const win = this.getMainWindow();
    if (win && !win.isDestroyed() && win.webContents && !win.webContents.isDestroyed()) {
      try {
        win.webContents.send('notch:trim-memory');
      } catch (_) { }
    }

    // 3. Periodic Chromium HTTP/image cache flush prevents long-session RAM growth
    if (clearHttpCache) {
      try {
        const { session } = require('electron');
        if (session && session.defaultSession && typeof session.defaultSession.clearCache === 'function') {
          session.defaultSession.clearCache().catch(() => {});
        }
      } catch (_) { }
    }
  }

  _collectAllPids() {
    this._allPids = new Set();
    this._allPids.add(process.pid);

    if (this.app && typeof this.app.getAppMetrics === 'function') {
      try {
        const metrics = this.app.getAppMetrics();
        for (const m of metrics) {
          if (m && m.pid) this._allPids.add(m.pid);
        }
      } catch (_) { }
    }

    const win = this.getMainWindow();
    if (win && !win.isDestroyed() && win.webContents && !win.webContents.isDestroyed()) {
      try {
        const rPid = win.webContents.getOSProcessId();
        if (rPid) this._allPids.add(rPid);
      } catch (_) { }
    }

    if (this.mediaController && this.mediaController.pid) {
      this._allPids.add(this.mediaController.pid);
    }

    const tbWin = this.taskbarManager ? this.taskbarManager.window : null;
    if (tbWin && !tbWin.isDestroyed() && tbWin.webContents && !tbWin.webContents.isDestroyed()) {
      try {
        const tbPid = tbWin.webContents.getOSProcessId();
        if (tbPid) this._allPids.add(tbPid);
      } catch (_) { }
    }
  }

  setGameInFront(isGameActive) {
    this._isGameInFront = Boolean(isGameActive);
    if (this._isGameInFront) {
      if (this.systemMonitor && typeof this.systemMonitor.setIntervalRate === 'function') {
        this.systemMonitor.setIntervalRate(1000);
      }
    } else {
      this.warmingUp();
    }
  }

  destroy() {
    if (this._watchdogInterval) {
      clearInterval(this._watchdogInterval);
      this._watchdogInterval = null;
    }
  }
}

module.exports = NotchPixelResourceManager;
module.exports.NotchPixelResourceManager = NotchPixelResourceManager;
