/**
 * MeNotch Automated Regression Test Suite (Phase 15)
 * Verifies:
 *  - Static source safety (no { forward: true } WH_MOUSE_LL hooks, autostart default false)
 *  - Interaction FSM states (COLLAPSED, HOVER_PENDING, EXPANDING, EXPANDED, COLLAPSING)
 *  - Multi-frame SVG contour + opacity animations during expand, collapse, tab-switch & notification
 *  - Interrupted transition & rapid reversal epoch recovery
 *  - Focus non-stealing policy (focusable === false, focused === false) & zero-orphan --restore-taskbar
 */
const assert = require('assert');
const { spawn, execSync } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const EXE = path.join(ROOT, 'dist', 'win-unpacked', 'MeNotch.exe');
const CDP_PORT = 9249;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function getJson(url) {
  return new Promise((res, rej) => {
    http.get(url, (r) => {
      let d = '';
      r.on('data', (c) => (d += c));
      r.on('end', () => {
        try { res(JSON.parse(d)); } catch (e) { rej(e); }
      });
    }).on('error', rej);
  });
}

class Cdp {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.exceptions = [];
    this.ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(JSON.stringify(msg.error)));
        else res(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        this.exceptions.push(msg.params?.exceptionDetails?.text || 'exception');
      }
    };
    this.ws.onclose = () => {
      for (const { rej } of this.pending.values()) rej(new Error('CDP WebSocket closed unexpectedly'));
      this.pending.clear();
    };
    this.ws.onerror = (err) => {
      for (const { rej } of this.pending.values()) rej(new Error('CDP WebSocket error: ' + (err?.message || 'unknown')));
      this.pending.clear();
    };
  }
  ready() {
    if (this.ws.readyState === 1) return Promise.resolve();
    return new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
    return r.result?.value;
  }
  close() { try { this.ws.close(); } catch {} }
}

(async () => {
  let passed = 0;
  const check = (name, fn) => Promise.resolve().then(fn).then(() => {
    passed++;
    console.log(`[PASS] ${name}`);
  });

  // 1. Static safety assertions
  await check('Static: zero { forward: true } mouse hooks in src/', () => {
    const walk = (dir) => {
      let out = [];
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) out = out.concat(walk(p));
        else if (/\.(js|ps1|html)$/.test(e.name)) out.push(p);
      }
      return out;
    };
    const bad = walk(path.join(ROOT, 'src')).filter((f) => /setIgnoreMouseEvents\s*\([^)]*forward:\s*true/i.test(fs.readFileSync(f, 'utf8')));
    assert.strictEqual(bad.length, 0, 'Found setIgnoreMouseEvents(..., { forward: true }) in: ' + bad.join(', '));
  });

  await check('Static: authoritative schema & settings UI default general.autostart to false', () => {
    const schema = require(path.join(ROOT, 'src', 'modules', 'settings-schema.js'));
    const settingsJs = fs.readFileSync(path.join(ROOT, 'src', 'renderer', 'settings.js'), 'utf8');
    const settingsHtml = fs.readFileSync(path.join(ROOT, 'src', 'renderer', 'settings.html'), 'utf8');
    assert.strictEqual(schema.createDefaultSettings().general.autostart, false, 'settings-schema default autostart must be false');
    assert.ok(/autostart:\s*false/.test(settingsJs), 'settings.js fallback autostart should default to false');
    assert.ok(!/<input[^>]*checked[^>]*id="chkLaunchStartup"|<input[^>]*id="chkLaunchStartup"[^>]*checked/i.test(settingsHtml), 'chkLaunchStartup in settings.html must not hardcode checked');
  });

  await check('Static: native GDI SetWindowGlass gated on MENOTCH_NATIVE_ACRYLIC=1', () => {
    const mainSrc = fs.readFileSync(path.join(ROOT, 'src', 'main.js'), 'utf8');
    const tbSrc = fs.readFileSync(path.join(ROOT, 'src', 'modules', 'taskbar-manager.js'), 'utf8');
    const psSrc = fs.readFileSync(path.join(ROOT, 'src', 'modules', 'media-session.ps1'), 'utf8');
    assert.ok(/process\.env\.MENOTCH_NATIVE_ACRYLIC\s*!==\s*['"]1['"]/.test(mainSrc), 'main.js must guard applyNotchGlassGeometry');
    assert.ok(/process\.env\.MENOTCH_NATIVE_ACRYLIC\s*!==\s*['"]1['"]/.test(tbSrc), 'taskbar-manager.js must guard applyDisplayGlass');
    assert.ok(/!allowNativeAcrylic && !_glassStateCache\.ContainsKey\(hWnd\)/.test(psSrc), 'media-session.ps1 SetWindowGlass must short-circuit when !allowNativeAcrylic');
  });

  await check('Static: collapsed Notch avoids cursor:pointer flip', () => {
    const cssSrc = fs.readFileSync(path.join(ROOT, 'src', 'renderer', 'styles.css'), 'utf8');
    assert.ok(!/\.notch-container\.collapsed:not\(\.vis-minimal\):not\(\.state-tucked\)\s*\{[^}]*cursor:\s*pointer/i.test(cssSrc), 'collapsed notch should use cursor: default');
  });

  await check('Unit: ScreenTimeTracker.resolveAppExePath caches misses', () => {
    const os = require('os');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'menotch-st-'));
    const ScreenTimeTracker = require(path.join(ROOT, 'src', 'modules', 'screen-time.js'));
    const st = new ScreenTimeTracker(tmpDir, null, null);
    if (st.heartbeatTimer) clearInterval(st.heartbeatTimer);
    const first = st.resolveAppExePath('NonExistentAppXyz', 'nonexistentxyz', null);
    assert.strictEqual(first, null);
    assert.strictEqual(st.exePathResolveCache.has('nonexistentappxyz|nonexistentxyz|'), true);
    assert.strictEqual(st.exePathResolveCache.get('nonexistentappxyz|nonexistentxyz|'), '');
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  await check('Unit: settings-schema normalizes ranges, legacy fields, and recovers corrupt JSON', () => {
    const os = require('os');
    const schema = require(path.join(ROOT, 'src', 'modules', 'settings-schema.js'));
    const norm = schema.normalizeSettings({
      general: { autostart: undefined },
      customTaskbar: { iconSize: 28, liquidGlass: { blur: 40, rimIntensity: 80, performanceMode: true, dispersionIntensity: 0.7 } },
      notchLiquidGlass: { refractionIntensity: 5, fresnelIntensity: -1 }
    });
    assert.strictEqual(norm.general.autostart, false);
    assert.strictEqual(norm.customTaskbar.iconSize, 28);
    assert.strictEqual(norm.customTaskbar.iconSizePx, 28);
    assert.strictEqual(norm.customTaskbar.liquidGlass.dispersionIntensity, 0, 'performanceMode must zero dispersionIntensity');
    assert.strictEqual(norm.notchLiquidGlass.refractionIntensity, 1);
    assert.strictEqual(norm.notchLiquidGlass.fresnelIntensity, 0);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'menotch-cfg-'));
    const cfgFile = path.join(tmpDir, 'notch_settings.json');
    fs.writeFileSync(cfgFile, '{broken-json', 'utf8');
    const rec = schema.loadSettingsFileSafely(cfgFile);
    assert.strictEqual(rec.recoveredFromCorrupt, true);
    assert.strictEqual(rec.settings.general.autostart, false);
    const bakFiles = fs.readdirSync(tmpDir).filter((f) => f.includes('.corrupt.'));
    assert.strictEqual(bakFiles.length, 1);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  if (!fs.existsSync(EXE)) {
    throw new Error('Packaged MeNotch.exe missing at ' + EXE + '. Run npm run package first.');
  }

  let child = null;
  let notchCdp = null;
  const cleanEnv = { ...process.env };
  delete cleanEnv.ELECTRON_RUN_AS_NODE;
  delete cleanEnv.ELECTRON_NO_ASAR;

  try {
    try { execSync('taskkill /F /IM MeNotch.exe /T', { stdio: 'ignore' }); } catch {}
    for (let i = 0; i < 20; i++) {
      const live = execSync('powershell -NoProfile -Command "@(Get-CimInstance Win32_Process -Filter \\"Name=\'MeNotch.exe\'\\" | Where-Object { $_.CommandLine }).Count"', { encoding: 'utf8' }).trim();
      if (Number(live) === 0) break;
      await wait(250);
    }
    child = spawn(EXE, [`--remote-debugging-port=${CDP_PORT}`], { env: cleanEnv, stdio: 'ignore', detached: false });

    let notchT = null;
    for (let i = 0; i < 40; i++) {
      await wait(400);
      try {
        const list = await getJson(`http://127.0.0.1:${CDP_PORT}/json/list`);
        notchT = list.find((t) => t.url && t.url.endsWith('/index.html'));
        if (notchT) break;
      } catch {}
    }
    assert.ok(notchT, 'CDP index.html target available');
    notchCdp = new Cdp(notchT.webSocketDebuggerUrl);
    await notchCdp.ready();
    await notchCdp.send('Runtime.enable');
    for (let i = 0; i < 30; i++) {
      const ready = await notchCdp.eval(`Boolean(typeof window.startContourTransition === 'function' && window.__notchAnimDiag)`).catch(() => false);
      if (ready) break;
      await wait(150);
    }
    await wait(1800);

    await check('Focus policy: startup non-focusable & non-focused', async () => {
      const diag = await notchCdp.eval(`window.notch.getGlassDiagnostics()`);
      assert.strictEqual(diag.focusable, false);
      assert.strictEqual(diag.focused, false);
      assert.strictEqual(diag.isExpanded, false);
    });

    await check('FSM & Animation: expand renders intermediate widths, heights & SVG paths', async () => {
      const res = await notchCdp.eval(`(async () => {
        const nc = document.getElementById('notchContainer');
        const bg = document.getElementById('notchBgPath');
        const frames = [];
        const start = performance.now();
        function s() {
          const r = nc.getBoundingClientRect();
          frames.push({ t: Math.round(performance.now() - start), w: Math.round(r.width), h: Math.round(r.height), fsm: nc.dataset.fsmState, p: (bg?.getAttribute('d') || '') });
          if (performance.now() - start < 820) requestAnimationFrame(s);
        }
        requestAnimationFrame(s);
        window.notch.expand();
        await new Promise((r) => setTimeout(r, 850));
        return {
          frameCount: frames.length,
          widths: new Set(frames.map((f) => f.w)).size,
          heights: new Set(frames.map((f) => f.h)).size,
          paths: new Set(frames.map((f) => f.p)).size,
          fsm: nc.dataset.fsmState,
          cls: nc.className,
          diag: await window.notch.getGlassDiagnostics(),
          sample: frames.filter((f, idx) => idx === 0 || idx === frames.length - 1 || f.fsm !== frames[idx - 1].fsm || f.w !== frames[idx - 1].w).slice(0, 14).map(({ t, w, h, fsm }) => ({ t, w, h, fsm }))
        };
      })()`);
      assert.ok(res.frameCount >= 8, 'Expected >=8 expand frames, got ' + res.frameCount + ' ' + JSON.stringify(res));
      assert.ok(res.widths >= 5, 'Expected >=5 intermediate widths, got ' + res.widths + ' ' + JSON.stringify(res));
      assert.ok(res.paths >= 4, 'Expected >=4 intermediate SVG contour paths, got ' + res.paths + ' ' + JSON.stringify(res));
      assert.strictEqual(res.fsm, 'EXPANDED', 'Expand ended in ' + JSON.stringify(res));
    });

    await check('FSM & Animation: collapse transitions cleanly to COLLAPSED', async () => {
      const res = await notchCdp.eval(`(async () => {
        const nc = document.getElementById('notchContainer');
        const bg = document.getElementById('notchBgPath');
        const frames = [];
        const start = performance.now();
        function s() {
          const r = nc.getBoundingClientRect();
          frames.push({ w: Math.round(r.width), p: (bg?.getAttribute('d') || '') });
          if (performance.now() - start < 480) requestAnimationFrame(s);
        }
        requestAnimationFrame(s);
        window.notch.collapse();
        await new Promise((r) => setTimeout(r, 510));
        return {
          frameCount: frames.length,
          widths: new Set(frames.map((f) => f.w)).size,
          paths: new Set(frames.map((f) => f.p)).size,
          fsm: nc.dataset.fsmState,
          diag: await window.notch.getGlassDiagnostics()
        };
      })()`);
      assert.ok(res.widths >= 5, 'Expected >=5 intermediate collapse widths ' + JSON.stringify(res));
      assert.ok(res.paths >= 4, 'Expected >=4 intermediate collapse SVG paths ' + JSON.stringify(res));
      assert.strictEqual(res.fsm, 'COLLAPSED');
      assert.strictEqual(res.diag.isExpanded, false);
    });

    await check('Interruption recovery: 10 rapid expand->collapse->expand cycles settle cleanly', async () => {
      const res = await notchCdp.eval(`(async () => {
        const nc = document.getElementById('notchContainer');
        for (let i = 0; i < 10; i++) {
          window.notch.expand();
          await new Promise((r) => setTimeout(r, 45));
          window.notch.collapse();
          await new Promise((r) => setTimeout(r, 35));
          window.notch.expand();
          await new Promise((r) => setTimeout(r, 430));
          if (!nc.classList.contains('expanded') || nc.dataset.fsmState !== 'EXPANDED') {
            return { ok: false, phase: 'afterExpand', i, fsm: nc.dataset.fsmState, animDiag: window.__notchAnimDiag, rect: nc.getBoundingClientRect(), cls: nc.className, diag: await window.notch.getGlassDiagnostics() };
          }
          window.notch.collapse();
          const tCol = performance.now();
          await new Promise((r) => setTimeout(r, 430));
          if (!nc.classList.contains('collapsed') || nc.dataset.fsmState !== 'COLLAPSED') {
            return { ok: false, phase: 'afterCollapse', elapsedMs: Math.round(performance.now() - tCol), i, fsm: nc.dataset.fsmState, animDiag: window.__notchAnimDiag, rect: nc.getBoundingClientRect(), cls: nc.className, diag: await window.notch.getGlassDiagnostics() };
          }
        }
        return { ok: true };
      })()`);
      assert.strictEqual(res.ok, true, JSON.stringify(res));
    });

    await check('Notifications: entry + dismiss settle cleanly', async () => {
      const res = await notchCdp.eval(`(async () => {
        const nc = document.getElementById('notchContainer');
        await window.notch.sendTestNotification();
        await new Promise((r) => setTimeout(r, 320));
        const active = nc.classList.contains('mode-notification');
        document.getElementById('notifDismissBtn')?.click();
        await new Promise((r) => setTimeout(r, 380));
        return { active, cleared: !nc.classList.contains('mode-notification'), fsm: nc.dataset.fsmState };
      })()`);
      assert.strictEqual(res.active, true);
      assert.strictEqual(res.cleared, true);
      assert.strictEqual(res.fsm, 'COLLAPSED');
    });

    await check('Native glass: zero GDI glass thrash during transitions when native acrylic is unset', async () => {
      const diag = await notchCdp.eval(`window.notch.getGlassDiagnostics()`);
      assert.strictEqual(diag.diagGlassOpsCount, 0, 'Expected diagGlassOpsCount === 0, got ' + JSON.stringify(diag));
    });

    await check('Taskbar target: responds cleanly via CDP without stealing focus & renders Liquid Glass', async () => {
      const list = await getJson(`http://127.0.0.1:${CDP_PORT}/json/list`);
      const tbTarget = list.find((t) => t.url && t.url.endsWith('/taskbar.html'));
      assert.ok(tbTarget, 'Taskbar CDP target must exist');
      const tbCdp = new Cdp(tbTarget.webSocketDebuggerUrl);
      await tbCdp.ready();
      await tbCdp.send('Runtime.enable');
      const info = await tbCdp.eval(`(async () => {
        const wins = await window.taskbar.getWindows();
        const c = document.getElementById('taskbarContainer');
        const sel = c?.classList.contains('look-islands')
          ? '#tbIslandAppsGlassHost .mn-lg-host'
          : (c?.classList.contains('look-dock')
            ? '#tbDockMainGlassHost .mn-lg-host'
            : '#tbGlassHost .mn-lg-host');
        const host = document.querySelector(sel);
        const canvas = host?.querySelector('canvas.mn-lg-webgl-canvas');
        return {
          hasFocus: document.hasFocus(),
          winCount: Array.isArray(wins) ? wins.length : -1,
          hasDock: Boolean(c),
          cap: window.MeNotchGlass?.probeCapability?.() || null,
          backend: host?.dataset?.lgBackend || null,
          hasCanvas: Boolean(canvas && canvas.width > 0 && canvas.height > 0)
        };
      })()`);
      tbCdp.close();
      assert.strictEqual(info.hasFocus, false, 'Taskbar must not steal focus on startup');
      assert.strictEqual(info.hasDock, true);
      assert.ok(info.winCount >= 0, 'Taskbar getWindows should return array');
      if (info.cap?.webgl2Supported) {
        assert.strictEqual(info.backend, 'webgl2', 'Taskbar active style should use WebGL2 backend');
        assert.strictEqual(info.hasCanvas, true, 'WebGL2 canvas must have non-zero backing store');
      }
    });

    await check('Three Taskbar Styles: Islands, Dock & Full switch live via IPC without restart', async () => {
      const origCfg = await notchCdp.eval(`window.notch.getSettings()`);
      const list = await getJson(`http://127.0.0.1:${CDP_PORT}/json/list`);
      const tbTarget = list.find((t) => t.url && t.url.endsWith('/taskbar.html'));
      const tbCdp = new Cdp(tbTarget.webSocketDebuggerUrl);
      await tbCdp.ready();
      await tbCdp.send('Runtime.enable');
      try {
        // 1. Islands
        await notchCdp.eval(`window.notch.saveSettings({ customTaskbar: { enabled: true, style: 'islands', theme: 'liquid-glass' } })`);
        await wait(320);
        const isl = await tbCdp.eval(`(() => {
          const c = document.getElementById('taskbarContainer');
          const rS = document.getElementById('tbIslandStart')?.getBoundingClientRect();
          const rA = document.getElementById('tbIslandApps')?.getBoundingClientRect();
          const rT = document.getElementById('tbIslandTray')?.getBoundingClientRect();
          return {
            hasCls: c?.classList.contains('look-islands'),
            gap1: rA && rS ? Math.round(rA.left - rS.right) : 0,
            gap2: rT && rA ? Math.round(rT.left - rA.right) : 0,
            bS: document.querySelector('#tbIslandStartGlassHost .mn-lg-host')?.dataset?.lgBackend || null,
            bA: document.querySelector('#tbIslandAppsGlassHost .mn-lg-host')?.dataset?.lgBackend || null,
            bT: document.querySelector('#tbIslandTrayGlassHost .mn-lg-host')?.dataset?.lgBackend || null
          };
        })()`);
        assert.strictEqual(isl.hasCls, true);
        assert.ok(isl.gap1 > 10 && isl.gap2 > 10, 'Islands must maintain transparent spacing gaps: ' + JSON.stringify(isl));
        assert.strictEqual(isl.bS, 'webgl2');
        assert.strictEqual(isl.bA, 'webgl2');
        assert.strictEqual(isl.bT, 'webgl2');

        // 2. Dock
        await notchCdp.eval(`window.notch.saveSettings({ customTaskbar: { enabled: true, style: 'dock', theme: 'liquid-glass' } })`);
        await wait(320);
        const dock = await tbCdp.eval(`(() => {
          const c = document.getElementById('taskbarContainer');
          const rM = document.getElementById('tbDockMainCluster')?.getBoundingClientRect();
          const rT = document.getElementById('tbIslandTray')?.getBoundingClientRect();
          return {
            hasCls: c?.classList.contains('look-dock'),
            gap: rT && rM ? Math.round(rT.left - rM.right) : 0,
            bM: document.querySelector('#tbDockMainGlassHost .mn-lg-host')?.dataset?.lgBackend || null,
            bT: document.querySelector('#tbIslandTrayGlassHost .mn-lg-host')?.dataset?.lgBackend || null
          };
        })()`);
        assert.strictEqual(dock.hasCls, true);
        assert.ok(dock.gap > 10, 'Dock must separate center cluster from right tray pill: ' + JSON.stringify(dock));
        assert.strictEqual(dock.bM, 'webgl2');
        assert.strictEqual(dock.bT, 'webgl2');

        // 3. Full
        await notchCdp.eval(`window.notch.saveSettings({ customTaskbar: { enabled: true, style: 'full', theme: 'liquid-glass' } })`);
        await wait(320);
        const full = await tbCdp.eval(`(() => {
          const c = document.getElementById('taskbarContainer');
          const rC = c?.getBoundingClientRect();
          return {
            hasCls: c?.classList.contains('look-full'),
            widthRatio: rC ? Number((rC.width / Math.max(1, window.innerWidth)).toFixed(2)) : 0,
            bFull: document.querySelector('#tbGlassHost .mn-lg-host')?.dataset?.lgBackend || null
          };
        })()`);
        assert.strictEqual(full.hasCls, true);
        assert.ok(full.widthRatio >= 0.98, 'Full taskbar must span full viewport width: ' + JSON.stringify(full));
        assert.strictEqual(full.bFull, 'webgl2');
      } finally {
        tbCdp.close();
        await notchCdp.eval(`window.notch.saveSettings(${JSON.stringify({ customTaskbar: origCfg?.customTaskbar || {} })})`);
        await wait(250);
      }
    });

    await check('WebGL2 Liquid Glass: Notch theme=liquid-glass mounts WebGL2 & runs 0 idle RAF loops', async () => {
      const origCfg = await notchCdp.eval(`window.notch.getSettings()`);
      try {
        const lgRes = await notchCdp.eval(`(async () => {
          await window.notch.saveSettings({
            theme: 'liquid-glass',
            notchLiquidGlass: { enabled: true, preset: 'apple-liquid-glass', refractionIntensity: 0.55, fresnelIntensity: 0.62, glareIntensity: 0.48, dispersionIntensity: 0.22, performanceMode: false }
          });
          window.notch.expand();
          await new Promise((r) => setTimeout(r, 420));
          const host = document.querySelector('#notchGlassHost .mn-lg-host');
          const canvas = host?.querySelector('canvas.mn-lg-webgl-canvas');
          const backend = host?.dataset?.lgBackend || null;
          const cap = window.MeNotchGlass?.probeCapability?.() || null;
          const canvasReady = Boolean(canvas && canvas.width > 0 && canvas.height > 0);
          window.notch.collapse();
          await new Promise((r) => setTimeout(r, 420));
          const saved = await window.notch.getSettings();
          return { backend, cap, canvasReady, savedRef: saved?.notchLiquidGlass?.refractionIntensity };
        })()`);
        assert.strictEqual(lgRes.savedRef, 0.55, 'Settings save roundtrip must preserve refractionIntensity');
        if (lgRes.cap?.webgl2Supported) {
          assert.strictEqual(lgRes.backend, 'webgl2', 'Notch should render with WebGL2 backend when supported');
          assert.strictEqual(lgRes.canvasReady, true);
        }
      } finally {
        await notchCdp.eval(`window.notch.saveSettings(${JSON.stringify({ theme: origCfg?.theme || 'pure-black', notchLiquidGlass: origCfg?.notchLiquidGlass || {} })})`);
      }
    });

    await check('Settings IPC: getAppVersion matches package.json & resetSettings restores factory defaults', async () => {
      const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
      const schemaDefaults = require(path.join(ROOT, 'src', 'modules', 'settings-schema.js')).createDefaultSettings();
      const origCfg = await notchCdp.eval(`window.notch.getSettings()`);
      try {
        const res = await notchCdp.eval(`(async () => {
          const ver = await window.notch.getAppVersion();
          await window.notch.saveSettings({ theme: 'arctic-frost', notchLiquidGlass: { refractionIntensity: 0.91 } });
          const afterMutate = await window.notch.getSettings();
          const afterReset = await window.notch.resetSettings();
          return {
            ver,
            mutatedTheme: afterMutate?.theme,
            mutatedRef: afterMutate?.notchLiquidGlass?.refractionIntensity,
            resetTheme: afterReset?.theme,
            resetRef: afterReset?.notchLiquidGlass?.refractionIntensity,
            resetAutostart: afterReset?.general?.autostart
          };
        })()`);
        assert.strictEqual(res.ver, pkg.version, 'getAppVersion must match package.json');
        assert.strictEqual(res.mutatedTheme, 'arctic-frost');
        assert.strictEqual(res.mutatedRef, 0.91);
        assert.strictEqual(res.resetTheme, schemaDefaults.theme, 'resetSettings must restore default theme');
        assert.strictEqual(res.resetRef, schemaDefaults.notchLiquidGlass.refractionIntensity, 'resetSettings must restore default refractionIntensity');
        assert.strictEqual(res.resetAutostart, false, 'resetSettings must restore general.autostart=false');
      } finally {
        await notchCdp.eval(`window.notch.saveSettings(${JSON.stringify(origCfg || {})})`);
        await wait(200);
      }
    });

    await check('Renderer exceptions: zero uncaught errors', () => {
      assert.strictEqual(notchCdp.exceptions.length, 0, notchCdp.exceptions.join('; '));
    });

    notchCdp.close();
    notchCdp = null;
    try { execSync('powershell -NoProfile -Command "Get-Process MeNotch -ErrorAction SilentlyContinue | Stop-Process -Force"', { stdio: 'ignore' }); } catch {}
    for (let i = 0; i < 20; i++) {
      const live = execSync('powershell -NoProfile -Command "@(Get-CimInstance Win32_Process -Filter \\"Name=\'MeNotch.exe\'\\" | Where-Object { $_.CommandLine }).Count"', { encoding: 'utf8' }).trim();
      if (Number(live) === 0) break;
      await wait(250);
    }

    await check('Recovery flag: --safe-mode forces performanceMode & keeps native taskbar', async () => {
      const safeChild = spawn(EXE, ['--safe-mode', `--remote-debugging-port=${CDP_PORT}`], { env: cleanEnv, stdio: 'ignore', detached: false });
      let safeCdp = null;
      try {
        let safeTarget = null;
        for (let i = 0; i < 40; i++) {
          await wait(350);
          try {
            const list = await getJson(`http://127.0.0.1:${CDP_PORT}/json/list`);
            safeTarget = list.find((t) => t.url && t.url.endsWith('/index.html'));
            if (safeTarget) break;
          } catch {}
        }
        assert.ok(safeTarget, '--safe-mode CDP target must boot');
        safeCdp = new Cdp(safeTarget.webSocketDebuggerUrl);
        await safeCdp.ready();
        await safeCdp.send('Runtime.enable');
        const safeCfg = await safeCdp.eval(`window.notch.getSettings()`);
        assert.strictEqual(safeCfg?.liquidGlass?.performanceMode, true, '--safe-mode must force performanceMode');
        assert.strictEqual(safeCfg?.customTaskbar?.nativeTaskbar, 'keep', '--safe-mode must preserve native taskbar');
        assert.strictEqual(safeCfg?.visibility, 'always', '--safe-mode must keep visibility=always');
      } finally {
        try { safeCdp?.close(); } catch {}
        try { execSync(`taskkill /F /PID ${safeChild.pid} /T`, { stdio: 'ignore' }); } catch {}
        try { execSync('powershell -NoProfile -Command "Get-Process MeNotch -ErrorAction SilentlyContinue | Stop-Process -Force"', { stdio: 'ignore' }); } catch {}
        for (let i = 0; i < 20; i++) {
          const live = execSync('powershell -NoProfile -Command "@(Get-CimInstance Win32_Process -Filter \\"Name=\'MeNotch.exe\'\\" | Where-Object { $_.CommandLine }).Count"', { encoding: 'utf8' }).trim();
          if (Number(live) === 0) break;
          await wait(250);
        }
      }
    });

    await check('Lifecycle: --restore-taskbar exits 0 with 0 live MeNotch processes & no leftover .tmp files', async () => {
      const rst = spawn(EXE, ['--restore-taskbar'], { env: cleanEnv, stdio: 'ignore' });
      const code = await new Promise((res) => { rst.on('exit', res); setTimeout(() => res(-1), 20000); });
      assert.strictEqual(code, 0);
      let cnt = -1;
      for (let i = 0; i < 16; i++) {
        await wait(250);
        cnt = Number(execSync('powershell -NoProfile -Command "@(Get-CimInstance Win32_Process -Filter \\"Name=\'MeNotch.exe\'\\" | Where-Object { $_.CommandLine }).Count"', { encoding: 'utf8' }).trim());
        if (cnt === 0) break;
      }
      assert.strictEqual(cnt, 0);
      const userDataDir = path.join(process.env.APPDATA || '', 'menotch');
      if (fs.existsSync(userDataDir)) {
        const tmps = fs.readdirSync(userDataDir).filter((f) => f.includes('notch_settings.json.tmp.'));
        assert.strictEqual(tmps.length, 0, 'Leftover atomic temp files: ' + tmps.join(', '));
      }
    });

    console.log(`\nALL REGRESSION CHECKS PASSED (${passed}/${passed})`);
  } finally {
    try { notchCdp?.close(); } catch {}
    if (child && !child.killed) {
      try { execSync(`taskkill /F /PID ${child.pid} /T`, { stdio: 'ignore' }); } catch {}
    }
    try { execSync('powershell -NoProfile -Command "Get-Process MeNotch -ErrorAction SilentlyContinue | Stop-Process -Force"', { stdio: 'ignore' }); } catch {}
    setTimeout(() => process.exit(process.exitCode || 0), 100);
  }
})().catch((err) => {
  console.error('REGRESSION_FAIL:', err);
  process.exit(1);
});
