// =============================================================================
// MeNotch: Authoritative Native Taskbar Window & Diagnostics Controller
// Single source of truth for BrowserWindow bounds, visibility, z-order,
// transition generation cancellation, and bounded native diagnostics.
// =============================================================================

const STATIC_CANVAS_MAX_HEIGHT = 660;
const MAX_DIAG_ENTRIES = 250;

class TaskbarWindowController {
  constructor() {
    this.diagEnabled = process.env.MENOTCH_NATIVE_DIAG === '1';
    this.diagRing = [];
    this.counters = {
      setBoundsCount: 0,
      skippedBoundsCount: 0,
      rejectedBoundsCount: 0,
      zOrderCount: 0,
      skippedZOrderCount: 0,
      showCount: 0,
      hideCount: 0
    };
    this.lastZOrderByDisplay = new Map(); // displayId -> string sig
    this.transitionGenByDisplay = new Map(); // displayId -> number
  }

  setDiagEnabled(enabled) {
    this.diagEnabled = Boolean(enabled);
  }

  getDiagSnapshot() {
    return {
      enabled: this.diagEnabled,
      counters: { ...this.counters },
      recent: this.diagRing.slice(-80)
    };
  }

  clearDiag() {
    this.diagRing.length = 0;
    for (const k of Object.keys(this.counters)) {
      this.counters[k] = 0;
    }
  }

  nextTransitionGen(displayId) {
    const next = (this.transitionGenByDisplay.get(displayId) || 0) + 1;
    this.transitionGenByDisplay.set(displayId, next);
    return next;
  }

  getTransitionGen(displayId) {
    return this.transitionGenByDisplay.get(displayId) || 0;
  }

  isTransitionCurrent(displayId, gen) {
    return (this.transitionGenByDisplay.get(displayId) || 0) === gen;
  }

  resetDisplay(displayId) {
    this.lastZOrderByDisplay.delete(displayId);
    this.transitionGenByDisplay.delete(displayId);
  }

  getCanvasHeightForDisplay(display) {
    const h = Number(display?.bounds?.height || 1080);
    return Math.min(STATIC_CANVAS_MAX_HEIGHT, Math.max(120, Math.round(h - 20)));
  }

  computeStaticCanvasBounds(display, tbCfg = {}) {
    if (!display || !display.bounds) return null;
    const { x, y, width, height } = display.bounds;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width) || !Number.isFinite(height)) {
      return null;
    }
    if (width < 200 || height < 120) return null;
    const isTop = tbCfg?.position === 'top';
    const canvasHeight = this.getCanvasHeightForDisplay(display);
    const winY = isTop ? Math.round(y) : Math.round(y + height - canvasHeight);
    return {
      x: Math.round(x),
      y: winY,
      width: Math.round(width),
      height: canvasHeight
    };
  }

  validateBounds(bounds, display) {
    if (!bounds || !display || !display.bounds) return false;
    const { x, y, width, height } = bounds;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width) || !Number.isFinite(height)) {
      return false;
    }
    if (width < 200 || height < 36) return false;
    const db = display.bounds;
    // Reject uninitialized (0,0) or off-monitor jumps outside display bounds
    if (Math.abs(x - db.x) > 4 || width > db.width + 8) return false;
    if (y < db.y - 4 || (y + height) > (db.y + db.height + 4)) return false;
    return true;
  }

  _recordDiag(entry) {
    if (!this.diagEnabled) return;
    this.diagRing.push({
      ts: Date.now(),
      ...entry
    });
    if (this.diagRing.length > MAX_DIAG_ENTRIES) {
      this.diagRing.splice(0, this.diagRing.length - MAX_DIAG_ENTRIES);
    }
  }

  _getHwndStr(win) {
    try {
      if (!win || win.isDestroyed()) return '0';
      const buf = win.getNativeWindowHandle();
      if (!buf || buf.length < 4) return '0';
      const val = buf.length >= 8 ? buf.readBigUInt64LE(0) : BigInt(buf.readUInt32LE(0));
      return val.toString();
    } catch (_) {
      return '0';
    }
  }

  commitBounds(displayId, win, nextBounds, display, eventName = 'updateBounds', moduleName = 'TaskbarManager') {
    if (!win || win.isDestroyed() || !nextBounds) return false;
    if (!this.validateBounds(nextBounds, display)) {
      this.counters.rejectedBoundsCount += 1;
      this._recordDiag({
        event: `${eventName}:rejected`,
        module: moduleName,
        displayId,
        hwnd: this._getHwndStr(win),
        reqBounds: nextBounds,
        monitorBounds: display?.bounds || null,
        workAreaBounds: display?.workArea || null,
        dpiScale: display?.scaleFactor || 1,
        apiResult: false
      });
      return false;
    }

    let cur = null;
    try {
      cur = win.getBounds();
    } catch (_) {
      return false;
    }

    if (
      cur &&
      cur.x === nextBounds.x &&
      cur.y === nextBounds.y &&
      cur.width === nextBounds.width &&
      cur.height === nextBounds.height
    ) {
      this.counters.skippedBoundsCount += 1;
      return false;
    }

    try {
      win.setBounds(nextBounds, false);
      this.counters.setBoundsCount += 1;
      let actual = null;
      try { actual = win.getBounds(); } catch (_) { }
      this._recordDiag({
        event: eventName,
        module: moduleName,
        displayId,
        hwnd: this._getHwndStr(win),
        prevBounds: cur,
        reqBounds: nextBounds,
        actualBounds: actual,
        monitorBounds: display?.bounds || null,
        workAreaBounds: display?.workArea || null,
        dpiScale: display?.scaleFactor || 1,
        apiResult: true
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  commitZOrder(displayId, win, alwaysOnTop, level = 'status', eventName = 'zOrder', moduleName = 'TaskbarManager') {
    if (!win || win.isDestroyed()) return false;
    const sig = alwaysOnTop ? `1:${level || 'normal'}` : '0';
    const prevSig = this.lastZOrderByDisplay.get(displayId) || null;
    if (prevSig === sig) {
      this.counters.skippedZOrderCount += 1;
      return false;
    }
    try {
      if (alwaysOnTop) {
        win.setAlwaysOnTop(true, level || 'status');
      } else {
        win.setAlwaysOnTop(false);
      }
      this.lastZOrderByDisplay.set(displayId, sig);
      this.counters.zOrderCount += 1;
      this._recordDiag({
        event: eventName,
        module: moduleName,
        displayId,
        hwnd: this._getHwndStr(win),
        prevZ: prevSig,
        newZ: sig,
        apiResult: true
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  commitVisibility(displayId, win, visible, eventName = 'visibility', moduleName = 'TaskbarManager') {
    if (!win || win.isDestroyed()) return false;
    let prevVis = false;
    try { prevVis = Boolean(win.isVisible()); } catch (_) { return false; }
    if (prevVis === Boolean(visible)) return false;

    try {
      if (visible) {
        win.showInactive();
        this.counters.showCount += 1;
      } else {
        win.hide();
        this.counters.hideCount += 1;
      }
      this._recordDiag({
        event: eventName,
        module: moduleName,
        displayId,
        hwnd: this._getHwndStr(win),
        prevVis,
        newVis: Boolean(visible),
        apiResult: true
      });
      return true;
    } catch (_) {
      return false;
    }
  }
}

module.exports = TaskbarWindowController;
