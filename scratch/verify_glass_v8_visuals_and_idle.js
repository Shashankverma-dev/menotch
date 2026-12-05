const { spawn, execFileSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');

const EXE_PATH = 'U:\\notch\\dist\\win-unpacked\\MeNotch.exe';
const ARTIFACT_DIR = 'C:\\Users\\rockr\\.gemini\\antigravity\\brain\\ee2865e8-a8f3-471d-a9b0-ff0075e626e6';
const CDP_PORT = 9228;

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

function sampleProcMetrics() {
  const ps = `
    $procs = Get-Process MeNotch -ErrorAction SilentlyContinue
    $cpu = ($procs | Measure-Object -Property CPU -Sum).Sum
    $wsMb = [Math]::Round((($procs | Measure-Object -Property WorkingSet64 -Sum).Sum / 1MB), 1)
    [PSCustomObject]@{ count = ($procs | Measure-Object).Count; cpuSec = [Math]::Round([double]$cpu, 4); wsMb = $wsMb } | ConvertTo-Json -Compress
  `;
  const raw = execFileSync('powershell', ['-NoProfile', '-Command', ps], { encoding: 'utf8' }).trim();
  return JSON.parse(raw);
}

function getForegroundProcessName() {
  const ps = `
    Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class FgCheck {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
}
"@
    $hwnd = [FgCheck]::GetForegroundWindow()
    [uint32]$fpid = 0
    [void][FgCheck]::GetWindowThreadProcessId($hwnd, [ref]$fpid)
    if ($fpid -gt 0) { (Get-Process -Id $fpid -ErrorAction SilentlyContinue).ProcessName } else { "" }
  `;
  return execFileSync('powershell', ['-NoProfile', '-Command', ps], { encoding: 'utf8' }).trim();
}

async function waitForTargets(requireSettings = false) {
  const start = Date.now();
  while (Date.now() - start < 25000) {
    try {
      const list = await fetchJson(`http://127.0.0.1:${CDP_PORT}/json`);
      const notch = list.find(t => t.url.includes('index.html'));
      const taskbar = list.find(t => t.url.includes('taskbar.html'));
      const settings = list.find(t => t.url.includes('settings.html'));
      if (notch && taskbar && (!requireSettings || settings)) {
        return { notch, taskbar, settings };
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
  let notch, taskbar, settings;

  try {
    const targets = await waitForTargets(false);
    notch = new CDPClient(targets.notch.webSocketDebuggerUrl);
    taskbar = new CDPClient(targets.taskbar.webSocketDebuggerUrl);
    await notch.connect();
    await taskbar.connect();

    // Ensure clean factory Liquid Glass / Dock baseline before idle measurement
    await notch.eval(`
      await window.notch.saveSettings({
        theme: 'liquid-glass',
        style: 'notch',
        notchLiquidGlass: { enabled: true, preset: 'apple-liquid-glass', performanceMode: false },
        customTaskbar: { enabled: true, style: 'dock', theme: 'liquid-glass' },
        taskbarLiquidGlass: { enabled: true, preset: 'apple-liquid-glass' }
      });
      if (typeof setNotchMode === 'function') setNotchMode('resting');
      document.getElementById('notchContainer')?.classList.remove('has-utility-mode', 'mode-chai');
    `);
    await sleep(5000); // Warmup settle after startup (no Settings open)

    // Measure idle RAF callbacks & foreground focus
    const fgProc = getForegroundProcessName();
    const checkIdleRaf = (client) => client.eval(`
      let count = 0;
      const orig = window.requestAnimationFrame.bind(window);
      let active = true;
      window.requestAnimationFrame = function(cb) { if (active) count++; return orig(cb); };
      await new Promise(r => setTimeout(r, 1500));
      active = false;
      window.requestAnimationFrame = orig;
      return count;
    `);
    const notchRaf = await checkIdleRaf(notch);
    const taskbarRaf = await checkIdleRaf(taskbar);

    const t0 = sampleProcMetrics();
    await sleep(5000);
    const t1 = sampleProcMetrics();
    const cpuDeltaSec = +(t1.cpuSec - t0.cpuSec).toFixed(4);
    const cpuPct = +((cpuDeltaSec / 5.0) * 100).toFixed(2);
    console.log(`IDLE_METRICS: cpuDelta5s=${cpuDeltaSec}s (${cpuPct}% avg single-core), wsMb=${t1.wsMb}MB, procs=${t1.count}, notchIdleRaf=${notchRaf}, taskbarIdleRaf=${taskbarRaf}, foregroundProc="${fgProc}"`);

    // 2. Open Settings to capture updated Apple & Light LiquidGlassPreview
    await notch.eval(`window.notch.openSettings()`);
    const withSettings = await waitForTargets(true);
    settings = new CDPClient(withSettings.settings.webSocketDebuggerUrl);
    await settings.connect();
    await sleep(900);

    await settings.eval(`document.querySelector('[data-tab="appearance"]')?.click()`);
    await sleep(800);
    await settings.eval(`
      document.querySelector('.theme-card[data-theme="liquid-glass"]')?.click();
      document.querySelector('#notchLgPresetRow .lg-preset-pill[data-preset="apple-liquid-glass"]')?.click();
    `);
    await sleep(600);
    const previewBox = await settings.eval(`
      const el = document.querySelector('#notchReactGlassPreviewMount .mn-lg-preview-stage');
      el?.scrollIntoView({ block: 'center' });
      await new Promise(r => setTimeout(r, 350));
      const r = el.getBoundingClientRect();
      return { x: Math.max(0, Math.floor(r.left)), y: Math.max(0, Math.floor(r.top)), width: Math.ceil(r.width), height: Math.ceil(r.height), scale: 1 };
    `);
    await settings.capturePng(path.join(ARTIFACT_DIR, 'glass_v8_preview_apple.png'), previewBox);

    await settings.eval(`document.querySelector('#notchLgPresetRow .lg-preset-pill[data-preset="light-glass"]')?.click()`);
    await sleep(550);
    await settings.capturePng(path.join(ARTIFACT_DIR, 'glass_v8_preview_light.png'), previewBox);

    // Restore apple-liquid-glass preset and close settings window
    await settings.eval(`document.querySelector('#notchLgPresetRow .lg-preset-pill[data-preset="apple-liquid-glass"]')?.click()`);
    await sleep(300);
    settings.close();
    settings = null;
    await notch.eval(`window.notch.saveSettings({ theme: 'liquid-glass' })`);

    // 3. Taskbar Dock, Full & Islands over vibrant gradient + bright white
    const tbSize = await taskbar.eval(`return { width: window.innerWidth, height: window.innerHeight };`);
    await taskbar.eval(`
      document.documentElement.style.setProperty('background', 'linear-gradient(90deg, #00a8ff, #6c5ce7, #e84393, #ff7f00)', 'important');
      document.body.style.setProperty('background', 'transparent', 'important');
    `);

    await notch.eval(`window.notch.saveSettings({ customTaskbar: { enabled: true, style: 'dock', theme: 'liquid-glass' }, taskbarLiquidGlass: { enabled: true, preset: 'apple-liquid-glass' } });`);
    await sleep(550);
    await taskbar.capturePng(path.join(ARTIFACT_DIR, 'glass_v8_tb_dock_color.png'), { x: 0, y: 0, width: tbSize.width, height: tbSize.height, scale: 1 });

    await notch.eval(`window.notch.saveSettings({ customTaskbar: { enabled: true, style: 'full', theme: 'liquid-glass' }, taskbarLiquidGlass: { enabled: true, preset: 'apple-liquid-glass' } });`);
    await sleep(550);
    await taskbar.capturePng(path.join(ARTIFACT_DIR, 'glass_v8_tb_full_color.png'), { x: 0, y: 0, width: tbSize.width, height: tbSize.height, scale: 1 });

    await notch.eval(`window.notch.saveSettings({ customTaskbar: { enabled: true, style: 'islands', theme: 'liquid-glass' }, taskbarLiquidGlass: { enabled: true, preset: 'apple-liquid-glass' } });`);
    await sleep(550);
    await taskbar.capturePng(path.join(ARTIFACT_DIR, 'glass_v8_tb_islands_color.png'), { x: 0, y: 0, width: tbSize.width, height: tbSize.height, scale: 1 });

    // Check Dock on bright white background for edge visibility & text contrast
    await notch.eval(`window.notch.saveSettings({ customTaskbar: { enabled: true, style: 'dock', theme: 'liquid-glass' }, taskbarLiquidGlass: { enabled: true, preset: 'apple-liquid-glass' } });`);
    await taskbar.eval(`document.documentElement.style.setProperty('background', '#f4f7fb', 'important');`);
    await sleep(550);
    await taskbar.capturePng(path.join(ARTIFACT_DIR, 'glass_v8_tb_dock_white.png'), { x: 0, y: 0, width: tbSize.width, height: tbSize.height, scale: 1 });
    await taskbar.eval(`document.documentElement.style.removeProperty('background'); document.body.style.removeProperty('background');`);

    // 4. Expanded & Collapsed Notch over vibrant rainbow & bright white backdrops
    await notch.eval(`
      if (typeof setNotchMode === 'function') setNotchMode('resting');
      document.getElementById('notchContainer')?.classList.remove('has-utility-mode', 'mode-chai');
      document.documentElement.style.setProperty('background', 'linear-gradient(135deg, #2563eb 0%, #9333ea 50%, #f97316 100%)', 'important');
      window.notch.expand();
    `);
    await sleep(650);
    await notch.capturePng(path.join(ARTIFACT_DIR, 'glass_v8_notch_rainbow_expanded.png'), { x: 0, y: 0, width: 522, height: 260, scale: 1 });

    await notch.eval(`document.documentElement.style.setProperty('background', '#f5f7fa', 'important');`);
    await sleep(400);
    await notch.capturePng(path.join(ARTIFACT_DIR, 'glass_v8_notch_white_expanded.png'), { x: 0, y: 0, width: 522, height: 260, scale: 1 });
    await notch.eval(`window.notch.collapse(); document.documentElement.style.removeProperty('background');`);
    await sleep(450);

    console.log('VISUAL_CAPTURE_DONE');
  } finally {
    try { settings?.close(); } catch (_) {}
    try { taskbar?.close(); } catch (_) {}
    try { notch?.close(); } catch (_) {}
    try { child.kill(); } catch (_) {}
    killMeNotch();
  }
})();
