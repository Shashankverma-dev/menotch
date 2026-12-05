const { spawn, execFileSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');

const EXE_PATH = 'U:\\notch\\dist\\win-unpacked\\MeNotch.exe';
const ARTIFACT_DIR = 'C:\\Users\\rockr\\.gemini\\antigravity\\brain\\ee2865e8-a8f3-471d-a9b0-ff0075e626e6';
const CDP_PORT = 9227;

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

async function launchApp() {
  killMeNotch();
  await sleep(1200);
  const cleanEnv = { ...process.env };
  delete cleanEnv.ELECTRON_RUN_AS_NODE;
  delete cleanEnv.ELECTRON_NO_ASAR;
  cleanEnv.MENOTCH_NATIVE_ACRYLIC = '0';
  const child = spawn(EXE_PATH, [`--remote-debugging-port=${CDP_PORT}`], { env: cleanEnv, stdio: 'ignore' });
  const start = Date.now();
  while (Date.now() - start < 25000) {
    try {
      const list = await fetchJson(`http://127.0.0.1:${CDP_PORT}/json`);
      const notch = list.find(t => t.url.includes('index.html'));
      if (notch) {
        await sleep(1200);
        return { child, notchTarget: notch };
      }
    } catch (_) {}
    await sleep(350);
  }
  throw new Error('Timed out waiting for Notch CDP target');
}

(async () => {
  const results = [];
  const assert = (name, cond, detail = '') => {
    results.push({ name, pass: !!cond, detail: String(detail || '') });
    console.log(`[${cond ? 'PASS' : 'FAIL'}] ${name}${detail ? ` :: ${detail}` : ''}`);
  };

  try {
    const { notchTarget } = await launchApp();
    const notch = new CDPClient(notchTarget.webSocketDebuggerUrl);
    await notch.connect();
    await notch.send('Runtime.enable');

    const errors = [];
    notch.ws.addEventListener('message', (ev) => {
      const m = JSON.parse(ev.data);
      if (m.method === 'Runtime.exceptionThrown') {
        errors.push(m.params?.exceptionDetails?.exception?.description || m.params?.exceptionDetails?.text || 'error');
      }
    });

    await notch.eval(`await window.notch.resetSettings();`);
    await sleep(600);

    // Inject a subtle test wallpaper gradient strictly for visual verification in body background
    // (temporarily inside body behind transparent notchContainer to inspect blur/refraction/ear match clearly)
    await notch.eval(`
      await window.notch.saveSettings({
        style: 'notch',
        theme: 'liquid-glass',
        notchLiquidGlass: { enabled: true, preset: 'apple-liquid-glass', performanceMode: false }
      });
    `);
    await sleep(500);

    // Clear initial chai greeting if active so collapsed resting state is verified cleanly
    await notch.eval(`if (typeof setNotchMode === 'function') setNotchMode('resting'); document.getElementById('notchContainer')?.classList.remove('has-utility-mode', 'mode-chai');`);
    await sleep(300);

    const collapsedGeom = await notch.eval(`
      const nc = document.getElementById('notchContainer');
      const gh = document.getElementById('notchGlassHost');
      const bg = document.getElementById('notchBgPath');
      const host = gh?.querySelector('.mn-lg-host');
      const cr = nc.getBoundingClientRect();
      const gr = gh.getBoundingClientRect();
      return {
        ncW: nc.offsetWidth,
        ghLeftPx: parseFloat(gh.style.left || '0'),
        ghW: Math.round(gr.width),
        clipPath: getComputedStyle(gh).clipPath,
        bgFillOp: bg?.getAttribute('fill-opacity'),
        ncRadius: getComputedStyle(nc).borderTopLeftRadius,
        backend: host?.dataset.lgBackend,
        hasTopFlushCls: host?.classList.contains('is-top-flush'),
        clipRect: { x: Math.max(0, Math.round(gr.left - 24)), y: 0, width: Math.round(gr.width + 48), height: Math.round(cr.height + 24) }
      };
    `);
    assert('Collapsed Liquid Glass notch extends into concave ears seamlessly',
      collapsedGeom.ghLeftPx < -10 &&
      collapsedGeom.ghW > collapsedGeom.ncW + 20 &&
      collapsedGeom.clipPath.startsWith('path(') &&
      collapsedGeom.bgFillOp === '0' &&
      collapsedGeom.ncRadius === '0px' &&
      collapsedGeom.hasTopFlushCls === true,
      JSON.stringify(collapsedGeom));

    await notch.capturePng(path.join(ARTIFACT_DIR, 'v7_notch_lg_collapsed_ears.png'), { ...collapsedGeom.clipRect, scale: 1 });

    // 2. Test Utility Toast mode-copied ("Copied · Image") matching concave ears
    await notch.eval(`
      const nc = document.getElementById('notchContainer');
      nc.classList.add('has-utility-mode', 'mode-copied');
      if (typeof setNotchMode === 'function') setNotchMode('copied');
      const cText = document.getElementById('copiedText');
      if (cText) cText.textContent = 'Copied · Image';
    `);
    await sleep(450);
    const copiedGeom = await notch.eval(`
      const nc = document.getElementById('notchContainer');
      const gh = document.getElementById('notchGlassHost');
      const gr = gh.getBoundingClientRect();
      return {
        ncW: nc.offsetWidth,
        ghLeftPx: parseFloat(gh.style.left || '0'),
        ghW: Math.round(gr.width),
        clipPath: getComputedStyle(gh).clipPath,
        clipRect: { x: Math.max(0, Math.round(gr.left - 24)), y: 0, width: Math.round(gr.width + 48), height: Math.round(gr.height + 24) }
      };
    `);
    assert('Utility Copied toast matches concave side ears',
      copiedGeom.ghLeftPx <= -16 && copiedGeom.ghW >= copiedGeom.ncW + 32 && copiedGeom.clipPath.startsWith('path('),
      JSON.stringify(copiedGeom));
    await notch.capturePng(path.join(ARTIFACT_DIR, 'v7_notch_lg_copied_ears.png'), { ...copiedGeom.clipRect, scale: 1 });

    // 3. Test Expanded Music Notch with Apple Liquid Glass + Crystal Clear
    await notch.eval(`
      const nc = document.getElementById('notchContainer');
      nc.classList.remove('has-utility-mode', 'mode-copied');
      window.notch.expand();
    `);
    await sleep(650);
    const expGeom = await notch.eval(`
      const nc = document.getElementById('notchContainer');
      const gh = document.getElementById('notchGlassHost');
      const bg = document.getElementById('notchBgPath');
      const host = gh?.querySelector('.mn-lg-host');
      const canvas = gh?.querySelector('.mn-lg-webgl-canvas');
      const cr = nc.getBoundingClientRect();
      const gr = gh.getBoundingClientRect();
      return {
        isExpanded: nc.classList.contains('expanded'),
        ncW: nc.offsetWidth,
        ghLeftPx: parseFloat(gh.style.left || '0'),
        ghW: Math.round(gr.width),
        clipPath: getComputedStyle(gh).clipPath,
        bgFillOp: bg?.getAttribute('fill-opacity'),
        ncBorderTopLeftRadius: getComputedStyle(nc).borderTopLeftRadius,
        canvasW: canvas?.width || 0,
        canvasH: canvas?.height || 0,
        backend: host?.dataset.lgBackend,
        clipRect: { x: Math.max(0, Math.round(gr.left - 28)), y: 0, width: Math.round(gr.width + 56), height: Math.round(cr.height + 36) }
      };
    `);
    assert('Expanded Liquid Glass notch covers concave ears without double seams',
      expGeom.isExpanded && expGeom.ghLeftPx <= -20 && expGeom.ghW >= expGeom.ncW + 40 && expGeom.clipPath.startsWith('path(') && expGeom.bgFillOp === '0' && expGeom.ncBorderTopLeftRadius === '0px',
      JSON.stringify(expGeom));
    await notch.capturePng(path.join(ARTIFACT_DIR, 'v7_notch_lg_expanded_ears.png'), { ...expGeom.clipRect, scale: 1 });

    // Switch to Crystal Clear preset in expanded state and capture
    await notch.eval(`
      await window.notch.saveSettings({
        style: 'notch',
        theme: 'liquid-glass',
        notchLiquidGlass: { enabled: true, preset: 'crystal-clear', finish: 'clear', tintOpacity: 0.32 }
      });
    `);
    await sleep(450);
    await notch.capturePng(path.join(ARTIFACT_DIR, 'v7_notch_lg_crystal_expanded.png'), { ...expGeom.clipRect, scale: 1 });

    // Switch back to Apple Liquid Glass and render over a temporary colorful gradient backdrop layer behind #notchContainer to inspect backdrop-filter blur & contrast
    await notch.eval(`
      await window.notch.saveSettings({
        style: 'notch',
        theme: 'liquid-glass',
        notchLiquidGlass: { enabled: true, preset: 'apple-liquid-glass' }
      });
      const bgDiv = document.createElement('div');
      bgDiv.id = 'testWallpaperBackdrop';
      bgDiv.style.cssText = 'position:fixed;inset:0;z-index:-1;background:radial-gradient(circle at 25% 30%, #f59e0b 0%, transparent 45%), radial-gradient(circle at 75% 40%, #0ea5e9 0%, transparent 50%), linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #3b0764 100%);pointer-events:none;';
      document.body.prepend(bgDiv);
    `);
    await sleep(450);
    await notch.capturePng(path.join(ARTIFACT_DIR, 'v7_notch_lg_wallpaper_expanded.png'), { ...expGeom.clipRect, scale: 1 });
    await notch.eval(`document.getElementById('testWallpaperBackdrop')?.remove();`);

    // 4. Test Island style keeps uniform capsule rounding (earX = 0)
    await notch.eval(`
      await window.notch.saveSettings({ style: 'island', theme: 'liquid-glass' });
    `);
    await sleep(400);
    const islandGeom = await notch.eval(`
      const nc = document.getElementById('notchContainer');
      const gh = document.getElementById('notchGlassHost');
      const host = gh?.querySelector('.mn-lg-host');
      return {
        ghLeftPx: parseFloat(gh.style.left || '0'),
        ncW: nc.offsetWidth,
        ghW: Math.round(gh.getBoundingClientRect().width),
        hasTopFlushCls: host?.classList.contains('is-top-flush')
      };
    `);
    assert('Island floating style keeps zero ears and uniform capsule geometry',
      islandGeom.ghLeftPx === 0 && islandGeom.ghW === islandGeom.ncW && islandGeom.hasTopFlushCls === false,
      JSON.stringify(islandGeom));

    // 5. Test Pure Black solid theme disables Liquid Glass layer cleanly
    await notch.eval(`
      await window.notch.saveSettings({ style: 'notch', theme: 'pure-black' });
    `);
    await sleep(400);
    const pbGeom = await notch.eval(`
      const nc = document.getElementById('notchContainer');
      const bg = document.getElementById('notchBgPath');
      return {
        hasRdevGlass: nc.classList.contains('has-rdev-glass'),
        bgFill: bg?.getAttribute('fill'),
        bgFillOp: bg?.getAttribute('fill-opacity')
      };
    `);
    assert('Pure Black theme disables Liquid Glass overlay and paints #000000 cleanly',
      pbGeom.hasRdevGlass === false && pbGeom.bgFill === '#000000' && pbGeom.bgFillOp === '1',
      JSON.stringify(pbGeom));
    await notch.capturePng(path.join(ARTIFACT_DIR, 'v7_notch_pureblack_expanded.png'), { ...expGeom.clipRect, scale: 1 });

    assert('Zero uncaught renderer exceptions', errors.length === 0, errors.join(' | '));

    await notch.eval(`await window.notch.resetSettings();`);
    notch.close();
  } finally {
    killMeNotch();
  }

  const passed = results.filter(r => r.pass).length;
  console.log(`\n=== NOTCH EARS & LIQUID GLASS VERIFICATION: ${passed}/${results.length} PASS ===`);
  if (passed !== results.length) process.exitCode = 1;
})();
