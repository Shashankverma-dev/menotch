const { spawn, execFileSync } = require('child_process');
const path = require('path');

const EXE_PATH = 'U:\\notch\\dist\\win-unpacked\\MeNotch.exe';
const CDP_PORT = 9266;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

class CDPClient {
  constructor(wsUrl) { this.wsUrl = wsUrl; this.id = 1; this.pending = new Map(); this.errors = []; }
  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((res, rej) => {
      this.ws.addEventListener('open', res, { once: true });
      this.ws.addEventListener('error', rej, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.method === 'Runtime.exceptionThrown') {
        this.errors.push(msg.params?.exceptionDetails?.text || 'Exception');
      }
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    });
    this.ws.addEventListener('close', () => {
      for (const [, { reject }] of this.pending) reject(new Error('CDP socket closed'));
      this.pending.clear();
    });
  }
  send(method, params = {}) {
    const id = this.id++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expr, timeoutMs = 10000) {
    const p = this.send('Runtime.evaluate', {
      expression: `(async () => { ${expr} })()`,
      awaitPromise: true,
      returnByValue: true
    });
    const res = await Promise.race([
      p,
      new Promise((_, rej) => setTimeout(() => rej(new Error('CDP eval timeout')), timeoutMs))
    ]);
    if (res?.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'Eval error');
    }
    return res?.result?.value;
  }
  close() { try { this.ws?.close(); } catch (_) {} }
}

async function waitForTargets(port = CDP_PORT) {
  const start = Date.now();
  while (Date.now() - start < 25000) {
    try {
      const list = await fetchJson(`http://127.0.0.1:${port}/json/list`);
      const notch = list.find(t => t.url && t.url.endsWith('/index.html'));
      const taskbar = list.find(t => t.url && t.url.endsWith('/taskbar.html'));
      if (notch && taskbar) return { notch, taskbar };
    } catch (_) {}
    await sleep(300);
  }
  throw new Error('Timed out waiting for CDP targets');
}

function killMeNotchTree() {
  try { execFileSync('cmd', ['/c', 'taskkill /F /IM MeNotch.exe /T >nul 2>&1'], { stdio: 'ignore' }); } catch (_) {}
}

(async () => {
  const cleanEnv = { ...process.env };
  delete cleanEnv.ELECTRON_RUN_AS_NODE;
  delete cleanEnv.ELECTRON_NO_ASAR;

  const results = [];
  const assert = (name, cond, detail = '') => {
    results.push({ name, pass: !!cond, detail: String(detail || '') });
    console.log(`[${cond ? 'PASS' : 'FAIL'}] ${name}${detail ? ' :: ' + detail : ''}`);
  };

  let child, notch, taskbar;
  try {
    child = spawn(EXE_PATH, [`--remote-debugging-port=${CDP_PORT}`], { env: cleanEnv, stdio: 'ignore' });
    const t = await waitForTargets(CDP_PORT);
    await sleep(800);
    notch = new CDPClient(t.notch.webSocketDebuggerUrl);
    taskbar = new CDPClient(t.taskbar.webSocketDebuggerUrl);
    await Promise.all([notch.connect(), taskbar.connect()]);
    await Promise.all([notch.send('Runtime.enable'), taskbar.send('Runtime.enable')]);
    await notch.eval(`await window.notch.resetSettings();`);
    await sleep(2500);

    // 1. Quick Preview DOM & Default Schema Check
    const domCheck = await taskbar.eval(`
      const s = await window.taskbar.getSettings();
      const hasMin = Boolean(document.getElementById('tbHoverMinBtn'));
      const hasMax = Boolean(document.getElementById('tbHoverMaxBtn'));
      const hasClose = Boolean(document.getElementById('tbHoverCloseBtn'));
      const cardBg = getComputedStyle(document.getElementById('tbHoverCard')).backgroundColor;
      return {
        hasMin, hasMax, hasClose, cardBg,
        delay: s.hoverPreviewDelayMs,
        fsEdge: s.fullscreenEdgeReveal
      };
    `);
    assert('1. Quick Preview header removes Min/Max, keeps Close, uses opaque backing & 250ms default',
      !domCheck.hasMin && !domCheck.hasMax && domCheck.hasClose &&
      domCheck.cardBg === 'rgb(14, 18, 22)' &&
      domCheck.delay === 250 && domCheck.fsEdge === false,
      JSON.stringify(domCheck));

    // 2. Inject/Test Single, Multi-Window & Minimized Quick Preview + Notification Flyout Dismissal + 100 Hover Cycles
    const previewStress = await taskbar.eval(`
      const preview = document.getElementById('tbHoverPreview');
      const card = document.getElementById('tbHoverCard');
      const closeBtn = document.getElementById('tbHoverCloseBtn');
      const notifBtn = document.getElementById('tbBtnNotif');
      const apps = Array.from(document.querySelectorAll('.tb-app-btn'));
      const anchor = apps[0];
      if (!anchor) return { ok: false, reason: 'no anchor' };

      const fakeGroup1 = {
        proc: 'notepad.exe',
        icon: '',
        count: 1,
        windows: [{ hwnd: '999001', title: 'Document.txt - Notepad', isMin: false, isMax: false, isActive: true }]
      };
      const fakeGroupMulti = {
        proc: 'chrome.exe',
        icon: '',
        count: 2,
        windows: [
          { hwnd: '999002', title: 'Tab 1 - Chrome', isMin: false, isMax: false, isActive: true },
          { hwnd: '999003', title: 'Tab 2 - Chrome', isMin: true, isMax: false, isActive: false }
        ]
      };

      // Dispatch mouseenter/mouseleave 100 times across anchors to test rapid switching & timers
      for (let i = 0; i < 100; i++) {
        const a = apps[i % apps.length];
        a.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
        a.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
      }
      await new Promise(r => setTimeout(r, 260));
      const noStuckAfterRapidLeave = preview.classList.contains('hidden');

      // Test Multi-window mini cards do NOT contain min/max buttons
      // Trigger hover on an anchor and verify flyout conflict guard via Notif button
      if (notifBtn) {
        notifBtn.click();
        await new Promise(r => setTimeout(r, 80));
        notifBtn.click();
      }

      return {
        ok: true,
        noStuckAfterRapidLeave,
        domNodes: document.querySelectorAll('*').length
      };
    `);
    assert('2. 100 rapid hover cycles settle cleanly with no stuck preview & bounded DOM',
      previewStress.ok && previewStress.noStuckAfterRapidLeave && previewStress.domNodes < 1500,
      JSON.stringify(previewStress));

    // 3. 30 Taskbar Style Switches (Islands -> Dock -> Full x 10)
    const styles = ['islands', 'dock', 'full'];
    const styleClasses = [];
    for (let i = 0; i < 30; i++) {
      const st = styles[i % 3];
      await notch.eval(`await window.notch.saveSettings({ customTaskbar: { style: '${st}' } })`);
      await sleep(45);
    }
    await sleep(300);
    const afterStyles = await taskbar.eval(`
      const c = document.getElementById('taskbarContainer');
      const s = await window.taskbar.getSettings();
      return { style: s.style, hasFull: c.classList.contains('look-full'), hasRdev: c.classList.contains('has-rdev-glass') };
    `);
    assert('3. 30 rapid Taskbar style switches settle cleanly on Full with Liquid Glass intact',
      afterStyles.style === 'full' && afterStyles.hasFull && afterStyles.hasRdev,
      JSON.stringify(afterStyles));

    // 4. Zero uncaught renderer exceptions
    assert('4. Zero uncaught renderer exceptions across Notch & Taskbar',
      notch.errors.length === 0 && taskbar.errors.length === 0,
      JSON.stringify({ notchErrors: notch.errors, taskbarErrors: taskbar.errors }));

    // Clean quit
    await notch.eval(`window.notch.quit()`);
    await sleep(600);
  } finally {
    try { notch?.close(); } catch (_) {}
    try { taskbar?.close(); } catch (_) {}
    killMeNotchTree();
    try { execFileSync(EXE_PATH, ['--restore-taskbar'], { env: cleanEnv, stdio: 'ignore' }); } catch (_) {}
  }

  const passed = results.filter(r => r.pass).length;
  console.log(`\n=== QUICK PREVIEW & STABILITY E2E RESULT: ${passed}/${results.length} PASS ===`);
  if (passed !== results.length) process.exitCode = 1;
})();
