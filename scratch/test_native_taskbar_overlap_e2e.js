const { spawn, execFileSync, execSync } = require('child_process');
const path = require('path');
const http = require('http');

const EXE_PATH = 'U:\\notch\\dist\\win-unpacked\\MeNotch.exe';
const CDP_PORT = 9255;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
  async eval(expr, timeoutMs = 8000) {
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

function runWin32Ps(psCode) {
  const b64 = Buffer.from(psCode, 'utf16le').toString('base64');
  return execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', b64], {
    encoding: 'utf8',
    timeout: 10000
  });
}

function getWin32State(spawnMaxWindowTest = false) {
  const raw = runWin32Ps(`
Add-Type @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Threading;

public static class E2EWin32 {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] public struct APPBARDATA {
    public uint cbSize; public IntPtr hWnd; public uint uCallbackMessage;
    public uint uEdge; public RECT rc; public IntPtr lParam;
  }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)] public struct MONITORINFOEX {
    public int cbSize; public RECT rcMonitor; public RECT rcWork; public uint dwFlags;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string szDevice;
  }
  public delegate bool EnumProc(IntPtr m, IntPtr h, ref RECT r, IntPtr d);
  [DllImport("user32.dll")] public static extern IntPtr OpenDesktop(string d, uint f, bool i, uint a);
  [DllImport("user32.dll")] public static extern bool SetThreadDesktop(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
  [DllImport("user32.dll")] public static extern IntPtr FindWindow(string c, string w);
  [DllImport("user32.dll")] public static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string w);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("shell32.dll")] public static extern UIntPtr SHAppBarMessage(uint msg, ref APPBARDATA d);
  [DllImport("user32.dll")] public static extern bool EnumDisplayMonitors(IntPtr h, IntPtr c, EnumProc p, IntPtr d);
  [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern bool GetMonitorInfo(IntPtr m, ref MONITORINFOEX mi);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr CreateWindowExW(uint exStyle, string cls, string name, uint style, int x, int y, int w, int h, IntPtr p, IntPtr m, IntPtr i, IntPtr l);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool DestroyWindow(IntPtr h);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr GetModuleHandle(string m);

  public static string Snapshot(bool testMax) {
    string json = "{}";
    var t = new Thread(() => {
      try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {}
      IntPtr hDef = OpenDesktop("Default", 0, false, 0x01FF);
      if (hDef != IntPtr.Zero) SetThreadDesktop(hDef);

      IntPtr hp = FindWindow("Shell_TrayWnd", null);
      bool primVis = (hp != IntPtr.Zero) && IsWindowVisible(hp);
      var secVis = new List<bool>();
      IntPtr hs = IntPtr.Zero;
      while ((hs = FindWindowEx(IntPtr.Zero, hs, "Shell_SecondaryTrayWnd", null)) != IntPtr.Zero) {
        secVis.Add(IsWindowVisible(hs));
      }
      APPBARDATA abd = new APPBARDATA();
      abd.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
      abd.hWnd = hp;
      int abState = (int)(uint)SHAppBarMessage(4, ref abd);

      var mons = new List<string>();
      EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (IntPtr m, IntPtr hdc, ref RECT r, IntPtr d) => {
        MONITORINFOEX mi = new MONITORINFOEX(); mi.cbSize = Marshal.SizeOf(typeof(MONITORINFOEX));
        if (GetMonitorInfo(m, ref mi)) {
          mons.Add("{\\"dev\\":\\"" + mi.szDevice.Replace("\\\\", "\\\\\\\\") + "\\",\\"primary\\":" + (mi.dwFlags==1 ? "true" : "false")
            + ",\\"mon\\":[" + mi.rcMonitor.L + "," + mi.rcMonitor.T + "," + mi.rcMonitor.R + "," + mi.rcMonitor.B + "]"
            + ",\\"work\\":[" + mi.rcWork.L + "," + mi.rcWork.T + "," + mi.rcWork.R + "," + mi.rcWork.B + "]}");
        }
        return true;
      }, IntPtr.Zero);

      string maxRectStr = "null";
      if (testMax) {
        // WS_EX_APPWINDOW | WS_EX_NOACTIVATE (0x08040000) mirrors real desktop applications when maximized
        IntPtr w = CreateWindowExW(0x08040000u, "Static", "MeNotchMaxProbe", 0x00CF0000u, 80, 80, 500, 350, IntPtr.Zero, IntPtr.Zero, GetModuleHandle(null), IntPtr.Zero);
        if (w != IntPtr.Zero) {
          ShowWindow(w, 3); // SW_MAXIMIZE without activation
          Thread.Sleep(70);
          RECT mr; GetWindowRect(w, out mr);
          maxRectStr = "[" + mr.L + "," + mr.T + "," + mr.R + "," + mr.B + "]";
          DestroyWindow(w);
        }
      }

      json = "{\\"primVis\\":" + (primVis ? "true" : "false")
        + ",\\"secVis\\":[" + string.Join(",", secVis.ConvertAll(b => b ? "true" : "false")) + "]"
        + ",\\"abState\\":" + abState
        + ",\\"maxRect\\":" + maxRectStr
        + ",\\"mons\\":[" + string.Join(",", mons) + "]}";
    });
    t.Start();
    t.Join(4000);
    return json;
  }
}
'@
[Console]::Out.WriteLine([E2EWin32]::Snapshot(${spawnMaxWindowTest ? '$true' : '$false'}))
`);
  const line = raw.trim().split(/\r?\n/).pop();
  return JSON.parse(line);
}

function forceShowNativeTaskbarWin32() {
  runWin32Ps(`
Add-Type @'
using System;
using System.Runtime.InteropServices;
using System.Threading;
public static class ForceShow {
  [DllImport("user32.dll")] public static extern IntPtr OpenDesktop(string d, uint f, bool i, uint a);
  [DllImport("user32.dll")] public static extern bool SetThreadDesktop(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr FindWindow(string c, string w);
  [DllImport("user32.dll")] public static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string w);
  [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr h, int c);
  public static void Poke() {
    var t = new Thread(() => {
      IntPtr hDef = OpenDesktop("Default", 0, false, 0x01FF);
      if (hDef != IntPtr.Zero) SetThreadDesktop(hDef);
      IntPtr hp = FindWindow("Shell_TrayWnd", null);
      if (hp != IntPtr.Zero) ShowWindowAsync(hp, 5);
      IntPtr hs = IntPtr.Zero;
      while ((hs = FindWindowEx(IntPtr.Zero, hs, "Shell_SecondaryTrayWnd", null)) != IntPtr.Zero) {
        ShowWindowAsync(hs, 5);
      }
    });
    t.Start();
    t.Join(1500);
  }
}
'@
[ForceShow]::Poke()
`);
}

function killMeNotchTree() {
  try { execFileSync('cmd', ['/c', 'taskkill /F /IM MeNotch.exe /T >nul 2>&1'], { stdio: 'ignore' }); } catch (_) {}
  try {
    execSync('powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like \'*media-session.ps1*\' -or $_.CommandLine -like \'*notification-watch.ps1*\' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"', { stdio: 'ignore' });
  } catch (_) {}
}

async function waitForNoMeNotch(timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const cnt = Number(execSync('powershell -NoProfile -Command "@(Get-Process MeNotch -ErrorAction SilentlyContinue | Where-Object { -not $_.HasExited }).Count"', { encoding: 'utf8' }).trim());
      if (cnt === 0) return true;
    } catch (_) { return true; }
    await sleep(200);
  }
  return false;
}

function isPidExited(pid) {
  try {
    const out = execFileSync('powershell', ['-NoProfile', '-Command', `try { (Get-Process -Id ${pid} -ErrorAction Stop).HasExited } catch { 'GONE' }`], { encoding: 'utf8' }).trim();
    return out === 'True' || out === 'GONE';
  } catch { return true; }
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

(async () => {
  const cleanEnv = { ...process.env };
  delete cleanEnv.ELECTRON_RUN_AS_NODE;
  delete cleanEnv.ELECTRON_NO_ASAR;

  killMeNotchTree();
  await waitForNoMeNotch();
  // Ensure clean native baseline (1032/1338/1020) before capturing baseline
  execFileSync('node', [path.join(__dirname, 'probe_restore_now.js')], { stdio: 'ignore' });
  try { execFileSync(EXE_PATH, ['--restore-taskbar'], { env: cleanEnv, stdio: 'ignore' }); } catch (_) {}
  await sleep(600);

  const baseline = getWin32State(false);
  console.log('BASELINE:', JSON.stringify(baseline));

  const results = [];
  const assert = (name, cond, detail = '') => {
    results.push({ name, pass: !!cond, detail: String(detail || '') });
    console.log(`[${cond ? 'PASS' : 'FAIL'}] ${name}${detail ? ' :: ' + detail : ''}`);
  };

  let child, notch, taskbar;
  try {
    // 1. Startup with factory defaults -> Exclusive Single Taskbar (native hidden on ALL monitors, work-area reserved)
    child = spawn(EXE_PATH, [`--remote-debugging-port=${CDP_PORT}`], { env: cleanEnv, stdio: 'ignore' });
    const t = await waitForTargets();
    await sleep(600);
    notch = new CDPClient(t.notch.webSocketDebuggerUrl);
    taskbar = new CDPClient(t.taskbar.webSocketDebuggerUrl);
    await Promise.all([notch.connect(), taskbar.connect()]);
    await notch.send('Runtime.enable');
    await taskbar.send('Runtime.enable');
    await notch.eval(`await window.notch.resetSettings();`);
    const origPrimBottom = baseline.mons.find(m => m.primary).mon[3];
    // Wait up to 8s for media-session.ps1 C# helper boot + initial suppression & 64px Dock work-area reservation
    for (let i = 0; i < 26; i++) {
      await sleep(300);
      const probe = getWin32State(false);
      if (!probe.primVis && probe.secVis.every(v => v === false) && probe.mons.find(m => m.primary)?.work[3] === (origPrimBottom - 64)) break;
    }

    const s1 = getWin32State(true);
    const prim1 = s1.mons.find(m => m.primary);
    const secAllOk1 = s1.mons.filter(m => !m.primary).every(m => (m.mon[3] - m.work[3]) >= 54);
    const tbVis1 = await taskbar.eval(`return Boolean(document.querySelector('.taskbar-wrapper')?.classList.contains('is-revealed'));`);
    assert('1. Startup hides ALL native taskbars, preserves ABM_GETSTATE & reserves multi-monitor work area (Dock)',
      !s1.primVis &&
      s1.secVis.every(v => v === false) &&
      s1.abState === baseline.abState &&
      prim1 && prim1.work[3] === (prim1.mon[3] - 64) &&
      secAllOk1 &&
      Array.isArray(s1.maxRect) && s1.maxRect[3] <= (prim1.work[3] + 12) &&
      tbVis1 === true,
      JSON.stringify({ primVis: s1.primVis, secVis: s1.secVis, abState: s1.abState, primWork: prim1?.work, maxRect: s1.maxRect, secMons: s1.mons.filter(m => !m.primary).map(m => m.work), tbVis1 }));

    // 1b. Real Fullscreen App behavior: hides custom taskbar on fullscreen, restores inactive on exit without stealing focus
    let tbPrim = taskbar;
    try {
      const sx = await taskbar.eval(`return window.screenX;`, 1500);
      if (sx !== 0) {
        const list = await fetchJson(`http://127.0.0.1:${CDP_PORT}/json/list`);
        for (const cand of list.filter(x => x.url && x.url.endsWith('/taskbar.html') && x.webSocketDebuggerUrl !== taskbar.wsUrl)) {
          const c = new CDPClient(cand.webSocketDebuggerUrl);
          try {
            await c.connect();
            await c.send('Runtime.enable');
            const csx = await c.eval(`return window.screenX;`, 1500);
            if (csx === 0) { tbPrim = c; break; }
            c.close();
          } catch (_) { try { c.close(); } catch (_) {} }
        }
      }
    } catch (_) {}
    const beforeFsVis = tbPrim ? await tbPrim.eval(`return Boolean(document.querySelector('.taskbar-wrapper')?.classList.contains('is-revealed'));`, 2000) : false;
    const fsPs = `
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class FsDesk {
  [DllImport("user32.dll")] public static extern IntPtr OpenDesktop(string d, uint f, bool i, uint a);
  [DllImport("user32.dll")] public static extern bool SetThreadDesktop(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr h);
}
'@
$hDef = [FsDesk]::OpenDesktop("Default", 0, $false, 0x01FF)
if ($hDef -ne [IntPtr]::Zero) { [FsDesk]::SetThreadDesktop($hDef) | Out-Null }
$f = New-Object System.Windows.Forms.Form
$f.Text = 'MeNotchFullscreenTest'
$f.FormBorderStyle = 'None'
$f.StartPosition = 'Manual'
$f.Bounds = [System.Drawing.Rectangle]::new(0, 0, 1920, 1080)
$f.TopMost = $true
$t = New-Object System.Windows.Forms.Timer
$t.Interval = 5000
$t.Add_Tick({ $t.Stop(); $f.Close() })
$f.Add_Shown({ [FsDesk]::SetForegroundWindow($f.Handle) | Out-Null; [FsDesk]::BringWindowToTop($f.Handle) | Out-Null; $f.Activate(); $t.Start() })
[System.Windows.Forms.Application]::Run($f)
`;
    const fsB64 = Buffer.from(fsPs, 'utf16le').toString('base64');
    const fsChild = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', fsB64], { stdio: 'ignore' });
    let hiddenDuringFs = false;
    for (let i = 0; i < 32; i++) {
      await sleep(250);
      if (tbPrim) {
        const rev = await tbPrim.eval(`return Boolean(document.querySelector('.taskbar-wrapper')?.classList.contains('is-revealed'));`, 1500).catch(() => null);
        if (rev === false) { hiddenDuringFs = true; break; }
      }
    }
    await new Promise(r => { fsChild.once('exit', r); setTimeout(r, 8000); });
    let restoredAfterFs = false;
    for (let i = 0; i < 18; i++) {
      await sleep(250);
      if (tbPrim) {
        const rev = await tbPrim.eval(`return Boolean(document.querySelector('.taskbar-wrapper')?.classList.contains('is-revealed'));`, 1500).catch(() => false);
        if (rev === true) { restoredAfterFs = true; break; }
      }
    }
    if (tbPrim && tbPrim !== taskbar) { try { tbPrim.close(); } catch (_) {} }
    const sAfterFs = getWin32State(false);
    assert('1b. Fullscreen app hides custom taskbar & restores inactive on exit while native remains hidden',
      beforeFsVis && hiddenDuringFs && restoredAfterFs && !sAfterFs.primVis,
      JSON.stringify({ beforeFsVis, hiddenDuringFs, restoredAfterFs, nativePrimVis: sAfterFs.primVis }));

    // 2. Style switching: Islands -> Full -> Top Full -> Dock
    await notch.eval(`await window.notch.saveSettings({ customTaskbar: { enabled: true, style: 'islands', position: 'bottom', autoHide: false, workAreaMode: 'reserved', nativeTaskbar: 'hide' } })`);
    await sleep(500);
    const sIsl = getWin32State(false);
    const islLook = await taskbar.eval(`return Boolean(document.getElementById('taskbarContainer')?.classList.contains('look-islands'));`);
    assert('2a. Switching to Islands keeps native taskbars hidden & renders Islands cleanly',
      islLook && !sIsl.primVis && sIsl.secVis.every(v => v === false) && sIsl.mons.find(m => m.primary)?.work[3] === (baseline.mons.find(m => m.primary).mon[3] - 64),
      JSON.stringify({ islLook, primVis: sIsl.primVis, secVis: sIsl.secVis, primWork: sIsl.mons.find(m => m.primary)?.work }));

    await notch.eval(`await window.notch.saveSettings({ customTaskbar: { style: 'full' } })`);
    await sleep(500);
    const sFull = getWin32State(true);
    const primFull = sFull.mons.find(m => m.primary);
    const fullLook = await taskbar.eval(`return Boolean(document.getElementById('taskbarContainer')?.classList.contains('look-full'));`);
    assert('2b. Switching to Full updates reserved work area to 48px & snaps maximized window',
      fullLook && !sFull.primVis && sFull.secVis.every(v => v === false) &&
      primFull && primFull.work[3] === (primFull.mon[3] - 48) &&
      sFull.maxRect && sFull.maxRect[3] <= (primFull.work[3] + 12),
      JSON.stringify({ fullLook, primWork: primFull?.work, maxRect: sFull.maxRect }));

    await notch.eval(`await window.notch.saveSettings({ customTaskbar: { style: 'full', position: 'top' } })`);
    await sleep(450);
    const sTop = getWin32State(false);
    const primTop = sTop.mons.find(m => m.primary);
    const topMargin = await taskbar.eval(`return getComputedStyle(document.getElementById('taskbarContainer')).marginTop;`);
    assert('2c. Top Full bar flushes margin-top=0 & reserves top 48px work area cleanly',
      primTop && primTop.work[1] === (primTop.mon[1] + 48) && primTop.work[3] === primTop.mon[3] && parseFloat(topMargin) === 0,
      JSON.stringify({ primWork: primTop?.work, topMargin }));

    // Restore bottom dock
    await notch.eval(`await window.notch.saveSettings({ customTaskbar: { style: 'dock', position: 'bottom' } })`);
    await sleep(450);

    // 3. AllDisplays = false keeps secondary Windows taskbars visible while primary stays hidden
    if (s1.secVis.length > 0) {
      await notch.eval(`await window.notch.saveSettings({ customTaskbar: { allDisplays: false } })`);
      await sleep(500);
      const sOne = getWin32State(false);
      assert('3. allDisplays=false hides primary native taskbar while restoring secondary native taskbars',
        !sOne.primVis && sOne.secVis.every(v => v === true),
        JSON.stringify({ primVis: sOne.primVis, secVis: sOne.secVis }));
      await notch.eval(`await window.notch.saveSettings({ customTaskbar: { allDisplays: true } })`);
      await sleep(500);
    }

    // 4. Anti-reappear defense (Win+D / Explorer poke ShowWindow SW_SHOW) via SetWinEventHook (event-driven, no aggressive poll)
    forceShowNativeTaskbarWin32();
    let sDef = getWin32State(false);
    for (let i = 0; i < 8; i++) {
      if (!sDef.primVis && sDef.secVis.every(v => v === false) && sDef.mons.find(m => m.primary)?.work[3] === (origPrimBottom - 64)) break;
      await sleep(220);
      sDef = getWin32State(false);
    }
    assert('4. SetWinEventHook immediately suppresses unexpected native taskbar ShowWindow events & keeps work area',
      !sDef.primVis && sDef.secVis.every(v => v === false) &&
      sDef.mons.find(m => m.primary)?.work[3] === (origPrimBottom - 64),
      JSON.stringify({ primVis: sDef.primVis, secVis: sDef.secVis, primWork: sDef.mons.find(m => m.primary)?.work }));

    // 5. Custom Taskbar Disable & Re-enable toggles native taskbars & work areas cleanly
    await notch.eval(`await window.notch.saveSettings({ customTaskbar: { enabled: false } })`);
    await sleep(600);
    const sDis = getWin32State(false);
    const origPrim = baseline.mons.find(m => m.primary);
    const curPrimDis = sDis.mons.find(m => m.primary);
    assert('5. Disabling custom taskbar restores ALL native taskbars & work areas cleanly',
      sDis.primVis && sDis.secVis.every(v => v === true) &&
      curPrimDis && curPrimDis.work[3] === origPrim.work[3],
      JSON.stringify({ primVis: sDis.primVis, secVis: sDis.secVis, work: curPrimDis?.work, expected: origPrim?.work }));

    await notch.eval(`await window.notch.saveSettings({ customTaskbar: { enabled: true, nativeTaskbar: 'hide', style: 'dock', workAreaMode: 'reserved', autoHide: false } })`);
    await sleep(750);
    const sRe = getWin32State(false);
    assert('6. Re-enabling custom taskbar hides ALL native taskbars again without overlap',
      !sRe.primVis && sRe.secVis.every(v => v === false),
      JSON.stringify({ primVis: sRe.primVis, secVis: sRe.secVis }));

    // 7. Clean quit via window.notch.quit() restores native taskbars & original work areas
    await notch.eval(`window.notch.quit()`);
    notch.close(); taskbar.close();
    let exitedClean = false;
    const quitStart = Date.now();
    while (Date.now() - quitStart < 8000) {
      if (child.exitCode !== null || isPidExited(child.pid)) { exitedClean = true; break; }
      await sleep(250);
    }
    await waitForNoMeNotch(5000);
    await sleep(400);
    const sAfterQuit = getWin32State(false);
    assert('7. Closing MeNotch restores native taskbars & original work areas cleanly',
      exitedClean &&
      sAfterQuit.primVis && sAfterQuit.secVis.every(v => v === true) &&
      sAfterQuit.abState === baseline.abState &&
      sAfterQuit.mons.find(m => m.primary)?.work[3] === origPrim.work[3],
      JSON.stringify({ exitedClean, primVis: sAfterQuit.primVis, secVis: sAfterQuit.secVis, work: sAfterQuit.mons.find(m => m.primary)?.work }));

    // 8. Hard crash simulation (kill Electron PID ONLY so StartSentinel restores automatically!)
    killMeNotchTree();
    await waitForNoMeNotch();
    await sleep(400);
    const child2 = spawn(EXE_PATH, [`--remote-debugging-port=${CDP_PORT + 1}`], { env: cleanEnv, stdio: 'ignore' });
    const t2 = await waitForTargets(CDP_PORT + 1);
    const n2 = new CDPClient(t2.notch.webSocketDebuggerUrl);
    await n2.connect();
    for (let i = 0; i < 26; i++) {
      await sleep(300);
      const p = getWin32State(false);
      if (!p.primVis && p.mons.find(m => m.primary)?.work[3] === (origPrimBottom - 64)) break;
    }
    const sBeforeCrash = getWin32State(false);
    n2.close();
    // Force kill Electron main PID ONLY (crash simulation — sentinel PS process stays to detect ParentPid exit)
    process.kill(child2.pid, 'SIGKILL');
    await waitForNoMeNotch(4000);
    await sleep(1600);
    const sAfterCrash = getWin32State(false);
    assert('8. Crash Sentinel automatically restores native taskbars & work areas when Electron crashes',
      !sBeforeCrash.primVis &&
      sAfterCrash.primVis && sAfterCrash.secVis.every(v => v === true) &&
      sAfterCrash.mons.find(m => m.primary)?.work[3] === origPrim.work[3],
      JSON.stringify({ beforePrim: sBeforeCrash.primVis, beforeWork: sBeforeCrash.mons.find(m => m.primary)?.work, afterPrim: sAfterCrash.primVis, afterSec: sAfterCrash.secVis, afterWork: sAfterCrash.mons.find(m => m.primary)?.work }));

    // 9. Total process-tree kill (/T) + --restore-taskbar emergency CLI recovery
    killMeNotchTree();
    await waitForNoMeNotch();
    await sleep(1200);
    const child3 = spawn(EXE_PATH, [`--remote-debugging-port=${CDP_PORT + 2}`], { env: cleanEnv, stdio: 'ignore' });
    await waitForTargets(CDP_PORT + 2);
    for (let i = 0; i < 26; i++) {
      await sleep(300);
      const p = getWin32State(false);
      if (!p.primVis && p.mons.find(m => m.primary)?.work[3] === (origPrimBottom - 64)) break;
    }
    killMeNotchTree(); // abrupt entire tree kill (no sentinel alive!)
    await waitForNoMeNotch();
    execFileSync(EXE_PATH, ['--restore-taskbar'], { env: cleanEnv, stdio: 'ignore' });
    await sleep(500);
    const sCliRestore = getWin32State(false);
    assert('9. --restore-taskbar CLI restores native taskbars & multi-monitor work areas after total tree kill',
      sCliRestore.primVis && sCliRestore.secVis.every(v => v === true) &&
      sCliRestore.abState === baseline.abState &&
      sCliRestore.mons.find(m => m.primary)?.work[3] === origPrim.work[3],
      JSON.stringify({ primVis: sCliRestore.primVis, secVis: sCliRestore.secVis, work: sCliRestore.mons.find(m => m.primary)?.work }));

  } finally {
    try { notch?.close(); } catch (_) {}
    try { taskbar?.close(); } catch (_) {}
    killMeNotchTree();
    try { execFileSync(EXE_PATH, ['--restore-taskbar'], { env: cleanEnv, stdio: 'ignore' }); } catch (_) {}
  }

  const passed = results.filter(r => r.pass).length;
  console.log(`\n=== NATIVE TASKBAR OVERLAP E2E RESULT: ${passed}/${results.length} PASS ===`);
  if (passed !== results.length) process.exitCode = 1;
})();
