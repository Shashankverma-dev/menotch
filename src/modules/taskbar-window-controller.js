// =============================================================================
// MeNotch: Authoritative Native Taskbar Window & Diagnostics Controller
// Single source of truth for BrowserWindow bounds, visibility, z-order,
// transition generation cancellation, and bounded native diagnostics.
// =============================================================================

const DEFAULT_BAR_HEIGHT = 48;
const MAX_BAR_WINDOW_HEIGHT = 120;
const MAX_DIAG_ENTRIES = 250;
const MAC_MENU_BAR_METRICS = Object.freeze({
  height: 32,
  topInset: 0,
  horizontalInset: 0,
  bottomClearance: 0,
  cornerRadius: 0,
  menuFontSize: 12.5,
  statusIconSize: 15,
  activityArtworkSize: 22
});
const MAC_CONTROL_CENTER_METRICS = Object.freeze({
  width: 372,
  padding: 12,
  gap: 8,
  outerRadius: 22,
  tileRadius: 14,
  tileHeight: 60,
  sliderHeight: 42,
  mainHeight: 452,
  subViewHeight: 472
});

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

  _transitionKey(displayId, role = 'bar') {
    return `${displayId}:${role || 'bar'}`;
  }

  nextTransitionGen(displayId, role = 'bar') {
    const key = this._transitionKey(displayId, role);
    const next = (this.transitionGenByDisplay.get(key) || 0) + 1;
    this.transitionGenByDisplay.set(key, next);
    return next;
  }

  getTransitionGen(displayId, role = 'bar') {
    return this.transitionGenByDisplay.get(this._transitionKey(displayId, role)) || 0;
  }

  isTransitionCurrent(displayId, gen, role = 'bar') {
    return (this.transitionGenByDisplay.get(this._transitionKey(displayId, role)) || 0) === gen;
  }

  resetSurface(displayId, role = 'bar') {
    const key = `${displayId}:${role || 'bar'}`;
    this.lastZOrderByDisplay.delete(key);
    this.transitionGenByDisplay.delete(key);
    if (role === 'bar') {
      this.lastZOrderByDisplay.delete(displayId);
      this.transitionGenByDisplay.delete(displayId);
    }
  }

  resetDisplay(displayId) {
    this.lastZOrderByDisplay.delete(displayId);
    this.lastZOrderByDisplay.delete(`${displayId}:bar`);
    this.lastZOrderByDisplay.delete(`${displayId}:mac-dock`);
    this.lastZOrderByDisplay.delete(`${displayId}:popup`);
    this.lastZOrderByDisplay.delete(`${displayId}:popup:bar`);
    this.lastZOrderByDisplay.delete(`${displayId}:popup:mac-dock`);
    this.transitionGenByDisplay.delete(displayId);
    this.transitionGenByDisplay.delete(`${displayId}:bar`);
    this.transitionGenByDisplay.delete(`${displayId}:mac-dock`);
    this.transitionGenByDisplay.delete(`${displayId}:popup`);
    this.transitionGenByDisplay.delete(`${displayId}:popup:bar`);
    this.transitionGenByDisplay.delete(`${displayId}:popup:mac-dock`);
  }

  isMacTahoeDock(tbCfg = {}) {
    return String(tbCfg?.style || tbCfg?.look || '').toLowerCase() === 'macos-tahoe-dock';
  }

  getEffectivePosition(tbCfg = {}) {
    if (this.isMacTahoeDock(tbCfg)) {
      return 'top';
    }
    return tbCfg?.position === 'top' ? 'top' : 'bottom';
  }

  getWorkAreaReserveHeight(tbCfg = {}, opts = {}) {
    if (this.isMacTahoeDock(tbCfg)) {
      return MAC_MENU_BAR_METRICS.topInset + MAC_MENU_BAR_METRICS.height + MAC_MENU_BAR_METRICS.bottomClearance;
    }
    const rawH = Number(tbCfg?.barHeight !== undefined ? tbCfg.barHeight : tbCfg?.height);
    const baseH = Math.max(36, Math.min(72, Math.round(Number.isFinite(rawH) && rawH > 0 ? rawH : DEFAULT_BAR_HEIGHT)));
    const styleStr = String(tbCfg?.style || tbCfg?.look || 'dock').toLowerCase();
    const isFull = (styleStr === 'full' || styleStr === 'edge-to-edge') && !opts?.nativeFallbackOverlay;
    const outerPad = isFull ? 4 : 8;
    return Math.min(MAX_BAR_WINDOW_HEIGHT, baseH + outerPad);
  }

  getBarHeight(tbCfg = {}, opts = {}) {
    if (this.isMacTahoeDock(tbCfg)) {
      return MAC_MENU_BAR_METRICS.height;
    }
    return this.getWorkAreaReserveHeight(tbCfg, opts);
  }

  getCanvasHeightForDisplay(display, tbCfg = {}, opts = {}) {
    const h = Number(display?.bounds?.height || 1080);
    return Math.min(this.getBarHeight(tbCfg, opts), Math.max(30, Math.round(h - 20)));
  }

  // Authoritative Mac Dock geometry model:
  // Single source of truth shared across CSS layout, BrowserWindow bounds,
  // hit-testing, popup clearance, and native Win32 AppBar reservation.
  getMacDockMetrics(tbCfg = {}, display = null) {
    const iconSize = Math.max(28, Math.min(64, Number(tbCfg?.macDockIconSize) || 38));
    const capsuleHeight = Math.max(50, Math.min(80, Math.round(iconSize + 16)));
    const bottomClearance = 0;
    const topCanvasPad = 18;
    const sideShadowPad = 12;
    const reserveHeight = capsuleHeight + bottomClearance;
    const displayHeight = Number(display?.bounds?.height || 1080);
    const canvasHeight = Math.min(
      Math.max(66, reserveHeight + topCanvasPad),
      Math.max(66, Math.round(displayHeight - 20))
    );
    return {
      iconSize,
      capsuleHeight,
      bottomClearance,
      topCanvasPad,
      sideShadowPad,
      reserveHeight,
      canvasHeight
    };
  }

  getMacDockReserveHeight(tbCfg = {}) {
    return this.getMacDockMetrics(tbCfg).reserveHeight;
  }

  getMacDockCanvasHeight(display, tbCfg = {}) {
    return this.getMacDockMetrics(tbCfg, display).canvasHeight;
  }

  computeMacDockBounds(display, tbCfg = {}, opts = {}) {
    if (!this.isMacTahoeDock(tbCfg) || !display?.bounds) return null;
    const { x, y, width, height } = display.bounds;
    if (![x, y, width, height].every(Number.isFinite) || width < 200 || height < 120) return null;
    const m = this.getMacDockMetrics(tbCfg, display);
    const dockHeight = m.canvasHeight;
    const maxW = Math.max(160, Math.round(width - 16));
    const minW = Math.min(maxW, 180);
    const measuredCap = Number(opts?.capsuleWidth);
    let targetW;
    if (Number.isFinite(measuredCap) && measuredCap > 60) {
      targetW = Math.round(measuredCap + m.sideShadowPad * 2);
    } else {
      const iconGap = Math.max(2, Math.min(18, Number(tbCfg?.macDockIconSpacing) || 8));
      const estItems = Math.max(4, Number(opts?.itemCount) || 8);
      targetW = Math.round(estItems * (m.iconSize + iconGap + 4) + 52);
    }
    const winW = Math.max(minW, Math.min(maxW, targetW));
    const isLeft = (tbCfg?.macDockAlignment || tbCfg?.alignment) === 'left';
    const winX = isLeft ? Math.round(x + 8) : Math.round(x + Math.round((width - winW) / 2));
    return {
      x: winX,
      y: Math.round(y + height - dockHeight),
      width: winW,
      height: dockHeight
    };
  }

  computeMacDockBoundsFromPhysicalRect(display, physRect, tbCfg = {}, opts = {}) {
    const base = this.computeMacDockBounds(display, tbCfg, opts);
    if (!base || !display?.bounds || !physRect) return base;
    const left = Array.isArray(physRect) ? Number(physRect[0]) : Number(physRect.left ?? physRect.x);
    const top = Array.isArray(physRect) ? Number(physRect[1]) : Number(physRect.top ?? physRect.y);
    const right = Array.isArray(physRect) ? Number(physRect[2]) : Number(physRect.right ?? (left + Number(physRect.width)));
    const bottom = Array.isArray(physRect) ? Number(physRect[3]) : Number(physRect.bottom ?? (top + Number(physRect.height)));
    if (![left, top, right, bottom].every(Number.isFinite) || right <= left || bottom <= top) {
      return base;
    }
    if (typeof opts.screenToDipRect === 'function') {
      try {
        const dip = opts.screenToDipRect({
          x: Math.round(left),
          y: Math.round(top),
          width: Math.round(right - left),
          height: Math.round(bottom - top)
        });
        if (dip && Number.isFinite(dip.y) && Number.isFinite(dip.height) && dip.height >= 24) {
          const dockBottomDip = Math.round(dip.y + dip.height);
          const alignedY = Math.round(dockBottomDip - base.height);
          return {
            x: base.x,
            y: Math.max(Math.round(display.bounds.y), Math.min(Math.round(display.bounds.y + display.bounds.height - base.height), alignedY)),
            width: base.width,
            height: base.height
          };
        }
      } catch (_) {}
    }
    return base;
  }

  computeBarBounds(display, tbCfg = {}, opts = {}) {
    if (!display || !display.bounds) return null;
    const { x, y, width, height } = display.bounds;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width) || !Number.isFinite(height)) {
      return null;
    }
    if (width < 200 || height < 120) return null;
    const isTop = this.getEffectivePosition(tbCfg) === 'top';
    const barH = this.getCanvasHeightForDisplay(display, tbCfg, opts);

    // Offset away from native Windows taskbar if native is kept or fallback overlay is active
    let bottomNativeInset = Math.max(0, Math.round(Number(opts?.bottomNativeInset) || 0));
    let topNativeInset = Math.max(0, Math.round(Number(opts?.topNativeInset) || 0));
    if (opts?.avoidNativeWorkArea) {
      const wa = display.workArea;
      if (wa) {
        const calcBottom = Math.max(0, Math.round((y + height) - (wa.y + wa.height)));
        const calcTop = Math.max(0, Math.round(wa.y - y));
        if (!isTop && calcBottom > 0 && calcBottom <= 140) bottomNativeInset = Math.max(bottomNativeInset, calcBottom);
        if (isTop && calcTop > 0 && calcTop <= 140) topNativeInset = Math.max(topNativeInset, calcTop);
      }
      if (!isTop && bottomNativeInset === 0 && Number.isFinite(Number(opts?.fallbackBottomInset)) && opts.fallbackBottomInset > 0) {
        bottomNativeInset = Math.min(140, Math.round(Number(opts.fallbackBottomInset)));
      }
      if (isTop && topNativeInset === 0 && Number.isFinite(Number(opts?.fallbackTopInset)) && opts.fallbackTopInset > 0) {
        topNativeInset = Math.min(140, Math.round(Number(opts.fallbackTopInset)));
      }
    }

    const isMac = this.isMacTahoeDock(tbCfg);
    const winX = isMac ? Math.round(x + MAC_MENU_BAR_METRICS.horizontalInset) : Math.round(x);
    const winW = isMac ? Math.max(200, Math.round(width - (MAC_MENU_BAR_METRICS.horizontalInset * 2))) : Math.round(width);
    const winY = isTop
      ? Math.round(y + (isMac ? MAC_MENU_BAR_METRICS.topInset : topNativeInset))
      : Math.round(y + height - barH - bottomNativeInset);
    return {
      x: winX,
      y: Math.max(Math.round(y), Math.min(Math.round(y + height - barH), winY)),
      width: winW,
      height: barH
    };
  }

  computeStaticCanvasBounds(display, tbCfg = {}, opts = {}) {
    return this.computeBarBounds(display, tbCfg, opts);
  }

  computeBarBoundsFromPhysicalRect(display, physRect, tbCfg = {}, opts = {}) {
    if (!display || !display.bounds || !physRect) return this.computeBarBounds(display, tbCfg, opts);
    const left = Array.isArray(physRect) ? Number(physRect[0]) : Number(physRect.left ?? physRect.x);
    const top = Array.isArray(physRect) ? Number(physRect[1]) : Number(physRect.top ?? physRect.y);
    const right = Array.isArray(physRect) ? Number(physRect[2]) : Number(physRect.right ?? (left + Number(physRect.width)));
    const bottom = Array.isArray(physRect) ? Number(physRect[3]) : Number(physRect.bottom ?? (top + Number(physRect.height)));
    if (!Number.isFinite(left) || !Number.isFinite(top) || !Number.isFinite(right) || !Number.isFinite(bottom) || right <= left || bottom <= top) {
      return this.computeBarBounds(display, tbCfg, opts);
    }
    const base = this.computeBarBounds(display, tbCfg, opts);
    if (!base) return null;
    const isTop = this.getEffectivePosition(tbCfg) === 'top';
    const barH = this.getCanvasHeightForDisplay(display, tbCfg, opts);
    if (typeof opts.screenToDipRect === 'function') {
      try {
        const dip = opts.screenToDipRect({
          x: Math.round(left),
          y: Math.round(top),
          width: Math.round(right - left),
          height: Math.round(bottom - top)
        });
        if (dip && Number.isFinite(dip.y) && Number.isFinite(dip.height) && dip.height >= 24) {
          const isMac = this.isMacTahoeDock(tbCfg);
          const reservedH = Math.max(28, Math.round(dip.height));
          const alignedY = isTop
            ? Math.round(dip.y + (isMac ? MAC_MENU_BAR_METRICS.topInset : 0))
            : Math.round((dip.y + reservedH) - barH);
          return {
            x: isMac ? base.x : Math.round(Number.isFinite(dip.x) ? dip.x : base.x),
            y: Math.max(Math.round(display.bounds.y), Math.min(Math.round(display.bounds.y + display.bounds.height - barH), alignedY)),
            width: isMac ? base.width : Math.round(dip.width > 0 ? dip.width : base.width),
            height: barH
          };
        }
      } catch (_) {}
    }
    return base;
  }

  computePopupBounds(display, barBounds, popupReq = {}) {
    if (!display || !display.bounds) return null;
    const db = display.bounds;
    const bb = barBounds || this.computeBarBounds(display, { position: popupReq?.position || 'bottom' });
    const isTop = popupReq.position === 'top' || (popupReq.position !== 'bottom' &&
      bb && bb.y <= db.y + Math.round(db.height * 0.25));
    const padX = 8;
    const gapY = Math.max(2, Math.min(20, Math.round(Number(popupReq?.gapY ?? 6))));

    const maxW = Math.max(120, Math.round(db.width - padX * 2));
    const reqW = Math.max(100, Math.round(Number(popupReq?.width) || 360));
    const width = Math.min(maxW, reqW);

    const barTotalH = bb ? bb.height : 64;
    const reserveH = Number(popupReq?.dockReserveHeight) > 0
      ? Math.min(barTotalH, Math.max(32, Math.round(Number(popupReq.dockReserveHeight))))
      : barTotalH;
    const barTop = bb ? (isTop ? bb.y : (bb.y + barTotalH - reserveH)) : (db.y + db.height - 64);
    const barBottom = bb ? (isTop ? (bb.y + reserveH) : (bb.y + barTotalH)) : (db.y + 64);
    const availAbove = Math.max(80, barTop - (db.y + 8) - gapY);
    const availBelow = Math.max(80, (db.y + db.height - 8) - barBottom - gapY);
    const maxH = isTop ? availBelow : availAbove;
    const reqH = Math.max(popupReq?.asTooltip ? 24 : 40, Math.round(Number(popupReq?.height) || 320));
    const height = Math.min(maxH, reqH);

    let anchorCenterX = Number(popupReq?.anchorScreenX);
    if (!Number.isFinite(anchorCenterX)) {
      const localAnchorX = Number(popupReq?.anchorX);
      if (Number.isFinite(localAnchorX)) {
        anchorCenterX = (bb ? bb.x : db.x) + localAnchorX;
      } else {
        anchorCenterX = db.x + Math.round(db.width / 2);
      }
    }

    const align = popupReq?.align || 'center';
    let winX;
    if (align === 'tray') {
      winX = Math.round(db.x + db.width - width - padX);
    } else if (align === 'left') {
      winX = Math.round(anchorCenterX);
    } else if (align === 'right') {
      winX = Math.round(anchorCenterX - width);
    } else {
      winX = Math.round(anchorCenterX - width / 2);
    }
    const minX = Math.round(db.x + padX);
    const maxX = Math.round(db.x + db.width - width - padX);
    winX = Math.max(minX, Math.min(Math.max(minX, maxX), winX));

    let winY = isTop
      ? Math.round(barBottom + gapY)
      : Math.round(barTop - height - gapY);
    const minY = Math.round(db.y + 4);
    const maxY = Math.round(db.y + db.height - height - 4);
    winY = Math.max(minY, Math.min(Math.max(minY, maxY), winY));

    return { x: winX, y: winY, width, height };
  }

  validateBarBounds(bounds, display) {
    if (!bounds || !display || !display.bounds) return false;
    const { x, y, width, height } = bounds;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width) || !Number.isFinite(height)) {
      return false;
    }
    if (width < 200 || height < 28 || height > MAX_BAR_WINDOW_HEIGHT + 24) return false;
    const db = display.bounds;
    if (x < db.x - 4 || (x + width) > (db.x + db.width + 4) || width < Math.max(200, Math.round(db.width - 40))) return false;
    if (y < db.y - 4 || (y + height) > (db.y + db.height + 4)) return false;
    return true;
  }

  validatePopupBounds(bounds, display) {
    if (!bounds || !display || !display.bounds) return false;
    const { x, y, width, height } = bounds;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width) || !Number.isFinite(height)) {
      return false;
    }
    if (width < 48 || height < 24) return false;
    const db = display.bounds;
    if (x < db.x - 4 || (x + width) > (db.x + db.width + 4)) return false;
    if (y < db.y - 4 || (y + height) > (db.y + db.height + 4)) return false;
    return true;
  }

  validateMacDockBounds(bounds, display) {
    if (!bounds || !display || !display.bounds) return false;
    const { x, y, width, height } = bounds;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width) || !Number.isFinite(height)) {
      return false;
    }
    if (width < 120 || height < 40 || height > MAX_BAR_WINDOW_HEIGHT + 40) return false;
    const db = display.bounds;
    if (x < db.x - 4 || (x + width) > (db.x + db.width + 4)) return false;
    if (y < db.y - 4 || (y + height) > (db.y + db.height + 4)) return false;
    return true;
  }

  validateBounds(bounds, display, isPopupOrOpts = false) {
    if (isPopupOrOpts && typeof isPopupOrOpts === 'object') {
      if (isPopupOrOpts.isPopup) return this.validatePopupBounds(bounds, display);
      if (isPopupOrOpts.isMacDock) return this.validateMacDockBounds(bounds, display);
      return this.validateBarBounds(bounds, display);
    }
    return isPopupOrOpts ? this.validatePopupBounds(bounds, display) : this.validateBarBounds(bounds, display);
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
    } catch (err) {
      console.warn('[TaskbarWindowController] _getHwndStr failed:', err?.message || err);
      return '0';
    }
  }

  commitBounds(displayId, win, nextBounds, display, eventName = 'updateBounds', moduleName = 'TaskbarManager', opts = {}) {
    if (!win || win.isDestroyed() || !nextBounds) return false;
    const isPopup = Boolean(opts?.isPopup);
    const isMacDock = Boolean(opts?.isMacDock) || String(eventName || '').includes('mac-dock');
    if (!this.validateBounds(nextBounds, display, { isPopup, isMacDock })) {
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
    } catch (err) {
      console.warn('[TaskbarWindowController] current getBounds failed:', err?.message || err);
      return false;
    }

      const isFracDpi = Boolean(display && Number(display.scaleFactor || 1) % 1 !== 0);
      const dpiTol = isFracDpi ? 1 : 0;
      if (
        cur &&
        Math.abs(cur.x - nextBounds.x) <= dpiTol &&
        Math.abs(cur.y - nextBounds.y) <= dpiTol &&
        Math.abs(cur.width - nextBounds.width) <= dpiTol &&
        Math.abs(cur.height - nextBounds.height) <= dpiTol
      ) {
        this.counters.skippedBoundsCount += 1;
        return false;
      }

      try {
        win.setBounds(nextBounds, false);
        this.counters.setBoundsCount += 1;
        let actual = null;
        try {
          actual = win.getBounds();
          const retryTol = Math.max(2, dpiTol + 1);
          if (actual && (
            Math.abs(actual.x - nextBounds.x) > retryTol ||
            Math.abs(actual.y - nextBounds.y) > retryTol ||
            Math.abs(actual.width - nextBounds.width) > retryTol ||
            Math.abs(actual.height - nextBounds.height) > retryTol
          )) {
            win.setBounds(nextBounds, false);
            actual = win.getBounds();
          }
        } catch (err) {
          console.warn('[TaskbarWindowController] actual getBounds failed:', err?.message || err);
        }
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
    } catch (err) {
      console.warn('[TaskbarWindowController] commitBounds setBounds failed:', err?.message || err);
      return false;
    }
  }

  commitPopupBounds(displayId, win, nextBounds, display, eventName = 'popupBounds', moduleName = 'TaskbarManager') {
    return this.commitBounds(displayId, win, nextBounds, display, eventName, moduleName, { isPopup: true });
  }

  commitZOrder(displayId, win, alwaysOnTop, level = 'status', eventName = 'zOrder', moduleName = 'TaskbarManager', role = 'bar', relativeLevel = 0) {
    if (!win || win.isDestroyed()) return false;
    const key = `${displayId}:${role}`;
    const rel = alwaysOnTop ? Math.max(0, Math.trunc(Number(relativeLevel) || 0)) : 0;
    const sig = alwaysOnTop ? `1:${level || 'normal'}:${rel}` : '0';
    const prevSig = this.lastZOrderByDisplay.get(key) || null;
    this.windowZOrder ||= new WeakMap();
    if (prevSig === sig && this.windowZOrder.get(win) === sig) {
      this.counters.skippedZOrderCount += 1;
      return false;
    }
    try {
      if (alwaysOnTop) {
        if (rel > 0) win.setAlwaysOnTop(true, level || 'status', rel);
        else win.setAlwaysOnTop(true, level || 'status');
      } else {
        win.setAlwaysOnTop(false);
      }
      this.lastZOrderByDisplay.set(key, sig);
      this.windowZOrder.set(win, sig);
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
    } catch (err) {
      console.warn('[TaskbarWindowController] commitZOrder failed:', err?.message || err);
      return false;
    }
  }

  commitVisibility(displayId, win, visible, eventName = 'visibility', moduleName = 'TaskbarManager') {
    if (!win || win.isDestroyed()) return false;
    let prevVis = false;
    try { prevVis = Boolean(win.isVisible()); } catch (err) {
      console.warn('[TaskbarWindowController] isVisible check failed:', err?.message || err);
      return false;
    }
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
    } catch (err) {
      console.warn('[TaskbarWindowController] commitVisibility failed:', err?.message || err);
      return false;
    }
  }
}

module.exports = TaskbarWindowController;
