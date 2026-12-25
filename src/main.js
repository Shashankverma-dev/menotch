// =============================================================================
// MeNotch: Main Electron Process (Unified Super Notch - Vayli 18-Tool & TwoCode)
// =============================================================================
const { app, BrowserWindow, screen, ipcMain, globalShortcut, Tray, Menu, nativeImage, powerMonitor, dialog, clipboard, Notification, shell, session } = require('electron');
const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { createDefaultSettings, normalizeSettings, loadSettingsFileSafely } = require('./modules/settings-schema');
const { parseLnkFile } = require('./modules/lnk-parser');

// Normal well-behaved process priority to ensure zero system lag or foreground starvation
try {
  os.setPriority(process.pid, os.constants.priority.PRIORITY_NORMAL);
} catch (_) { }

// Guard against pipe closures when parent consoles detach
try {
  process.stdout?.on?.('error', (err) => { if (err && err.code === 'EPIPE') return; });
  process.stderr?.on?.('error', (err) => { if (err && err.code === 'EPIPE') return; });
} catch (_) { }

// Standard Chromium switches for lean transparent desktop overlays (zero forced GC or unsafe flags)
app.commandLine.appendSwitch('disable-extensions');
app.commandLine.appendSwitch('disable-component-extensions-with-background-pages');
app.commandLine.appendSwitch('disable-features', 'AudioServiceOutOfProcess,SpareRendererForSitePerProcess,Translate,OptimizationHints,MediaRouter,InterestFeedContentSuggestions,CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('disk-cache-size', '16777216');
app.commandLine.appendSwitch('disable-breakpad');
app.commandLine.appendSwitch('disable-component-update');
app.commandLine.appendSwitch('enable-gpu-rasterization');

app.name = 'MeNotch';

let logFile = '';
function getLogFilePath() {
  if (!logFile) {
    try {
      const userData = app.getPath('userData');
      if (userData) logFile = path.join(userData, 'exit_reason.log');
    } catch (err) { }
    if (!logFile) logFile = path.join(__dirname, '..', 'exit_reason.log');
  }
  return logFile;
}

let lastLogMsg = '';
let lastLogTime = 0;
function logExit(msg) {
  try {
    const targetFile = getLogFilePath();
    const now = Date.now();
    // Rate-limit identical error messages to prevent disk spam
    if (msg === lastLogMsg && (now - lastLogTime < 5000)) return;
    lastLogMsg = msg;
    lastLogTime = now;

    // Cap log file at 1MB to prevent disk bloat
    if (fs.existsSync(targetFile)) {
      try {
        const stat = fs.statSync(targetFile);
        if (stat.size > 1024 * 1024) {
          fs.writeFileSync(targetFile, `[${new Date().toISOString()}] Log truncated (size exceeded 1MB)\n`, 'utf8');
        }
      } catch (err) { }
    }
    fs.appendFileSync(targetFile, `[${new Date().toISOString()}] ${msg}\n`, 'utf8');
  } catch (err) { }
}

let servicesShutdownDone = false;
function shutdownServices() {
  if (servicesShutdownDone) return;
  servicesShutdownDone = true;
  try { flushSettingsSync?.(); } catch (_) {}
  try { globalShortcut.unregisterAll(); } catch (_) {}
  try { resourceManager?.destroy?.(); } catch (_) {}
  try { screenTimeTracker?.destroy?.(); } catch (_) {}
  try { timerManager?.dispose?.(); } catch (_) {}
  try { taskbarManager?.restoreForShutdown?.(); } catch (_) {}
  try { taskbarManager?.destroy?.(); } catch (err) { console.warn('[MeNotch] taskbarManager.destroy failed:', err?.message || err); }
  try { widgetManager?.destroy?.(); } catch (_) {}
  try { clipboardManager?.stop?.(); } catch (_) {}
  try { dropServer?.stop?.(); } catch (_) {}
  try { aiMonitor?.stop?.(); } catch (_) {}
  try { systemMonitor?.stop?.(); } catch (_) {}
  try { notificationWatcher?.stop?.(); } catch (_) {}
  try { downloadWatcher?.stop?.(); } catch (_) {}
  try { buddyManager?.destroy?.(); } catch (_) {}
  try { focusGuard?.destroy?.(); } catch (_) {}
}

let quitInProgress = false;
function waitForWorkersAndExit(onDone) {
  const waiters = [];
  if (mediaController?.child && !mediaController.child.killed) waiters.push(mediaController.child);
  if (mediaController?.rustWorker && !mediaController.rustWorker.killed) waiters.push(mediaController.rustWorker);
  let remaining = waiters.length;
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    onDone();
  };
  if (remaining === 0) {
    setTimeout(finish, 20);
    return;
  }
  const timer = setTimeout(finish, 1600);
  if (typeof timer.unref === 'function') timer.unref();
  const onOne = () => {
    remaining -= 1;
    if (remaining <= 0) {
      clearTimeout(timer);
      finish();
    }
  };
  for (const w of waiters) {
    try { w.once('exit', onOne); } catch (_) { onOne(); }
  }
}

function requestAppQuit() {
  if (quitInProgress) return;
  quitInProgress = true;
  isAppQuitting = true;
  logExit(`quit:start win=${BrowserWindow.getAllWindows().length} ps=${Boolean(mediaController?.child)} rust=${Boolean(mediaController?.rustWorker)}`);
  try { flushSettingsSync?.(); } catch (_) {}
  logExit('quit:settings-flushed');
  shutdownServices();
  try { mediaController?.stop?.(); } catch (err) { console.warn('[MeNotch] mediaController.stop failed:', err?.message || err); }
  logExit('quit:services-stopped');
  try { if (tray && !tray.isDestroyed?.()) { tray.destroy(); tray = null; } } catch (_) {}
  try {
    for (const w of BrowserWindow.getAllWindows()) {
      try { if (w && !w.isDestroyed()) w.close(); } catch (_) {}
    }
  } catch (_) {}
  logExit(`quit:windows-closed rem=${BrowserWindow.getAllWindows().length}`);
  waitForWorkersAndExit(() => {
    try { taskbarManager?.writeRecoveryState?.(false, Boolean(taskbarManager?.workAreaBaseline?.wasAutoHide), null); } catch (_) {}
    logExit(`quit:workers-drained remWin=${BrowserWindow.getAllWindows().length}`);
    try {
      for (const w of BrowserWindow.getAllWindows()) {
        try { if (w && !w.isDestroyed()) w.destroy(); } catch (_) {}
      }
    } catch (_) {}
    try { app.releaseSingleInstanceLock?.(); } catch (_) {}
    willQuitDrainDone = true;
    logExit(`quit:calling-app-quit remWin=${BrowserWindow.getAllWindows().length}`);
    setImmediate(() => {
      try { app.quit(); } catch (_) { try { app.exit(0); } catch (_) { process.exit(0); } }
    });
  });
  try { mediaController?.stop?.(); } catch (_) {}
}

// Emergency CLI recovery flag: restore native Windows taskbar & work area cleanly and exit
const isRestoreMode = process.argv.includes('--restore-taskbar');
const isSafeMode = process.argv.includes('--safe-mode');
if (isRestoreMode) {
  try {
    const recoveryFile = path.join(app.getPath('userData'), 'native-taskbar-recovery.json');
    fs.mkdirSync(path.dirname(recoveryFile), { recursive: true });
    let wasAutoHide = false;
    let workFlat = [];
    try {
      if (fs.existsSync(recoveryFile)) {
        const prev = JSON.parse(fs.readFileSync(recoveryFile, 'utf8'));
        wasAutoHide = Boolean(prev?.wasAutoHide);
        if (Array.isArray(prev?.origWorkAreas)) {
          for (const m of prev.origWorkAreas) {
            if (Array.isArray(m?.work) && m.work.length === 4) {
              workFlat.push(m.work[0], m.work[1], m.work[2], m.work[3]);
            }
          }
        }
      }
    } catch (err) {
      console.warn('[MeNotch] --restore-taskbar recovery read failed:', err?.message || err);
    }
    fs.writeFileSync(recoveryFile, JSON.stringify({
      nativeHidden: false,
      wasAutoHide: false,
      updatedAt: Date.now(),
      pid: process.pid
    }), 'utf8');
    const { spawnSync } = require('child_process');
    const workCsv = workFlat.join(',');
    const ps = `
$sig = @'
using System;
using System.Runtime.InteropServices;
using System.Threading;
public static class WinRst {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [StructLayout(LayoutKind.Sequential)] public struct APPBARDATA { public int cbSize; public IntPtr hWnd; public uint uCallbackMessage; public uint uEdge; public RECT rc; public IntPtr lParam; }
  [DllImport("user32.dll")] public static extern IntPtr OpenDesktop(string d, uint f, bool i, uint a);
  [DllImport("user32.dll")] public static extern bool SetThreadDesktop(IntPtr h);
  [DllImport("user32.dll")] public static extern bool CloseDesktop(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
  [DllImport("user32.dll")] public static extern IntPtr FindWindow(string c, string w);
  [DllImport("user32.dll")] public static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string w);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
  [DllImport("user32.dll")] public static extern bool SystemParametersInfo(uint uiAction, uint uiParam, ref RECT pvParam, uint fWinIni);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool SendNotifyMessage(IntPtr h, uint m, UIntPtr wp, IntPtr lp);
  [DllImport("user32.dll")] public static extern IntPtr SendMessageTimeout(IntPtr h, uint m, IntPtr wp, IntPtr lp, uint flags, uint timeout, out IntPtr res);
  [DllImport("shell32.dll")] public static extern UIntPtr SHAppBarMessage(uint msg, ref APPBARDATA pData);
  public static void Restore(bool restoreAutoHide) {
    var t = new Thread(() => {
      IntPtr hDef = IntPtr.Zero;
      try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {}
      try {
        hDef = OpenDesktop("Default", 0, false, 0x01FF);
        if (hDef != IntPtr.Zero) SetThreadDesktop(hDef);
        IntPtr h = FindWindow("Shell_TrayWnd", null);
        if (h != IntPtr.Zero) {
          ShowWindow(h, 5);
          SetWindowPos(h, IntPtr.Zero, 0, 0, 0, 0, 0x0057);
          ShowWindowAsync(h, 5);
          IntPtr outPtr = IntPtr.Zero;
          IntPtr ping = SendMessageTimeout(h, 0, IntPtr.Zero, IntPtr.Zero, 2, 350, out outPtr);
          if (ping != IntPtr.Zero) {
            APPBARDATA abd = new APPBARDATA();
            abd.cbSize = Marshal.SizeOf(typeof(APPBARDATA));
            abd.hWnd = h;
            abd.lParam = (IntPtr)(restoreAutoHide ? 1 : 0);
            SHAppBarMessage(10, ref abd);
          }
        }
        IntPtr hs = IntPtr.Zero;
        while ((hs = FindWindowEx(IntPtr.Zero, hs, "Shell_SecondaryTrayWnd", null)) != IntPtr.Zero) {
          ShowWindow(hs, 5);
          SetWindowPos(hs, IntPtr.Zero, 0, 0, 0, 0, 0x0057);
          ShowWindowAsync(hs, 5);
        }
      } catch {}
      finally { if (hDef != IntPtr.Zero) try { CloseDesktop(hDef); } catch {} }
    });
    t.Start();
    t.Join(2500);
  }
}
'@
Add-Type -TypeDefinition $sig -ErrorAction SilentlyContinue
[WinRst]::Restore(${wasAutoHide ? '$true' : '$false'})
`;
    const b64 = Buffer.from(ps, 'utf16le').toString('base64');
    spawnSync('powershell.exe', ['-NoProfile', '-EncodedCommand', b64], {
      windowsHide: true,
      timeout: 4500,
      stdio: 'ignore'
    });
  } catch (err) {
    console.error('[MeNotch] --restore-taskbar error:', err?.message || err);
  }
  process.exit(0);
}

const isQuitMode = process.argv.includes('--quit');
const gotTheLock = isRestoreMode ? true : app.requestSingleInstanceLock();
if (!gotTheLock) {
  if (!isQuitMode) logExit('Could not get single instance lock -> quitting');
  // Do NOT call process.exit(0) here — let Electron flush the second-instance
  // IPC message to the primary instance before exiting.
  app.quit();
  if (!isQuitMode) process.exit(0);
}
if (isQuitMode && gotTheLock) {
  // No existing instance held the lock; exit cleanly without spawning UI.
  app.exit(0);
}

app.on('second-instance', (_event, commandLine) => {
  if (Array.isArray(commandLine) && commandLine.includes('--quit')) {
    logExit('Received --quit via second-instance -> requestAppQuit');
    requestAppQuit();
    return;
  }
  logExit('Received second-instance event -> expanding window');
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
  } else {
    if (!mainWindow.isVisible()) mainWindow.showInactive();
    if (mainWindow.isMinimized()) mainWindow.restore();
    expandWindow(false);
  }
});

// Process-level crash prevention
process.on('uncaughtException', (err) => {
  logExit(`uncaughtException: ${err.stack || err.message}`);
  console.error('[MeNotch] Uncaught exception prevented:', err.message);
});
process.on('unhandledRejection', (reason) => {
  logExit(`unhandledRejection: ${reason}`);
  console.error('[MeNotch] Unhandled rejection prevented:', reason);
});
process.on('exit', (code) => {
  logExit(`process.on(exit) with code: ${code}`);
});

const ClipboardManager = require('./modules/clipboard');
const FileShelf = require('./modules/shelf');
const PhoneDropServer = require('./modules/drop-server');
const AIMonitorHub = require('./modules/ai-monitor');
const TimerManager = require('./modules/timer');
const SystemMonitor = require('./modules/system-monitor');
const NotesManager = require('./modules/notes-manager');
const LinksManager = require('./modules/links-manager');
const WeatherClient = require('./modules/weather-client');
const ConverterEngine = require('./modules/converter');
const CalendarManager = require('./modules/calendar');
const WorldClockManager = require('./modules/world-clock');
const ScreenTimeTracker = require('./modules/screen-time');
const FileConverter = require('./modules/file-converter');
const AnalyticsRevenueManager = require('./modules/analytics-revenue');
const FocusGuardManager = require('./modules/focus-guard');
const LyricsManager = require('./modules/lyrics');
const MediaSessionController = require('./modules/media-controller');
const BuddyManager = require('./modules/buddy');
const NotificationWatcher = require('./modules/notification-watcher');
const DownloadWatcher = require('./modules/download-watcher');
const NotchPixelResourceManager = require('./modules/resource-manager');
const TaskbarManager = require('./modules/taskbar-manager');
const WidgetManager = require('./modules/widget-manager');
const QRCode = require('qrcode');

let mainWindow = null;
let widgetManager = null;
let notchFullscreen = false;
let settingsWindow = null;
let tray = null;
let resourceManager = null;
let isExpanded = false;
let currentExpandedW = 420;
let currentExpandedH = 210;
let expandedLeaveIgnoreTimer = null;
let isRetracting = false;
let isPeeking = false;
let isAppQuitting = false;
let isForegroundMaximized = false;
let isGameModeActive = false;
let suppressHoverUntilLeave = false;
let isNotchHovered = false;
let notificationWatcher = null;
let isNotificationActive = false;
let currentNotificationW = null;
let currentNotificationH = null;
let notificationClearTimer = null;
let downloadWatcher = null;
let isDownloadActive = false;
let downloadClearTimer = null;
let isToastActive = false;
let toastClearTimer = null;
let isTimerActive = false;
let isMusicActive = false;
let wasOverPill = false;
let hoverExpandTimer = null;
let hoverLeaveTimer = null;
let hiddenHideTimer = null;
let peekLeaveTimer = null;
let restingLeaveTimer = null;
let restingEnterTimer = null;
let collapseIdleTimer = null;

// Default Application Settings (Authoritative Schema)
let settingsFile = '';
let appSettings = createDefaultSettings();
let settingsWriteTimer = null;
let settingsPendingFlush = false;

function writeSettingsAtomicSync() {
  if (!settingsFile) return false;
  const tmpFile = `${settingsFile}.tmp.${process.pid}`;
  const payload = JSON.stringify(appSettings, null, 2);
  try {
    fs.writeFileSync(tmpFile, payload, 'utf8');
    fs.renameSync(tmpFile, settingsFile);
    settingsPendingFlush = false;
    return true;
  } catch (err) {
    try { if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile); } catch (_) {}
    console.warn('[MeNotch] Atomic settings sync write failed:', err.message);
    return false;
  }
}

function flushSettingsSync() {
  if (settingsWriteTimer) {
    clearTimeout(settingsWriteTimer);
    settingsWriteTimer = null;
    settingsPendingFlush = true;
  }
  if (settingsPendingFlush) {
    writeSettingsAtomicSync();
  }
}

function persistSettingsAsync() {
  settingsPendingFlush = true;
  if (settingsWriteTimer) clearTimeout(settingsWriteTimer);
  settingsWriteTimer = setTimeout(async () => {
    settingsWriteTimer = null;
    if (!settingsFile) return;
    const tmpFile = `${settingsFile}.tmp.${process.pid}.${Date.now()}`;
    const payload = JSON.stringify(appSettings, null, 2);
    try {
      await fs.promises.writeFile(tmpFile, payload, 'utf8');
      await fs.promises.rename(tmpFile, settingsFile);
      settingsPendingFlush = false;
    } catch (err) {
      try { await fs.promises.unlink(tmpFile); } catch (_) {}
      console.warn('[MeNotch] Async atomic settings write failed:', err.message);
    }
  }, 120);
}

function applySecureNavigationPolicy(win) {
  if (!win || win.isDestroyed()) return;
  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:') {
        shell.openExternal(parsed.href);
      }
    } catch (err) { }
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) {
      event.preventDefault();
      try {
        const parsed = new URL(url);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:') {
          shell.openExternal(parsed.href);
        }
      } catch (err) { }
    }
  });
}

function openSettingsWindow(targetTab) {
  collapseWindow();
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    if (settingsWindow.isMinimized()) settingsWindow.restore();
    settingsWindow.show();
    settingsWindow.setAlwaysOnTop(true);
    settingsWindow.focus();
    settingsWindow.setAlwaysOnTop(false);
    if (targetTab && typeof targetTab === 'string') {
      settingsWindow.webContents.send('settings:switch-tab', targetTab);
    }
    return;
  }

  const iconPath = path.join(__dirname, 'assets', 'brand', 'mark-128.png');

  settingsWindow = new BrowserWindow({
    title: 'MeNotch Settings',
    width: 960,
    height: 680,
    minWidth: 840,
    minHeight: 560,
    center: true,
    frame: false,
    backgroundColor: '#0c0d0f',
    show: false,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  applySecureNavigationPolicy(settingsWindow);
  settingsWindow.loadFile(path.join(__dirname, 'renderer', 'settings.html'));

  settingsWindow.webContents.on('console-message', (_event, level, message, line, sourceId) => {
    console.log(`[Settings:${level}] ${message} (${sourceId}:${line})`);
  });

  settingsWindow.once('ready-to-show', () => {
    settingsWindow.show();
    settingsWindow.setAlwaysOnTop(true);
    settingsWindow.focus();
    settingsWindow.setAlwaysOnTop(false);
    collapseWindow();
    if (targetTab && typeof targetTab === 'string') {
      settingsWindow.webContents.send('settings:switch-tab', targetTab);
    }
  });

  settingsWindow.on('focus', () => {
    collapseWindow();
  });

  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });
}

// Dynamic canvas dimensions: Collapsed resting notch hugs pill cleanly; expanded panel tracks active content bounds
const COLLAPSED_WIDTH = 400;
const COLLAPSED_HEIGHT = 48;
const EXPANDED_WIDTH = 440;
const EXPANDED_HEIGHT = 248;

function sendToRenderer(channel, ...args) {
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents && !mainWindow.webContents.isDestroyed()) {
    try {
      mainWindow.webContents.send(channel, ...args);
    } catch (err) {
      // Ignore if frame is disposing
    }
  }
}

let clipboardManager = null;
let fileShelf = null;
let dropServer = null;
let aiMonitor = null;
let timerManager = null;
let systemMonitor = null;
let notesManager = null;
let linksManager = null;
let weatherClient = null;
let converterEngine = null;
let calendarManager = null;
let worldClockManager = null;
let screenTimeTracker = null;
let fileConverter = null;
let analyticsRevenueManager = null;
let focusGuard = null;
let lyricsManager = null;
let mediaController = null;
let buddyManager = null;
let taskbarManager = null;

let petState = { type: 'vayli', happiness: 100, name: 'Robot Companion', soundEnabled: true };
let petStateFile = '';
let notchMessage = { text: 'Back in 10 — grabbing chai ☕', part1: 'Back in 10', part2: 'grabbing chai', icon: '☕', color1: '#34d399', color2: '#c084fc', active: false };
let notchMessageFile = '';

let lastCursorDisplayId = '';
let macNotchOverrideDisplayId = null;
let macNotchHoverAnchorOpened = false;

function getTargetDisplay() {
  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  if (isMacStyleDesktopActive()) {
    return primary;
  }
  const pref = appSettings.display || 'primary';

  if (!pref || pref === 'primary') {
    return primary;
  }

  if (pref === 'cursor') {
    try {
      const cursor = screen.getCursorScreenPoint();
      const nearest = screen.getDisplayNearestPoint(cursor);
      return nearest || primary;
    } catch (err) {
      return primary;
    }
  }

  const match = displays.find(d => String(d.id) === String(pref) || String(displays.indexOf(d) + 1) === String(pref));
  return match || primary;
}

function getDisplaysInfo() {
  const allDisplays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  return allDisplays.map((d, index) => ({
    id: String(d.id),
    index: index + 1,
    isPrimary: d.id === primary.id,
    label: d.label || `Display ${index + 1}`,
    width: d.bounds.width,
    height: d.bounds.height,
    scaleFactor: d.scaleFactor,
    bounds: d.bounds
  }));
}

function getExpandedWindowBounds(expW = currentExpandedW, expH = currentExpandedH, targetDisplay = null) {
  const w = Math.max(360, Math.min(720, (Math.round(Number(expW)) || 420) + 64));
  const h = Math.max(84, Math.min(390, (Math.round(Number(expH)) || 215) + 12));
  try {
    const td = targetDisplay || getTargetDisplay();
    if (td && td.bounds && td.bounds.width > 0) {
      const x = Math.round(td.bounds.x + (td.bounds.width - w) / 2);
      const yOffset = isMacStyleDesktopActive()
        ? (taskbarManager?.getWorkAreaReserveHeight(appSettings.customTaskbar) ?? 32)
        : 0;
      return { x, y: td.bounds.y + yOffset, width: w, height: h };
    }
  } catch (err) {
    console.warn('[MeNotch] getExpandedWindowBounds display query failed:', err.message);
  }
  return { x: 100, y: 0, width: w, height: h };
}

function getBounds(expanded = isExpanded) {
  if (expanded) {
    return getExpandedWindowBounds(currentExpandedW, currentExpandedH);
  }
  const notifWindowW = isNotificationActive ? Math.max(400, Math.min(620, (currentNotificationW || 360) + 56)) : 0;
  const w = Math.max(240, Math.min(620, (isGameModeActive ? 572 : Math.max(COLLAPSED_WIDTH, notifWindowW))));
  const h = Math.max(COLLAPSED_HEIGHT, isNotificationActive ? 54 : COLLAPSED_HEIGHT);
  try {
    const targetDisplay = getTargetDisplay();
    if (targetDisplay && targetDisplay.bounds && targetDisplay.bounds.width > 0) {
      const x = Math.round(targetDisplay.bounds.x + (targetDisplay.bounds.width - w) / 2);
      return { x, y: targetDisplay.bounds.y, width: w, height: h };
    }
  } catch (err) {
    console.warn('[MeNotch] getBounds display query failed, using safe fallback:', err.message);
  }
  return { x: 100, y: 0, width: w, height: h };
}

let cachedWindowBounds = null;
let currentIgnoreMouse = null;
let isHiddenRevealed = false;
let isScreenLocked = false;
let isOnBatteryPower = false;
let lastNotchGlassSig = 'off';
let lastSettledGlassGeom = null;
// Must live at module scope because the main window can finish loading before
// app.whenReady() wires the media-controller listeners.
let cachedNotchBackdropTone = null;
let currentInteractiveRectsDip = [];

function getMainWindowHwnd() {
  if (!mainWindow || mainWindow.isDestroyed()) return null;
  try {
    const buf = mainWindow.getNativeWindowHandle();
    if (!buf || buf.length < 4) return null;
    return buf.length >= 8 ? String(buf.readBigUInt64LE(0)) : String(buf.readUInt32LE(0));
  } catch (_) {
    return null;
  }
}

function getVisibleNotchPhysicalRects() {
  if (!mainWindow || mainWindow.isDestroyed()) return [];
  const b = cachedWindowBounds || mainWindow.getBounds();
  if (!b || b.width <= 0 || b.height <= 0) return [];
  const dipRects = [];
  if (Array.isArray(currentInteractiveRectsDip) && currentInteractiveRectsDip.length > 0) {
    for (const r of currentInteractiveRectsDip) {
      if (!r || r.width <= 8 || r.height <= 8) continue;
      dipRects.push({
        x: Math.round(b.x + r.left),
        y: Math.round(b.y + r.top),
        width: Math.round(r.width),
        height: Math.round(r.height)
      });
    }
  }
  if (dipRects.length === 0) {
    const visW = Math.max(200, Math.min(b.width, currentExpandedW || 420));
    const visH = Math.max(36, Math.min(b.height, currentExpandedH || 210));
    const visTop = (appSettings.style === 'island' || isMacStyleDesktopActive()) ? 6 : 0;
    dipRects.push({
      x: Math.round(b.x + (b.width - visW) / 2),
      y: Math.round(b.y + visTop),
      width: visW,
      height: visH
    });
  }
  const physRects = [];
  for (const dr of dipRects) {
    try {
      if (typeof screen.dipToScreenRect === 'function') {
        const pr = screen.dipToScreenRect(mainWindow, dr);
        if (pr && pr.width > 0 && pr.height > 0 && Number.isFinite(pr.x) && Number.isFinite(pr.y)) {
          physRects.push(pr);
          continue;
        }
      }
    } catch (_) {}
    const disp = getTargetDisplay() || screen.getPrimaryDisplay();
    const sf = Number(disp?.scaleFactor || 1);
    const pMon = taskbarManager?._resolveMonitorPhysicalBounds?.(disp, mainWindow);
    if (pMon && disp?.bounds) {
      physRects.push({
        x: pMon.x + Math.round((dr.x - disp.bounds.x) * sf),
        y: pMon.y + Math.round((dr.y - disp.bounds.y) * sf),
        width: Math.round(dr.width * sf),
        height: Math.round(dr.height * sf)
      });
    }
  }
  return physRects;
}

function isPhysicalPointInsideVisibleNotch(px, py, pad = 2) {
  if (!Number.isFinite(px) || !Number.isFinite(py)) return false;
  const rects = getVisibleNotchPhysicalRects();
  for (const r of rects) {
    if (px >= (r.x - pad) && px <= (r.x + r.width + pad) &&
        py >= (r.y - pad) && py <= (r.y + r.height + pad)) {
      return true;
    }
  }
  return false;
}

function isCursorInsideExpandedDip(cursor, b, windowX, windowY) {
  if (!cursor || !b) return false;
  if (windowY < 0) {
    // Above mainWindow in Mac Style Mode sits the 32px upper menu bar:
    // only the Eye Pet trigger acts as an active hover bridge (not the entire 432px menu strip).
    return isMacStyleDesktopActive() && Boolean(taskbarManager?.isPointInMacActivityTriggerDip?.(cursor.x, cursor.y, 6));
  }
  if (isMacStyleDesktopActive() && windowY <= 12 &&
      taskbarManager?.isPointInMacActivityTriggerDip?.(cursor.x, b.y - 4, 8)) {
    return true;
  }
  const pad = 6;
  if (Array.isArray(currentInteractiveRectsDip) && currentInteractiveRectsDip.length > 0) {
    for (const r of currentInteractiveRectsDip) {
      if (windowX >= (r.left - pad) && windowX <= (r.left + r.width + pad) &&
          windowY >= (r.top - pad) && windowY <= (r.top + r.height + pad)) {
        return true;
      }
    }
    return false;
  }
  const expW = Math.max(currentExpandedW || 420, 260);
  const expH = Math.max(currentExpandedH || 210, 42);
  const expLeft = (b.width - (expW + 12)) / 2;
  const expRight = expLeft + expW + 12;
  const topPad = isMacStyleDesktopActive() ? 0 : -6;
  return windowX >= expLeft && windowX <= expRight && windowY >= topPad && windowY <= Math.min(b.height, expH + 12);
}

function getGlassAccentHex(finish = 'adaptive') {
  // Windows ACCENT_POLICY GradientColor format: 0xAABBGGRR (calibrated neutral frosted tint avoiding heavy slab)
  if (finish === 'pearl') return '8EF6F4F0';
  if (finish === 'clear') return '44201A18';
  if (finish === 'tinted') return '582E2014';
  return '54201C1A';
}

function applyNotchGlassGeometry(geom) {
  if (!mediaController || typeof mediaController.setWindowGlass !== 'function') return;
  const hwnd = getMainWindowHwnd();
  if (!hwnd || !mainWindow || mainWindow.isDestroyed()) return;
  if (process.env.MENOTCH_NATIVE_ACRYLIC !== '1') {
    if (lastNotchGlassSig !== 'off') {
      lastNotchGlassSig = 'off';
      mediaController.setWindowGlass(hwnd, false);
    }
    return;
  }
  if (geom && geom.settled && geom.w && geom.h) {
    lastSettledGlassGeom = { ...geom };
  }
  const lgCfg = appSettings.notchLiquidGlass || {};
  const osTransOk = mediaController.osTransparency !== false;
  const glassEnabled = (appSettings.theme === 'liquid-glass' && lgCfg.enabled !== false && osTransOk);
  if (!glassEnabled || !geom || !geom.settled || !geom.w || !geom.h || (isRetracting && !isExpanded)) {
    if (lastNotchGlassSig !== 'off') {
      lastNotchGlassSig = 'off';
      mediaController.setWindowGlass(hwnd, false);
    }
    return;
  }
  const curB = mainWindow.getBounds();
  const logicalX = Math.max(0, Math.round((curB.width - Number(geom.w)) / 2));
  const dipRect = {
    x: curB.x + logicalX,
    y: curB.y + Math.max(0, Math.round(Number(geom.y || 0))),
    width: Math.max(10, Math.round(Number(geom.w))),
    height: Math.max(10, Math.round(Number(geom.h)))
  };
  let physRect = null;
  try {
    if (typeof screen.dipToScreenRect === 'function') {
      const originPhys = screen.dipToScreenPoint({ x: curB.x, y: curB.y });
      const targetPhys = screen.dipToScreenRect(mainWindow, dipRect);
      physRect = {
        x: Math.max(0, Math.round(targetPhys.x - originPhys.x)),
        y: Math.max(0, Math.round(targetPhys.y - originPhys.y)),
        w: Math.max(10, Math.round(targetPhys.width)),
        h: Math.max(10, Math.round(targetPhys.height))
      };
    }
  } catch (_) { }
  const td = getTargetDisplay();
  const sf = (td && Number(td.scaleFactor) > 0) ? Number(td.scaleFactor) : 1;
  const rx = physRect ? physRect.x : Math.max(0, Math.round(logicalX * sf));
  const ry = physRect ? physRect.y : Math.max(0, Math.round(Number(geom.y || 0) * sf));
  const rw = physRect ? physRect.w : Math.max(10, Math.round(Number(geom.w) * sf));
  const rh = physRect ? physRect.h : Math.max(10, Math.round(Number(geom.h) * sf));
  const rad = Math.max(4, Math.round(Number(geom.cornerRadius || 14) * sf));
  const topFlush = Boolean(geom.topFlush);
  const finish = String(geom.finish || lgCfg.finish || 'adaptive');
  const colHex = getGlassAccentHex(finish);
  const sig = `${hwnd}|${curB.width}x${curB.height}|${rx},${ry},${rw},${rh},${rad},${topFlush},${colHex}`;
  if (sig === lastNotchGlassSig) return;
  lastNotchGlassSig = sig;
  diagGlassOpsCount++;
  mediaController.setWindowGlass(hwnd, true, [{ x: rx, y: ry, w: rw, h: rh }], rad, topFlush, colHex);
}

let diagGlassOpsCount = 0;
let diagBoundsOpsCount = 0;
let diagIgnoreMouseCount = 0;
let transitionEpoch = 0;
let lastExpandedBoundsSyncAt = 0;

function setWindowIgnoreMouse(ignore) {
  const nextIgnore = notchFullscreen || Boolean(ignore);
  if (currentIgnoreMouse !== nextIgnore) {
    currentIgnoreMouse = nextIgnore;
    diagIgnoreMouseCount++;
    if (mainWindow && !mainWindow.isDestroyed()) {
      try {
        // Pure kernel-level pass-through (never { forward: true }): prevents Windows WH_MOUSE_LL cursor flicker
        mainWindow.setIgnoreMouseEvents(nextIgnore);
      } catch (e) { }
    }
  }
}

function boundsEqual(a, b) {
  return Boolean(a && b && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height);
}

function setMainBoundsIfChanged(nextBounds) {
  if (!mainWindow || mainWindow.isDestroyed() || !nextBounds) return;
  try {
    const cur = mainWindow.getBounds();
    if (!boundsEqual(cur, nextBounds)) {
      diagBoundsOpsCount++;
      mainWindow.setBounds(nextBounds, false);
    }
  } catch (err) {
    console.warn('[MeNotch] setBounds suppressed:', err.message);
  }
}

function isMacStyleDesktopActive() {
  return Boolean(
    appSettings?.customTaskbar?.enabled &&
    String(appSettings?.customTaskbar?.style || appSettings?.customTaskbar?.look || '').toLowerCase() === 'macos-tahoe-dock'
  );
}

function syncMainNotchSuppressionForMacMode(opts = {}) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const preserveExpanded = Boolean(opts?.preserveExpanded);
  if (isMacStyleDesktopActive()) {
    // Mac Style Mode merges collapsed resting pill/pet into the top menu bar; hide standalone window while collapsed.
    if (isExpanded && !preserveExpanded) {
      collapseWindow(false);
    }
    if (!isExpanded) {
      setWindowIgnoreMouse(true);
      try {
        if (mainWindow.isVisible()) mainWindow.hide();
        mainWindow.webContents?.setBackgroundThrottling?.(true);
        sendToRenderer('notch:idle-state', true);
      } catch {}
    }
  } else if (!notchFullscreen) {
    macNotchOverrideDisplayId = null;
    macNotchHoverAnchorOpened = false;
    try {
      mainWindow.webContents?.setBackgroundThrottling?.(false);
      positionWindow();
      if (!mainWindow.isVisible()) mainWindow.showInactive();
      sendToRenderer('notch:idle-state', false);
    } catch {}
  }
}

function positionWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  try {
    cachedWindowBounds = getBounds(isExpanded);
    setMainBoundsIfChanged(cachedWindowBounds);
  } catch (err) {
    console.warn('[MeNotch] positionWindow error suppressed:', err.message);
  }
}

function createWindow() {
  const bounds = getBounds(false);
  cachedWindowBounds = bounds;
  const iconPath = path.join(__dirname, 'assets', 'brand', 'mark-128.png');

  mainWindow = new BrowserWindow({
    title: 'MeNotch',
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    frame: false,
    transparent: true,
    roundedCorners: false,
    backgroundColor: '#00000000',
    alwaysOnTop: true,
    resizable: false,
    hasShadow: false,
    skipTaskbar: true, // Only show in system tray and screen edge, hidden from taskbar
    focusable: false, // Never steal OS keyboard focus on passive hover or click; enabled dynamically only for text inputs
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      devTools: process.argv.includes('--debug') || process.env.NODE_ENV === 'development',
      backgroundThrottling: false   // keep rAF & timers running at full rate even when not focused
    }
  });

  applySecureNavigationPolicy(mainWindow);

  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  mainWindow.webContents.on('console-message', (event, level, message, line, sourceId) => {
    console.log(`[Renderer:${level}] ${message} (${sourceId}:${line})`);
  });

  // TwoCode standard: Lock zoom level so Ctrl+scroll or pinch gestures never warp the transparent island
  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.setZoomFactor(1);
    mainWindow.webContents.setVisualZoomLevelLimits(1, 1).catch((err) => { console.warn('[Main] setVisualZoomLevelLimits failed:', err?.message || err); });
    console.log('[Main] Renderer finished loading index.html');
    if (isExpanded) {
      sendToRenderer('notch:expanded-state', true, transitionEpoch);
    }
    if (cachedNotchBackdropTone) {
      sendToRenderer('notch:backdrop-tone-updated', cachedNotchBackdropTone);
    }
  });
  mainWindow.webContents.on('zoom-changed', () => mainWindow.webContents.setZoomFactor(1));
  mainWindow.webContents.on('before-input-event', (_event, input) => {
    if ((input.control && input.key.toLowerCase() === 'r') || input.key === 'F5') {
      console.log('[Dev] Reloading main window on hotkey');
      mainWindow.webContents.reload();
      if (settingsWindow && !settingsWindow.isDestroyed()) {
        settingsWindow.webContents.reload();
      }
    }
  });
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    console.log('[Main] Window ready-to-show at bounds:', bounds);
    if (!isMacStyleDesktopActive()) {
      mainWindow.showInactive();
    } else {
      try { mainWindow.hide(); } catch {}
    }
    startCursorTracker();
    try {
      const rPid = mainWindow.webContents.getOSProcessId();
      if (rPid) {
        os.setPriority(rPid, os.constants.priority.PRIORITY_NORMAL);
        if (resourceManager) {
          resourceManager.disableEfficiencyModeAll();
        }
      }
    } catch (err) {
      console.warn('[MeNotch] blur focusability update failed:', err?.message || err);
    }
  });

  mainWindow.on('focus', () => {
    if (isExpanded) {
      wasFocusedWhileExpanded = true;
      lastFocusedWhileExpandedAt = Date.now();
    }
  });

  // Default to pure kernel pass-through when collapsed; main-process cursor tracker handles hover bounds
  mainWindow.setIgnoreMouseEvents(true);

  mainWindow.on('close', (e) => {
    if (cursorTimer) {
      clearTimeout(cursorTimer);
      cursorTimer = null;
    }
    if (!isAppQuitting) {
      e.preventDefault();
      collapseWindow();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
    if (cursorTimer) {
      clearTimeout(cursorTimer);
      cursorTimer = null;
    }
  });

  mainWindow.on('unresponsive', () => {
    logExit('mainWindow became unresponsive');
    console.warn('[MeNotch] Main window became unresponsive');
  });

  mainWindow.on('responsive', () => {
    console.log('[MeNotch] Main window became responsive again');
  });

  mainWindow.on('blur', () => {
    // Release focusability back to non-activating mode whenever Notch loses focus
    try {
      if (mainWindow && !mainWindow.isDestroyed() && isExpanded === false) {
        mainWindow.setFocusable(false);
      }
    } catch (err) {
      console.warn('[MeNotch] blur cursor-bound check failed:', err?.message || err);
    }
    if (suppressNextBlurCollapse) {
      suppressNextBlurCollapse = false;
      return;
    }
    // Only collapse on blur when window genuinely held focus while expanded (e.g. Alt+Tab / Win key), past settle grace, and cursor is outside visible contour
    if (!isExpanded || !wasFocusedWhileExpanded) return;
    if (Date.now() - Math.max(lastExpandedAt, lastFocusedWhileExpandedAt, lastTabSwitchAt) < 750) return;
    try {
      const cursor = screen.getCursorScreenPoint();
      if (isMacStyleDesktopActive() && taskbarManager?.isPointInMacActivityTriggerDip?.(cursor.x, cursor.y, 4)) {
        return;
      }
      const physCur = typeof screen.dipToScreenPoint === 'function' ? screen.dipToScreenPoint(cursor) : null;
      if (physCur && isPhysicalPointInsideVisibleNotch(physCur.x, physCur.y, 4)) {
        return;
      }
      if (!physCur) {
        const b = cachedWindowBounds || mainWindow.getBounds();
        const expW = Math.max(currentExpandedW || 420, 260);
        const expH = Math.max(currentExpandedH || 210, 42);
        const expLeft = (b.width - expW) / 2;
        const expRight = expLeft + expW;
        const wx = cursor.x - b.x;
        const wy = cursor.y - b.y;
        const topPad = (appSettings.style === 'island' || isMacStyleDesktopActive()) ? 4 : 0;
        if (wx >= expLeft && wx <= expRight && wy >= topPad && wy <= Math.min(b.height, expH + topPad + 4)) return;
      }
    } catch (err) {
      console.warn('[MeNotch] blur cursor-bound check failed:', err?.message || err);
    }
    collapseWindow(true);
  });

  const ensureTopmostIfNeeded = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    try {
      if (!mainWindow.isAlwaysOnTop()) {
        mainWindow.setAlwaysOnTop(true, 'screen-saver');
      }
    } catch (err) {
      console.warn('[MeNotch] always-on-top update failed:', err?.message || err);
    }
  };

  mainWindow.on('minimize', () => {
    setImmediate(() => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        try {
          mainWindow.restore();
          mainWindow.showInactive();
          ensureTopmostIfNeeded();
          cachedWindowBounds = getBounds(isExpanded);
          setMainBoundsIfChanged(cachedWindowBounds);
        } catch (err) {
          console.warn('[MeNotch] minimize recovery failed:', err?.message || err);
        }
      }
    });
  });

  mainWindow.on('restore', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      try {
        wasOverPill = false;
        ensureTopmostIfNeeded();
        cachedWindowBounds = getBounds(isExpanded);
        setMainBoundsIfChanged(cachedWindowBounds);
      } catch (err) {
        console.warn('[MeNotch] restore recovery failed:', err?.message || err);
      }
    }
  });

  mainWindow.on('show', () => {
    ensureTopmostIfNeeded();
  });

  // Authentic TwoCode & Vayli desktop-wide cursor gaze tracker, OS-level pill hit-testing, and hover expand/collapse
  let lastPosKey = '';
  wasOverPill = false;
  hoverExpandTimer = null;
  hoverLeaveTimer = null;
  hiddenHideTimer = null;
  peekLeaveTimer = null;
  restingLeaveTimer = null;
  restingEnterTimer = null;
  let lastTaskbarCursorSync = 0;
  let lastCursorX = -1;
  let lastCursorY = -1;
  let lastCursorDeltaSq = 0;
  let cachedNearEdge = false;
  let lastCursorIpcTime = 0;
  isHiddenRevealed = false;
  currentIgnoreMouse = null;

  let cursorTimer = null;
  let lastCursorMovedAt = 0;
  const scheduleNextCursorTick = (delay = 32) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    cursorTimer = setTimeout(cursorTick, delay);
  };

  const startCursorTracker = () => {
    if (cursorTimer || !mainWindow || mainWindow.isDestroyed()) return;
    scheduleNextCursorTick(32);
  };

  const cursorTick = () => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      cursorTimer = null;
      return;
    }
    if (isScreenLocked) {
      scheduleNextCursorTick(1000);
      return;
    }
    let nextDelay = isOnBatteryPower ? 48 : 32;
    try {
      const cursor = screen.getCursorScreenPoint();
      const hasMoved = (cursor.x !== lastCursorX || cursor.y !== lastCursorY);
      if (hasMoved) {
        nextDelay = isOnBatteryPower ? 32 : 20;
        const dx = lastCursorMovedAt > 0 ? (cursor.x - lastCursorX) : 0;
        const dy = lastCursorMovedAt > 0 ? (cursor.y - lastCursorY) : 0;
        lastCursorDeltaSq = dx * dx + dy * dy;
        lastCursorMovedAt = Date.now();
        lastCursorX = cursor.x;
        lastCursorY = cursor.y;
      } else {
        lastCursorDeltaSq = 0;
        if (!isExpanded && (Date.now() - lastCursorMovedAt) > 1500) {
          nextDelay = isOnBatteryPower ? 96 : 64;
        }
      }
      if (taskbarManager && appSettings.customTaskbar?.enabled &&
          (hasMoved || Date.now() - lastTaskbarCursorSync >= 400)) {
        lastTaskbarCursorSync = Date.now();
        taskbarManager.onCursorPoint(cursor);
      }
      if (isMacStyleDesktopActive() && !isExpanded) {
        setWindowIgnoreMouse(true);
        if (!hasMoved && Date.now() - lastCursorMovedAt > 500) nextDelay = isOnBatteryPower ? 96 : 64;
        return;
      }
      if (notchFullscreen) return;
      let b = cachedWindowBounds || mainWindow.getBounds();
      if (b.x < -10000 || b.y < -10000) {
        try {
          if (mainWindow.isMinimized()) mainWindow.restore();
          mainWindow.setAlwaysOnTop(true, 'screen-saver', 1);
          cachedWindowBounds = getBounds(isExpanded);
          setMainBoundsIfChanged(cachedWindowBounds);
          b = cachedWindowBounds || mainWindow.getBounds();
        } catch (err) {
          console.warn('[MeNotch] offscreen-window recovery failed:', err?.message || err);
        }
      }
      const windowX = cursor.x - b.x;
      const windowY = cursor.y - b.y;

      // Skip synchronous display lookup on stationary ticks to avoid idle WM/DPI queries
      if (hasMoved) {
        try {
          const td = taskbarManager ? screen.getDisplayNearestPoint(cursor) : null;
          if (!td) {
            cachedNearEdge = false;
          } else {
            const distBot = (td.bounds.y + td.bounds.height) - cursor.y;
            const distTop = cursor.y - td.bounds.y;
            cachedNearEdge = (distBot <= 90) || (distTop <= 90);
          }
        } catch (_) { cachedNearEdge = false; }
      }
      const nearBottomEdge = cachedNearEdge;

      if (hasMoved) {
        if (buddyManager && buddyManager.isOpen()) {
          buddyManager.updateCursor(cursor);
        }
      }

      if (!isExpanded && windowY > 56) {
        wasOverPill = false;
        if (hoverExpandTimer) {
          clearTimeout(hoverExpandTimer);
          hoverExpandTimer = null;
        }
        if (isNotchHovered && !restingLeaveTimer) {
          restingLeaveTimer = setTimeout(() => {
            restingLeaveTimer = null;
            if (!isExpanded) {
              isNotchHovered = false;
              sendToRenderer('notch:hover-state', false);
              setWindowIgnoreMouse(true);
            }
          }, 120);
        } else if (!isNotchHovered && !isPeeking && !isHiddenRevealed) {
          setWindowIgnoreMouse(true);
        }
        if (isPeeking && !peekLeaveTimer) {
          peekLeaveTimer = setTimeout(() => {
            peekLeaveTimer = null;
            if (!isExpanded && isPeeking) {
              isPeeking = false;
              sendToRenderer('notch:peek-state', false);
            }
          }, 140);
        }
        nextDelay = nearBottomEdge
          ? (isOnBatteryPower ? 32 : 20)
          : (hasMoved ? (isOnBatteryPower ? 90 : 60) : (isOnBatteryPower ? 320 : 220));
        return;
      }

      // Dynamic Follow-Cursor Display mode
      if (appSettings.display === 'cursor' && !isExpanded) {
        try {
          const nearest = screen.getDisplayNearestPoint(cursor);
          if (nearest && String(nearest.id) !== lastCursorDisplayId) {
            lastCursorDisplayId = String(nearest.id);
            positionWindow();
          }
        } catch (e) { }
      }

      // Hover detection & Hit Testing
      if (isRetracting) {
        nextDelay = 32;
        return;
      }

      // Fast path: if not expanded and cursor is far below the notch window, skip all hit tests
      if (!isExpanded && windowY > 480) {
        nextDelay = appSettings.customTaskbar?.enabled
          ? (hasMoved ? (isOnBatteryPower ? 32 : 20) : 80)
          : (hasMoved ? 100 : 320);
        if (hoverExpandTimer) {
          clearTimeout(hoverExpandTimer);
          hoverExpandTimer = null;
        }
        setWindowIgnoreMouse(true);
        return;
      }
      if (!isExpanded) {
        // Check if Smart mode is currently tucked away over a maximized app, or if Fullscreen rules apply (suppressed when Game Mode is active)
        const isSmartTucked = (appSettings.visibility === 'smart' && isForegroundMaximized && !isGameModeActive);
        const isMinimalOrTucked = (appSettings.visibility === 'minimal' || isSmartTucked);

        let fullNotchW = 224;
        let fullNotchH = 26;
        const customCompactW = Number(appSettings.notchLiquidGlass?.compactWidth);
        const customCompactH = Number(appSettings.notchLiquidGlass?.compactHeight);
        const hasCustomW = Number.isFinite(customCompactW) && customCompactW >= 160 && customCompactW !== 216;
        const hasCustomH = Number.isFinite(customCompactH) && customCompactH >= 20 && customCompactH !== 28;
        const sizeScale = Math.max(0.7, Math.min(1.25, Number(appSettings.size || 100) / 100));
        if (appSettings.style === 'line') {
          fullNotchW = appSettings.shape === 'wide' ? 272 : (appSettings.shape === 'compact' ? 216 : 238);
          fullNotchH = 24;
        } else if (appSettings.style === 'island') {
          fullNotchW = hasCustomW ? customCompactW : (appSettings.shape === 'wide' ? 272 : (appSettings.shape === 'compact' ? 216 : 238));
          fullNotchH = hasCustomH ? customCompactH : 34;
        } else {
          fullNotchW = hasCustomW ? customCompactW : (appSettings.shape === 'wide' ? 272 : (appSettings.shape === 'compact' ? 216 : 238));
          fullNotchH = hasCustomH ? customCompactH : 28;
        }
        fullNotchW = Math.round(fullNotchW * sizeScale);
        fullNotchH = Math.round(fullNotchH * Math.max(0.85, Math.min(1.18, 1 + (sizeScale - 1) * 0.5)));

        const fullPillLeft = (b.width - fullNotchW) / 2;
        const fullPillRight = fullPillLeft + fullNotchW;
        const expTargetW = Math.max(currentExpandedW || 420, 420);
        const expLeft = (b.width - expTargetW) / 2;
        const expRight = expLeft + expTargetW;

        // Reset hover suppression latch as soon as cursor moves off the resting notch/element
        if (suppressHoverUntilLeave) {
          if (appSettings.visibility === 'hidden') {
            const upperLineW = 520;
            const upperLineLeft = (b.width - upperLineW) / 2;
            const upperLineRight = upperLineLeft + upperLineW;
            const isUpper = (windowX >= upperLineLeft && windowX <= upperLineRight && windowY >= 0 && windowY <= 6);
            const isOver = isHiddenRevealed && (windowX >= fullPillLeft && windowX <= fullPillRight && windowY >= 0 && windowY <= (fullNotchH + 2));
            if (!isUpper && !isOver) {
              suppressHoverUntilLeave = false;
            }
          } else if (isMinimalOrTucked) {
            const arrowLeft = (b.width - 120) / 2;
            const arrowRight = arrowLeft + 120;
            const isArrow = (windowX >= arrowLeft && windowX <= arrowRight && windowY >= 0 && windowY <= 22);
            const isPeek = isPeeking && (windowX >= (fullPillLeft - 6) && windowX <= (fullPillRight + 6) && windowY >= 0 && windowY <= (fullNotchH + 8));
            if (!isArrow && !isPeek) {
              suppressHoverUntilLeave = false;
            }
          } else {
            const lineBeamW = (appSettings.style === 'line') ? 540 : fullNotchW;
            const lineLeft = (b.width - lineBeamW) / 2;
            const lineRight = lineLeft + lineBeamW;
            const isOver = (windowX >= lineLeft && windowX <= lineRight && windowY >= 0 && windowY <= (fullNotchH + 2));
            if (!isOver) {
              suppressHoverUntilLeave = false;
            }
          }
        }

        // 1. HIDDEN VISIBILITY MODE: Reveal when cursor touches upper line (top edge) or when music/toast/notification/download active
        if (appSettings.visibility === 'hidden') {
          const isSpecialActive = (isNotificationActive || isDownloadActive || isToastActive || isTimerActive || isMusicActive);
          const upperLineW = 520;
          const upperLineLeft = (b.width - upperLineW) / 2;
          const upperLineRight = upperLineLeft + upperLineW;
          const isUpperLineHit = (windowX >= upperLineLeft && windowX <= upperLineRight && windowY >= 0 && windowY <= 6);
          const isOverRevealedNotch = isHiddenRevealed && (windowX >= fullPillLeft && windowX <= fullPillRight && windowY >= 0 && windowY <= (fullNotchH + 2));
          const isOverHiddenZone = (isUpperLineHit || isOverRevealedNotch);

          if (isSpecialActive || (isOverHiddenZone && !suppressHoverUntilLeave)) {
            resourceManager?.touchActivity();
            if (hiddenHideTimer) {
              clearTimeout(hiddenHideTimer);
              hiddenHideTimer = null;
            }
            if (!isHiddenRevealed) {
              isHiddenRevealed = true;
              sendToRenderer('notch:hidden-revealed', true);
            }
            if (!isNotchHovered) {
              isNotchHovered = true;
              sendToRenderer('notch:hover-state', true);
            }
            setWindowIgnoreMouse(false);

            // Direct 1-step hover open: Touching upper line or revealed notch with opensOn='hover' expands smoothly on 180ms dwell
            if (!isSpecialActive && appSettings.opensOn === 'hover' && !suppressHoverUntilLeave) {
              if (!wasOverPill) {
                wasOverPill = true;
                if (hoverExpandTimer) clearTimeout(hoverExpandTimer);
                hoverExpandTimer = setTimeout(() => {
                  hoverExpandTimer = null;
                  if (isExpanded || isRetracting || suppressHoverUntilLeave || isMacStyleDesktopActive()) return;
                  expandWindow(false);
                }, 180); // 180ms Apple Island standard dwell
              }
            }
            return;
          } else {
            wasOverPill = false;
            if (isNotchHovered) {
              isNotchHovered = false;
              sendToRenderer('notch:hover-state', false);
            }
            if (hoverExpandTimer) {
              clearTimeout(hoverExpandTimer);
              hoverExpandTimer = null;
            }
            if (isHiddenRevealed && !hiddenHideTimer) {
              hiddenHideTimer = setTimeout(() => {
                hiddenHideTimer = null;
                if (isExpanded) return;
                isHiddenRevealed = false;
                sendToRenderer('notch:hidden-revealed', false);
                setWindowIgnoreMouse(true);
              }, 300);
            } else if (!isHiddenRevealed) {
              setWindowIgnoreMouse(true);
            }
            return;
          }
        }

        // 2. MINIMAL MODE & SMART TUCKED MODE: "Just a small arrow at the top. Hover to peek, open on hover or click."
        if (isMinimalOrTucked && !isNotificationActive && !isDownloadActive && !isToastActive && !isMusicActive) {
          const arrowLeft = (b.width - 120) / 2;
          const arrowRight = arrowLeft + 120;
          const isArrowHit = (windowX >= arrowLeft && windowX <= arrowRight && windowY >= 0 && windowY <= 22);
          const isPeekHit = isPeeking && (windowX >= (fullPillLeft - 6) && windowX <= (fullPillRight + 6) && windowY >= 0 && windowY <= (fullNotchH + 8));

          if ((isArrowHit || isPeekHit) && !suppressHoverUntilLeave) {
            if (peekLeaveTimer) {
              clearTimeout(peekLeaveTimer);
              peekLeaveTimer = null;
            }
            setWindowIgnoreMouse(false);

            if (!isPeeking) {
              isPeeking = true;
              sendToRenderer('notch:peek-state', true);
            }
            if (!isNotchHovered) {
              isNotchHovered = true;
              sendToRenderer('notch:hover-state', true);
            }

            // Hover to peek: Primary action is peeking at resting notch. Responsive 180ms dwell opens full dashboard.
            if (appSettings.opensOn === 'hover' && !suppressHoverUntilLeave) {
              if (!wasOverPill) {
                wasOverPill = true;
                if (hoverExpandTimer) clearTimeout(hoverExpandTimer);
                hoverExpandTimer = setTimeout(() => {
                  hoverExpandTimer = null;
                  if (isExpanded || isRetracting || suppressHoverUntilLeave || isMacStyleDesktopActive()) return;
                  expandWindow(false);
                }, 180); // 180ms Apple Island standard dwell
              }
            }
            return;
          } else {
            wasOverPill = false;
            if (isNotchHovered) {
              isNotchHovered = false;
              sendToRenderer('notch:hover-state', false);
            }
            if (hoverExpandTimer) {
              clearTimeout(hoverExpandTimer);
              hoverExpandTimer = null;
            }
            if (isPeeking && !peekLeaveTimer) {
              peekLeaveTimer = setTimeout(() => {
                peekLeaveTimer = null;
                if (isExpanded) return;
                isPeeking = false;
                sendToRenderer('notch:peek-state', false);
                setWindowIgnoreMouse(true);
              }, 200); // 200ms graceful leave debounce prevents flickering
            } else if (!isPeeking) {
              setWindowIgnoreMouse(true);
            }
            return;
          }
        }

        // 3. ALWAYS MODE, OR SMART MODE ON DESKTOP, OR ACTIVE MUSIC/NOTIFICATION/DOWNLOAD/TOAST
        let notchW = fullNotchW;
        let notchH = fullNotchH;
        if (isGameModeActive) {
          notchW = 560;
          notchH = 28;
        } else if (isMusicActive) {
          notchW = appSettings.shape === 'wide' ? 360 : (appSettings.shape === 'compact' ? 310 : 340);
          notchH = 38;
        } else if (isNotificationActive) {
          notchW = currentNotificationW || (appSettings.shape === 'wide' ? 360 : 320);
          notchH = currentNotificationH || 44;
        } else if (isDownloadActive) {
          notchW = appSettings.shape === 'wide' ? 400 : (appSettings.shape === 'compact' ? 320 : 360);
          notchH = 46;
        } else if (isToastActive) {
          notchW = appSettings.shape === 'wide' ? 280 : (appSettings.shape === 'compact' ? 240 : 256);
          notchH = 34;
        } else if (isTimerActive) {
          notchW = appSettings.shape === 'wide' ? 216 : (appSettings.shape === 'compact' ? 188 : 196);
          notchH = 26;
        }

        const pillLeft = (b.width - notchW) / 2;
        const pillRight = pillLeft + notchW;

        // Exact geometric hit-testing with forgiving hysteresis margin so boundary grazing never flips cursor/WS_EX_TRANSPARENT
        const margin = (wasOverPill || isNotchHovered) ? 8 : 2;
        const topOffset = (appSettings.style === 'island') ? 6 : 0;
        const isLineStyle = (appSettings.style === 'line');
        const lineBeamW = 540;
        const lineBeamLeft = (b.width - lineBeamW) / 2;
        const lineBeamRight = lineBeamLeft + lineBeamW;
        const isOverLineBeam = isLineStyle && (windowX >= lineBeamLeft && windowX <= lineBeamRight && windowY >= 0 && windowY <= 8);

        const isOverRestingNotch = (isNotificationActive || isDownloadActive || isToastActive || isTimerActive || isMusicActive || isGameModeActive)
          ? (windowX >= (pillLeft - margin) && windowX <= (pillRight + margin) && windowY >= 0 && windowY <= (topOffset + notchH + margin))
          : (isOverLineBeam || (windowX >= (pillLeft - margin) && windowX <= (pillRight + margin) && windowY >= 0 && windowY <= (topOffset + notchH + margin)));

        if (isOverRestingNotch) {
          isOverRestingTarget = true;
          if (restingLeaveTimer) {
            clearTimeout(restingLeaveTimer);
            restingLeaveTimer = null;
          }
          resourceManager?.touchActivity();
          // Hover-intent dwell when cursor sweeps rapidly over top bezel so fast edge grazing never toggles WS_EX_TRANSPARENT
          const isFastSweepEntry = Boolean(currentIgnoreMouse) && lastCursorDeltaSq > 576;
          if (isFastSweepEntry) {
            if (!restingEnterTimer) {
              restingEnterTimer = setTimeout(() => {
                restingEnterTimer = null;
                if (!isExpanded && isOverRestingTarget) {
                  setWindowIgnoreMouse(false);
                }
              }, 32);
            }
          } else {
            if (restingEnterTimer) {
              clearTimeout(restingEnterTimer);
              restingEnterTimer = null;
            }
            setWindowIgnoreMouse(false);
          }
          if (!isNotchHovered) {
            isNotchHovered = true;
            sendToRenderer('notch:hover-state', true);
          }

          if (appSettings.opensOn === 'hover' && !isNotificationActive && !isGameModeActive && !suppressHoverUntilLeave) {
            if (!wasOverPill) {
              wasOverPill = true;
              if (hoverExpandTimer) clearTimeout(hoverExpandTimer);
              hoverExpandTimer = setTimeout(() => {
                hoverExpandTimer = null;
                if (isExpanded || isRetracting || suppressHoverUntilLeave || isMacStyleDesktopActive()) return;
                expandWindow(false);
              }, Math.max(60, Math.min(600, Number(appSettings.hoverDelayMs ?? 120)))); // Tuned hover expand dwell
            }
          }
        } else {
          wasOverPill = false;
          if (restingEnterTimer) {
            clearTimeout(restingEnterTimer);
            restingEnterTimer = null;
          }
          if (hoverExpandTimer) {
            clearTimeout(hoverExpandTimer);
            hoverExpandTimer = null;
          }
          if (isNotchHovered || !currentIgnoreMouse) {
            if (!restingLeaveTimer) {
              restingLeaveTimer = setTimeout(() => {
                restingLeaveTimer = null;
                if (!isExpanded && !wasOverPill) {
                  if (isNotchHovered) {
                    isNotchHovered = false;
                    sendToRenderer('notch:hover-state', false);
                  }
                  setWindowIgnoreMouse(true);
                }
              }, 140);
            }
          }
        }
      } else {
        // Expanded panel bounds: tight match to real Notch contour dimensions & live interactive sheets
        const inOpenGrace = (Date.now() - Math.max(lastExpandedAt, lastTabSwitchAt)) < 450;
        const isInsideExpanded = isCursorInsideExpandedDip(cursor, b, windowX, windowY);
        const holdingInputFocus = Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isFocused());

        if (isInsideExpanded || holdingInputFocus) {
          // Preserve isExplicitExpand when opened by click/tray/hotkey so moving the cursor inside never causes unexpected auto-collapse
          if (hoverLeaveTimer) {
            clearTimeout(hoverLeaveTimer);
            hoverLeaveTimer = null;
          }
          if (expandedLeaveIgnoreTimer) {
            clearTimeout(expandedLeaveIgnoreTimer);
            expandedLeaveIgnoreTimer = null;
          }
          setWindowIgnoreMouse(false);
        } else if (inOpenGrace) {
          // Hold window interactive while expand transition settles
          setWindowIgnoreMouse(false);
        } else {
          // If cursor moved outside expanded bounds, debounce mouse pass-through so boundary clicks do not flicker
          if (!expandedLeaveIgnoreTimer) {
            expandedLeaveIgnoreTimer = setTimeout(() => {
              if (isExpanded) {
                setWindowIgnoreMouse(true);
              }
              expandedLeaveIgnoreTimer = null;
            }, 160);
          }
          // Cursor left expanded bounds: auto-collapse in hover mode or when opened from Mac bar Eye Pet hover
          if ((appSettings.opensOn === 'hover' || (isMacStyleDesktopActive() && macNotchHoverAnchorOpened)) && !isExplicitExpand) {
            if (!hoverLeaveTimer) {
              hoverLeaveTimer = setTimeout(() => {
                hoverLeaveTimer = null;
                if (!isExpanded || isExplicitExpand) return;
                if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isFocused()) return;
                collapseWindow(false);
              }, Math.max(80, Math.min(600, Number(appSettings.leaveDelayMs ?? 180)))); // Graceful leave debounce
            }
          }
        }
      }
    } catch (err) {
      console.warn('[CursorTracker] tick error:', err);
    } finally {
      scheduleNextCursorTick(nextDelay);
    }
  };
  setTimeout(startCursorTracker, 100);
}

function trimAllProcessesMemory() {
  if (resourceManager) {
    resourceManager.trimAllProcesses();
    return;
  }
  sendToRenderer('notch:trim-memory');
}

let notchInteractionState = 'collapsed'; // 'collapsed' | 'opening' | 'expanded' | 'closing'
let isExplicitExpand = false;
let lastExpandedAt = 0;
let lastCollapsedAt = 0;
let lastTabSwitchAt = 0;
let wasFocusedWhileExpanded = false;
let lastFocusedWhileExpandedAt = 0;
let suppressNextBlurCollapse = false;
let collapseBoundsTimer = null;

function clearAllNotchTransitionTimers() {
  if (collapseBoundsTimer) { clearTimeout(collapseBoundsTimer); collapseBoundsTimer = null; }
  if (hoverExpandTimer) { clearTimeout(hoverExpandTimer); hoverExpandTimer = null; }
  if (hoverLeaveTimer) { clearTimeout(hoverLeaveTimer); hoverLeaveTimer = null; }
  if (expandedLeaveIgnoreTimer) { clearTimeout(expandedLeaveIgnoreTimer); expandedLeaveIgnoreTimer = null; }
  if (restingEnterTimer) { clearTimeout(restingEnterTimer); restingEnterTimer = null; }
  if (restingLeaveTimer) { clearTimeout(restingLeaveTimer); restingLeaveTimer = null; }
  if (hiddenHideTimer) { clearTimeout(hiddenHideTimer); hiddenHideTimer = null; }
  if (peekLeaveTimer) { clearTimeout(peekLeaveTimer); peekLeaveTimer = null; }
}

function expandWindow(isExplicit = true, opts = {}) {
  const normalizedOpts = (isExplicit && typeof isExplicit === 'object') ? isExplicit : (opts || {});
  const explicitFlag = (isExplicit && typeof isExplicit === 'object')
    ? (normalizedOpts.explicit !== undefined ? Boolean(normalizedOpts.explicit) : true)
    : Boolean(isExplicit);
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  clearAllNotchTransitionTimers();
  const wasExplicitClick = isExplicitExpand && !macNotchHoverAnchorOpened;
  if (isExpanded && !isRetracting) {
    if (normalizedOpts.toggleIfExplicit && explicitFlag && !normalizedOpts.tab && wasExplicitClick) {
      collapseWindow(true);
      return;
    }
    notchInteractionState = 'expanded';
    if (explicitFlag) {
      isExplicitExpand = true;
      macNotchHoverAnchorOpened = false;
    }
    if (normalizedOpts.displayId !== undefined && normalizedOpts.displayId !== null) {
      macNotchOverrideDisplayId = normalizedOpts.displayId;
    }
    lastExpandedAt = Date.now();
    if (normalizedOpts.tab) lastTabSwitchAt = lastExpandedAt;
    if (isMacStyleDesktopActive()) {
      try {
        if (!mainWindow.isVisible()) mainWindow.showInactive();
        mainWindow.setAlwaysOnTop(true, 'screen-saver');
      } catch {}
    }
    setWindowIgnoreMouse(false);
    mediaController?.setRawMouseWatch?.(true, transitionEpoch, getMainWindowHwnd() || '0');
    if (normalizedOpts.tab) {
      sendToRenderer('notch:open-tab', normalizedOpts.tab);
    } else if (isMacStyleDesktopActive()) {
      cachedWindowBounds = getBounds(true);
      setMainBoundsIfChanged(cachedWindowBounds);
    }
    return;
  }
  isExplicitExpand = explicitFlag;
  macNotchHoverAnchorOpened = Boolean(normalizedOpts.fromHover && !explicitFlag);
  if (normalizedOpts.displayId !== undefined && normalizedOpts.displayId !== null) {
    macNotchOverrideDisplayId = normalizedOpts.displayId;
  }
  lastExpandedAt = Date.now();
  if (normalizedOpts.tab) lastTabSwitchAt = lastExpandedAt;
  wasFocusedWhileExpanded = false;
  lastFocusedWhileExpandedAt = 0;
  suppressNextBlurCollapse = false;
  currentInteractiveRectsDip = [];
  const myEpoch = ++transitionEpoch;
  resourceManager?.touchActivity();
  notchInteractionState = 'opening';
  isExpanded = true;
  isRetracting = false;
  notchInteractionState = 'collapsed';
  isPeeking = false;
  suppressHoverUntilLeave = false;
  if (isNotchHovered) {
    isNotchHovered = false;
    sendToRenderer('notch:hover-state', false);
  }
  sendToRenderer('notch:peek-state', false);
  // Pause OS Acrylic HRGN during resize/morph so Windows DWM never stutters or flickers
  applyNotchGlassGeometry({ settled: false });
  cachedWindowBounds = getBounds(true);
  setMainBoundsIfChanged(cachedWindowBounds);
  if (isMacStyleDesktopActive()) {
    try {
      mainWindow.webContents?.setBackgroundThrottling?.(false);
      if (!mainWindow.isVisible()) mainWindow.showInactive();
      mainWindow.setAlwaysOnTop(true, 'screen-saver');
    } catch {}
  }
  sendToRenderer('notch:idle-state', false);
  sendToRenderer('notch:expanded-state', true, myEpoch, normalizedOpts.tab || '');
  notchInteractionState = 'expanded';
  lastExpandedBoundsSyncAt = Date.now();
  setWindowIgnoreMouse(false);
  mediaController?.setRawMouseWatch?.(true, myEpoch, getMainWindowHwnd() || '0');
  systemMonitor?.setActiveState(true);
  systemMonitor?.setIntervalRate(1500);
}

global.openSettingsWindow = openSettingsWindow;
global.expandNotchWindow = expandWindow;
global.collapseNotchWindow = collapseWindow;
global.openNotchTab = (tab, opts = {}) => {
  expandWindow(true, { ...opts, explicit: true, tab: tab || '' });
};

let isOverRestingTarget = false;
function finalizeCollapsedBounds(expectedEpoch) {
  if (expectedEpoch !== transitionEpoch || isExpanded) return;
  if (collapseBoundsTimer) {
    clearTimeout(collapseBoundsTimer);
    collapseBoundsTimer = null;
  }
  isRetracting = false;
  notchInteractionState = 'collapsed';
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (appSettings.visibility === 'hidden') {
      isHiddenRevealed = false;
      sendToRenderer('notch:hidden-revealed', false);
    }
    cachedWindowBounds = getBounds(false);
    setMainBoundsIfChanged(cachedWindowBounds);
    setWindowIgnoreMouse(true);
    if (isMacStyleDesktopActive()) {
      macNotchOverrideDisplayId = null;
      macNotchHoverAnchorOpened = false;
      try {
        if (mainWindow.isVisible()) mainWindow.hide();
        mainWindow.webContents?.setBackgroundThrottling?.(true);
        sendToRenderer('notch:idle-state', true);
      } catch {}
    } else if (lastSettledGlassGeom) {
      applyNotchGlassGeometry(lastSettledGlassGeom);
    }
  }
}

function collapseWindow(isExplicit = false) {
  isExplicitExpand = false;
  macNotchHoverAnchorOpened = false;
  wasFocusedWhileExpanded = false;
  lastFocusedWhileExpandedAt = 0;
  lastCollapsedAt = Date.now();
  currentInteractiveRectsDip = [];
  mediaController?.setRawMouseWatch?.(false, transitionEpoch, '0');
  try {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isFocused()) {
        suppressNextBlurCollapse = true;
        mainWindow.blur();
      }
      mainWindow.setFocusable(false);
      suppressNextBlurCollapse = false;
    }
  } catch (_) {
    suppressNextBlurCollapse = false;
  }
  clearAllNotchTransitionTimers();
  wasOverPill = false;
  if (!isExpanded || !mainWindow || mainWindow.isDestroyed()) {
    taskbarManager?.notifyMainNotchCollapsed?.(isExplicit);
    return;
  }
  const myEpoch = ++transitionEpoch;
  notchInteractionState = 'closing';
  isExpanded = false;
  isRetracting = true;
  isPeeking = false;
  suppressHoverUntilLeave = isExplicit;
  if (isNotchHovered) {
    isNotchHovered = false;
    sendToRenderer('notch:hover-state', false);
  }
  sendToRenderer('notch:peek-state', false);
  // Pause OS Acrylic HRGN cleanly before spring collapse
  applyNotchGlassGeometry({ settled: false });
  sendToRenderer('notch:expanded-state', false, myEpoch);
  taskbarManager?.notifyMainNotchCollapsed?.(isExplicit);
  systemMonitor?.setActiveState(false);

  // Bounded recovery fallback if renderer settled signal is delayed (cleared early once renderer settles)
  if (collapseBoundsTimer) clearTimeout(collapseBoundsTimer);
  collapseBoundsTimer = setTimeout(() => {
    finalizeCollapsedBounds(myEpoch);
  }, 380);

  // Defer process memory trim to sustained idle (1500ms after collapse) so GC never halts animation frames
  if (collapseIdleTimer) clearTimeout(collapseIdleTimer);
  collapseIdleTimer = setTimeout(() => {
    if (!isExpanded) {
      trimAllProcessesMemory();
    }
    collapseIdleTimer = null;
  }, 1500);
}

function toggleWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  if (isExpanded) {
    collapseWindow();
  } else {
    expandWindow();
  }
}

function applyAutostart(enabled) {
  try {
    const isAutoStart = enabled === true;
    const { exec } = require('child_process');

    if (!app.isPackaged) {
      // In development mode, NEVER register dev paths to Windows Startup Run registry.
      // Always remove any stale electron.app.Electron entry to prevent reboot lockups.
      try {
        exec('reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run" /v "electron.app.Electron" /f 2>nul');
      } catch (err) { }
      console.log(`[MeNotch] Development mode: autostart preference noted (${isAutoStart}), dev registry entry cleaned.`);
      return;
    }

    // In packaged mode, manage canonical "MeNotch" registry key and clean legacy keys
    if (isAutoStart) {
      app.setLoginItemSettings({
        openAtLogin: true,
        path: process.execPath,
        args: []
      });
      try {
        // Remove any legacy duplicate keys so only Electron's login item launches MeNotch once
        exec('reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run" /v "MeNotch" /f 2>nul');
        exec('reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run" /v "electron.app.Electron" /f 2>nul');
      } catch (err) { }
    } else {
      app.setLoginItemSettings({
        openAtLogin: false
      });
      try {
        exec('reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run" /v "MeNotch" /f 2>nul');
        exec('reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run" /v "electron.app.MeNotch" /f 2>nul');
        exec('reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run" /v "electron.app.Electron" /f 2>nul');
      } catch (err) { }
    }
    console.log(`[MeNotch] Windows login autostart set to: ${isAutoStart}`);
  } catch (err) {
    console.warn('[MeNotch] Failed to update login item settings:', err.message);
  }
}

let activeOpenShortcut = null;
function normalizeAccelerator(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toLowerCase() === 'not set' || trimmed.toLowerCase() === 'none') {
    return '';
  }
  return trimmed.replace(/\bCtrl\b/gi, 'CommandOrControl');
}

function applyOpenShortcut(shortcut) {
  try {
    if (activeOpenShortcut) {
      try { globalShortcut.unregister(activeOpenShortcut); } catch (_) {}
      activeOpenShortcut = null;
    }
    const accel = normalizeAccelerator(shortcut);
    if (!accel) {
      console.log('[MeNotch] Global open shortcut cleared (Not set).');
      return '';
    }
    if (typeof app.isReady === 'function' && !app.isReady()) {
      return '';
    }
    const ok = globalShortcut.register(accel, toggleWindow);
    if (ok) {
      activeOpenShortcut = accel;
      console.log(`[MeNotch] Registered global open shortcut: ${accel}`);
      return accel;
    }
    console.warn(`[MeNotch] Failed to register global open shortcut: ${accel}`);
    return '';
  } catch (err) {
    console.warn('[MeNotch] Failed to apply open shortcut:', err.message);
    return '';
  }
}

function createTray() {
  const pngPath = path.join(__dirname, 'assets', 'tray-icon.png');
  const icoPath = path.join(__dirname, 'assets', 'icon.ico');
  const brandPath = path.join(__dirname, 'assets', 'brand', 'mark-128.png');
  let icon = nativeImage.createEmpty();

  // Priority 1: dedicated crisp 16x16 / 32x32 tray icon for Windows Shell
  if (fs.existsSync(pngPath)) {
    icon = nativeImage.createFromPath(pngPath).resize({ width: 16, height: 16 });
  } else if (fs.existsSync(icoPath)) {
    icon = nativeImage.createFromPath(icoPath).resize({ width: 16, height: 16 });
  } else if (fs.existsSync(brandPath)) {
    icon = nativeImage.createFromPath(brandPath).resize({ width: 16, height: 16 });
  }

  try {
    if (tray && !tray.isDestroyed()) {
      try { tray.destroy(); } catch (_) { }
    }
    tray = new Tray(icon);
    tray.setToolTip('MeNotch: Unified Windows Notch');

    const contextMenu = Menu.buildFromTemplate([
      { label: 'Toggle Notch (Ctrl+Alt+Space)', click: toggleWindow },
      {
        label: 'Custom Taskbar',
        submenu: [
          {
            label: 'Enable Custom Taskbar',
            type: 'checkbox',
            checked: !!appSettings.customTaskbar?.enabled,
            click: (item) => {
              appSettings.customTaskbar = { ...(appSettings.customTaskbar || {}), enabled: item.checked };
              taskbarManager?.updateSettings(appSettings);
              global.notifySettingsUpdated?.(appSettings);
              persistSettingsAsync();
            }
          },
          { type: 'separator' },
          {
            label: 'Apple Liquid Glass',
            type: 'radio',
            checked: appSettings.customTaskbar?.theme === 'liquid-glass',
            click: () => {
              appSettings.customTaskbar = { ...(appSettings.customTaskbar || {}), theme: 'liquid-glass' };
              taskbarManager?.updateSettings(appSettings);
              global.notifySettingsUpdated?.(appSettings);
              persistSettingsAsync();
            }
          },
          {
            label: 'Dark Glass Dock (Image 1)',
            type: 'radio',
            checked: appSettings.customTaskbar?.theme === 'floating-island',
            click: () => {
              appSettings.customTaskbar = { ...(appSettings.customTaskbar || {}), theme: 'floating-island' };
              taskbarManager?.updateSettings(appSettings);
              global.notifySettingsUpdated?.(appSettings);
              persistSettingsAsync();
            }
          },
          {
            label: 'Pastel Squircle Dock (Image 2)',
            type: 'radio',
            checked: appSettings.customTaskbar?.theme === 'pastel-dock',
            click: () => {
              appSettings.customTaskbar = { ...(appSettings.customTaskbar || {}), theme: 'pastel-dock' };
              taskbarManager?.updateSettings(appSettings);
              global.notifySettingsUpdated?.(appSettings);
              persistSettingsAsync();
            }
          },
          {
            label: 'Minimal Context Dock (Image 3)',
            type: 'radio',
            checked: appSettings.customTaskbar?.theme === 'menotch-dark',
            click: () => {
              appSettings.customTaskbar = { ...(appSettings.customTaskbar || {}), theme: 'menotch-dark' };
              taskbarManager?.updateSettings(appSettings);
              global.notifySettingsUpdated?.(appSettings);
              persistSettingsAsync();
            }
          },
          {
            label: 'Windows 11 Bar (Full Width)',
            type: 'radio',
            checked: appSettings.customTaskbar?.theme === 'win11-bar',
            click: () => {
              appSettings.customTaskbar = { ...(appSettings.customTaskbar || {}), theme: 'win11-bar' };
              taskbarManager?.updateSettings(appSettings);
              global.notifySettingsUpdated?.(appSettings);
              persistSettingsAsync();
            }
          },
          { type: 'separator' },
          {
            label: 'Cyber Status Bar',
            type: 'radio',
            checked: appSettings.customTaskbar?.theme === 'cyber-status',
            click: () => {
              appSettings.customTaskbar = { ...(appSettings.customTaskbar || {}), theme: 'cyber-status' };
              taskbarManager?.updateSettings(appSettings);
              global.notifySettingsUpdated?.(appSettings);
              persistSettingsAsync();
            }
          },
          {
            label: 'Cupertino macOS Dock',
            type: 'radio',
            checked: appSettings.customTaskbar?.theme === 'cupertino',
            click: () => {
              appSettings.customTaskbar = { ...(appSettings.customTaskbar || {}), theme: 'cupertino' };
              taskbarManager?.updateSettings(appSettings);
              global.notifySettingsUpdated?.(appSettings);
              persistSettingsAsync();
            }
          },
          {
            label: 'Fluent Glass Dock',
            type: 'radio',
            checked: appSettings.customTaskbar?.theme === 'fluent',
            click: () => {
              appSettings.customTaskbar = { ...(appSettings.customTaskbar || {}), theme: 'fluent' };
              taskbarManager?.updateSettings(appSettings);
              global.notifySettingsUpdated?.(appSettings);
              persistSettingsAsync();
            }
          },
          {
            label: 'RetroBar Classic',
            type: 'radio',
            checked: appSettings.customTaskbar?.theme === 'retrobar',
            click: () => {
              appSettings.customTaskbar = { ...(appSettings.customTaskbar || {}), theme: 'retrobar' };
              taskbarManager?.updateSettings(appSettings);
              global.notifySettingsUpdated?.(appSettings);
              persistSettingsAsync();
            }
          }
        ]
      },
      { label: 'Settings... (Ctrl+,)', click: () => openSettingsWindow() },
      {
        label: 'Restore Native Windows Taskbar',
        click: () => {
          taskbarManager?.restoreDesktopWorkArea?.();
          taskbarManager?.unregisterAllAppBars?.();
          taskbarManager?.restoreNativeTaskbar?.();
          if (!appSettings.customTaskbar) appSettings.customTaskbar = {};
          appSettings.customTaskbar.nativeTaskbar = 'keep';
          taskbarManager?.updateSettings(appSettings);
          global.notifySettingsUpdated?.(appSettings);
          persistSettingsAsync();
        }
      },
      { type: 'separator' },
      { label: 'Clear Clipboard History', click: () => clipboardManager?.clear() },
      { label: 'Clear File Shelf', click: () => fileShelf?.clear() },
      { type: 'separator' },
      { label: 'Quit MeNotch', click: () => requestAppQuit() }
    ]);

    tray.setContextMenu(contextMenu);
    tray.on('click', () => {
      if (!mainWindow || mainWindow.isDestroyed()) {
        createWindow();
      } else {
        if (!mainWindow.isVisible()) mainWindow.showInactive();
        if (mainWindow.isMinimized()) mainWindow.restore();
        toggleWindow();
      }
    });
    tray.on('double-click', () => {
      if (!mainWindow || mainWindow.isDestroyed()) {
        createWindow();
      } else {
        if (!mainWindow.isVisible()) mainWindow.showInactive();
        if (mainWindow.isMinimized()) mainWindow.restore();
        expandWindow(false);
      }
    });
    console.log('[MeNotch] System tray initialized successfully');
  } catch (err) {
    console.warn('[Tray] Failed to create tray:', err.message);
  }
}

// App lifecycle
app.whenReady().then(() => {
  if (isRestoreMode || !gotTheLock || isQuitMode) return;
  const userData = app.getPath('userData');

  // Seamless migration from legacy NotchX folder if MeNotch is new
  try {
    const legacyDirs = [
      path.join(app.getPath('appData'), 'NotchX'),
      path.join(app.getPath('appData'), 'notchx')
    ];
    for (const legacyDir of legacyDirs) {
      if (fs.existsSync(legacyDir) && legacyDir.toLowerCase() !== userData.toLowerCase()) {
        if (!fs.existsSync(userData)) {
          fs.mkdirSync(userData, { recursive: true });
        }
        const filesToMigrate = [
          'notch_settings.json',
          'clipboard_history.json',
          'screen_time.json',
          'calendar_events.json',
          'pet_state.json',
          'focus-guard-config.json',
          'shelf_manifest.json'
        ];
        for (const file of filesToMigrate) {
          const src = path.join(legacyDir, file);
          const dest = path.join(userData, file);
          if (fs.existsSync(src) && !fs.existsSync(dest)) {
            fs.copyFileSync(src, dest);
          }
        }
        const srcShelf = path.join(legacyDir, 'shelf');
        const destShelf = path.join(userData, 'shelf');
        if (fs.existsSync(srcShelf) && !fs.existsSync(destShelf)) {
          fs.cpSync(srcShelf, destShelf, { recursive: true });
        }
        break;
      }
    }
  } catch (migErr) {
    console.warn('[MeNotch] Migration note:', migErr.message);
  }

  // Settings File & IPC Initialization (Loaded before windows or modules start)
  settingsFile = path.join(userData, 'notch_settings.json');
  const loadedCfg = loadSettingsFileSafely(settingsFile);
  appSettings = loadedCfg.settings;
  if (isSafeMode) {
    appSettings.notchLiquidGlass = { ...(appSettings.notchLiquidGlass || {}), performanceMode: true };
    appSettings.customTaskbar = { ...(appSettings.customTaskbar || {}), nativeTaskbar: 'keep', autoHide: false };
    appSettings.visibility = 'always';
    console.log('[MeNotch] Launched in --safe-mode: forcing performance glass & native taskbar preservation.');
  }

  // Ensure Windows startup login item matches settings (opt-in only)
  applyAutostart(appSettings.general?.autostart === true);

  ipcMain.on('settings:open', (_e, targetTab) => openSettingsWindow(targetTab));
  ipcMain.on('settings:minimize', () => {
    if (settingsWindow && !settingsWindow.isDestroyed()) settingsWindow.minimize();
  });
  ipcMain.handle('settings:get', () => appSettings);
  ipcMain.handle('app:get-version', () => app.getVersion());
  ipcMain.handle('app:quit', () => {
    setTimeout(() => requestAppQuit(), 15);
    return true;
  });
  ipcMain.handle('user:get-name', () => process.env.USERNAME || 'Alex');
  ipcMain.handle('settings:reset', () => {
    if (settingsWriteTimer) {
      clearTimeout(settingsWriteTimer);
      settingsWriteTimer = null;
    }
    appSettings = createDefaultSettings();
    applyAutostart(appSettings.general?.autostart === true);
    applyOpenShortcut(appSettings.general?.openShortcut);
    writeSettingsAtomicSync();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setOpacity(notchFullscreen ? 0 : Math.max(0.25, Math.min(1, Number(appSettings.opacity ?? 1))));
    }
    taskbarManager?.updateSettings?.(appSettings);
    widgetManager?.sync?.(appSettings);
    syncMainNotchSuppressionForMacMode();
    sendToRenderer('settings:updated', appSettings);
    if (settingsWindow && !settingsWindow.isDestroyed()) {
      settingsWindow.webContents.send('settings:updated', appSettings);
    }
    return appSettings;
  });
  global.persistSettingsAsync = persistSettingsAsync;
  global.notifySettingsUpdated = (updatedSettings) => {
    if (updatedSettings && typeof updatedSettings === 'object') {
      appSettings = updatedSettings;
    }
    widgetManager?.sync?.(appSettings);
    syncMainNotchSuppressionForMacMode();
    sendToRenderer('settings:updated', appSettings);
    if (settingsWindow && !settingsWindow.isDestroyed() && settingsWindow.webContents && !settingsWindow.webContents.isDestroyed()) {
      settingsWindow.webContents.send('settings:updated', appSettings);
    }
  };

  ipcMain.handle('settings:save', (_e, newSettings) => {
    const oldDisplay = appSettings.display;
    appSettings = normalizeSettings({
      ...appSettings,
      ...newSettings,
      surface: { ...appSettings.surface, ...(newSettings?.surface || {}) },
      notchLiquidGlass: { ...(appSettings.notchLiquidGlass || {}), ...(newSettings?.notchLiquidGlass || {}) },
      edgeLight: { ...appSettings.edgeLight, ...(newSettings?.edgeLight || {}) },
      dockModules: { ...appSettings.dockModules, ...(newSettings?.dockModules || {}) },
      homeWidgets: { ...appSettings.homeWidgets, ...(newSettings?.homeWidgets || {}) },
      modules: { ...appSettings.modules, ...(newSettings?.modules || {}) },
      petAppearance: { ...appSettings.petAppearance, ...(newSettings?.petAppearance || {}) },
      customMessage: { ...appSettings.customMessage, ...(newSettings?.customMessage || {}) },
      hydration: { ...appSettings.hydration, ...(newSettings?.hydration || {}) },
      greetings: { ...appSettings.greetings, ...(newSettings?.greetings || {}) },
      liveActivities: { ...appSettings.liveActivities, ...(newSettings?.liveActivities || {}) },
      privacy: { ...appSettings.privacy, ...(newSettings?.privacy || {}) },
      general: { ...appSettings.general, ...(newSettings?.general || {}) },
      customTaskbar: {
        ...appSettings.customTaskbar,
        ...(newSettings?.customTaskbar || {}),
        liquidGlass: {
          ...(appSettings.customTaskbar?.liquidGlass || {}),
          ...(newSettings?.customTaskbar?.liquidGlass || {})
        },
        widgets: {
          ...(appSettings.customTaskbar?.widgets || {}),
          ...(newSettings?.customTaskbar?.widgets || {})
        },
        desktopWidgets: {
          ...(appSettings.customTaskbar?.desktopWidgets || {}),
          ...(newSettings?.customTaskbar?.desktopWidgets || {}),
          positions: {
            ...(appSettings.customTaskbar?.desktopWidgets?.positions || {}),
            ...(newSettings?.customTaskbar?.desktopWidgets?.positions || {})
          }
        }
      }
    }, appSettings);
    if (newSettings?.general?.autostart !== undefined) {
      applyAutostart(newSettings.general.autostart);
    }
    if (newSettings?.general?.openShortcut !== undefined) {
      applyOpenShortcut(appSettings.general.openShortcut);
    }
    if (newSettings?.display !== undefined && newSettings.display !== oldDisplay) {
      positionWindow();
    }
    if (newSettings?.visibility !== undefined) {
      isHiddenRevealed = false;
      isPeeking = false;
      wasOverPill = false;
      suppressHoverUntilLeave = false;
      if (hoverExpandTimer) { clearTimeout(hoverExpandTimer); hoverExpandTimer = null; }
      if (hoverLeaveTimer) { clearTimeout(hoverLeaveTimer); hoverLeaveTimer = null; }
      if (hiddenHideTimer) { clearTimeout(hiddenHideTimer); hiddenHideTimer = null; }
      if (peekLeaveTimer) { clearTimeout(peekLeaveTimer); peekLeaveTimer = null; }
      sendToRenderer('notch:peek-state', false);
      sendToRenderer('notch:hidden-revealed', false);
      currentIgnoreMouse = null;
      if (newSettings.visibility === 'hidden') {
        setWindowIgnoreMouse(true);
      } else {
        setWindowIgnoreMouse(false);
      }
    }
    if (newSettings?.liveActivities?.browserDownloads !== undefined) {
      if (newSettings.liveActivities.browserDownloads) {
        downloadWatcher?.start();
      } else {
        downloadWatcher?.stop();
      }
      isDownloadActive = false;
    }
    persistSettingsAsync();
    console.log(`[MeNotch] Settings updated: vis=${appSettings.visibility}, style=${appSettings.style}, shape=${appSettings.shape}`);
    taskbarManager?.updateSettings(appSettings);
    widgetManager?.sync?.(appSettings);
    syncMainNotchSuppressionForMacMode();
    sendToRenderer('settings:updated', appSettings);
    sendToRenderer('window:maximized-state', isForegroundMaximized);
    if (settingsWindow && !settingsWindow.isDestroyed() && settingsWindow.webContents && !settingsWindow.webContents.isDestroyed()) {
      settingsWindow.webContents.send('settings:updated', appSettings);
    }
    return appSettings;
  });

  // Geolocation and device sensor permissions for accurate weather detection
  if (session && session.defaultSession) {
    session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
      if (permission === 'geolocation') {
        callback(true);
        return;
      }
      callback(false);
    });
    session.defaultSession.setPermissionCheckHandler((_webContents, permission) => {
      return permission === 'geolocation';
    });
  }

  // Initialize Modules
  clipboardManager = new ClipboardManager(userData, (history, newItem) => {
    sendToRenderer('clipboard:updated', history);
    if (newItem) {
      sendToRenderer('notch:copied', newItem);
    }
  });

  fileShelf = new FileShelf(userData, (files) => {
    sendToRenderer('shelf:updated', files);
  });

  dropServer = new PhoneDropServer(fileShelf, (received) => {
    sendToRenderer('drop:received', received);
    expandWindow();
  });

  aiMonitor = new AIMonitorHub(userData, (status) => {
    sendToRenderer('ai:event', status);
    // Expand if an urgent permission request arrived
    if (status.active?.state === 'question') {
      expandWindow();
    }
  });

  timerManager = new TimerManager((tickData) => {
    isTimerActive = !!(tickData?.focus?.running);
    sendToRenderer('timer:tick', tickData);
  });

  systemMonitor = new SystemMonitor((metrics) => {
    sendToRenderer('system:metrics', metrics);
  });
  systemMonitor.start(6000);

  notesManager = new NotesManager(userData);
  linksManager = new LinksManager(userData);
  weatherClient = new WeatherClient();
  converterEngine = new ConverterEngine();
  calendarManager = new CalendarManager(userData);
  worldClockManager = new WorldClockManager();
  const appIconCache = new Map();
  const appIconFailUntil = new Map();
  const getAppIcon = async (exePath) => {
    if (!exePath || typeof exePath !== 'string') return null;
    const key = exePath.trim().toLowerCase();
    if (!key) return null;
    if (appIconCache.has(key)) {
      const cached = appIconCache.get(key);
      if (cached) return cached;
      appIconCache.delete(key);
    }
    const retryAt = appIconFailUntil.get(key) || 0;
    if (retryAt && Date.now() < retryAt) return null;
    try {
      let dataUrl = '';
      if (taskbarManager && typeof taskbarManager._resolveIconDataUrl === 'function') {
        dataUrl = await taskbarManager._resolveIconDataUrl(exePath, 64);
      }
      if (!dataUrl) {
        const icon = await app.getFileIcon(exePath, { size: 'normal' });
        const rawUrl = icon && !icon.isEmpty() ? icon.toDataURL() : '';
        const isValid = taskbarManager?._isValidIconDataUrl
          ? taskbarManager._isValidIconDataUrl(rawUrl)
          : Boolean(rawUrl && rawUrl.startsWith('data:image/') && rawUrl.length >= 24);
        if (isValid) dataUrl = rawUrl;
      }
      if (dataUrl) {
        appIconFailUntil.delete(key);
        if (appIconCache.size >= 256) {
          const oldestKey = appIconCache.keys().next().value;
          appIconCache.delete(oldestKey);
        }
        appIconCache.set(key, dataUrl);
        return dataUrl;
      }
      if (appIconFailUntil.size >= 256) {
        const nowTs = Date.now();
        for (const [fk, fv] of appIconFailUntil.entries()) {
          if (fv <= nowTs) appIconFailUntil.delete(fk);
        }
        if (appIconFailUntil.size >= 256) appIconFailUntil.delete(appIconFailUntil.keys().next().value);
      }
      appIconFailUntil.set(key, Date.now() + 5000);
      return null;
    } catch (err) {
      if (appIconFailUntil.size >= 256) appIconFailUntil.delete(appIconFailUntil.keys().next().value);
      appIconFailUntil.set(key, Date.now() + 5000);
      return null;
    }
  };
  screenTimeTracker = new ScreenTimeTracker(userData, powerMonitor, getAppIcon);
  fileConverter = new FileConverter(userData);
  analyticsRevenueManager = new AnalyticsRevenueManager(userData);

  focusGuard = new FocusGuardManager(userData, (event) => {
    sendToRenderer('guard:event', event);
  });

  lyricsManager = new LyricsManager(userData);

  isForegroundMaximized = false;

  mediaController = new MediaSessionController();
  focusGuard?.setMediaController(mediaController);

  resourceManager = new NotchPixelResourceManager({
    app,
    mediaController,
    systemMonitor,
    getMainWindow: () => mainWindow
  });
  resourceManager.init();
  mediaController.on('front-window', (front) => {
    focusGuard?.onFrontWindow(front);
    screenTimeTracker?.recordActiveWindow(front);

    const proc = String(front?.proc || '').toLowerCase();
    // Ignore MeNotch itself
    if (proc.includes('notch') || proc.includes('menotch') || proc === 'electron') {
      return;
    }

    const wasMax = isForegroundMaximized;

    const allDisplays = screen.getAllDisplays();
    let onTargetDisplay = true;
    if (allDisplays.length > 1 && front?.screen) {
      const parts = String(front.screen).split(',');
      if (parts.length >= 4) {
        const monX = parseInt(parts[0], 10);
        const monY = parseInt(parts[1], 10);
        const monW = parseInt(parts[2], 10) || 1920;
        const monH = parseInt(parts[3], 10) || 1080;
        try {
          const target = getTargetDisplay();
          if (target && target.bounds) {
            let midPoint;
            if (typeof screen.screenToDipPoint === 'function') {
              midPoint = screen.screenToDipPoint({
                x: monX + Math.round(monW / 2),
                y: monY + Math.round(monH / 2)
              });
            } else {
              midPoint = {
                x: monX + Math.round(monW / 2),
                y: monY + Math.round(monH / 2)
              };
            }
            const nearestDisp = screen.getDisplayNearestPoint(midPoint);
            onTargetDisplay = Boolean(nearestDisp && String(nearestDisp.id) === String(target.id));
          }
        } catch (e) {
          onTargetDisplay = true;
        }
      }
    }

    isForegroundMaximized = Boolean(front?.isMaximized) && onTargetDisplay;

    sendToRenderer('window:front-changed', front);
    if (settingsWindow && !settingsWindow.isDestroyed() && settingsWindow.webContents && !settingsWindow.webContents.isDestroyed()) {
      try { settingsWindow.webContents.send('window:front-changed', front); } catch (err) { }
    }

    if (wasMax !== isForegroundMaximized) {
      sendToRenderer('window:maximized-state', isForegroundMaximized);
    }
  });
  let lyricsReqSeq = 0;
  mediaController.on('media-changed', async (media) => {
    isMusicActive = Boolean(media && media.title && media.playing);
    sendToRenderer('media:changed', media);
    if (media?.title && media?.playing) {
      const seq = ++lyricsReqSeq;
      const trackKey = `${media.title}|${media.artist || ''}`;
      try {
        const lyrics = await lyricsManager.getLyrics(media);
        if (seq === lyricsReqSeq && `${mediaController?.currentMedia?.title || ''}|${mediaController?.currentMedia?.artist || ''}` === trackKey) {
          sendToRenderer('lyrics:updated', lyrics);
        }
      } catch (_) {}
    } else {
      ++lyricsReqSeq;
    }
  });
  mediaController.on('volume-changed', (vol) => {
    sendToRenderer('volume:changed', vol);
  });
  mediaController.on('game-mode-changed', (isGame) => {
    const nextGame = Boolean(isGame);
    if (nextGame === isGameModeActive) return;
    isGameModeActive = nextGame;
    systemMonitor?.setGameActive(isGameModeActive);
    resourceManager?.setGameInFront(isGameModeActive);
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (isGameModeActive) {
        mainWindow.setAlwaysOnTop(true, 'screen-saver', 1);
        mainWindow.moveTop();
      } else {
        mainWindow.setAlwaysOnTop(true, 'screen-saver');
      }
    }
    sendToRenderer('game-mode:changed', nextGame);
  });
  mediaController.on('fullscreen-changed', (info) => {
    const owner = TaskbarManager.fullscreenOwner(info?.screen);
    const td = getTargetDisplay();
    notchFullscreen = Boolean(info?.fullscreen && owner?.id != null && td?.id != null && owner.id === td.id);
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (notchFullscreen) setWindowIgnoreMouse(true);
      mainWindow.setOpacity(notchFullscreen ? 0 : Math.max(0.25, Math.min(1, Number(appSettings.opacity ?? 1))));
    }
    sendToRenderer('notch:fullscreen-changed', notchFullscreen);
  });
  mediaController.on('audio-devices-changed', (devices) => {
    sendToRenderer('audio:devices-changed', devices);
  });
  mediaController.on('net-changed', (net) => {
    sendToRenderer('system:net-changed', net);
  });
  mediaController.on('brightness-changed', (b) => {
    sendToRenderer('system:brightness-changed', b);
  });
  mediaController.on('notch-backdrop-tone-changed', (bt) => {
    cachedNotchBackdropTone = bt;
    sendToRenderer('notch:backdrop-tone-updated', bt);
  });
  mediaController.on('backdrop-tone-changed', (bt) => {
    if (!cachedNotchBackdropTone) {
      cachedNotchBackdropTone = bt;
      sendToRenderer('notch:backdrop-tone-updated', bt);
    }
  });
  mediaController.on('os-transparency-changed', (enabled) => {
    sendToRenderer('system:os-transparency-changed', Boolean(enabled));
    taskbarManager?.broadcast?.('taskbar:os-transparency-changed', Boolean(enabled));
    if (lastSettledGlassGeom) applyNotchGlassGeometry(lastSettledGlassGeom);
  });
  mediaController.on('raw-mouse-down', (evt) => {
    if (!evt || !isExpanded || isRetracting || !mainWindow || mainWindow.isDestroyed() || !mainWindow.isVisible()) return;
    const ep = Number(evt.epoch || 0);
    if (ep && ep !== transitionEpoch) return;
    if ((Date.now() - lastExpandedAt) < 220) return;

    const px = Number(evt.x);
    const py = Number(evt.y);
    if (!Number.isFinite(px) || !Number.isFinite(py)) return;

    // 1. Keep Notch open on clicks inside actual visible interactive contour or modal sheets
    if (isPhysicalPointInsideVisibleNotch(px, py, 2)) return;

    // 2. Keep Notch open for Chromium-owned dropdowns (<select> menus owned by mainWindow),
    //    while treating clicks on top bar, Mac dock, Settings, or taskbar popups as outside clicks.
    const hitHwndStr = String(evt.hitHwnd || '');
    const mainHwndStr = getMainWindowHwnd() || '';
    const settingsHwndStr = (settingsWindow && !settingsWindow.isDestroyed())
      ? (() => {
          try {
            const buf = settingsWindow.getNativeWindowHandle();
            return buf.length >= 8 ? String(buf.readBigUInt64LE(0)) : String(buf.readUInt32LE(0));
          } catch { return ''; }
        })()
      : '';
    if (evt.ownedByNotch && hitHwndStr && hitHwndStr !== mainHwndStr && hitHwndStr !== settingsHwndStr &&
        !taskbarManager?.isOwnedTaskbarHwnd?.(hitHwndStr)) {
      return;
    }

    // 3. In Mac Desktop Mode, left-click on the upper bar Eye Pet trigger lets its own click handler
    //    toggle or promote without closing on mousedown and immediately reopening on mouseup.
    if (evt.button === 'left' && isMacStyleDesktopActive() &&
        taskbarManager?.isPointInMacActivityTriggerPhys?.(px, py)) {
      return;
    }

    collapseWindow(true);
  });
  // Stagger media session PowerShell process to eliminate startup CPU/disk contention spike
  setTimeout(() => {
    try { mediaController?.start(); } catch (e) { console.warn('[MediaController] start error:', e.message); }
  }, 600);

  notificationWatcher = new NotificationWatcher(mediaController);
  notificationWatcher.on('notification', (notif) => {
    if (!isExpanded) {
      isNotificationActive = true;
      if (appSettings.visibility === 'hidden') {
        sendToRenderer('notch:hidden-revealed', true);
      }
      if (notificationClearTimer) clearTimeout(notificationClearTimer);
      // 30s safety timeout to prevent permanent stuck state if renderer is killed
      notificationClearTimer = setTimeout(() => {
        isNotificationActive = false;
        notificationClearTimer = null;
        if (appSettings.visibility === 'hidden') {
          sendToRenderer('notch:hidden-revealed', false);
        }
      }, 30000);
    }
    sendToRenderer('system:incoming-notification', notif);
    taskbarManager?.setActivityState?.({ notification: { ...notif, ts: Date.now() } });
  });
  notificationWatcher.on('notifications-list', (list) => {
    sendToRenderer('notifications:list', list);
    taskbarManager?.setNotificationsSnapshot?.(list);
  });
  notificationWatcher.on('notifications-cleared', () => {
    sendToRenderer('notifications:cleared');
    taskbarManager?.setNotificationsSnapshot?.([]);
    taskbarManager?.setActivityState?.({ notification: null });
  });
  notificationWatcher.on('notification-removed', (id) => {
    sendToRenderer('notifications:removed', id);
  });
  notificationWatcher.start();

  downloadWatcher = new DownloadWatcher();
  downloadWatcher.on('download-progress', (data) => {
    isDownloadActive = true;
    if (appSettings.visibility === 'hidden') {
      sendToRenderer('notch:hidden-revealed', true);
    }
    if (downloadClearTimer) {
      clearTimeout(downloadClearTimer);
      downloadClearTimer = null;
    }
    // 60s safety timeout to prevent permanent stuck state
    downloadClearTimer = setTimeout(() => {
      isDownloadActive = false;
      downloadClearTimer = null;
      taskbarManager?.setActivityState?.({ download: null });
      if (appSettings.visibility === 'hidden') {
        sendToRenderer('notch:hidden-revealed', false);
      }
    }, 60000);
    sendToRenderer('download:progress', data);
    taskbarManager?.setActivityState?.({ download: { ...data, active: true, ts: Date.now() } });
  });

  downloadWatcher.on('download-complete', (data) => {
    if (downloadClearTimer) {
      clearTimeout(downloadClearTimer);
      downloadClearTimer = null;
    }
    setTimeout(() => {
      isDownloadActive = false;
      taskbarManager?.setActivityState?.({ download: null });
      if (appSettings.visibility === 'hidden') {
        sendToRenderer('notch:hidden-revealed', false);
      }
    }, 3800);
    sendToRenderer('download:complete', data);
    taskbarManager?.setActivityState?.({ download: { ...data, completed: true, active: true, ts: Date.now() } });
  });

  downloadWatcher.on('download-cancelled', (data) => {
    isDownloadActive = false;
    if (downloadClearTimer) {
      clearTimeout(downloadClearTimer);
      downloadClearTimer = null;
    }
    sendToRenderer('download:cancelled', data);
    taskbarManager?.setActivityState?.({ download: null });
    if (appSettings.visibility === 'hidden') {
      sendToRenderer('notch:hidden-revealed', false);
    }
  });

  buddyManager = new BuddyManager(userData, (ev) => {
    sendToRenderer('buddy:state', ev);
    if (settingsWindow && !settingsWindow.isDestroyed() && settingsWindow.webContents && !settingsWindow.webContents.isDestroyed()) {
      settingsWindow.webContents.send('buddy:state', ev);
    }
  }, () => appSettings.petAppearance, applySecureNavigationPolicy);

  taskbarManager = new TaskbarManager({
    settings: appSettings,
    mediaController,
    timerManager,
    systemMonitor,
    weatherClient,
    calendarManager
  });
  taskbarManager.init();
  if (resourceManager) {
    resourceManager.taskbarManager = taskbarManager;
  }

  widgetManager = new WidgetManager({
    settings: appSettings,
    mediaController,
    weatherClient,
    calendarManager,
    onSavePosition: (kind, pos) => {
      const dw = appSettings.customTaskbar.desktopWidgets || {};
      const nextPos = kind === '__reset__'
        ? { clock: null, weather: null, calendar: null }
        : { ...(dw.positions || {}), [kind]: pos };
      appSettings.customTaskbar = {
        ...(appSettings.customTaskbar || {}),
        desktopWidgets: { ...dw, positions: nextPos }
      };
      persistSettingsAsync();
      widgetManager?.sync?.(appSettings);
      if (settingsWindow && !settingsWindow.isDestroyed()) {
        settingsWindow.webContents.send('settings:updated', appSettings);
      }
    },
    onToggleWidget: (kind, enabled) => {
      const dw = appSettings.customTaskbar.desktopWidgets || {};
      const map = { clock: 'showClock', weather: 'showWeather', calendar: 'showCalendar' };
      if (!map[kind]) return;
      appSettings.customTaskbar = {
        ...(appSettings.customTaskbar || {}),
        desktopWidgets: { ...dw, [map[kind]]: Boolean(enabled) }
      };
      persistSettingsAsync();
      widgetManager?.sync?.(appSettings);
      taskbarManager?.updateSettings?.(appSettings);
      if (settingsWindow && !settingsWindow.isDestroyed()) {
        settingsWindow.webContents.send('settings:updated', appSettings);
      }
    },
    onOpenSettings: () => openSettingsWindow('taskbar')
  });
  widgetManager.sync(appSettings);
  mediaController?.on?.('backdrop-tone-changed', (bt) => {
    widgetManager?.setBackdropTone?.(bt);
  });

  createWindow();
  syncMainNotchSuppressionForMacMode();
  createTray();

  // Periodic tray guard: ensures system tray icon is restored if Windows Explorer restarts
  setInterval(() => {
    if (!tray || tray.isDestroyed()) {
      createTray();
    }
  }, 60000);

  // Stagger non-essential background modules after window displays to eliminate startup freezing & CPU spikes
  setTimeout(() => {
    try { clipboardManager?.start(); } catch (e) { console.warn('[Clipboard] start error:', e.message); }
  }, 800);

  setTimeout(() => {
    try { dropServer?.start(); } catch (e) { console.warn('[DropServer] start error:', e.message); }
  }, 1400);

  setTimeout(() => {
    try { aiMonitor?.start(); } catch (e) { console.warn('[AIMonitor] start error:', e.message); }
  }, 1800);

  setTimeout(() => {
    if (appSettings.liveActivities?.browserDownloads !== false) {
      try { downloadWatcher?.start(); } catch (e) { console.warn('[DownloadWatcher] start error:', e.message); }
    }
  }, 2200);

  // Dynamic display and DPI change listener (debounced to prevent thrashing)
  let displayChangeTimer = null;
  function onDisplaysChanged() {
    if (displayChangeTimer) clearTimeout(displayChangeTimer);
    displayChangeTimer = setTimeout(() => {
      displayChangeTimer = null;
      cachedWindowBounds = null;
      macNotchOverrideDisplayId = null;
      positionWindow();
      widgetManager?.sync?.(appSettings);
      syncMainNotchSuppressionForMacMode({ preserveExpanded: true });
      const info = getDisplaysInfo();
      sendToRenderer('screen:displays-changed', info);
      if (settingsWindow && !settingsWindow.isDestroyed() && settingsWindow.webContents && !settingsWindow.webContents.isDestroyed()) {
        settingsWindow.webContents.send('screen:displays-changed', info);
      }
    }, 200);
  }

  screen.on('display-metrics-changed', onDisplaysChanged);
  screen.on('display-added', onDisplaysChanged);
  screen.on('display-removed', onDisplaysChanged);

  // Register non-conflicting Global Hotkeys (never intercept universal Ctrl+, or Shift+Space used by IDEs/browsers)
  applyOpenShortcut(appSettings?.general?.openShortcut);
  globalShortcut.register('CommandOrControl+Alt+K', () => {
    expandWindow(true);
    try {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.setFocusable(true);
        mainWindow.focus();
      }
    } catch (err) {
      console.warn('[MeNotch] spotlight focus failed:', err?.message || err);
    }
    sendToRenderer('notch:open-spotlight');
  });

  ipcMain.handle('notch:set-focusable', (_event, focusable) => {
    if (!mainWindow || mainWindow.isDestroyed()) return false;
    const wantFocus = Boolean(focusable);
    try {
      if (!wantFocus && mainWindow.isFocused()) {
        suppressNextBlurCollapse = true;
        mainWindow.blur();
      }
      mainWindow.setFocusable(wantFocus);
      if (wantFocus) {
        suppressNextBlurCollapse = false;
        mainWindow.focus();
      }
      return true;
    } catch (_) {
      suppressNextBlurCollapse = false;
      return false;
    } finally {
      if (!wantFocus && suppressNextBlurCollapse) {
        setTimeout(() => { suppressNextBlurCollapse = false; }, 40);
      }
    }
  });

  ipcMain.handle('window:is-foreground-maximized', () => isForegroundMaximized);
  ipcMain.handle('screen:get-displays', () => getDisplaysInfo());

  // Window management IPC
  ipcMain.on('notch:expand', (_e, opts) => {
    const obj = (opts && typeof opts === 'object') ? opts : {};
    const explicit = obj.explicit === false ? false : true;
    expandWindow(explicit, obj);
  });
  ipcMain.on('notch:collapse', () => collapseWindow(true));
  ipcMain.on('notch:toggle', toggleWindow);
  ipcMain.on('notch:peek', (_e, peeking) => {
    isPeeking = Boolean(peeking);
    sendToRenderer('notch:peek-state', isPeeking);
  });
  ipcMain.on('notch:open-tab', (_e, target) => {
    const tabArg = typeof target === 'string' ? target : (target?.tab || '');
    if (isExpanded && !isRetracting) {
      lastTabSwitchAt = Date.now();
      setWindowIgnoreMouse(false);
      sendToRenderer('notch:open-tab', target);
      return;
    }
    expandWindow(true, { explicit: true, tab: tabArg });
  });
  ipcMain.on('notch:open-spotlight', () => {
    expandWindow();
    if (mainWindow && !mainWindow.isDestroyed()) {
      try { mainWindow.setFocusable(true); mainWindow.focus(); } catch (_) {}
    }
    sendToRenderer('notch:open-spotlight');
  });
  ipcMain.on('tab:switched', (_e, tabId) => {
    lastTabSwitchAt = Date.now();
    resourceManager?.touchActivity?.();
    systemMonitor?.setCurrentTab(tabId);
  });
  ipcMain.on('notch:set-ignore-mouse-events', (_e, ignore) => {
    if (!isExpanded) {
      setWindowIgnoreMouse(ignore);
    }
  });
  ipcMain.on('notch:music-active', (_e, active) => {
    isMusicActive = Boolean(active);
  });
  ipcMain.on('notch:expanded-dimensions', (_e, dims) => {
    if (dims && typeof dims.w === 'number' && typeof dims.h === 'number') {
      const nextW = Math.max(200, Math.min(640, Math.round(dims.w)));
      const nextH = Math.max(40, Math.min(390, Math.round(dims.h)));
      const changed = (nextW !== currentExpandedW || nextH !== currentExpandedH);
      currentExpandedW = nextW;
      currentExpandedH = nextH;
      if (changed && isExpanded && mainWindow && !mainWindow.isDestroyed()) {
        cachedWindowBounds = getBounds(true);
        setMainBoundsIfChanged(cachedWindowBounds);
      }
    }
  });

  ipcMain.on('notch:interactive-bounds', (_e, payload) => {
    const rawRects = Array.isArray(payload?.rects) ? payload.rects : [];
    currentInteractiveRectsDip = rawRects
      .filter(r => r && Number.isFinite(Number(r.width)) && Number.isFinite(Number(r.height)) && Number(r.width) > 8 && Number(r.height) > 8)
      .slice(0, 6)
      .map(r => ({
        left: Math.round(Number(r.left) || 0),
        top: Math.round(Number(r.top) || 0),
        width: Math.round(Number(r.width)),
        height: Math.round(Number(r.height))
      }));
  });

  ipcMain.on('notch:glass-geometry', (_e, geom) => {
    const epochMatch = geom?.epoch === undefined || geom.epoch === transitionEpoch;
    if (geom && geom.settled && epochMatch && !isExpanded && isRetracting) {
      finalizeCollapsedBounds(transitionEpoch);
    }
    if (geom && geom.settled && geom.w && geom.h && isExpanded && mainWindow && !mainWindow.isDestroyed()) {
      currentExpandedW = Math.max(200, Math.min(640, Math.round(Number(geom.w))));
      currentExpandedH = Math.max(40, Math.min(390, Math.round(Number(geom.h))));
      const td = getTargetDisplay();
      if (td && td.bounds) {
        const tightBounds = getExpandedWindowBounds(currentExpandedW, currentExpandedH, td);
        cachedWindowBounds = tightBounds;
        setMainBoundsIfChanged(tightBounds);
      }
    }
    applyNotchGlassGeometry(geom);
  });

  ipcMain.handle('notch:get-expanded-state', () => ({
    isExpanded,
    epoch: transitionEpoch
  }));

  ipcMain.handle('notch:get-glass-diagnostics', () => {
    const curB = (mainWindow && !mainWindow.isDestroyed()) ? mainWindow.getBounds() : null;
    const td = getTargetDisplay();
    return {
      isExpanded,
      isRetracting,
      isIgnoreMouse: currentIgnoreMouse,
      focusable: (mainWindow && !mainWindow.isDestroyed()) ? mainWindow.isFocusable() : null,
      focused: (mainWindow && !mainWindow.isDestroyed()) ? mainWindow.isFocused() : null,
      theme: appSettings.theme,
      winBounds: curB,
      expandedTarget: { w: currentExpandedW, h: currentExpandedH },
      lastNotchGlassSig,
      lastSettledGlassGeom,
      diagGlassOpsCount,
      diagBoundsOpsCount,
      diagIgnoreMouseCount,
      transitionEpoch,
      scaleFactor: td?.scaleFactor || 1
    };
  });

  // Gaming HUD Strip IPC (media_1794068015364_28b3010e.jpg)
  ipcMain.handle('notch:toggle-game-mode', () => {
    isGameModeActive = !isGameModeActive;
    systemMonitor?.setGameActive(isGameModeActive);
    resourceManager?.setGameInFront(isGameModeActive);
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (isGameModeActive) {
        mainWindow.setAlwaysOnTop(true, 'screen-saver', 1);
        mainWindow.moveTop();
      } else {
        mainWindow.setAlwaysOnTop(true, 'screen-saver');
      }
    }
    sendToRenderer('game-mode:changed', isGameModeActive);
    return isGameModeActive;
  });
  ipcMain.handle('notch:get-game-mode', () => isGameModeActive);

  // Pet IPC
  petStateFile = path.join(userData, 'pet_state.json');
  try {
    if (fs.existsSync(petStateFile)) {
      const savedPet = JSON.parse(fs.readFileSync(petStateFile, 'utf8'));
      if (savedPet.type === 'cat') {
        savedPet.type = 'vayli';
        savedPet.name = 'Robot Companion';
      }
      petState = { ...petState, ...savedPet };
    }
  } catch (err) { }

  let petStateWriteTimer = null;
  function persistPetStateAsync() {
    if (petStateWriteTimer) clearTimeout(petStateWriteTimer);
    petStateWriteTimer = setTimeout(() => {
      if (petStateFile) {
        fs.promises.writeFile(petStateFile, JSON.stringify(petState, null, 2), 'utf8')
          .catch(err => console.warn('[MeNotch] Async pet state write failed:', err.message));
      }
      petStateWriteTimer = null;
    }, 120);
  }

  ipcMain.handle('pet:get', () => petState);
  ipcMain.handle('pet:save', (_e, newState) => {
    petState = { ...petState, ...newState };
    persistPetStateAsync();
    sendToRenderer('pet:updated', petState);
    if (settingsWindow && !settingsWindow.isDestroyed() && settingsWindow.webContents && !settingsWindow.webContents.isDestroyed()) {
      settingsWindow.webContents.send('pet:updated', petState);
    }
    return petState;
  });
  ipcMain.on('pet:trigger-pose', (_e, poseData) => {
    sendToRenderer('pet:pose-triggered', poseData);
    if (settingsWindow && !settingsWindow.isDestroyed() && settingsWindow.webContents && !settingsWindow.webContents.isDestroyed()) {
      try { settingsWindow.webContents.send('pet:pose-triggered', poseData); } catch (err) { }
    }
    if (buddyManager && buddyManager.isOpen && buddyManager.isOpen() && buddyManager.layer && !buddyManager.layer.isDestroyed()) {
      try { buddyManager.layer.webContents.send('buddy:pose', poseData); } catch (err) { }
    }
  });

  // Wellness & Dynamic Greetings Preview Relays
  ipcMain.on('wellness:test-greeting', () => {
    sendToRenderer('wellness:trigger-greeting');
  });
  ipcMain.on('wellness:test-hydration', () => {
    sendToRenderer('wellness:trigger-hydration');
  });

  // Notch HUD Message IPC (Vayli Message feature)
  notchMessageFile = path.join(userData, 'notch_message.json');
  try {
    if (fs.existsSync(notchMessageFile)) {
      notchMessage = { ...notchMessage, ...JSON.parse(fs.readFileSync(notchMessageFile, 'utf8')) };
    }
  } catch (err) { }

  let notchMessageWriteTimer = null;
  function persistNotchMessageAsync() {
    if (notchMessageWriteTimer) clearTimeout(notchMessageWriteTimer);
    notchMessageWriteTimer = setTimeout(() => {
      if (notchMessageFile) {
        fs.promises.writeFile(notchMessageFile, JSON.stringify(notchMessage, null, 2), 'utf8')
          .catch(err => console.warn('[MeNotch] Async notch message write failed:', err.message));
      }
      notchMessageWriteTimer = null;
    }, 120);
  }

  ipcMain.handle('notch-message:get', () => notchMessage);
  ipcMain.handle('notch-message:set', (_e, newMsg) => {
    notchMessage = { ...notchMessage, ...newMsg };
    persistNotchMessageAsync();
    sendToRenderer('notch-message:updated', notchMessage);
    if (settingsWindow && !settingsWindow.isDestroyed() && settingsWindow.webContents && !settingsWindow.webContents.isDestroyed()) {
      settingsWindow.webContents.send('notch-message:updated', notchMessage);
    }
    return notchMessage;
  });
  ipcMain.on('notch:set-mode', (_e, mode, opts) => {
    const isToast = ['message', 'copied', 'screenshot', 'device', 'volume', 'chai'].includes(mode);
    isToastActive = isToast;
    if (mode === 'timer') isTimerActive = true;
    else if (mode === 'resting' || mode === 'music') isTimerActive = false;
    if (isToast) {
      if (toastClearTimer) clearTimeout(toastClearTimer);
      const dur = (opts && opts.duration) ? opts.duration : 4500;
      toastClearTimer = setTimeout(() => {
        isToastActive = false;
        toastClearTimer = null;
      }, dur + 600);
    }
    sendToRenderer('notch:set-mode', mode, opts);
  });

  ipcMain.on('toast:state', (_e, active) => {
    isToastActive = Boolean(active);
    if (!isToastActive && toastClearTimer) {
      clearTimeout(toastClearTimer);
      toastClearTimer = null;
    }
  });

  // System Monitor IPC
  ipcMain.handle('system:get', () => systemMonitor.getMetrics());

  // Notes & Checklist IPC
  ipcMain.handle('notes:get', () => notesManager.getNotes());
  ipcMain.handle('notes:save', (_e, content) => notesManager.updateNoteContent(content));
  ipcMain.handle('checklist:add', (_e, text) => notesManager.addChecklistItem(text));
  ipcMain.handle('checklist:toggle', (_e, id) => notesManager.toggleChecklistItem(id));
  ipcMain.handle('checklist:delete', (_e, id) => notesManager.deleteChecklistItem(id));

  // Quick Links IPC
  ipcMain.handle('links:get', () => linksManager.getLinks());
  ipcMain.handle('links:add', (_e, { title, url, icon }) => linksManager.addLink(title, url, icon));
  ipcMain.handle('links:delete', (_e, id) => linksManager.deleteLink(id));
  ipcMain.handle('links:open', (_e, url) => linksManager.openUrl(url));
  ipcMain.handle('links:search', (_e, { engine, query }) => linksManager.searchWeb(engine, query));

  // Spotlight System App Launcher IPC (Hardened against command injection & scheme exploits)
  ipcMain.handle('system:launch-app', (_e, target) => {
    if (!target || typeof target !== 'string') return false;
    const cleanTarget = target.trim();
    // Disallow dangerous shell metacharacters, env expansion, parens, and control chars
    if (/[&|;`^$><"'%!()\r\n]/.test(cleanTarget)) return false;
    try {
      if (/^https?:\/\//i.test(cleanTarget) || /^mailto:/i.test(cleanTarget)) {
        shell.openExternal(cleanTarget).catch((err) => { console.warn('[Main] openExternal failed:', cleanTarget, err?.message || err); });
        return true;
      }
      if (cleanTarget.includes('\\') || cleanTarget.includes('/')) {
        shell.openPath(cleanTarget).catch((err) => { console.warn('[Main] openPath failed:', cleanTarget, err?.message || err); });
        return true;
      }
      const { spawn } = require('child_process');
      const child = spawn('cmd.exe', ['/c', 'start', '""', cleanTarget], {
        windowsHide: true,
        detached: true,
        stdio: 'ignore'
      });
      child.unref();
      return true;
    } catch (err) {
      return false;
    }
  });

  // Windows Hardware Controls & Quick Settings IPC (100% Genuine OS Integration)
  ipcMain.handle('system:set-brightness', (_e, pct) => {
    const val = Math.max(0, Math.min(100, Math.round(Number(pct) || 70)));
    if (mediaController) {
      mediaController.setBrightness(val);
      return true;
    }
    const { exec } = require('child_process');
    const psCmd = `Invoke-CimMethod -InputObject (Get-CimInstance -Namespace root/wmi -ClassName WmiMonitorBrightnessMethods) -MethodName WmiSetBrightness -Arguments @{ Timeout = [uint32]1; Brightness = [byte]${val} }`;
    exec(`powershell -NoProfile -NonInteractive -Command "${psCmd}"`, { timeout: 2000 }, () => { });
    return true;
  });

  ipcMain.handle('system:get-brightness', async () => {
    if (mediaController) {
      try {
        return await mediaController.getBrightness();
      } catch (err) { }
    }
    return 67;
  });

  ipcMain.handle('system:get-net-state', async () => {
    if (mediaController) {
      try {
        return await mediaController.getNetState();
      } catch (err) { }
    }
    return { wifi: { on: true, ssid: '' }, bt: { on: true, devices: [] } };
  });

  ipcMain.handle('system:set-radio', async (_e, payload) => {
    const kind = typeof payload === 'string' ? payload : payload?.kind;
    const on = typeof payload === 'object' ? payload?.on : true;
    if (mediaController && kind) {
      mediaController.setRadio(kind, Boolean(on));
      return true;
    }
    return false;
  });

  ipcMain.handle('system:get-power-plan', async () => {
    if (mediaController && typeof mediaController.getPowerPlan === 'function') {
      try {
        const res = await mediaController.getPowerPlan();
        if (res && res.mode) return res.mode;
      } catch (err) {
        console.warn('[MeNotch] get power plan failed:', err?.message || err);
      }
    }
    return 'balanced';
  });

  ipcMain.handle('system:set-power-plan', async (_e, mode) => {
    const targetMode = String(mode || 'balanced').toLowerCase();
    if (mediaController && typeof mediaController.setPowerPlan === 'function') {
      try {
        const res = await mediaController.setPowerPlan(targetMode);
        if (res) return res;
      } catch (err) {
        console.warn('[MeNotch] set power plan failed:', err?.message || err);
      }
    }
    return { success: false, mode: targetMode };
  });

  let isNightLightActive = false;
  let isFocusDndActive = false;

  ipcMain.handle('system:get-nightlight-state', async () => {
    if (mediaController && typeof mediaController.getNightLightStatus === 'function') {
      try {
        const res = await mediaController.getNightLightStatus();
        if (res && typeof res.active === 'boolean') {
          isNightLightActive = res.active;
        }
      } catch (err) {
        console.warn('[MeNotch] get night light state failed:', err?.message || err);
      }
    }
    return isNightLightActive;
  });

  ipcMain.handle('system:toggle-nightlight', async (_e, requestedState) => {
    let stateArg = 'toggle';
    if (typeof requestedState === 'boolean') {
      stateArg = requestedState ? 'on' : 'off';
    }
    if (mediaController && typeof mediaController.setNightLightStatus === 'function') {
      try {
        const res = await mediaController.setNightLightStatus(stateArg);
        if (res && typeof res.active === 'boolean') {
          isNightLightActive = res.active;
          return { active: isNightLightActive };
        }
      } catch (err) {
        console.warn('[MeNotch] toggle night light failed:', err?.message || err);
      }
    }
    isNightLightActive = typeof requestedState === 'boolean' ? requestedState : !isNightLightActive;
    return { active: isNightLightActive };
  });

  ipcMain.handle('system:get-focus-state', () => {
    const timerState = timerManager ? timerManager.getState() : null;
    return {
      active: isFocusDndActive || Boolean(timerState?.focus?.running),
      remaining: timerState?.focus?.remaining || 0,
      dnd: isFocusDndActive
    };
  });

  ipcMain.handle('system:toggle-focus', async (_e, requestedState) => {
    isFocusDndActive = typeof requestedState === 'boolean' ? requestedState : !isFocusDndActive;
    const toastVal = isFocusDndActive ? 0 : 1; // 0 disables toast popups = DND ON
    execFile('reg.exe', [
      'add',
      'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Notifications\\Settings',
      '/v', 'NOC_GLOBAL_SETTING_TOASTS_ENABLED',
      '/t', 'REG_DWORD',
      '/d', String(toastVal),
      '/f'
    ], { timeout: 1500, windowsHide: true }, () => { });

    if (timerManager) {
      if (isFocusDndActive) {
        timerManager.startFocus(25);
      } else {
        timerManager.pauseFocus();
      }
    }
    return {
      active: isFocusDndActive,
      remaining: timerManager ? timerManager.getState().focus.remaining : 0
    };
  });

  ipcMain.handle('system:open-quick-setting', (_e, target) => {
    const uriMap = {
      wifi: 'ms-settings:network-wifi',
      bluetooth: 'ms-settings:bluetooth',
      nightlight: 'ms-settings:nightlight',
      focus: 'ms-settings:quiethours',
      battery: 'ms-settings:powersleep',
      camera: 'microsoft.windows.camera:'
    };
    const uri = uriMap[target] || target;
    if (uri && (uri.startsWith('ms-settings:') || uri.startsWith('microsoft.windows.camera:'))) {
      shell.openExternal(uri).catch((err) => { console.warn('[Main] settings openExternal failed:', uri, err?.message || err); });
      return true;
    }
    return false;
  });

  // Weather IPC
  ipcMain.handle('weather:get', (_e, query) => weatherClient.getWeather(query));
  ipcMain.handle('weather:cities', () => weatherClient.getCities());
  ipcMain.handle('weather:search-city', (_e, name, count) => weatherClient.searchCity(name, count));
  ipcMain.handle('weather:detect-location', (_e, forceRefresh) => weatherClient.detectUserLocation(forceRefresh));
  ipcMain.handle('weather:set-device-coords', (_e, coords) => {
    if (weatherClient && coords && coords.lat && coords.lon) {
      weatherClient.setDeviceCoordinates(coords.lat, coords.lon);
      return true;
    }
    return false;
  });

  // Converter IPC
  ipcMain.handle('convert:currency', (_e, { amount, from, to }) => converterEngine.convertCurrency(amount, from, to));
  ipcMain.handle('convert:length', (_e, { val, from, to }) => converterEngine.convertLength(val, from, to));
  ipcMain.handle('convert:weight', (_e, { val, from, to }) => converterEngine.convertWeight(val, from, to));
  ipcMain.handle('convert:temp', (_e, { val, from, to }) => converterEngine.convertTemp(val, from, to));
  ipcMain.handle('convert:recent', () => converterEngine.getRecent());

  // Clipboard IPC
  ipcMain.handle('clipboard:get', () => clipboardManager.getHistory());
  ipcMain.handle('clipboard:copy', (_e, id) => clipboardManager.copy(id));
  ipcMain.handle('clipboard:copy-raw', (_e, text, dataUrl) => {
    clipboardManager.copyRaw(text, dataUrl);
    return true;
  });
  ipcMain.handle('clipboard:pin', (_e, id) => clipboardManager.togglePin(id));
  ipcMain.handle('clipboard:delete', (_e, id) => clipboardManager.deleteItem(id));
  ipcMain.handle('clipboard:clear', () => clipboardManager.clear());

  // Shelf IPC
  ipcMain.handle('shelf:get', () => fileShelf.getFiles());
  ipcMain.handle('shelf:get-shelves', () => fileShelf.getShelves());
  ipcMain.handle('shelf:create-shelf', (_e, name) => fileShelf.createShelf(name));
  ipcMain.handle('shelf:remove-shelf', (_e, id) => fileShelf.removeShelf(id));
  ipcMain.handle('shelf:add', (_e, paths, shelfId) => fileShelf.addFiles(paths, shelfId));
  ipcMain.handle('shelf:remove', (_e, id) => fileShelf.removeFile(id));
  ipcMain.handle('shelf:remove-many', (_e, ids) => fileShelf.removeFiles(ids));
  ipcMain.on('shelf:start-drag', (event, filePaths) => {
    try {
      const validPaths = (Array.isArray(filePaths) ? filePaths : [filePaths])
        .filter(p => typeof p === 'string' && p.length > 0 && fs.existsSync(p));
      if (validPaths.length === 0) return;

      let dragIcon = null;
      const firstPath = validPaths[0];
      try {
        const ext = path.extname(firstPath).toLowerCase();
        if (['.png', '.jpg', '.jpeg', '.webp', '.bmp', '.gif', '.ico'].includes(ext)) {
          const thumb = nativeImage.createFromPath(firstPath);
          if (!thumb.isEmpty()) dragIcon = thumb.resize({ width: 48, height: 48, quality: 'good' });
        }
      } catch { }

      if (!dragIcon || dragIcon.isEmpty()) {
        const brandIconPath = path.join(__dirname, 'assets', 'brand', 'mark-128.png');
        if (fs.existsSync(brandIconPath)) {
          dragIcon = nativeImage.createFromPath(brandIconPath).resize({ width: 32, height: 32 });
        } else {
          dragIcon = nativeImage.createEmpty();
        }
      }

      if (validPaths.length > 1) {
        event.sender.startDrag({ files: validPaths, icon: dragIcon });
      } else {
        event.sender.startDrag({ file: validPaths[0], icon: dragIcon });
      }
    } catch (e) {
      console.warn('[shelf:start-drag] error:', e.message);
    }
  });
  ipcMain.handle('shelf:open', (_e, id) => fileShelf.openFile(id));
  ipcMain.handle('shelf:show', (_e, id) => fileShelf.showInFolder(id));
  ipcMain.handle('shelf:clear', (_e, shelfId) => fileShelf.clear(shelfId));
  ipcMain.handle('shelf:pick-files', async (_e, shelfId) => {
    try {
      const result = await dialog.showOpenDialog(mainWindow, {
        title: 'Choose Files to Stage on File Shelf',
        buttonLabel: 'Stage to Shelf',
        properties: ['openFile', 'multiSelections']
      });
      if (!result.canceled && result.filePaths && result.filePaths.length > 0) {
        return fileShelf.addFiles(result.filePaths, shelfId);
      }
    } catch (e) {
      console.warn('[shelf:pick-files] error:', e.message);
    }
    return fileShelf.getFiles();
  });
  ipcMain.handle('taskbar:pick-custom-app', async () => {
    try {
      const parentWin = (settingsWindow && !settingsWindow.isDestroyed()) ? settingsWindow : mainWindow;
      const result = await dialog.showOpenDialog(parentWin, {
        title: 'Choose Application or Shortcut to Pin',
        buttonLabel: 'Pin App',
        filters: [
          { name: 'Applications & Shortcuts', extensions: ['exe', 'lnk', 'url', 'bat', 'cmd'] },
          { name: 'All Files', extensions: ['*'] }
        ],
        properties: ['openFile']
      });
      if (result.canceled || !result.filePaths || !result.filePaths.length) {
        return { canceled: true };
      }
      const chosenPath = result.filePaths[0];
      const baseTitle = path.basename(chosenPath, path.extname(chosenPath)).replace(/[-_]+/g, ' ').trim();
      let resolvedTarget = '';
      let aumid = '';
      try {
        const scInfo = taskbarManager?._readShortcutInfo?.(chosenPath);
        if (scInfo) {
          resolvedTarget = scInfo.target || '';
          aumid = scInfo.aumid || '';
        } else if (chosenPath.toLowerCase().endsWith('.lnk')) {
          const sc = parseLnkFile(chosenPath);
          resolvedTarget = String(sc?.target || '').trim();
          aumid = String(sc?.appUserModelId || '').trim();
        }
      } catch (_) {}
      let iconData = '';
      try {
        if (taskbarManager && typeof taskbarManager._resolveIconDataUrl === 'function') {
          iconData = (await taskbarManager._resolveIconDataUrl(chosenPath, 96)) || '';
        }
        if (!iconData) {
          const iconImg = await app.getFileIcon(chosenPath, { size: 'large' });
          if (iconImg && !iconImg.isEmpty()) {
            const candidate = iconImg.toDataURL();
            const ok = taskbarManager?._isValidIconDataUrl ? taskbarManager._isValidIconDataUrl(candidate) : Boolean(candidate && candidate.length >= 24);
            if (ok) iconData = candidate;
          }
        }
      } catch (err) {
        console.warn('[MeNotch] custom app icon extraction failed:', err?.message || err);
      }
      return {
        canceled: false,
        path: chosenPath,
        title: baseTitle || 'Custom App',
        iconData,
        iconSource: iconData ? 'native' : '',
        ...(resolvedTarget ? { resolvedTarget } : {}),
        ...(aumid ? { aumid } : {})
      };
    } catch (e) {
      return { canceled: true, error: e.message };
    }
  });
  ipcMain.handle('taskbar:pick-custom-icon', async () => {
    try {
      const parentWin = (settingsWindow && !settingsWindow.isDestroyed()) ? settingsWindow : mainWindow;
      const result = await dialog.showOpenDialog(parentWin, {
        title: 'Choose Custom App Icon Image',
        buttonLabel: 'Use Icon',
        filters: [
          { name: 'Images & Icons', extensions: ['png', 'svg', 'jpg', 'jpeg', 'webp', 'ico'] }
        ],
        properties: ['openFile']
      });
      if (result.canceled || !result.filePaths || !result.filePaths.length) {
        return { canceled: true };
      }
      const chosenPath = result.filePaths[0];
      let iconData = '';
      if (chosenPath.toLowerCase().endsWith('.svg')) {
        const svgRaw = fs.readFileSync(chosenPath, 'utf8');
        if (/<svg[\s>]/i.test(svgRaw)) {
          iconData = `data:image/svg+xml;base64,${Buffer.from(svgRaw, 'utf8').toString('base64')}`;
        }
      } else {
        const img = nativeImage.createFromPath(chosenPath);
        if (img && !img.isEmpty()) {
          const sz = img.getSize();
          const outImg = (sz.width > 128 || sz.height > 128)
            ? img.resize(sz.width >= sz.height ? { width: 128 } : { height: 128 })
            : img;
          iconData = outImg.toDataURL();
        }
      }
      if (!iconData) return { canceled: true };
      return { canceled: false, iconData };
    } catch (e) {
      return { canceled: true, error: e.message };
    }
  });
  ipcMain.handle('shelf:paste-clipboard', async (_e, shelfId) => {
    try {
      const img = clipboard.readImage();
      if (img && !img.isEmpty()) {
        const pngBuf = img.toPNG();
        const stamp = Date.now();
        const dest = path.join(fileShelf.shelfDir, `Pasted_Image_${stamp}.png`);
        fs.writeFileSync(dest, pngBuf);
        return fileShelf.addFiles([dest], shelfId);
      }
      const rawText = clipboard.readText();
      if (rawText && rawText.trim()) {
        const trimmed = rawText.trim();
        if (fs.existsSync(trimmed)) {
          return fileShelf.addFiles([trimmed], shelfId);
        }
        const stamp = Date.now();
        const dest = path.join(fileShelf.shelfDir, `Pasted_Snippet_${stamp}.txt`);
        fs.writeFileSync(dest, trimmed, 'utf8');
        return fileShelf.addFiles([dest], shelfId);
      }
    } catch (e) {
      console.warn('[shelf:paste-clipboard] error:', e.message);
    }
    return fileShelf.getFiles();
  });
  ipcMain.handle('shelf:load-sample-vayli', () => {
    const assetsDir = path.join(__dirname, 'assets');
    return fileShelf.addSampleVayliFiles(assetsDir);
  });

  // Drop IPC with in-memory caching to prevent synchronous QR re-generation on every tab click
  let cachedDropPayload = null;
  ipcMain.handle('drop:info', async () => {
    const url = dropServer.getUploadUrl();
    if (cachedDropPayload && cachedDropPayload.url === url && cachedDropPayload.qrCode) {
      return cachedDropPayload;
    }
    let qrDataUrl = '';
    try {
      qrDataUrl = await QRCode.toDataURL(url, {
        margin: 1,
        color: { dark: '#000000', light: '#ffffff' },
        width: 140
      });
    } catch (e) {
      console.warn('[QRCode] Failed to generate QR:', e.message);
    }
    cachedDropPayload = {
      ip: dropServer.ip,
      port: dropServer.port,
      url: url,
      qrCode: qrDataUrl
    };
    return cachedDropPayload;
  });

  // AI Monitor IPC
  ipcMain.handle('ai:status', () => aiMonitor.getStatus());
  ipcMain.handle('ai:permission-respond', (_e, { id, decision }) => aiMonitor.respondToPermission(id, decision));
  ipcMain.handle('ai:reply', (_e, { sessionId, replyText }) => aiMonitor.answerReply(sessionId, replyText));
  ipcMain.handle('ai:launch-cli', async (_e, { cli, prompt, openApp }) => {
    try {
      const { spawn } = require('child_process');
      const target = String(cli || 'antigravity').toLowerCase();

      if (target.includes('chatgpt') || target.includes('gpt')) {
        if (prompt && prompt.trim()) {
          const chatUrl = `https://chatgpt.com/?q=${encodeURIComponent(prompt.trim())}`;
          shell.openExternal(chatUrl).catch((err) => { console.warn('[Main] chatgpt openExternal failed:', err?.message || err); });
        } else {
          shell.openExternal('chatgpt://').catch((err) => {
            console.warn('[Main] chatgpt:// fallback to web:', err?.message || err);
            shell.openExternal('https://chatgpt.com').catch((e2) => { console.warn('[Main] chatgpt web openExternal failed:', e2?.message || e2); });
          });
        }
        return { ok: true, target: 'chatgpt' };
      }

      const cmd = target.includes('claude') ? 'claude' : 'agy';
      const promptText = String(prompt || '').trim();

      // Secure execution via Base64 UTF-16LE encoded PowerShell script:
      // Completely immune to command injection, shell metacharacter breakout (&, |, ^, %), and argument tampering.
      const escapedPrompt = promptText.replace(/'/g, "''");
      const psScript = [
        `$host.UI.RawUI.WindowTitle = 'MeNotch - ${cmd.toUpperCase()}';`,
        `$p = '${escapedPrompt}';`,
        `if ($p -ne '') { & ${cmd} $p } else { & ${cmd} }`
      ].join('\n');

      const encodedCommand = Buffer.from(psScript, 'utf16le').toString('base64');
      const child = spawn('cmd.exe', ['/c', 'start', `MeNotch - ${cmd.toUpperCase()}`, 'powershell.exe', '-NoExit', '-EncodedCommand', encodedCommand], {
        windowsHide: false,
        detached: true,
        stdio: 'ignore'
      });
      child.unref();

      return { ok: true, target: cmd };
    } catch (e) {
      console.warn('[AIMonitor] Launch error:', e.message);
      return { ok: false, error: e.message };
    }
  });

  // Timer IPC
  ipcMain.handle('timer:state', () => timerManager.getState());
  ipcMain.handle('timer:focus-start', (_e, mins) => {
    isTimerActive = true;
    return timerManager.startFocus(mins);
  });
  ipcMain.handle('timer:focus-pause', () => {
    isTimerActive = false;
    return timerManager.pauseFocus();
  });
  ipcMain.handle('timer:focus-reset', (_e, mins) => {
    isTimerActive = false;
    return timerManager.resetFocus(mins);
  });
  ipcMain.handle('timer:stopwatch-start', () => {
    if (!timerManager) return { ok: false, data: null, reason: 'timer_unavailable', fallback: null };
    timerManager.startStopwatch();
    return { ok: true, data: timerManager.getState(), reason: '', fallback: null };
  });
  ipcMain.handle('timer:stopwatch-pause', () => {
    if (!timerManager) return { ok: false, data: null, reason: 'timer_unavailable', fallback: null };
    timerManager.pauseStopwatch();
    return { ok: true, data: timerManager.getState(), reason: '', fallback: null };
  });
  ipcMain.handle('timer:stopwatch-reset', () => {
    if (!timerManager) return { ok: false, data: null, reason: 'timer_unavailable', fallback: null };
    timerManager.resetStopwatch();
    return { ok: true, data: timerManager.getState(), reason: '', fallback: null };
  });

  // Calendar IPC (Vayli Calendar Tool)
  ipcMain.handle('calendar:get', () => calendarManager.getEvents());
  ipcMain.handle('calendar:add', (_e, { title, date, time, tag }) => calendarManager.addEvent(title, date, time, tag));
  ipcMain.handle('calendar:delete', (_e, id) => calendarManager.deleteEvent(id));

  // Native Desktop Notification IPC (Reminders: Notch + Windows)
  ipcMain.handle('system:notify', (_e, options) => {
    try {
      if (Notification.isSupported()) {
        const notif = new Notification({
          title: options?.title || 'MeNotch',
          body: options?.body || '',
          silent: false
        });
        notif.show();
      }
    } catch (err) {
      console.warn('[Main] Notification error:', err.message);
    }
    isNotificationActive = true;
    if (notificationClearTimer) clearTimeout(notificationClearTimer);
    notificationClearTimer = setTimeout(() => {
      isNotificationActive = false;
      notificationClearTimer = null;
    }, 6000);
    sendToRenderer('system:incoming-notification', {
      id: options?.id || `sys_${Date.now()}`,
      app: options?.app || 'MeNotch',
      title: options?.title || 'Notification',
      body: options?.body || '',
      category: options?.category || '',
      time: new Date().toISOString()
    });
    return true;
  });

  ipcMain.on('notification:state', (_e, active, width, height) => {
    const nextActive = Boolean(active);
    const nextW = width ? Number(width) : null;
    const nextH = height ? Number(height) : null;
    const changed = (nextActive !== isNotificationActive) || (nextW !== currentNotificationW);
    isNotificationActive = nextActive;
    currentNotificationW = nextW;
    currentNotificationH = nextH;
    if (!isNotificationActive && notificationClearTimer) {
      clearTimeout(notificationClearTimer);
      notificationClearTimer = null;
    }
    if (changed && !isExpanded && mainWindow && !mainWindow.isDestroyed()) {
      cachedWindowBounds = getBounds(false);
      setMainBoundsIfChanged(cachedWindowBounds);
    }
  });

  ipcMain.on('notification:dismiss', () => {
    isNotificationActive = false;
    currentNotificationW = null;
    currentNotificationH = null;
    if (notificationClearTimer) {
      clearTimeout(notificationClearTimer);
      notificationClearTimer = null;
    }
    if (!isExpanded && !isRetracting && mainWindow && !mainWindow.isDestroyed()) {
      cachedWindowBounds = getBounds(false);
      setMainBoundsIfChanged(cachedWindowBounds);
    }
    if (appSettings.visibility === 'hidden') {
      sendToRenderer('notch:hidden-revealed', false);
    }
  });

  ipcMain.handle('notifications:get', async () => {
    return (await notificationWatcher?.getActiveNotifications()) || [];
  });

  ipcMain.handle('notifications:send-test', async () => {
    const testNotif = {
      id: Date.now(),
      app: 'Windows System',
      title: 'System Notification Active',
      body: 'MeNotch is listening to all Windows Action Center alerts in real time.',
      time: new Date().toISOString()
    };
    sendToRenderer('system:incoming-notification', testNotif);
    return testNotif;
  });

  ipcMain.handle('notifications:clear-all', () => {
    notificationWatcher?.clearAllNotifications();
    return true;
  });

  ipcMain.handle('notifications:remove', (_e, id) => {
    notificationWatcher?.removeNotification(id);
    return true;
  });

  // Universal Browser Download Tracking IPC
  ipcMain.on('download:state', (_e, active) => {
    isDownloadActive = Boolean(active);
    if (!isDownloadActive && downloadClearTimer) {
      clearTimeout(downloadClearTimer);
      downloadClearTimer = null;
    }
    if (!isDownloadActive && appSettings.visibility === 'hidden') {
      sendToRenderer('notch:hidden-revealed', false);
    }
  });

  ipcMain.handle('download:open-folder', () => {
    if (downloadWatcher && downloadWatcher.downloadsDir) {
      shell.openPath(downloadWatcher.downloadsDir);
      return true;
    }
    return false;
  });

  // World Clock IPC (Vayli Clock Tool)
  ipcMain.handle('clocks:get', () => worldClockManager.getClocks());

  // Screen Time IPC (Vayli Screen Time Tool)
  ipcMain.handle('screentime:get', () => screenTimeTracker.getStats());

  // File Converter IPC (Vayli File Converter Tool)
  ipcMain.handle('file-convert:image', async (_e, { sourcePath, options }) => {
    return fileConverter.convertImage(sourcePath, options);
  });

  // Specialist Metrics IPC (Vayli Analytics & Revenue Tools)
  ipcMain.handle('specialist:get', () => analyticsRevenueManager.getData());

  // Lyrics IPC (TwoCode LRCLIB + NetEase Synced Lyrics Engine)
  ipcMain.handle('lyrics:get', (_e, query) => lyricsManager.getLyrics(query));
  ipcMain.handle('lyrics:current', (_e, { lines, positionMs }) => lyricsManager.getCurrentLine(lines, positionMs));

  // Media Controls IPC (GSMTC & Spotify Windows Integration)
  ipcMain.handle('media:play', () => {
    if (!mediaController) return { ok: false, data: null, reason: 'media_controller_unavailable', fallback: null };
    mediaController.play();
    return { ok: true, data: { action: 'play' }, reason: '', fallback: null };
  });
  ipcMain.handle('media:pause', () => {
    if (!mediaController) return { ok: false, data: null, reason: 'media_controller_unavailable', fallback: null };
    mediaController.pause();
    return { ok: true, data: { action: 'pause' }, reason: '', fallback: null };
  });
  ipcMain.handle('media:toggle', () => {
    if (!mediaController) return { ok: false, data: null, reason: 'media_controller_unavailable', fallback: null };
    mediaController.toggle();
    return { ok: true, data: { action: 'toggle' }, reason: '', fallback: null };
  });
  ipcMain.handle('media:next', () => {
    if (!mediaController) return { ok: false, data: null, reason: 'media_controller_unavailable', fallback: null };
    mediaController.next();
    return { ok: true, data: { action: 'next' }, reason: '', fallback: null };
  });
  const handleMediaPrev = () => {
    if (!mediaController) return { ok: false, data: null, reason: 'media_controller_unavailable', fallback: null };
    mediaController.previous();
    return { ok: true, data: { action: 'previous' }, reason: '', fallback: null };
  };
  ipcMain.handle('media:previous', handleMediaPrev);
  ipcMain.handle('media:prev', handleMediaPrev);
  ipcMain.handle('media:seek', (_e, posMs) => {
    if (!mediaController) return { ok: false, data: null, reason: 'media_controller_unavailable', fallback: null };
    mediaController.seek(posMs);
    return { ok: true, data: { action: 'seek', posMs }, reason: '', fallback: null };
  });
  ipcMain.handle('media:volume', (_e, vol) => {
    if (!mediaController) return { ok: false, data: null, reason: 'media_controller_unavailable', fallback: null };
    mediaController.setVolume(vol);
    return { ok: true, data: { action: 'volume', vol }, reason: '', fallback: null };
  });
  ipcMain.handle('media:mute', () => {
    if (!mediaController) return { ok: false, data: null, reason: 'media_controller_unavailable', fallback: null };
    mediaController.toggleMute();
    return { ok: true, data: { action: 'mute' }, reason: '', fallback: null };
  });
  ipcMain.handle('media:get-volume', () => mediaController?.currentVolume || { level: 50, muted: false });
  ipcMain.handle('audio:get-devices', () => {
    mediaController?.getAudioDevices();
    return mediaController?.audioDevices || { defaultId: '', devices: [] };
  });
  ipcMain.handle('audio:set-device', (_e, id) => {
    if (!id) return { ok: false, data: null, reason: 'missing_audio_device_id', fallback: 'ms-settings:sound' };
    if (!mediaController || typeof mediaController.setAudioDevice !== 'function') {
      return { ok: false, data: { id }, reason: 'audio_helper_unavailable', fallback: 'ms-settings:sound' };
    }
    mediaController.setAudioDevice(id);
    return { ok: true, data: { id }, reason: '', fallback: 'ms-settings:sound' };
  });
  ipcMain.handle('audio:set-device-volume', (_e, flow, id, vol) => {
    if (!id) return { ok: false, data: null, reason: 'missing_audio_device_id', fallback: 'ms-settings:sound' };
    if (!mediaController || typeof mediaController.setDeviceVolume !== 'function') {
      return { ok: false, data: { flow, id, vol }, reason: 'audio_helper_unavailable', fallback: 'ms-settings:sound' };
    }
    mediaController.setDeviceVolume(flow, id, vol);
    return { ok: true, data: { flow, id, vol }, reason: '', fallback: 'ms-settings:sound' };
  });
  ipcMain.handle('audio:set-device-mute', (_e, flow, id, mute) => {
    if (!id) return { ok: false, data: null, reason: 'missing_audio_device_id', fallback: 'ms-settings:sound' };
    if (!mediaController || typeof mediaController.setDeviceMute !== 'function') {
      return { ok: false, data: { flow, id, mute: Boolean(mute) }, reason: 'audio_helper_unavailable', fallback: 'ms-settings:sound' };
    }
    mediaController.setDeviceMute(flow, id, mute);
    return { ok: true, data: { flow, id, mute: Boolean(mute) }, reason: '', fallback: 'ms-settings:sound' };
  });

  // Lifetime Founder License IPC (100% Unlocked - No Subscription Model)
  ipcMain.handle('license:get', () => ({
    pro: { on: false, allowed: true, founder: true, bought: true },
    locked: [],
    apps: ['focus', 'tray', 'clips', 'note', 'spotify', 'outfits', 'guard', 'styles', 'ai', 'lyrics', 'buddy']
  }));

  // Privacy & Storage Real Disk Telemetry + Clear IPC
  function getPathSizeBytes(targetPath, depth = 0, state = { count: 0 }) {
    try {
      if (!targetPath || depth > 8 || state.count > 2000 || !fs.existsSync(targetPath)) return 0;
      const st = fs.lstatSync(targetPath);
      if (st.isSymbolicLink()) return 0;
      if (!st.isDirectory()) return st.size || 0;
      let total = 0;
      for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
        if (++state.count > 2000) break;
        if (entry.isSymbolicLink()) continue;
        total += getPathSizeBytes(path.join(targetPath, entry.name), depth + 1, state);
      }
      return total;
    } catch (_) {
      return 0;
    }
  }

  ipcMain.handle('privacy:get-storage-stats', () => {
    const ud = app.getPath('userData');
    return {
      clipboard: getPathSizeBytes(path.join(ud, 'clipboard_history.json')),
      shelf: getPathSizeBytes(path.join(ud, 'shelf_manifest.json')) + getPathSizeBytes(path.join(ud, 'shelf')),
      notes: getPathSizeBytes(path.join(ud, 'notes.json')),
      screentime: getPathSizeBytes(path.join(ud, 'screen_time.json')),
      calendar: getPathSizeBytes(path.join(ud, 'calendar_events.json')),
      weather: getPathSizeBytes(path.join(ud, 'weather_coords_cache.json')),
      lyrics: getPathSizeBytes(path.join(ud, 'lyrics')),
      timers: getPathSizeBytes(path.join(ud, 'focus-guard-config.json')),
      settings: getPathSizeBytes(path.join(ud, 'notch_settings.json')) + getPathSizeBytes(path.join(ud, 'pet_state.json'))
    };
  });

  ipcMain.handle('privacy:clear-store', (_e, store) => {
    const ud = app.getPath('userData');
    try {
      switch (store) {
        case 'clipboard':
          clipboardManager?.clear();
          break;
        case 'shelf':
          fileShelf?.clear();
          break;
        case 'screentime':
          if (screenTimeTracker) {
            screenTimeTracker.apps = [];
            screenTimeTracker.historyDays = { Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0 };
            if (typeof screenTimeTracker.save === 'function') screenTimeTracker.save();
          }
          try { if (fs.existsSync(path.join(ud, 'screen_time.json'))) fs.unlinkSync(path.join(ud, 'screen_time.json')); } catch (_) {}
          break;
        case 'calendar':
          if (calendarManager) {
            calendarManager.events = [];
            if (typeof calendarManager.save === 'function') calendarManager.save();
          }
          break;
        case 'notes':
          if (notesManager && typeof notesManager.updateNoteContent === 'function') {
            notesManager.updateNoteContent('');
          }
          break;
        case 'lyrics':
          if (lyricsManager) {
            lyricsManager.memory?.clear?.();
            try { fs.rmSync(path.join(ud, 'lyrics'), { recursive: true, force: true }); } catch (_) {}
            try { fs.mkdirSync(path.join(ud, 'lyrics'), { recursive: true }); } catch (_) {}
          }
          break;
        case 'weather':
          try { if (fs.existsSync(path.join(ud, 'weather_coords_cache.json'))) fs.unlinkSync(path.join(ud, 'weather_coords_cache.json')); } catch (_) {}
          break;
        case 'timers':
          try { if (fs.existsSync(path.join(ud, 'focus-guard-config.json'))) fs.unlinkSync(path.join(ud, 'focus-guard-config.json')); } catch (_) {}
          break;
        default:
          return { ok: false };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err?.message || 'clear failed' };
    }
  });
});

let willQuitDrainDone = false;
app.on('will-quit', (e) => {
  if (!willQuitDrainDone && (mediaController?.child || mediaController?.rustWorker)) {
    willQuitDrainDone = true;
    e.preventDefault();
    waitForWorkersAndExit(() => {
      try { app.releaseSingleInstanceLock?.(); } catch (_) {}
      try { app.exit(0); } catch (_) { process.exit(0); }
    });
    shutdownServices();
    try { mediaController?.stop?.(); } catch (_) { }
    return;
  }
  if (willQuitDrainDone) return;
  shutdownServices();
  try { mediaController?.stop?.(); } catch (_) { }
});

app.on('render-process-gone', (_event, contents, details) => {
  logExit(`render-process-gone: reason=${details.reason}, code=${details.exitCode}`);
  console.warn('[MeNotch] Renderer process gone:', details.reason, details.exitCode);
  if (isAppQuitting) return;
  setTimeout(() => {
    if (!isAppQuitting) {
      if (!mainWindow || mainWindow.isDestroyed()) {
        console.log('[MeNotch] Re-creating main window after render process crash...');
        createWindow();
      } else {
        console.log('[MeNotch] Auto-reloading renderer layer...');
        try {
          mainWindow.webContents.reload();
        } catch (e) {
          console.warn('[MeNotch] Reload failed, re-creating window:', e.message);
          createWindow();
        }
      }
    }
  }, 1000);
});

app.on('before-quit', () => {
  isAppQuitting = true;
  try { flushSettingsSync?.(); } catch (_) {}
  taskbarManager?.restoreForShutdown?.();
});

app.on('child-process-gone', (_event, details) => {
  console.warn('[MeNotch] Child process gone:', details.type, details.reason, details.exitCode);
});

app.on('window-all-closed', () => {
  if (quitInProgress) return;
  if (isAppQuitting) {
    app.quit();
  } else {
    // Keep app alive in tray and resurrect notch window if closed unexpectedly
    console.log('[MeNotch] All windows closed, resurrecting notch window...');
    createWindow();
  }
});

// Power Monitor lifecycle handlers for Windows sleep, modern standby (S0), lock/unlock & battery saving
powerMonitor.on('suspend', () => {
  logExit('System entered sleep/suspend');
  isScreenLocked = true;
  if (taskbarManager) taskbarManager.isScreenLocked = true;
  try {
    taskbarManager?.prepareForSuspend?.();
    mediaController?.setIdlePaused?.(true);
    systemMonitor?.pause?.();
    clipboardManager?.stop?.();
    screenTimeTracker?.save?.();
    sendToRenderer('notch:idle-state', true);
    resourceManager?.trimAllProcesses(true);
  } catch (err) {
    console.warn('[MeNotch] suspend handler error:', err?.message || err);
  }
});

powerMonitor.on('resume', () => {
  logExit('System resumed from sleep');
  isScreenLocked = false;
  if (taskbarManager) taskbarManager.isScreenLocked = false;
  try { mediaController?.setIdlePaused?.(false); } catch (_) { }
  setTimeout(() => {
    try { clipboardManager?.start?.(); } catch (_) { }
    if (!mainWindow || mainWindow.isDestroyed()) {
      createWindow();
    } else {
      positionWindow();
      if (!isMacStyleDesktopActive() || isExpanded) {
        if (!mainWindow.isVisible()) mainWindow.showInactive();
        mainWindow.setAlwaysOnTop(true, 'screen-saver');
      } else if (mainWindow.isVisible()) {
        mainWindow.hide();
      }
      resourceManager?.warmingUp();
      sendToRenderer('system:power-resumed', { source: 'resume' });
    }
    taskbarManager?.handlePowerResume?.('resume');
  }, 1200);
});

powerMonitor.on('lock-screen', () => {
  isScreenLocked = true;
  if (taskbarManager) taskbarManager.isScreenLocked = true;
  try {
    mediaController?.setIdlePaused?.(true);
    if (isExpanded) collapseWindow(false);
    systemMonitor?.pause?.();
    clipboardManager?.stop?.();
    screenTimeTracker?.save?.();
    sendToRenderer('notch:idle-state', true);
    resourceManager?.trimAllProcesses(false);
  } catch (err) {
    console.warn('[MeNotch] lock-screen handler error:', err?.message || err);
  }
});

powerMonitor.on('unlock-screen', () => {
  isScreenLocked = false;
  if (taskbarManager) taskbarManager.isScreenLocked = false;
  try { mediaController?.setIdlePaused?.(false); } catch (_) { }
  setTimeout(() => {
    try { clipboardManager?.start?.(); } catch (_) { }
    if (!mainWindow || mainWindow.isDestroyed()) {
      createWindow();
    } else {
      positionWindow();
      if (!isMacStyleDesktopActive() || isExpanded) {
        if (!mainWindow.isVisible()) mainWindow.showInactive();
        mainWindow.setAlwaysOnTop(true, 'screen-saver');
      } else if (mainWindow.isVisible()) {
        mainWindow.hide();
      }
      resourceManager?.warmingUp();
    }
    taskbarManager?.handlePowerResume?.('unlock');
  }, 400);
});

powerMonitor.on('on-battery', () => {
  isOnBatteryPower = true;
  try {
    resourceManager?.setBatteryMode?.(true);
    clipboardManager?.setPollInterval?.(3000);
  } catch (err) {
    console.warn('[MeNotch] on-battery handler error:', err?.message || err);
  }
});

powerMonitor.on('on-ac', () => {
  isOnBatteryPower = false;
  try {
    resourceManager?.setBatteryMode?.(false);
    clipboardManager?.setPollInterval?.(1500);
  } catch (err) {
    console.warn('[MeNotch] on-ac handler error:', err?.message || err);
  }
});
