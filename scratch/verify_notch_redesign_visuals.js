const { spawn, execFileSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');

const EXE_PATH = 'U:\\notch\\dist\\win-unpacked\\MeNotch.exe';
const ARTIFACT_DIR = 'C:\\Users\\rockr\\.gemini\\antigravity\\brain\\ee2865e8-a8f3-471d-a9b0-ff0075e626e6';
const CDP_PORT = 9229;

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => { try { resolve(JSON.parse(body)); } catch (e) { reject(e); } });
    }).on('error', reject);
  });
}

class CDPClient {
  constructor(wsUrl) { this.wsUrl = wsUrl; this.id = 1; this.pending = new Map(); }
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
  async capturePng(outPath, clip = null) {
    const params = { format: 'png' };
    if (clip) params.clip = clip;
    const res = await this.send('Page.captureScreenshot', params);
    fs.writeFileSync(outPath, Buffer.from(res.data, 'base64'));
  }
  close() { try { this.ws?.close(); } catch (_) {} }
}

function killMeNotch() {
  try { execFileSync('cmd', ['/c', 'taskkill /F /IM MeNotch.exe /T >nul 2>&1'], { stdio: 'ignore' }); } catch (_) {}
  try { execFileSync('powershell', ['-NoProfile', '-Command', 'Get-Process MeNotch -ErrorAction SilentlyContinue | Stop-Process -Force'], { stdio: 'ignore' }); } catch (_) {}
}

async function waitForTargets(requireSettings = false) {
  const start = Date.now();
  while (Date.now() - start < 25000) {
    try {
      const list = await fetchJson(`http://127.0.0.1:${CDP_PORT}/json`);
      const notch = list.find(t => t.url.includes('index.html'));
      const settings = list.find(t => t.url.includes('settings.html'));
      if (notch && (!requireSettings || settings)) {
        return { notch, settings };
      }
    } catch (_) {}
    await sleep(300);
  }
  throw new Error('Timed out waiting for CDP targets');
}

(async () => {
  killMeNotch();
  await sleep(1000);
  const cleanEnv = { ...process.env };
  delete cleanEnv.ELECTRON_RUN_AS_NODE;
  delete cleanEnv.ELECTRON_NO_ASAR;
  cleanEnv.MENOTCH_NATIVE_ACRYLIC = '0';

  const child = spawn(EXE_PATH, [`--remote-debugging-port=${CDP_PORT}`], { env: cleanEnv, stdio: 'ignore' });
  const results = [];
  const assert = (name, cond, detail = '') => {
    results.push({ name, pass: !!cond, detail: String(detail || '') });
    console.log(`[${cond ? 'PASS' : 'FAIL'}] ${name}${detail ? ` :: ${detail}` : ''}`);
  };

  let notch, settings;
  try {
    const t = await waitForTargets(false);
    notch = new CDPClient(t.notch.webSocketDebuggerUrl);
    await notch.connect();
    await notch.send('Runtime.enable');

    await notch.eval(`
      await window.notch.resetSettings();
      await window.notch.saveSettings({
        style: 'notch',
        shape: 'compact',
        theme: 'liquid-glass',
        edgeLight: { enabled: true, style: 'pulse', color: '#38bdf8' },
        notchLiquidGlass: { enabled: true, preset: 'apple-liquid-glass', autoDimming: true },
        liveActivities: { nowPlaying: false }
      });
    `);
    await sleep(1100);

    // 1. Compact resting notch with Edge Light over bright white (#f5f7fa) and dark slate (#0f172a)
    await notch.eval(`
      if (typeof window.dismissNotchToast === 'function') window.dismissNotchToast();
      if (typeof window.__setNotchMode === 'function') window.__setNotchMode('resting', false);
      document.documentElement.style.setProperty('background', '#f5f7fa', 'important');
    `);
    await sleep(750);
    const compactCheck = await notch.eval(`
      const el = document.getElementById('notchEdgeLightPath');
      const nc = document.getElementById('notchContainer');
      const host = document.querySelector('#notchGlassHost .mn-lg-host');
      const r = document.getElementById('notchGlassHost')?.getBoundingClientRect();
      return {
        edgeDisplay: el ? getComputedStyle(el).display : 'none',
        edgeStrokeW: el ? getComputedStyle(el).strokeWidth : '',
        edgeOp: el ? parseFloat(getComputedStyle(el).opacity) : 0,
        backend: host?.dataset?.lgBackend,
        cls: nc?.className || '',
        dLen: el?.getAttribute('d')?.length || 0,
        clip: { x: Math.max(0, Math.round((r?.left || 40) - 24)), y: 0, width: Math.round((r?.width || 250) + 48), height: 52, scale: 1 }
      };
    `);
    assert('Compact Liquid Glass renders refined hairline Edge Light over bright white',
      compactCheck.edgeDisplay === 'block' && parseFloat(compactCheck.edgeStrokeW) <= 1.5 && compactCheck.edgeOp <= 0.65 && compactCheck.backend === 'webgl2',
      JSON.stringify(compactCheck));
    await notch.capturePng(path.join(ARTIFACT_DIR, 'v9_compact_edgelight_white.png'), compactCheck.clip);

    await notch.eval(`document.documentElement.style.setProperty('background', '#0f172a', 'important');`);
    await sleep(250);
    await notch.capturePng(path.join(ARTIFACT_DIR, 'v9_compact_edgelight_dark.png'), compactCheck.clip);

    // Restore nowPlaying before notification & expanded Media UI tests
    await notch.eval(`await window.notch.saveSettings({ liveActivities: { nowPlaying: true } });`);
    await sleep(200);

    // 2. Notification redesign tests (communication avatar, burst coalescing, privacy redaction, system alert)
    await notch.eval(`document.documentElement.style.setProperty('background', '#f5f7fa', 'important');`);

    // 2a. Communication banner (WhatsApp)
    await notch.eval(`
      window.__displayIncomingNotification({ id: 'c1', app: 'WhatsApp', title: 'Maya Lin', body: 'Are we still on for the 4pm design review?', category: 'communication', time: new Date().toISOString() });
    `);
    await sleep(400);
    const commBanner = await notch.eval(`
      const box = document.getElementById('notifBadgeBox');
      const corner = document.getElementById('notifBadgeAppCorner');
      const body = document.getElementById('notifDescText')?.textContent;
      const app = document.getElementById('notifAppName')?.textContent;
      const sender = document.getElementById('notifTitleText')?.textContent;
      return {
        isComm: box?.classList.contains('is-comm'),
        initials: document.getElementById('notifBadgeIcon')?.textContent,
        cornerVisible: corner && !corner.classList.contains('hidden'),
        app, sender, body
      };
    `);
    assert('Communication notification shows monogram avatar + app corner badge',
      commBanner.isComm && commBanner.initials === 'ML' && commBanner.cornerVisible && commBanner.app === 'WhatsApp',
      JSON.stringify(commBanner));
    await notch.capturePng(path.join(ARTIFACT_DIR, 'v9_notif_comm_white.png'), { x: 0, y: 0, width: 522, height: 76, scale: 1 });

    // 2b. Burst coalescing for same sender
    await notch.eval(`
      window.__displayIncomingNotification({ id: 'c2', app: 'WhatsApp', title: 'Maya Lin', body: 'Sent the updated deck just now.', category: 'communication', time: new Date().toISOString() });
    `);
    await sleep(250);
    const coalesceCheck = await notch.eval(`
      const pill = document.getElementById('notifRepeatPill');
      return {
        repeatVisible: pill && !pill.classList.contains('hidden'),
        repeatText: pill?.textContent,
        body: document.getElementById('notifDescText')?.textContent
      };
    `);
    assert('Burst notification from same sender coalesces in-place with repeat count badge',
      coalesceCheck.repeatVisible && coalesceCheck.repeatText === '2' && coalesceCheck.body.includes('updated deck'),
      JSON.stringify(coalesceCheck));

    // 2c. Dismiss then test Privacy Redaction + System Alert
    await notch.eval(`window.__dismissNotificationNow();`);
    await sleep(320);

    await notch.eval(`
      await window.notch.saveSettings({ liveActivities: { privateNotifications: true } });
    `);
    await sleep(200);
    await notch.eval(`
      window.__displayIncomingNotification({ id: 'c3', app: 'Telegram', title: 'Alex Rivera', body: 'Secret verification code: 482910', category: 'communication', time: new Date().toISOString() });
    `);
    await sleep(320);
    const privCheck = await notch.eval(`return { body: document.getElementById('notifDescText')?.textContent, title: document.getElementById('notifTitleText')?.textContent };`);
    assert('Private notifications redacts sensitive foreground body text',
      privCheck.body === 'New message' && privCheck.title === 'Alex Rivera',
      JSON.stringify(privCheck));

    await notch.eval(`
      window.__dismissNotificationNow();
      await window.notch.saveSettings({ liveActivities: { privateNotifications: false } });
    `);
    await sleep(320);

    // 2d. System alert (non-communication)
    await notch.eval(`
      window.__displayIncomingNotification({ id: 's1', app: 'Windows Security', title: 'Quick scan finished', body: '0 threats found across system files', category: 'system', time: new Date().toISOString() });
    `);
    await sleep(380);
    const sysCheck = await notch.eval(`
      const box = document.getElementById('notifBadgeBox');
      const corner = document.getElementById('notifBadgeAppCorner');
      return { isComm: box?.classList.contains('is-comm'), cornerHidden: corner?.classList.contains('hidden'), app: document.getElementById('notifAppName')?.textContent };
    `);
    assert('System alert renders clean app squircle without avatar emphasis',
      !sysCheck.isComm && sysCheck.cornerHidden,
      JSON.stringify(sysCheck));
    await notch.capturePng(path.join(ARTIFACT_DIR, 'v9_notif_system_white.png'), { x: 0, y: 0, width: 522, height: 76, scale: 1 });

    await notch.eval(`window.__dismissNotificationNow();`);
    await sleep(300);

    // 3. Expanded Music Card & Cleaned Top Dock over bright white & vibrant gradient
    await notch.eval(`
      document.documentElement.style.setProperty('background', '#f5f7fa', 'important');
      window.notch.expand();
    `);
    await sleep(450);
    const dockCheck = await notch.eval(`
      const btns = Array.from(document.querySelectorAll('#notchpixelTopDock .np-dock-btn'));
      const visible = btns.filter(b => getComputedStyle(b).display !== 'none').map(b => b.id);
      const cards = document.querySelectorAll('.np-notif-card');
      const musicBackdrop = cards[0] ? getComputedStyle(cards[0]).backdropFilter : 'none';
      const titleColor = getComputedStyle(document.getElementById('npMusicSong')).color;
      return { visibleCount: visible.length, visible, titleColor, musicBackdrop };
    `);
    assert('Cleaned top navigation bar shows concise primary icons without clutter',
      dockCheck.visibleCount <= 9 && dockCheck.visibleCount >= 7,
      JSON.stringify(dockCheck));
    await notch.capturePng(path.join(ARTIFACT_DIR, 'v9_expanded_music_white.png'), { x: 0, y: 0, width: 522, height: 260, scale: 1 });

    await notch.eval(`document.documentElement.style.setProperty('background', 'linear-gradient(135deg, #2563eb 0%, #9333ea 50%, #f97316 100%)', 'important');`);
    await sleep(250);
    await notch.capturePng(path.join(ARTIFACT_DIR, 'v9_expanded_music_gradient.png'), { x: 0, y: 0, width: 522, height: 260, scale: 1 });

    // 4. Expanded Action Center Notifications tab over bright white
    await notch.eval(`
      document.documentElement.style.setProperty('background', '#f5f7fa', 'important');
      if (typeof window.__switchTab === 'function') window.__switchTab('tab-reminders');
    `);
    await sleep(350);
    await notch.eval(`
      if (typeof window.__renderNotificationsList === 'function') {
        window.__renderNotificationsList([
          { id: 'c1', app: 'WhatsApp', title: 'Maya Lin', body: 'Sent the updated deck just now.', category: 'communication', time: new Date().toISOString() },
          { id: 's1', app: 'Windows Security', title: 'Quick scan finished', body: '0 threats found across system files', category: 'system', time: new Date(Date.now() - 180000).toISOString() }
        ]);
      }
    `);
    await sleep(350);
    const notifTabCheck = await notch.eval(`
      const card = document.querySelector('#npNotifsItemsList .np-notif-card');
      return {
        cards: document.querySelectorAll('#npNotifsItemsList .np-notif-card').length,
        backdropFilter: card ? getComputedStyle(card).backdropFilter : 'none',
        commAvatar: !!document.querySelector('#npNotifsItemsList .np-notif-icon-box.is-comm')
      };
    `);
    assert('Expanded Notification cards remove stacked backdrop-filter and distinguish comm avatars',
      notifTabCheck.cards === 2 && notifTabCheck.backdropFilter === 'none' && notifTabCheck.commAvatar,
      JSON.stringify(notifTabCheck));
    await notch.capturePng(path.join(ARTIFACT_DIR, 'v9_expanded_notifs_white.png'), { x: 0, y: 0, width: 522, height: 260, scale: 1 });

    await notch.eval(`window.notch.collapse(); document.documentElement.style.removeProperty('background');`);
    await sleep(300);

    // 5. Settings Panel Screenshots (Notch, Appearance, Live Activities Notifications)
    await notch.eval(`window.notch.openSettings()`);
    const t2 = await waitForTargets(true);
    settings = new CDPClient(t2.settings.webSocketDebuggerUrl);
    await settings.connect();
    await sleep(700);

    await settings.eval(`document.querySelector('[data-tab="notch"]')?.click(); document.getElementById('panel-notch').scrollTop = 450;`);
    await sleep(300);
    await settings.capturePng(path.join(ARTIFACT_DIR, 'v9_settings_notch.png'));

    await settings.eval(`document.querySelector('[data-tab="appearance"]')?.click(); document.getElementById('panel-appearance').scrollTop = 320;`);
    await sleep(450);
    await settings.capturePng(path.join(ARTIFACT_DIR, 'v9_settings_appearance.png'));

    await settings.eval(`document.querySelector('[data-tab="activities"]')?.click(); document.getElementById('actPrivateNotifications')?.scrollIntoView({ block: 'center' });`);
    await sleep(300);
    await settings.capturePng(path.join(ARTIFACT_DIR, 'v9_settings_activities.png'));

  } finally {
    try { settings?.close(); } catch (_) {}
    try { notch?.close(); } catch (_) {}
    try { child.kill(); } catch (_) {}
    killMeNotch();
  }

  const passed = results.filter(r => r.pass).length;
  console.log(`\n=== NOTCH REDESIGN VISUAL & INTERACTION SUITE: ${passed}/${results.length} PASS ===`);
  if (passed !== results.length) process.exitCode = 1;
})();
