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
const { app, BrowserWindow, ipcMain, Notification, powerMonitor, net } = require('electron');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const core = require('./auto-update-core.cjs');
const { siteGet } = require('./site-fetch.cjs');

const FEED = 'https://twocode.nl/wp-json/twocode/v1/app-update';
const FEEDS = ['https://api.twocode.nl/v1/app-update', FEED]; // beta 48: the app server on Cloudflare (website/cloud) first
// the same newest version on Cloudflare (download.twocode.nl, tools/publish.cjs puts it there): no hosting firewall in
// between. Beta 40 said "Could not reach twocode.nl" on some PCs (Rayan, no VPN) and never got the next version.
// twocode.nl is still asked first (it also counts the PCs); this is the way round when that fails. The zip is signed, so
// where it comes from does not matter.
const MIRROR = 'https://download.twocode.nl/app/';
const FIRST_CHECK_MS = 45 * 1000;
const CHECK_EVERY_MS = 4 * 60 * 60 * 1000;
const IDLE_INSTALL_S = 30 * 60; // install by itself after 30 minutes without mouse or keyboard

let staged = null;          // { version } once resources\app.next is ready
let available = null;       // { version, page } when a newer release needs a full download (new TwoCode.exe)
let relaunch = false;
let running = null;         // the check that is going on now (a second ask waits for it)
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

// Counting (wp-admin → TwoCode → Gebruikers): the update check also says which TwoCode this is, as a random code made on
// this PC (userData/install-id, so a second download or a reinstall is still the same TwoCode), with the language and
// country picked in the tour and Windows 10 or 11. No name, email or anything else.
// Off with Settings → Algemeen → Anonieme statistieken: then the check only asks for the newest version.
function installId() {
  const file = path.join(app.getPath('userData'), 'install-id');
  try { const id = fs.readFileSync(file, 'utf8').trim(); if (/^[0-9a-f]{32}$/.test(id)) return id; } catch (e) {}
  const id = require('node:crypto').randomBytes(16).toString('hex');
  try { fs.writeFileSync(file, id); } catch (e) {}
  return id;
}
async function counting() {
  const island = BrowserWindow.getAllWindows().find(w => !w.isDestroyed() && /mascot\.html/.test(w.webContents.getURL()));
  let p = null;
  try {
    p = await Promise.race([island?.webContents.executeJavaScript('(() => { const p = window.__twocodePrefs?.(); return p ? { stats: p.stats, lang: p.lang, country: p.country } : null; })()'),
      new Promise(r => setTimeout(r, 2000))]);
  } catch (e) {}
  if (!p || p.stats === false) return ''; // not sure what you chose yet, or you said no: nothing
  const q = new URLSearchParams({ id: installId(), os: Number(String(require('node:os').release()).split('.')[2]) >= 22000 ? '11' : '10' });
  if (/^(en|nl)$/.test(p.lang)) q.set('lang', p.lang);
  if (/^[A-Z]{2}$/.test(p.country || '')) q.set('country', p.country);
  return '&' + q.toString();
}

/** What the island and the settings app show. */
function state() {
  return { current: app.getVersion(), ready: staged ? staged.version : null, full: available ? available.version : null, page: available ? available.page : '' };
}
function broadcast() {
  for (const w of BrowserWindow.getAllWindows()) { try { if (!w.isDestroyed()) w.webContents.send('update:state', state()); } catch (e) {} }
}

// Getting something from twocode.nl: first through Chromium's network, like a browser (it uses Windows' proxy and VPN
// settings and the certificates Windows trusts, so a company proxy or a virus scanner that checks HTTPS does not stop it),
// then once more through Node's own. A user saw "Could not check. Are you online?" almost every time while his browser
// reached twocode.nl fine. as: 'json' or 'buffer'; ms: for the whole answer.
// (a user got "<!DOCTYPE …" every time: his PC was shown the hosting firewall's check page; site-fetch.cjs gets past it)
const get = (url, ms, headers, as) => siteGet(url, { as, ms, log });

/** Asks twocode.nl for a newer version and gets it ready. Resolves to false when that failed (offline, bad file). */
function check() {
  if (!running) running = checkOnce().finally(() => { running = null; });
  return running;
}
async function checkOnce() {
  if (staged) return true;
  const target = installTarget(), key = readKey();
  if (!target || !key) return true;
  try {
    const current = app.getVersion(), ua = { 'User-Agent': 'TwoCode/' + current };
    let info = null;
    const query = '?current=' + encodeURIComponent(current) + await counting();
    for (const feed of FEEDS) { // beta 48: api.twocode.nl (Cloudflare) first, then the website
      try { info = await get(feed + query, 20000, ua, 'json'); if (info && typeof info === 'object' && 'version' in info) break; }
      catch (e) { log(feed.split('/')[2] + ': ' + (e && e.message || e)); info = null; }
    }
    if (!info || typeof info !== 'object' || !('version' in info)) {
      info = await get(MIRROR + 'latest.json?t=' + Date.now(), 20000, ua, 'json');
      log('asked download.twocode.nl instead: ' + (info && info.version));
    }
    if (!info || !core.validVersion(info.version) || core.compareVersions(info.version, current) <= 0) return true;
    const page = /^https:\/\//.test(String(info.download)) ? String(info.download) : 'https://twocode.nl/download/';
    if (info.electron && info.electron !== process.versions.electron) {   // a new TwoCode.exe: only a full download helps
      available = { version: info.version, page }; log(info.version + ' needs a full download (Electron ' + info.electron + ')'); broadcast(); return true;
    }
    // from where the answer said, then from Cloudflare (or the other way round when the answer came from Cloudflare)
    const urls = [String(info.url), MIRROR + 'TwoCode-app-' + info.version + '.zip'].filter((u, i, a) => /^https:\/\//.test(u) && a.indexOf(u) === i);
    if (!urls.length) throw new Error('update url is not https');
    log('downloading ' + info.version);
    let buf = null, failed = null;
    for (const u of urls) {
      try { const b = await get(u, 10 * 60 * 1000, ua, 'buffer'); core.verifyPackage(b, info, key); buf = b; break; }
      catch (e) { failed = e; log('download from ' + u.split('/')[2] + ' failed: ' + (e && e.message || e)); }
    }
    if (!buf) throw failed || new Error('no download');
    fs.rmSync(target.next, { recursive: true, force: true });
    core.extractZip(buf, target.next);
    const pkg = JSON.parse(fs.readFileSync(path.join(target.next, 'package.json'), 'utf8'));
    if (pkg.version !== info.version || !fs.existsSync(path.join(target.next, pkg.main || 'main.js'))) throw new Error('unpacked files are not version ' + info.version);
    staged = { version: info.version };
    available = null;
    log('ready to install ' + info.version);
    broadcast();
    if (FRESH) installNow('first start'); else tell();
    return true;
  } catch (e) {
    log('update check failed: ' + (e && e.message || e));
    if (target) fs.rmSync(target.next, { recursive: true, force: true });
    return false;
  }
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
  app.twocodeUpdating = staged.version; // main.js: the island shows "Installing update…" instead of the goodbye
  log('restarting to install (' + why + ')');
  app.quit();
}

/** Hands over to the swap script once TwoCode has quit. */
function install() {
  const target = installTarget();
  if (!staged || !target || app.twocodeUninstalling) return; // being uninstalled: nothing new goes in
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
// ⋯ → Check for updates: ask twocode.nl right now (instead of waiting a few hours)
ipcMain.handle('update:check', async e => { // (one more try after a moment: a network that just woke up, a short hiccup)
  if (!ours(e)) return null;
  let ok = await check();
  if (!ok) { await new Promise(r => setTimeout(r, 3000)); ok = await check(); }
  return { ...state(), failed: !ok };
});

app.on('will-quit', install);

app.whenReady().then(() => {
  // tests (npm start): TWOCODE_FAKE_UPDATE=1.9.0 pretends that version is ready, so the messages can be seen; nothing is installed
  if (process.env.TWOCODE_FAKE_UPDATE && !app.isPackaged) {
    setTimeout(() => { staged = { version: process.env.TWOCODE_FAKE_UPDATE }; broadcast(); }, 8000);
    return;
  }
  if (!installTarget()) { app.twocodeFreshChecked = true; return; }
  // a half-finished download from last time is not trusted: start over
  try { fs.rmSync(path.join(path.dirname(app.getAppPath()), 'app.next'), { recursive: true, force: true }); } catch (e) {}
  // the first check; on a brand-new install the welcome tour waits for it (welcome-main.cjs), because a newer version
  // means a restart right away
  setTimeout(() => check().finally(() => { if (!app.twocodeUpdating) { app.twocodeFreshChecked = true; app.emit('twocode-fresh-checked'); } }), FRESH ? 2000 : FIRST_CHECK_MS);
  setInterval(check, CHECK_EVERY_MS);
  setInterval(() => {
    if (staged && powerMonitor.getSystemIdleTime() >= IDLE_INSTALL_S) installNow('idle');
  }, 60 * 1000);
});

module.exports = { check, state };
