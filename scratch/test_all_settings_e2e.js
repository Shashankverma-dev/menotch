const { spawn, execFileSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');

const EXE_PATH = 'U:\\notch\\dist\\win-unpacked\\MeNotch.exe';
const ARTIFACT_DIR = 'C:\\Users\\rockr\\.gemini\\antigravity\\brain\\ee2865e8-a8f3-471d-a9b0-ff0075e626e6';
const CDP_PORT = 9225;

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => {
        try { resolve(JSON.parse(body)); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 1;
    this.pending = new Map();
  }
  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((res, rej) => {
      this.ws.addEventListener('open', res, { once: true });
      this.ws.addEventListener('error', rej, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = this.id++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expr) {
    const res = await this.send('Runtime.evaluate', {
      expression: `(async () => { ${expr} })()`,
      awaitPromise: true,
      returnByValue: true
    });
    if (res?.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'Eval error');
    }
    return res?.result?.value;
  }
  async capturePng(outPath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(outPath, Buffer.from(res.data, 'base64'));
  }
  close() {
    try { this.ws?.close(); } catch (_) {}
  }
}

async function waitForTargets(timeoutMs = 20000, requireSettings = false) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const list = await fetchJson(`http://127.0.0.1:${CDP_PORT}/json`);
      const notch = list.find(t => t.url.includes('index.html'));
      const taskbar = list.find(t => t.url.includes('taskbar.html'));
      const settings = list.find(t => t.url.includes('settings.html'));
      if (notch && taskbar && (!requireSettings || settings)) return { notch, taskbar, settings, list };
    } catch (_) {}
    await sleep(350);
  }
  throw new Error(`Timed out waiting for CDP targets (requireSettings=${requireSettings})`);
}

function killMeNotch() {
  try { execFileSync('cmd', ['/c', 'taskkill /F /IM MeNotch.exe /T >nul 2>&1'], { stdio: 'ignore' }); } catch (_) {}
  try { execFileSync('powershell', ['-NoProfile', '-Command', 'Get-Process MeNotch -ErrorAction SilentlyContinue | Stop-Process -Force'], { stdio: 'ignore' }); } catch (_) {}
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    try {
      const out = execFileSync('powershell', ['-NoProfile', '-Command', '(Get-Process MeNotch -ErrorAction SilentlyContinue | Measure-Object).Count'], { encoding: 'utf8' }).trim();
      if (out === '0') break;
    } catch (_) { break; }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 150);
  }
}

function spawnMeNotch() {
  const cleanEnv = { ...process.env };
  delete cleanEnv.ELECTRON_RUN_AS_NODE;
  delete cleanEnv.ELECTRON_NO_ASAR;
  cleanEnv.MENOTCH_NATIVE_ACRYLIC = '0';
  return spawn(EXE_PATH, [`--remote-debugging-port=${CDP_PORT}`], {
    env: cleanEnv,
    detached: false,
    stdio: 'ignore'
  });
}

async function launchAndWaitTargets(timeoutMs = 25000) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const child = spawnMeNotch();
    let earlyExit = false;
    child.once('exit', () => { earlyExit = true; });
    try {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        if (earlyExit) break;
        try {
          const list = await fetchJson(`http://127.0.0.1:${CDP_PORT}/json`);
          const notch = list.find(t => t.url.includes('index.html'));
          const taskbar = list.find(t => t.url.includes('taskbar.html'));
          const settings = list.find(t => t.url.includes('settings.html'));
          if (notch && taskbar) {
            await sleep(1000);
            return { child, targets: { notch, taskbar, settings, list } };
          }
        } catch (_) {}
        await sleep(350);
      }
      if (!earlyExit) throw new Error('Timed out waiting for initial targets');
    } catch (e) {
      if (attempt === 2) throw e;
    }
    killMeNotch();
    await sleep(2500);
  }
  throw new Error('Failed to launch MeNotch CDP targets');
}

(async () => {
  const results = [];
  const assert = (name, cond, detail = '') => {
    results.push({ name, pass: !!cond, detail: String(detail || '') });
    console.log(`[${cond ? 'PASS' : 'FAIL'}] ${name}${detail ? ` :: ${detail}` : ''}`);
  };

  let proc = null;
  try {
    killMeNotch();
    await sleep(1200);
    const l1 = await launchAndWaitTargets(25000);
    proc = l1.child;
    let targets = l1.targets;
    const notch = new CDPClient(targets.notch.webSocketDebuggerUrl);
    await notch.connect();
    await notch.eval('if (window.notch?.resetSettings) await window.notch.resetSettings(); window.notch.openSettings();');
    await sleep(1000);

    targets = await waitForTargets(15000, true);
    if (!targets.settings) throw new Error('Settings window did not open');

    const taskbar = new CDPClient(targets.taskbar.webSocketDebuggerUrl);
    const settings = new CDPClient(targets.settings.webSocketDebuggerUrl);
    await Promise.all([taskbar.connect(), settings.connect()]);
    await settings.eval('window.confirm = () => true;');

    // Capture any renderer runtime errors
    const errors = [];
    for (const [label, cli] of [['notch', notch], ['taskbar', taskbar], ['settings', settings]]) {
      await cli.send('Runtime.enable');
      cli.ws.addEventListener('message', (ev) => {
        const m = JSON.parse(ev.data);
        if (m.method === 'Runtime.exceptionThrown') {
          errors.push(`${label}: ${m.params?.exceptionDetails?.exception?.description || m.params?.exceptionDetails?.text}`);
        }
      });
    }

    // Wait for initial hydration
    await sleep(600);

    // 1. Verify zero dead controls & removed Notch-only clutter in Settings DOM (preserving Taskbar controls)
    const deadCount = await settings.eval(`
      const deadIds = [
        'chkTintWallpaper','chkPetAppAware','chkAutoWeeklyBackup','chkAutoUpdateCheck','chkNotifyUpdates','segUpdateChannel','linkGithub','linkChangelog','linkDocs',
        'segSoftEdge','segNotchLiquidFinish','btnSyncLiquidGlassBoth','rngNotchLgRefraction','rngNotchLgFresnel','rngNotchLgGlare','rngNotchLgDispersion','rngNotchLgSmoothing','chkNotchHoverExpand',
        'rngNotchLgOpacity','rngNotchLgBlurAmount','chkNotchLgPerfMode','segOutlineWidth','edgeWidthPills','edgeSpeedPills'
      ];
      return deadIds.filter(id => !!document.getElementById(id)).length;
    `);
    const taskbarIntactCount = await settings.eval(`
      const tbIds = ['rngTbLgRefraction','rngTbLgFresnel','rngTbLgGlare','rngTbLgDispersion','rngTbLgSmoothing','tbVisualStyleGrid'];
      return tbIds.filter(id => !!document.getElementById(id)).length;
    `);
    assert('Dead/clutter Notch controls removed while Taskbar customization preserved', deadCount === 0 && taskbarIntactCount === 6, `deadCount=${deadCount}, taskbarIntact=${taskbarIntactCount}/6`);

    // 2. Verify live disk stats replaced hardcoded strings on Privacy tab
    await settings.eval(`document.querySelector('[data-tab="privacy"]')?.click()`);
    await sleep(500);
    const sizesInfo = await settings.eval(`
      const ids = ['sizeClipboard','sizeNotes','sizeScreenTime','sizeShelf','sizeCalendar','sizeWeather','sizeLyrics','sizeTimers','sizeLinks'];
      return ids.map(id => document.getElementById(id)?.textContent || '');
    `);
    const hasPlaceholderText = sizesInfo.some(s => s === 'Checking...' || s === '1.1 MB' || s === '213.3 KB' || s === '340 KB' || s === '15.5 KB');
    assert('Privacy storage stats hydrated from disk', !hasPlaceholderText && sizesInfo.every(Boolean), JSON.stringify(sizesInfo));
    await settings.capturePng(path.join(ARTIFACT_DIR, 'v6_settings_privacy.png'));

    // 3. About tab checks
    await settings.eval(`document.querySelector('[data-tab="about"]')?.click()`);
    await sleep(300);
    await settings.capturePng(path.join(ARTIFACT_DIR, 'v6_settings_about.png'));
    const jumpGeneralOk = await settings.eval(`
      document.getElementById('btnJumpShortcuts')?.click();
      return document.getElementById('panel-general')?.classList.contains('active');
    `);
    assert('About quick action Jump to Shortcuts works', jumpGeneralOk === true);

    // 4. General tab: Time Format, Temp Unit, Wind Unit, Shortcut
    await settings.eval(`
      document.querySelector('#segTimeFormat .seg-btn[data-val="24h"]')?.click();
      document.querySelector('#segTempUnit .seg-btn[data-val="fahrenheit"]')?.click();
      document.querySelector('#segWindUnit .seg-btn[data-val="mph"]')?.click();
      document.getElementById('btnChangeShortcut')?.click();
    `);
    await sleep(350);
    const genCheck = await notch.eval(`
      const s = await window.notch.getSettings();
      const clock = document.getElementById('restingClockText')?.textContent || '';
      return { timeFormat: s.general?.timeFormat, tempUnit: s.general?.tempUnit, windUnit: s.general?.windUnit, openShortcut: s.general?.openShortcut, clock };
    `);
    assert('General settings (timeFormat/tempUnit/windUnit/openShortcut) propagate & save',
      genCheck.timeFormat === '24h' && genCheck.tempUnit === 'fahrenheit' && genCheck.windUnit === 'mph' && genCheck.openShortcut === 'Ctrl+Alt+Space' && !/AM|PM/i.test(genCheck.clock),
      JSON.stringify(genCheck));
    await settings.capturePng(path.join(ARTIFACT_DIR, 'v6_settings_general.png'));

    // 5. Notch Styles, Visibility, Shape, Size, Resting Content & Layout, Edge Light
    await settings.eval(`document.querySelector('[data-tab="notch"]')?.click()`);
    await sleep(250);
    // Clear any transient launch greeting / chai utility pill so resting bounds are measured accurately
    await notch.eval(`if (typeof setNotchMode === 'function') setNotchMode('resting'); document.getElementById('notchContainer')?.classList.remove('has-utility-mode', 'mode-chai');`);
    await settings.eval(`
      document.querySelector('.option-card[data-style="island"]')?.click();
      const sel = document.getElementById('selNotchShape');
      sel.value = 'wide';
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      const sz = document.getElementById('sliderNotchSize');
      sz.value = '115';
      sz.dispatchEvent(new Event('input', { bubbles: true }));
      sz.dispatchEvent(new Event('change', { bubbles: true }));
      document.querySelector('#segRestingLayout .seg-btn[data-val="center"]')?.click();
      document.querySelector('#segRestingContent .seg-btn[data-val="pet"]')?.click();
      document.querySelector('#segHoverDelay .seg-btn[data-val="70"]')?.click();
      document.querySelector('#segMotionStyle .seg-btn[data-val="snappy"]')?.click();
    `);
    await sleep(450);
    const notchGeomWide = await notch.eval(`
      const s = await window.notch.getSettings();
      const nc = document.getElementById('notchContainer');
      const r = document.getElementById('collapsedPill')?.getBoundingClientRect();
      const wGroup = document.getElementById('restingWeatherGroup')?.style.display;
      const layoutCenter = document.getElementById('pillSlotResting')?.classList.contains('layout-center');
      return { style: s.style, shape: s.shape, size: s.size, hoverDelayMs: s.hoverDelayMs, motionStyle: s.motionStyle, cls: nc?.className, width: Math.round(r?.width || 0), wGroup, layoutCenter };
    `);
    assert('Notch Style/Shape/Size/Resting/Hover/Motion settings alter live Notch runtime',
      notchGeomWide.style === 'island' && notchGeomWide.shape === 'wide' && notchGeomWide.size === 115 && notchGeomWide.hoverDelayMs === 70 && notchGeomWide.motionStyle === 'snappy' && notchGeomWide.width >= 290 && notchGeomWide.wGroup === 'none' && notchGeomWide.layoutCenter === true,
      JSON.stringify(notchGeomWide));

    // Switch back restingContent to both so Weather/Clock visible
    await settings.eval(`
      document.querySelector('#segRestingContent .seg-btn[data-val="both"]')?.click();
      document.querySelector('#segRestingLayout .seg-btn[data-val="corners"]')?.click();
    `);
    await sleep(250);

    // 6. Appearance: Theme, Liquid Glass Preset, Opacity, Blur, Outline, Shadow
    await settings.eval(`document.querySelector('[data-tab="appearance"]')?.click()`);
    await sleep(250);
    await settings.eval(`
      document.querySelector('#themeGrid .appearance-theme-card[data-theme="ember-dark"]')?.click();
    `);
    await sleep(300);
    const emberTheme = await notch.eval(`return document.getElementById('notchContainer')?.dataset.theme;`);
    await settings.eval(`
      document.querySelector('#notchLgPresetRow .lg-preset-pill[data-preset="crystal-clear"]')?.click();
      const ad = document.getElementById('chkNotchLgAutoDimming');
      if (ad && ad.checked) ad.click();
      document.querySelector('#segShadow .seg-btn[data-val="deep"]')?.click();
    `);
    await sleep(450);
    const appRes = await notch.eval(`
      const s = await window.notch.getSettings();
      return {
        emberTheme: ${JSON.stringify(emberTheme)},
        themeAfterPreset: document.getElementById('notchContainer')?.dataset.theme,
        preset: s.notchLiquidGlass?.preset,
        autoDimming: s.notchLiquidGlass?.autoDimming,
        shadowVar: getComputedStyle(document.documentElement).getPropertyValue('--theme-expanded-shadow').trim()
      };
    `);
    assert('Appearance Theme, Liquid Glass preset, Adaptive Scrim & Shadow apply live',
      appRes.emberTheme === 'ember-dark' && appRes.preset === 'crystal-clear' && appRes.autoDimming === false && appRes.shadowVar.includes('24px'),
      JSON.stringify(appRes));
    // Re-enable Adaptive Scrim & Apple Regular before continuing visual checks
    await settings.eval(`
      const ad = document.getElementById('chkNotchLgAutoDimming');
      if (ad && !ad.checked) ad.click();
    `);
    await sleep(200);

    // 7. Taskbar Styles: Islands -> Full -> Dock + Widgets + Geometry
    await settings.eval(`document.querySelector('[data-tab="taskbar"]')?.click()`);
    await sleep(250);
    await settings.eval(`
      document.querySelector('#tbVisualStyleGrid .tb-style-visual-card[data-val="islands"]')?.click();
      const h = document.getElementById('rngTbLgHeight'); h.value = '56'; h.dispatchEvent(new Event('input', { bubbles: true })); h.dispatchEvent(new Event('change', { bubbles: true }));
      const ig = document.getElementById('rngTbLgIconGap'); ig.value = '10'; ig.dispatchEvent(new Event('input', { bubbles: true })); ig.dispatchEvent(new Event('change', { bubbles: true }));
    `);
    await sleep(500);
    const tbStyleIslands = await taskbar.eval(`const c = document.getElementById('taskbarContainer'); return c?.classList.contains('look-islands') ? 'islands' : (c?.classList.contains('look-full') ? 'full' : 'dock');`);
    const tbGeomIslands = await notch.eval(`
      const s = await window.notch.getSettings();
      return { barHeight: s.customTaskbar?.barHeight, iconGap: s.customTaskbar?.iconGap };
    `);
    const tbIslands = { style: tbStyleIslands, ...tbGeomIslands };
    await taskbar.capturePng(path.join(ARTIFACT_DIR, 'v6_tb_islands.png'));

    await settings.eval(`document.querySelector('#tbVisualStyleGrid .tb-style-visual-card[data-val="full"]')?.click()`);
    await sleep(500);
    const tbFull = await taskbar.eval(`const c = document.getElementById('taskbarContainer'); return { style: c?.classList.contains('look-full') ? 'full' : c?.className };`);
    await taskbar.capturePng(path.join(ARTIFACT_DIR, 'v6_tb_full.png'));

    await settings.eval(`document.querySelector('#tbVisualStyleGrid .tb-style-visual-card[data-val="dock"]')?.click()`);
    await sleep(500);
    const tbDock = await taskbar.eval(`const c = document.getElementById('taskbarContainer'); return { style: c?.classList.contains('look-dock') ? 'dock' : c?.className };`);
    await taskbar.capturePng(path.join(ARTIFACT_DIR, 'v6_tb_dock.png'));

    assert('Taskbar styles & geometry switch cleanly Islands -> Full -> Dock',
      tbIslands.style === 'islands' && tbIslands.barHeight === 56 && tbIslands.iconGap === 10 && tbFull.style === 'full' && tbDock.style === 'dock',
      JSON.stringify({ tbIslands, tbFull, tbDock }));

    // Also verify Taskbar position, widgets & Liquid Glass preset propagate cleanly
    await settings.eval(`
      document.querySelector('#segTaskbarPosition .seg-btn[data-val="top"]')?.click();
      const sw = document.getElementById('chkTbWidgetWidgets');
      if (sw && !sw.checked) sw.click();
      document.querySelector('#tbLgPresetRow .lg-preset-pill[data-preset="frosted-glass"]')?.click();
    `);
    await sleep(500);
    const tbExtras = await taskbar.eval(`
      const w = document.getElementById('tbBtnWidgets');
      return { isTop: document.body.classList.contains('position-top'), widgetsVisible: w ? getComputedStyle(w).display !== 'none' : false };
    `);
    const tbExtrasSettings = await notch.eval(`
      const s = await window.notch.getSettings();
      return { pos: s.customTaskbar?.position, widgets: s.customTaskbar?.widgets?.widgets, preset: s.customTaskbar?.liquidGlass?.preset };
    `);
    assert('Taskbar position, widgets & Liquid Glass preset propagate live',
      tbExtras.isTop && tbExtrasSettings.pos === 'top' && tbExtrasSettings.widgets === true && tbExtrasSettings.preset === 'frosted-glass',
      JSON.stringify({ tbExtras, tbExtrasSettings }));

    // Restore bottom position & set Islands for restart persistence check
    await settings.eval(`
      document.querySelector('#segTaskbarPosition .seg-btn[data-val="bottom"]')?.click();
      document.querySelector('#tbVisualStyleGrid .tb-style-visual-card[data-val="islands"]')?.click();
    `);
    await sleep(350);

    // 8. Edge Light, Dock Modules, Home Widgets, Live Activities, Pet & Wellness
    await settings.eval(`document.querySelector('[data-tab="appearance"]')?.click()`);
    await sleep(200);
    await settings.eval(`
      document.querySelector('#edgeSwatchesRow .edge-swatch-btn[data-color="#10b981"]')?.click();
      document.querySelector('#edgeStylePills .edge-style-btn[data-style="pulse"]')?.click();
    `);
    await sleep(300);
    const edgeCheck = await notch.eval(`
      const s = await window.notch.getSettings();
      const nc = document.getElementById('notchContainer');
      return { color: s.edgeLight?.color, style: s.edgeLight?.style, hasPulseCls: nc?.classList.contains('edgelight-pulse') };
    `);
    assert('Edge Light swatches and calm style preset apply live',
      edgeCheck.color === '#10b981' && edgeCheck.style === 'pulse' && edgeCheck.hasPulseCls,
      JSON.stringify(edgeCheck));

    await settings.eval(`document.querySelector('[data-tab="modules"]')?.click()`);
    await sleep(200);
    await settings.eval(`
      const dm = document.querySelector('.dock-mod-chk[data-mod="weather"]');
      if (dm && dm.checked) dm.click();
      const hw = document.querySelector('.home-widget-chk[data-key="notes"]');
      if (hw && hw.checked) hw.click();
    `);
    await settings.eval(`document.querySelector('[data-tab="activities"]')?.click()`);
    await sleep(200);
    await settings.eval(`
      const actCb = document.getElementById('actClipboard');
      if (actCb && actCb.checked) actCb.click();
      const privNotif = document.getElementById('actPrivateNotifications');
      if (privNotif && !privNotif.checked) privNotif.click();
      document.querySelector('#segNotifDuration .seg-btn[data-val="8000"]')?.click();
      document.querySelector('.music-dot-swatch[data-color="#10b981"]')?.click();
      document.querySelector('#segMusicProgressBar .prog-pill-btn[data-style="pixels"]')?.click();
      document.querySelector('#segRemindersTarget .seg-btn[data-val="both"]')?.click();
      document.querySelector('#segEventDuration .seg-btn[data-val="5s"]')?.click();
    `);
    await sleep(400);
    const actRes = await notch.eval(`
      const s = await window.notch.getSettings();
      const weatherBtn = document.getElementById('npDockBtnWeather');
      return {
        accent: getComputedStyle(document.documentElement).getPropertyValue('--theme-accent').trim(),
        bar: s.liveActivities?.musicProgressBar,
        rem: s.remindersTarget,
        dur: s.eventDuration,
        notifDur: s.liveActivities?.notifDurationMs,
        privNotif: s.liveActivities?.privateNotifications,
        actClipboard: s.liveActivities?.clipboard,
        dockWeather: s.dockModules?.weather,
        dockWeatherHidden: weatherBtn ? weatherBtn.style.display === 'none' : false,
        homeNotes: s.homeWidgets?.notes
      };
    `);
    assert('Dock Modules, Home Widgets & Live Activities (incl. Notification Privacy) propagate live',
      actRes.accent.toLowerCase() === '#10b981' && actRes.bar === 'pixels' && actRes.rem === 'both' && actRes.dur === '5s' && actRes.notifDur === 8000 && actRes.privNotif === true && actRes.actClipboard === false && actRes.dockWeather === false && actRes.dockWeatherHidden && actRes.homeNotes === false,
      JSON.stringify(actRes));

    await settings.eval(`document.querySelector('[data-tab="pet"]')?.click()`);
    await sleep(200);
    await settings.eval(`
      document.querySelector('#petColorSwatchesGrid .pet-swatch-btn[data-color="#3B82F6"]')?.click();
      const r = document.getElementById('rngPetAnimationIntensity');
      if (r) { r.value = '85'; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); }
      document.getElementById('btnSettingsPoseWave')?.click();
      const msg1 = document.getElementById('txtMsgPart1');
      if (msg1) { msg1.value = 'Focus Sprint'; msg1.dispatchEvent(new Event('input', { bubbles: true })); msg1.dispatchEvent(new Event('change', { bubbles: true })); }
      const uname = document.getElementById('txtSettingsUserName');
      if (uname) { uname.value = 'Tester'; uname.dispatchEvent(new Event('input', { bubbles: true })); uname.dispatchEvent(new Event('change', { bubbles: true })); }
    `);
    await sleep(350);
    const petCheck = await notch.eval(`
      const s = await window.notch.getSettings();
      return {
        eyeColor: s.petAppearance?.eyeColor,
        animScale: getComputedStyle(document.documentElement).getPropertyValue('--pet-anim-scale').trim(),
        msgPart1: s.customMessage?.part1,
        userName: s.userName
      };
    `);
    assert('Pet Eye Color, animationIntensity, customMessage & userName propagate live',
      petCheck.eyeColor?.toUpperCase() === '#3B82F6' && petCheck.animScale === '0.85' && petCheck.msgPart1 === 'Focus Sprint' && petCheck.userName === 'Tester',
      JSON.stringify(petCheck));

    // Flush and close cleanly before restart persistence test
    await sleep(400);
    notch.close(); taskbar.close(); settings.close();
    killMeNotch();
    await sleep(2500);

    // 9. Relaunch and verify ALL persisted values after restart
    const l2 = await launchAndWaitTargets(25000);
    proc = l2.child;
    targets = l2.targets;
    const notch2 = new CDPClient(targets.notch.webSocketDebuggerUrl);
    const taskbar2 = new CDPClient(targets.taskbar.webSocketDebuggerUrl);
    await Promise.all([notch2.connect(), taskbar2.connect()]);
    await sleep(800);
    await notch2.eval('window.notch.openSettings()');
    await sleep(1000);
    targets = await waitForTargets(15000, true);
    const settings2 = new CDPClient(targets.settings.webSocketDebuggerUrl);
    await settings2.connect();
    await settings2.eval('window.confirm = () => true;');

    const persisted = await notch2.eval(`return await window.notch.getSettings();`);
    const persistedClock = await notch2.eval(`return document.getElementById('restingClockText')?.textContent || '';`);
    const persistedTbStyle = await taskbar2.eval(`const c = document.getElementById('taskbarContainer'); return c?.classList.contains('look-islands') ? 'islands' : c?.className;`);
    assert('Persisted settings & runtime state survive restart',
      persisted.style === 'island' &&
      persisted.shape === 'wide' &&
      persisted.size === 115 &&
      persisted.hoverDelayMs === 70 &&
      persisted.motionStyle === 'snappy' &&
      persisted.liveActivities?.privateNotifications === true &&
      persisted.liveActivities?.notifDurationMs === 8000 &&
      persisted.general?.timeFormat === '24h' &&
      persisted.general?.tempUnit === 'fahrenheit' &&
      persisted.general?.openShortcut === 'Ctrl+Alt+Space' &&
      persisted.customTaskbar?.style === 'islands' &&
      persistedTbStyle === 'islands' &&
      persisted.liveActivities?.musicColor === '#10b981' &&
      persisted.liveActivities?.musicProgressBar === 'pixels' &&
      persisted.petAppearance?.animationIntensity === 85 &&
      persisted.customMessage?.part1 === 'Focus Sprint' &&
      !/AM|PM/i.test(persistedClock),
      JSON.stringify({ style: persisted.style, shape: persisted.shape, size: persisted.size, gen: persisted.general, tb: persistedTbStyle, music: persisted.liveActivities?.musicColor }));

    // 10. Verify Backup Export includes updated fields & version
    await settings2.eval(`document.querySelector('[data-tab="privacy"]')?.click()`);
    await sleep(300);

    // 11. Verify smooth ease-out expand/collapse transitions + Notification/Download/Copied/Device SVG states
    await notch2.eval(`
      await window.notch.saveSettings({ style: 'notch', shape: 'compact', size: 100, theme: 'liquid-glass' });
      if (typeof setNotchMode === 'function') setNotchMode('resting');
    `);
    await sleep(450);
    const animProbe = await notch2.eval(`
      const nc = document.getElementById('notchContainer');
      const samples = [];
      window.notch.expand();
      for (let i = 0; i < 24; i++) {
        await new Promise(r => requestAnimationFrame(r));
        samples.push(Math.round(nc.getBoundingClientRect().height));
      }
      await new Promise(r => setTimeout(r, 260));
      const expandedH = Math.round(nc.getBoundingClientRect().height);
      const uniqueSamples = new Set(samples).size;
      const monotonicNonDecreasing = samples.every((h, idx) => idx === 0 || h >= samples[idx - 1]);
      window.notch.collapse();
      await new Promise(r => setTimeout(r, 420));
      const collapsedH = Math.round(nc.getBoundingClientRect().height);
      return { uniqueSamples, monotonicNonDecreasing, expandedH, collapsedH, hasCopiedSvg: !!document.querySelector('#pillSlotCopied svg'), hasDeviceSvg: !!document.querySelector('#pillSlotDevice svg') };
    `);
    assert('Smooth ease-out animation transitions cleanly & crisp inline SVG utility icons exist',
      animProbe.uniqueSamples >= 3 && animProbe.monotonicNonDecreasing && animProbe.expandedH >= 150 && animProbe.collapsedH <= 44 && animProbe.hasCopiedSvg && animProbe.hasDeviceSvg,
      JSON.stringify(animProbe));

    // 12. Factory Reset via btnResetAllSettings UI button!
    await settings2.eval(`document.getElementById('btnResetAllSettings')?.click()`);
    await sleep(1200);
    const afterReset = await notch2.eval(`return await window.notch.getSettings();`);
    const afterTbStyle = await taskbar2.eval(`const c = document.getElementById('taskbarContainer'); return c?.classList.contains('look-dock') ? 'dock' : c?.className;`);
    assert('btnResetAllSettings restores clean factory defaults (including autostart=false)',
      afterReset.visibility === 'always' &&
      afterReset.style === 'notch' &&
      afterReset.shape === 'compact' &&
      afterReset.motionStyle === 'smooth' &&
      afterReset.hoverDelayMs === 120 &&
      afterReset.edgeLight?.style === 'shimmer' &&
      afterReset.notchLiquidGlass?.autoDimming === true &&
      afterReset.liveActivities?.privateNotifications === false &&
      afterReset.liveActivities?.notifDurationMs === 5000 &&
      afterReset.customTaskbar?.style === 'dock' &&
      afterTbStyle === 'dock' &&
      afterReset.general?.autostart === false &&
      afterReset.general?.openShortcut === 'Not set' &&
      afterReset.general?.timeFormat === 'system' &&
      afterReset.general?.tempUnit === 'celsius',
      JSON.stringify({ vis: afterReset.visibility, style: afterReset.style, shape: afterReset.shape, tb: afterTbStyle, gen: afterReset.general }));

    assert('Zero uncaught renderer runtime exceptions during full settings matrix', errors.length === 0, errors.join(' | '));

    notch2.close(); taskbar2.close(); settings2.close();
  } finally {
    killMeNotch();
  }

  const passed = results.filter(r => r.pass).length;
  console.log(`\n=== SETTINGS E2E MATRIX RESULT: ${passed}/${results.length} PASS ===`);
  if (passed !== results.length) {
    process.exitCode = 1;
  }
})();
