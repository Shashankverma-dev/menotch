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
    this.DEEP_IDLE_SECONDS = 120.0;     // NotchPixel: Gentle cache trim every 120s of quiet
    this.MAINTENANCE_SECONDS = 600.0;   // Threshold-gated cache maintenance every 10 min
    this.MEMORY_THRESHOLD_KB = 450 * 1024; // Only clear Chromium HTTP cache when process tree >= 450 MB working set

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
    this._startupPriorityTimer = setTimeout(() => {
      this._startupPriorityTimer = null;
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

    // 3. Threshold-gated maintenance every 10 minutes (only evicts HTTP cache if tree exceeds memory watermark)
    const secondsSinceMaintenance = (now - this._lastMaintenanceAt) / 1000.0;
    if (secondsSinceMaintenance >= this.MAINTENANCE_SECONDS) {
      this._lastMaintenanceAt = now;
      const report = this.getMemoryReport();
      this.trimAllProcesses(Boolean(report.overThreshold));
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

  getMemoryReport() {
    let totalWorkingSetKB = 0;
    let totalPrivateKB = 0;
    let processCount = 0;
    const byType = {};
    if (this.app && typeof this.app.getAppMetrics === 'function') {
      try {
        const metrics = this.app.getAppMetrics() || [];
        processCount = metrics.length;
        for (const m of metrics) {
          const ws = Number(m?.memory?.workingSetSize || 0);
          const priv = Number(m?.memory?.privateBytes || 0);
          totalWorkingSetKB += ws;
          totalPrivateKB += priv;
          const t = String(m?.type || 'Unknown');
          byType[t] = (byType[t] || 0) + ws;
        }
      } catch (_) {}
    }
    return {
      processCount,
      totalWorkingSetKB,
      totalWorkingSetMB: Math.round((totalWorkingSetKB / 1024) * 10) / 10,
      totalPrivateKB,
      totalPrivateMB: Math.round((totalPrivateKB / 1024) * 10) / 10,
      thresholdMB: Math.round(this.MEMORY_THRESHOLD_KB / 1024),
      overThreshold: totalWorkingSetKB >= this.MEMORY_THRESHOLD_KB,
      byType
    };
  }

  // Event/threshold-driven memory cleanup: notify renderers & taskbar manager to prune bounded caches;
  // only clears Chromium HTTP cache when memory exceeds threshold (no blind periodic global.gc()).
  trimAllProcesses(clearHttpCache = false) {
    const report = this.getMemoryReport();
    const shouldClearHttp = Boolean(clearHttpCache) && (report.processCount === 0 || report.overThreshold);

    // 1. Prune bounded taskbar & icon caches cleanly
    if (this.taskbarManager && typeof this.taskbarManager.pruneCaches === 'function') {
      try {
        this.taskbarManager.pruneCaches(report.overThreshold ? 'threshold' : 'idle-trim');
      } catch (_) {}
    }

    // 2. Instruct main renderer to drop unused cached canvas/DOM nodes
    const win = this.getMainWindow();
    if (win && !win.isDestroyed() && win.webContents && !win.webContents.isDestroyed()) {
      try {
        win.webContents.send('notch:trim-memory');
      } catch (_) { }
    }

    // 3. Threshold-gated Chromium HTTP/image cache flush prevents long-session RAM spikes without thrashing
    if (shouldClearHttp) {
      try {
        const { session } = require('electron');
        if (session && session.defaultSession && typeof session.defaultSession.clearCache === 'function') {
          session.defaultSession.clearCache().catch(() => {});
        }
      } catch (_) { }
    }
    return report;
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

    const mcPid = this.mediaController ? (this.mediaController.pid || this.mediaController.child?.pid) : null;
    if (mcPid) {
      this._allPids.add(mcPid);
    }

    const collectWindowMap = (winMap) => {
      if (!winMap || typeof winMap.values !== 'function') return;
      for (const w of winMap.values()) {
        if (w && !w.isDestroyed() && w.webContents && !w.webContents.isDestroyed()) {
          try {
            const p = w.webContents.getOSProcessId();
            if (p) this._allPids.add(p);
          } catch (_) {}
        }
      }
    };
    if (this.taskbarManager) {
      collectWindowMap(this.taskbarManager.windows);
      collectWindowMap(this.taskbarManager.popupWindows);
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
    if (this._startupPriorityTimer) {
      clearTimeout(this._startupPriorityTimer);
      this._startupPriorityTimer = null;
    }
    if (this._watchdogInterval) {
      clearInterval(this._watchdogInterval);
      this._watchdogInterval = null;
    }
  }
}

module.exports = NotchPixelResourceManager;
module.exports.NotchPixelResourceManager = NotchPixelResourceManager;
