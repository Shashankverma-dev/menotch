// The welcome tour (welcome.html): the first time TwoCode starts, a small window asks a few things, like any app does:
// where you live (and so the language), which AIs TwoCode should follow (Claude Code, Codex) and Robo's name.
// The answers go into the island's own preferences (twocode-fun.js); connecting uses the same code as Settings.
// Opened by the island on a brand-new TwoCode, and any time from the tray menu ("Set up TwoCode…").
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('node:path');

let win = null, quitting = false, waiting = false;
app.on('before-quit', () => { quitting = true; });
// just installed (TwoCode-Setup.exe starts TwoCode with --fresh-install): TwoCode first fetches the newest version, which
// can mean a restart; the tour waits for that (at most a minute) so it does not pop up and vanish
const freshInstall = app.isPackaged && process.argv.includes('--fresh-install');
const island = () => BrowserWindow.getAllWindows().find(w => !w.isDestroyed() && /mascot\.html/.test(w.webContents.getURL()));
const fromWelcome = e => win && !win.isDestroyed() && e.sender === win.webContents;
const fromIsland = e => /mascot\.html/.test(e.senderFrame?.url || '');
const settings = () => require('./settings-app-main.cjs'); // connect() and connections(), shared with Settings

function open() {
  if (process.env.REC_OUT || process.env.REC_INVISIBLE) return; // test recordings: never a window on the user's screen
  if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); return; }
  if (freshInstall && !app.twocodeFreshChecked) {
    if (waiting) return; waiting = true;
    const go = () => { clearTimeout(later); app.removeListener('twocode-fresh-checked', go); app.twocodeFreshChecked = true; if (!quitting) open(); };
    const later = setTimeout(go, 60000); app.once('twocode-fresh-checked', go); return;
  }
  win = new BrowserWindow({
    width: 560, height: 700, resizable: false, maximizable: false, fullscreenable: false, show: false,
    title: 'Welcome to TwoCode', backgroundColor: '#0e0f11', icon: path.join(__dirname, 'assets', 'icon.ico'),
    webPreferences: { preload: path.join(__dirname, 'welcome-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, 'welcome.html'));
  // to the front: Windows lets a program that starts in the background open its window BEHIND the others (the installer's
  // "TwoCode is ready" window, the browser), and new customers never saw the tour ("it only shows the commands"). It stays
  // on top until you click it once (at most a minute), then it is a normal window; the taskbar button blinks till then.
  win.once('ready-to-show', () => {
    win.setAlwaysOnTop(true); win.show(); win.moveTop(); win.focus();
    const normal = () => { clearTimeout(limit); if (win && !win.isDestroyed()) { win.setAlwaysOnTop(false); win.flashFrame(false); } };
    const limit = setTimeout(normal, 60000);
    if (win.isFocused()) win.once('blur', () => win.once('focus', normal)); else { win.flashFrame(true); win.once('focus', normal); }
  });
  win.on('closed', () => { win = null; if (!quitting) seen(); }); // TwoCode quitting (an update) is not you closing it
}
// closed with ✕ before the end: that counts as seen too, so the tour comes once and not on every start
function seen() {
  try {
    island()?.webContents.executeJavaScript(`(() => { const p = window.__twocodePrefs?.(); if (!p || p.welcomed !== false) return;
      p.welcomed = true; try { localStorage.setItem('twocode:prefs', JSON.stringify(p)); } catch {} })()`).catch(() => {});
  } catch {}
}

ipcMain.on('welcome:open', e => { if (fromIsland(e)) open(); });
app.on('twocode-open-welcome', open);

// what the island has now (so the tour starts from your current choices)
ipcMain.handle('welcome:prefs', async e => {
  if (!fromWelcome(e)) return null;
  try {
    return await island()?.webContents.executeJavaScript('(() => { const p = window.__twocodePrefs?.() || {}; return { lang: p.lang, name: p.name, country: p.country || "" }; })()');
  } catch { return null; }
});
ipcMain.handle('welcome:connections', async e => { if (!fromWelcome(e)) return null; try { return await settings().connections(); } catch (err) { return { ok: false, error: String(err?.message || err) }; } });
ipcMain.handle('welcome:connect', async (e, id, on) => { // connect, or disconnect again
  if (!fromWelcome(e) || !['claudecode', 'codex'].includes(id)) return null;
  try { return await settings().connect(id, on !== false); } catch (err) { return { ok: false, error: String(err?.message || err) }; }
});

// the answers: only known values reach the island
ipcMain.handle('welcome:finish', async (e, a) => {
  if (!fromWelcome(e)) return false;
  const clean = { welcomed: true };
  if (['en', 'nl'].includes(a?.lang)) clean.lang = a.lang;
  if (typeof a?.country === 'string' && /^[A-Z]{2}$/.test(a.country)) clean.country = a.country;
  if (typeof a?.name === 'string') clean.name = a.name.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 20) || 'Robo';
  try {
    await island()?.webContents.executeJavaScript(`(() => { const p = window.__twocodePrefs?.(); if (!p) return false;
      Object.assign(p, ${JSON.stringify(clean)}); try { localStorage.setItem('twocode:prefs', JSON.stringify(p)); } catch {} return true; })()`);
  } catch { return false; }
  return true;
});
// the account step (beta 52): the first question is your account. Making one is buying TwoCode (Stripe, then a password in
// Settings → Account); a Founder (had TwoCode during the beta) makes a free one; or sign in. Nothing is asked when TwoCode
// is free for everyone, or this PC already has its account.
const license = () => require('./license-main.cjs');
ipcMain.handle('welcome:account', e => {
  if (!fromWelcome(e)) return null;
  try { const v = license().view(), p = v.pro || {}; return { on: !!p.on, founder: !!p.founder, allowed: !!p.allowed, price: p.price || '€9,99', account: v.account?.email || '' }; }
  catch { return null; }
});
ipcMain.handle('welcome:account-go', (e, what) => {
  if (!fromWelcome(e)) return null;
  const r = what === 'buy' ? license().buy('twocode') : { ok: true };
  if (r?.ok) settings().open('account'); // (after paying you choose your password there; or sign in there)
  return r;
});
// done: the window closes and the island opens on Home
ipcMain.on('welcome:close', e => {
  if (!fromWelcome(e)) return;
  win.close();
  const w = island(); if (w) { w.showInactive(); w.webContents.send('extras:shortcut', 'home'); }
});

module.exports = { open };
