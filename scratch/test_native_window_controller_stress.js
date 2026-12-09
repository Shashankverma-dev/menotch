const { spawn } = require('child_process');
const http = require('http');
const path = require('path');

const APP_EXE = path.join(__dirname, '..', 'dist', 'win-unpacked', 'MeNotch.exe');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

async function waitForTargets(port, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const list = await getJson(`http://127.0.0.1:${port}/json/list`);
      const notch = list.find((t) => t.type === 'page' && t.url.includes('index.html'));
      const taskbar = list.find((t) => t.type === 'page' && t.url.includes('taskbar.html'));
      if (notch && taskbar) return { notch, taskbar };
    } catch (_) { }
    await sleep(300);
  }
  throw new Error('Timed out waiting for CDP targets');
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.errors = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        this.errors.push(msg.params?.exceptionDetails?.text || 'Exception');
      }
    });
  }
  async init() {
    await this.ready;
    await this.send('Runtime.enable');
  }
  send(method, params = {}) {
    const id = ++this.id;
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
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || 'Eval error');
    }
    return res.result?.value;
  }
  close() {
    try { this.ws.close(); } catch (_) { }
  }
}

(async () => {
  const { execSync } = require('child_process');
  try { execSync('taskkill /F /IM MeNotch.exe /T', { stdio: 'ignore' }); } catch (_) { }
  await sleep(1000);
  const port = 9268;
  const cleanEnv = { ...process.env, MENOTCH_NATIVE_DIAG: '1' };
  delete cleanEnv.ELECTRON_RUN_AS_NODE;
  delete cleanEnv.ELECTRON_NO_ASAR;
  const child = spawn(APP_EXE, [`--remote-debugging-port=${port}`], {
    env: cleanEnv,
    stdio: 'ignore'
  });

  let notch = null;
  let taskbar = null;
  let passed = 0;
  let failed = 0;

  function assert(name, cond, detail) {
    if (cond) {
      passed++;
      console.log(`[PASS] ${name} :: ${detail || ''}`);
    } else {
      failed++;
      console.error(`[FAIL] ${name} :: ${detail || ''}`);
    }
  }

  try {
    const targets = await waitForTargets(port);
    notch = new CDP(targets.notch.webSocketDebuggerUrl);
    taskbar = new CDP(targets.taskbar.webSocketDebuggerUrl);
    await notch.init();
    await taskbar.init();
    await sleep(1800);

    // Clear startup diagnostics so we measure steady-state interaction only
    await taskbar.eval(`await window.taskbar?.clearNativeDiag?.();`);
    const beforeW = await taskbar.eval(`return window.innerWidth;`);
    const beforeH = await taskbar.eval(`return window.innerHeight;`);

    // 1. 200 rapid app-icon hover cycles
    await taskbar.eval(`
      const btns = Array.from(document.querySelectorAll('#tbPinnedApps .tb-app-btn'));
      for (let i = 0; i < 200; i++) {
        const b = btns[i % Math.max(1, btns.length)];
        if (b) {
          b.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
          b.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
        }
      }
      return true;
    `);
    await sleep(300);

    // 2. 50 Quick Preview / Flyout canvas expand & collapse cycles
    await taskbar.eval(`
      for (let i = 0; i < 50; i++) {
        window.taskbar?.expandCanvas?.(520);
        window.taskbar?.collapseCanvas?.();
      }
      return true;
    `);
    await sleep(300);

    // 3. 50 Quick Settings open & close cycles
    await taskbar.eval(`
      const btn = document.getElementById('tbBtnQuickSettings');
      for (let i = 0; i < 50; i++) {
        if (btn) btn.click();
      }
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return true;
    `);
    await sleep(350);

    const afterW = await taskbar.eval(`return window.innerWidth;`);
    const afterH = await taskbar.eval(`return window.innerHeight;`);
    const diag = await taskbar.eval(`return await window.taskbar?.getNativeDiag?.();`);

    assert(
      '1. Zero win.setBounds() calls & zero dimension jumps across 200 hovers + 50 canvas cycles + 50 QS cycles',
      diag && diag.counters && diag.counters.setBoundsCount === 0 && diag.counters.rejectedBoundsCount === 0 && beforeW === afterW && beforeH === afterH,
      JSON.stringify({ counters: diag?.counters, before: [beforeW, beforeH], after: [afterW, afterH] })
    );

    assert(
      '2. Zero uncaught renderer errors during stress test',
      notch.errors.length === 0 && taskbar.errors.length === 0,
      JSON.stringify({ notchErrors: notch.errors, taskbarErrors: taskbar.errors })
    );
  } finally {
    if (notch) notch.close();
    if (taskbar) taskbar.close();
    try {
      await spawn('taskkill', ['/F', '/IM', 'MeNotch.exe'], { stdio: 'ignore' });
    } catch (_) { }
    await sleep(700);
    // Ensure host taskbar restored cleanly
    const restoreChild = spawn(APP_EXE, ['--restore-taskbar'], { stdio: 'ignore' });
    await new Promise((r) => { restoreChild.once('exit', r); setTimeout(r, 4000); });
  }

  console.log(`\n=== NATIVE WINDOW CONTROLLER STRESS RESULT: ${passed}/${passed + failed} PASS ===`);
  process.exit(failed > 0 ? 1 : 0);
})();
