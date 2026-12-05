// TwoCode keeps itself up to date via twocode.nl (wp-admin → TwoCode → App-updates; GitHub is not used any more).
// A few times a day the app asks https://twocode.nl/wp-json/twocode/v1/app-update for the newest version. A newer one
// (TwoCode-app-<version>.zip, made by tools/make-update.cjs) is downloaded, checked (size, SHA-256 and the Ed25519
// signature made with your private key) and unpacked next to the app as resources\app.next.
// Then TwoCode tells you: a Windows notification, a short message in the island, a dot on ⋯ with "Install update"
// in its menu, and a button in Settings → News. It installs when you click one of those, when TwoCode quits, or when
// the PC has been idle for a while: TwoCode.exe starts once more as a small helper (plain Node, no window), waits
// until TwoCode has closed, swaps the folders and starts TwoCode again.
// Only the app files are updated; a version for a new TwoCode.exe (Electron) asks for a full download instead.
// Nothing is downloaded when TwoCode runs from the repo (npm start), or without update-public-key.txt.
const { app, BrowserWindow, ipcMain, Notification, powerMonitor } = require('electron');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const core = require('./auto-update-core.cjs');

const FEED = 'https://twocode.nl/wp-json/twocode/v1/app-update';
const FIRST_CHECK_MS = 45 * 1000;
const CHECK_EVERY_MS = 4 * 60 * 60 * 1000;
const IDLE_INSTALL_S = 30 * 60; // install by itself after 30 minutes without mouse or keyboard

let staged = null;          // { version } once resources\app.next is ready
let available = null;       // { version, page } when a newer release needs a full download (new TwoCode.exe)
let relaunch = false;
let busy = false;
// just installed (TwoCode-Setup.exe or a first start from the zip): get the newest version right away and install it
// without asking, so an older installer on twocode.nl still gives everyone the newest TwoCode
const FRESH = process.argv.includes('--fresh-install');

const dir = () => path.join(app.getPath('userData'), 'updates');
const log = msg => { try { fs.mkdirSync(dir(), { recursive: true }); fs.appendFileSync(path.join(dir(), 'update.log'), new Date().toISOString() + ' ' + msg + '\n'); } catch (e) {} };

function installTarget() {
  if (!app.isPackaged || process.platform !== 'win32') return null;
  const appDir = app.getAppPath();
  if (path.basename(appDir).toLowerCase() !== 'app' || appDir.toLowerCase().endsWith('.asar')) return null;
  const res = path.dirname(appDir);
  try { const probe = path.join(res, '.twocode-write-test'); fs.writeFileSync(probe, ''); fs.unlinkSync(probe); } catch (e) { log('install folder is not writable: ' + res); return null; }
  return { res, next: path.join(res, 'app.next') };
}

function readKey() {
  try { return core.publicKeyFromBase64(fs.readFileSync(path.join(__dirname, 'update-public-key.txt'), 'utf8')); } catch (e) { return null; }
}

/** What the island and the settings app show. */
function state() {
  return { current: app.getVersion(), ready: staged ? staged.version : null, full: available ? available.version : null, page: available ? available.page : '' };
}
function broadcast() {
  for (const w of BrowserWindow.getAllWindows()) { try { if (!w.isDestroyed()) w.webContents.send('update:state', state()); } catch (e) {} }
}

async function check() {
  if (busy || staged) return;
  const target = installTarget(), key = readKey();
  if (!target || !key) return;
  busy = true;
  try {
    const current = app.getVersion(), ua = { 'User-Agent': 'TwoCode/' + current };
    const res = await fetch(FEED + '?current=' + encodeURIComponent(current), { signal: AbortSignal.timeout(20000), headers: ua });
    if (!res.ok) throw new Error('twocode.nl answered ' + res.status);
    const info = await res.json();
    if (!info || !core.validVersion(info.version) || core.compareVersions(info.version, current) <= 0) return;
    const page = /^https:\/\//.test(String(info.download)) ? String(info.download) : 'https://twocode.nl/download/';
    if (info.electron && info.electron !== process.versions.electron) {   // a new TwoCode.exe: only a full download helps
      available = { version: info.version, page }; log(info.version + ' needs a full download (Electron ' + info.electron + ')'); broadcast(); return;
    }
    if (!/^https:\/\//.test(String(info.url))) throw new Error('update url is not https');
    log('downloading ' + info.version);
    const dl = await fetch(info.url, { signal: AbortSignal.timeout(10 * 60 * 1000), headers: ua });
    if (!dl.ok) throw new Error('download answered ' + dl.status);
    const buf = Buffer.from(await dl.arrayBuffer());
    core.verifyPackage(buf, info, key);
    fs.rmSync(target.next, { recursive: true, force: true });
    core.extractZip(buf, target.next);
    const pkg = JSON.parse(fs.readFileSync(path.join(target.next, 'package.json'), 'utf8'));
    if (pkg.version !== info.version || !fs.existsSync(path.join(target.next, pkg.main || 'main.js'))) throw new Error('unpacked files are not version ' + info.version);
    staged = { version: info.version };
    available = null;
    log('ready to install ' + info.version);
    broadcast();
    if (FRESH) installNow('first start'); else tell();
  } catch (e) {
    log('update check failed: ' + (e && e.message || e));
    if (target) fs.rmSync(target.next, { recursive: true, force: true });
  } finally { busy = false; }
}

function tell() {
  if (!Notification.isSupported()) return;
  const n = new Notification({
    title: 'TwoCode ' + staged.version + ' is ready',
    body: 'Click to restart TwoCode and install it. It only takes a few seconds.',
    silent: true,
  });
  n.on('click', () => installNow('notification'));
  n.show();
}

function installNow(why) {
  if (!staged) return;
  if (!installTarget()) { log('test mode: would restart to install ' + staged.version); staged = null; broadcast(); return; } // npm start: never quit
  relaunch = true;
  log('restarting to install (' + why + ')');
  app.quit();
}

/** Hands over to the swap script once TwoCode has quit. */
function install() {
  const target = installTarget();
  if (!staged || !target) return;
  try {
    fs.mkdirSync(dir(), { recursive: true });
    const script = path.join(dir(), 'install-update.cjs');
    fs.writeFileSync(script, core.swapHelperSource(), 'utf8');
    spawn(process.execPath, [script, String(process.pid), target.res, process.execPath, relaunch ? '1' : '0', path.join(dir(), 'update.log')],
      { detached: true, stdio: 'ignore', windowsHide: true, env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } }).unref();
    log('installing ' + staged.version + (relaunch ? ' and starting again' : ''));
    staged = null;
  } catch (e) { log('could not start the installer: ' + e.message); }
}

// the island and the settings app ask what there is, and "Install update" restarts TwoCode
const ours = e => { try { return String(e.senderFrame?.url || '').startsWith('file:'); } catch (x) { return false; } };
ipcMain.handle('update:state', e => ours(e) ? state() : null);
ipcMain.on('update:install', e => { if (ours(e)) installNow('button'); });

app.on('will-quit', install);

app.whenReady().then(() => {
  // tests (npm start): TWOCODE_FAKE_UPDATE=1.9.0 pretends that version is ready, so the messages can be seen; nothing is installed
  if (process.env.TWOCODE_FAKE_UPDATE && !app.isPackaged) {
    setTimeout(() => { staged = { version: process.env.TWOCODE_FAKE_UPDATE }; broadcast(); }, 8000);
    return;
  }
  if (!installTarget()) return;
  // a half-finished download from last time is not trusted: start over
  try { fs.rmSync(path.join(path.dirname(app.getAppPath()), 'app.next'), { recursive: true, force: true }); } catch (e) {}
  setTimeout(check, FRESH ? 2000 : FIRST_CHECK_MS);
  setInterval(check, CHECK_EVERY_MS);
  setInterval(() => {
    if (staged && powerMonitor.getSystemIdleTime() >= IDLE_INSTALL_S) installNow('idle');
  }, 60 * 1000);
});

module.exports = { check, state };
