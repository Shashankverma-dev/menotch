// Your own links on Home (a user: "add essentials or browser links as squares next to Claude Code and Spotify"): up to 4
// links (a name and a web address), kept in userData/links.json. Settings → Apps → Your links adds and removes them; the
// island shows them as small squares and opens them in your browser. Only addresses you added can be opened this way.
const { app, ipcMain, BrowserWindow, shell } = require('electron');
const fs = require('node:fs'), path = require('node:path');

const MAX = 4;
const file = () => path.join(app.getPath('userData'), 'links.json');
const ours = e => /(mascot|settings-app)\.html/.test(e.senderFrame?.url || '');
const fromIsland = e => /mascot\.html/.test(e.senderFrame?.url || '');
const valid = l => l && typeof l.name === 'string' && l.name && /^https?:\/\/[^\s/$.?#][^\s]*$/i.test(String(l.url || ''));
const host = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };

function read() {
  try { const v = JSON.parse(fs.readFileSync(file(), 'utf8')); return Array.isArray(v) ? v.filter(valid).slice(0, MAX) : []; } catch { return []; }
}
function clean(list) {
  return (Array.isArray(list) ? list : []).map(l => {
    let url = String(l?.url || '').trim().slice(0, 500);
    if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;   // "youtube.com" is fine too
    const name = String(l?.name || '').trim().slice(0, 24) || host(url).slice(0, 24);
    return { name, url };
  }).filter(valid).slice(0, MAX);
}
function broadcast(list) {
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed() && /mascot\.html/.test(w.webContents.getURL())) w.webContents.send('links:changed', list);
}

ipcMain.handle('links:get', e => (ours(e) ? read() : []));
ipcMain.handle('links:set', (e, list) => {
  if (!ours(e)) return read();
  const v = clean(list);
  try { fs.mkdirSync(path.dirname(file()), { recursive: true }); fs.writeFileSync(file(), JSON.stringify(v, null, 1)); } catch {}
  broadcast(v);
  return v;
});
ipcMain.on('links:open', (e, url) => { if (fromIsland(e) && read().some(l => l.url === url)) shell.openExternal(url); });

module.exports = { read, clean };
