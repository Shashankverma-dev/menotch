// =============================================================================
// MeNotch: Focus Timer & Stopwatch (EventEmitter Enabled)
// =============================================================================
const { EventEmitter } = require('events');

class TimerManager extends EventEmitter {
  constructor(onTickCallback) {
    super();
    this.onTick = onTickCallback || (() => {});
    
    // Focus Timer state
    this.focusDuration = 25 * 60; // 25 min default
    this.focusRemaining = this.focusDuration;
    this.focusRunning = false;
    this.focusInterval = null;

    // Stopwatch state
    this.stopwatchElapsed = 0;
    this.stopwatchRunning = false;
    this.stopwatchInterval = null;
    this.stopwatchStart = 0;
  }

  // --- Focus Timer ---
  startFocus(minutes = 25) {
    if (this.focusRunning) return;
    const mins = Number.isFinite(Number(minutes)) && Number(minutes) > 0 ? Number(minutes) : 25;
    const targetSeconds = Math.round(mins * 60);
    if (this.focusDuration !== targetSeconds || this.focusRemaining <= 0 || this.focusRemaining > targetSeconds) {
      this.focusDuration = targetSeconds;
      this.focusRemaining = targetSeconds;
    }
    this.focusRunning = true;
    this.focusEndAt = Date.now() + this.focusRemaining * 1000;

    this.focusInterval = setInterval(() => {
      const rem = Math.max(0, Math.ceil((this.focusEndAt - Date.now()) / 1000));
      this.focusRemaining = rem;
      if (rem > 0) {
        this.emitTick();
      } else {
        this.pauseFocus();
        this.emitTick({ finished: true });
      }
    }, 500);
    this.emitTick();
  }

  pauseFocus() {
    this.focusRunning = false;
    if (this.focusInterval) {
      clearInterval(this.focusInterval);
      this.focusInterval = null;
    }
    this.emitTick();
  }

  resetFocus(minutes = 25) {
    this.pauseFocus();
    this.focusDuration = minutes * 60;
    this.focusRemaining = this.focusDuration;
    this.emitTick();
  }

  // --- Stopwatch ---
  startStopwatch() {
    if (this.stopwatchRunning) return;
    this.stopwatchRunning = true;
    this.stopwatchStart = Date.now() - this.stopwatchElapsed;

    this.stopwatchInterval = setInterval(() => {
      this.stopwatchElapsed = Date.now() - this.stopwatchStart;
      this.emitTick();
    }, 100);
    this.emitTick();
  }

  pauseStopwatch() {
    this.stopwatchRunning = false;
    if (this.stopwatchInterval) {
      clearInterval(this.stopwatchInterval);
      this.stopwatchInterval = null;
    }
    this.emitTick();
  }

  resetStopwatch() {
    this.pauseStopwatch();
    this.stopwatchElapsed = 0;
    this.emitTick();
  }

  getState() {
    return {
      focus: {
        remaining: this.focusRemaining,
        duration: this.focusDuration,
        running: this.focusRunning,
        formatted: this.formatTime(this.focusRemaining)
      },
      stopwatch: {
        elapsed: this.stopwatchElapsed,
        running: this.stopwatchRunning,
        formatted: this.formatStopwatch(this.stopwatchElapsed)
      }
    };
  }

  formatTime(totalSeconds) {
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  formatStopwatch(ms) {
    const totalSecs = Math.floor(ms / 1000);
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    const tenths = Math.floor((ms % 1000) / 100);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
  }

  emitTick(extra = {}) {
    const data = { ...this.getState(), ...extra };
    try {
      this.onTick(data);
    } catch (_) {}
    super.emit('tick', data);
  }

  // Preserve backwards compatibility for callers calling .emit()
  emit(event, ...args) {
    if (typeof event === 'object' || event === undefined) {
      return this.emitTick(event || {});
    }
    return super.emit(event, ...args);
  }

  dispose() {
    this.pauseFocus();
    this.pauseStopwatch();
    this.removeAllListeners();
  }
}

module.exports = TimerManager;
