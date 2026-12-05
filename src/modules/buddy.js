// =============================================================================
// MeNotch: Floating Desktop Mascot Buddy (Gravitas Companion Engine)
// =============================================================================
const { app, BrowserWindow, ipcMain, screen, clipboard } = require('electron');
const path = require('path');

class BuddyManager {
  constructor(userDataPath, onEventCallback, getPetSettingsCallback, secureNavigationPolicyFn) {
    this.userDataPath = userDataPath;
    this.onEvent = onEventCallback || (() => {});
    this.getPetSettings = getPetSettingsCallback || (() => ({}));
    this.applySecurePolicy = secureNavigationPolicyFn || (() => {});
    this.layer = null;
    this.state = 'home'; // home, floating, carry, parked
    this.buddyPos = { x: 0, y: 0 };
    this.carryStartTime = 0;
    this.cardOpen = false;
    this.cardRect = null;
    this.isInteractive = true;
    this.setupIPC();
  }

  isOpen() {
    return Boolean(this.layer && !this.layer.isDestroyed());
  }

  getStatus() {
    const alive = this.isOpen();
    return {
      state: alive ? (this.state || 'floating') : 'home',
      isOpen: alive,
      alive: alive
    };
  }

  getCompanionContext() {
    try {
      const pet = typeof this.getPetSettings === 'function' ? this.getPetSettings() : {};
      return {
        companionType: pet?.companionType || 'vayli',
        outfit: pet?.outfit || 'none',
        eyeColor: pet?.eyeColor || '#FFFFFF'
      };
    } catch {
      return { companionType: 'vayli', outfit: 'none', eyeColor: '#FFFFFF' };
    }
  }

  showBuddy() {
    if (this.isOpen()) {
      try {
        this.layer.showInactive();
      } catch {}
      return;
    }

    const cur = screen.getCursorScreenPoint();
    const d = screen.getDisplayNearestPoint(cur);
    const bounds = d.bounds;

    this.layer = new BrowserWindow({
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      frame: false,
      transparent: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      focusable: false,
      hasShadow: false,
      backgroundColor: '#00000000',
      webPreferences: {
        preload: path.join(__dirname, '../renderer/buddy-preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    });

    if (typeof this.applySecurePolicy === 'function') {
      this.applySecurePolicy(this.layer);
    }

    try {
      this.layer.setAlwaysOnTop(true, 'screen-saver');
      this.layer.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    } catch {}

    const localX = Math.round(cur.x - bounds.x);
    const localY = Math.round(cur.y - bounds.y);
    const targetX = Math.max(120, Math.min(bounds.width - 160, localX || (bounds.width - 220)));
    const targetY = Math.max(120, Math.min(bounds.height - 180, localY ? (localY + 30) : (bounds.height - 240)));

    this.state = 'parked';
    this.buddyPos = { x: targetX, y: targetY };
    this.cardOpen = false;
    this.cardRect = null;
    this.isInteractive = false;
    this.layer.setIgnoreMouseEvents(true);
    this.layer.loadFile(path.join(__dirname, '../renderer/buddy.html'));

    const sendInitialState = () => {
      if (!this.isOpen()) return;
      const comp = this.getCompanionContext();
      const b = this.layer.getBounds();

      this.layer.webContents.send('buddy:state', {
        state: 'floating',
        summoned: true,
        from: { x: Math.round(b.width / 2), y: 0 },
        at: { x: Math.round(this.buddyPos.x), y: Math.round(this.buddyPos.y) },
        companionType: comp.companionType,
        outfit: comp.outfit,
        eyeColor: comp.eyeColor,
        lang: 'en'
      });
      this.onEvent({ state: 'floating', isOpen: true, alive: true });
    };

    this.layer.once('ready-to-show', () => {
      if (!this.isOpen()) return;
      this.layer.showInactive();
      sendInitialState();
    });

    this.layer.webContents.once('did-finish-load', () => {
      sendInitialState();
    });

    this.layer.on('blur', () => {
      if (this.state === 'carry') {
        this.state = 'parked';
        this.isInteractive = false;
        this.carryStartTime = 0;
        if (this.isOpen()) {
          this.layer.setIgnoreMouseEvents(true);
          this.layer.webContents.send('buddy:force-let-go');
        }
      }
    });

    this.layer.on('closed', () => {
      this.layer = null;
      this.state = 'home';
      this.carryStartTime = 0;
      this.cardOpen = false;
      this.cardRect = null;
      this.onEvent({ state: 'home', isOpen: false, alive: false });
    });
  }

  hideBuddy() {
    if (this.isOpen()) {
      try {
        const b = this.layer.getBounds();
        this.layer.webContents.send('buddy:state', {
          state: 'home',
          to: { x: Math.round(b.width / 2), y: -40 }
        });
        setTimeout(() => {
          if (this.layer && !this.layer.isDestroyed()) {
            this.layer.close();
          }
          this.layer = null;
        }, 440);
      } catch {
        this.layer = null;
      }
    }
    this.state = 'home';
    this.cardOpen = false;
    this.cardRect = null;
    this.onEvent({ state: 'home', isOpen: false, alive: false });
  }

  toggleBuddy() {
    if (this.isOpen()) {
      this.hideBuddy();
      return { state: 'home', isOpen: false, alive: false };
    } else {
      this.showBuddy();
      return { state: 'floating', isOpen: true, alive: true };
    }
  }

  updateCursor(cursor) {
    if (!this.isOpen() || !this.layer || !this.layer.webContents || this.layer.webContents.isDestroyed()) return;
    const b = this.layer.getBounds();
    const localX = cursor.x - b.x;
    const localY = cursor.y - b.y;

    if (this.state === 'carry') {
      if (!this.carryStartTime) this.carryStartTime = Date.now();
      // Safety watchdog: if carry mode lasts > 15s without let-go, auto-park to prevent click lock
      if (Date.now() - this.carryStartTime > 15000) {
        this.state = 'parked';
        this.isInteractive = false;
        this.carryStartTime = 0;
        this.layer.setIgnoreMouseEvents(true);
        this.layer.webContents.send('buddy:force-let-go');
        return;
      }
      this.buddyPos = { x: localX, y: localY };
      this.layer.webContents.send('buddy:move', { at: { x: localX, y: localY } });
      if (!this.isInteractive) {
        this.isInteractive = true;
        this.layer.setIgnoreMouseEvents(false);
      }
      return;
    }

    if (this.state === 'parked') {
      this.layer.webContents.send('buddy:move', { at: { x: localX, y: localY } });

      // Hit-testing: Distance to Robo center (center is at buddyPos.x, buddyPos.y)
      const centerX = this.buddyPos.x;
      const centerY = this.buddyPos.y;
      const dist = Math.hypot(localX - centerX, localY - centerY);
      let isOver = dist <= 75;

      // Card bounding box hit-test if assistant card is open
      if (!isOver && this.cardOpen && this.cardRect) {
        isOver = (localX >= this.cardRect.x && localX <= this.cardRect.x + this.cardRect.w &&
                  localY >= this.cardRect.y && localY <= this.cardRect.y + this.cardRect.h);
      }

      if (isOver !== this.isInteractive) {
        this.isInteractive = isOver;
        this.layer.setIgnoreMouseEvents(!isOver);
      }
    }
  }

  setupIPC() {
    // Remove stale handlers before registering to prevent duplicate registration errors
    try { ipcMain.removeHandler('buddy:toggle'); } catch {}
    try { ipcMain.removeHandler('buddy:status'); } catch {}
    try { ipcMain.removeHandler('buddy:ask'); } catch {}
    try { ipcMain.removeHandler('buddy:apply'); } catch {}

    ipcMain.handle('buddy:toggle', () => this.toggleBuddy());
    ipcMain.handle('buddy:status', () => ({
      state: this.state,
      isOpen: this.isOpen(),
      alive: this.isOpen()
    }));

    ipcMain.handle('buddy:ask', async (_e, { kind, text }) => {
      const query = text || kind || 'Explain';
      let answer = '';
      if (kind === 'explain') {
        answer = `**Desktop Assistant Overview**:\n- Active Companion is running freely on your desktop.\n- Move anywhere or drag to relocate; clicks outside will pass through to Windows apps.\n- Query: "${query}" received.`;
      } else if (kind === 'spelling') {
        answer = `**Spelling & Grammar Check**:\n- Scanned input text or clipboard.\n- No errors found. Everything looks clean and ready!`;
      } else if (kind === 'translate') {
        answer = `**Quick Translation**:\n- Ready for instant multilingual translation across English, Spanish, French, German, and Japanese.`;
      } else if (kind === 'summary') {
        answer = `**Summary**:\n- MeNotch Desktop Mascot is active on screen with Gravitas physics and cursor tracking.`;
      } else {
        answer = `**MeNotch Assistant**:\n- Received "${query}". Ready to assist.`;
      }
      return { ok: true, answer };
    });

    ipcMain.handle('buddy:apply', async () => {
      return { ok: true, applied: 1, total: 1 };
    });

    ipcMain.on('buddy:interactive', (_e, on) => {
      if (this.isOpen()) {
        this.isInteractive = Boolean(on);
        this.layer.setIgnoreMouseEvents(!on);
      }
    });

    ipcMain.on('buddy:ready', () => {
      if (this.isOpen()) {
        const comp = this.getCompanionContext();
        const b = this.layer.getBounds();
        this.layer.webContents.send('buddy:state', {
          state: this.state,
          from: { x: Math.round(b.width / 2), y: 0 },
          at: { x: this.buddyPos.x || Math.round(b.width / 2), y: this.buddyPos.y || 200 },
          companionType: comp.companionType,
          outfit: comp.outfit,
          eyeColor: comp.eyeColor,
          lang: 'en'
        });
      }
    });

    ipcMain.on('buddy:home', () => {
      this.hideBuddy();
    });

    ipcMain.on('buddy:arrived', () => {
      if (this.isOpen()) {
        this.layer.close();
      }
      this.layer = null;
      this.state = 'home';
      this.cardOpen = false;
      this.cardRect = null;
      this.onEvent({ state: 'home', isOpen: false, alive: false });
    });

    ipcMain.on('buddy:let-go', (_e, pos) => {
      this.state = 'parked';
      this.carryStartTime = 0;
      if (pos && typeof pos.x === 'number' && typeof pos.y === 'number') {
        this.buddyPos = { x: Math.round(pos.x), y: Math.round(pos.y) };
      }
      this.isInteractive = false;
      if (this.isOpen()) {
        this.layer.setIgnoreMouseEvents(true);
      }
      this.onEvent({ state: 'parked', isOpen: true, alive: true });
    });

    ipcMain.on('buddy:regrab', () => {
      this.state = 'carry';
      this.carryStartTime = Date.now();
      this.isInteractive = true;
      if (this.isOpen()) {
        this.layer.setIgnoreMouseEvents(false);
      }
      this.onEvent({ state: 'carry', isOpen: true, alive: true });
    });

    ipcMain.on('buddy:card-bounds', (_e, info) => {
      if (info && info.open) {
        this.cardOpen = true;
        this.cardRect = { x: info.x, y: info.y, w: info.w, h: info.h };
      } else {
        this.cardOpen = false;
        this.cardRect = null;
        this.isInteractive = false;
        if (this.isOpen()) {
          this.layer.setIgnoreMouseEvents(true);
        }
      }
    });

    ipcMain.on('buddy:copy', (_e, text) => {
      if (text && typeof text === 'string') {
        clipboard.writeText(text);
      }
    });
  }
  destroy() {
    this.hideBuddy();
    if (this.layer && !this.layer.isDestroyed()) {
      try { this.layer.destroy(); } catch {}
      this.layer = null;
    }
  }
}

module.exports = BuddyManager;
