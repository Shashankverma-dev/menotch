// Game mode: while a game (full screen or borderless) or anything else runs full screen (a video, a presentation), the
// island steps aside completely: its window is hidden, so it draws nothing (0 fps) and Windows can hand the screen to the
// game directly (a see-through window on top of a game can make the game itself slower). It comes back by itself when
// you leave. A user saw TwoCode on top of Rainbow Six Siege, and their fps counter picked up the island's own frames.
// Windows says when something runs full screen (SHQueryUserNotificationState, the same check as "do not disturb while
// gaming"); media-session.ps1 asks it every second and media-main.cjs passes it on as 'twocode-fullscreen'. The island
// decides (Settings → Algemeen → Game mode, tuck-ui.js) and asks for the window to be hidden or shown.
// Only a full-screen app on the island's own screen counts: media-session.ps1 also says on which screen (real pixels
// "x,y,w,h"). A user with two screens lost the island whenever a certain app ran full screen on the other one.
const { app, BrowserWindow, ipcMain, screen } = require('electron');

let full = false, raw = { on: false, at: '' };
const island = () => BrowserWindow.getAllWindows().find(w => !w.isDestroyed() && /mascot\.html/.test(w.webContents.getURL()));
function islandScreen(at) {
  const [x, y, w, h] = String(at || '').split(',').map(Number), win = island();
  if (!(w > 0 && h > 0) || !win) return true; // not known (an older helper): as before
  try {
    const mid = screen.screenToDipPoint({ x: x + w / 2, y: y + h / 2 });
    return screen.getDisplayNearestPoint(mid).id === screen.getDisplayMatching(win.getBounds()).id;
  } catch { return true; }
}
function update() {
  const on = raw.on && islandScreen(raw.at);
  if (on === full) return;
  full = on;
  island()?.webContents.send('game-mode:changed', full);
}
app.on('twocode-fullscreen', (on, at) => { raw = { on: Boolean(on), at: String(at || '') }; update(); });
app.on('twocode-display-changed', () => setTimeout(update, 300)); // the island moved to another screen (display-main.cjs)

ipcMain.on('game-mode:hide', (e, hide) => {
  const win = island();
  if (!win || e.sender !== win.webContents) return;
  if (process.env.REC_OUT) { console.log('REC GAME', hide ? 'hide' : 'show'); return; } // recordings: a hidden window draws no frames, the take would wait forever
  if (hide) { if (win.isVisible()) win.hide(); return; }
  if (!win.isVisible()) { win.showInactive(); win.setAlwaysOnTop(true, 'floating'); }
});
ipcMain.handle('game-mode:get', e => (island()?.webContents === e.sender ? full : false));

module.exports = { fullscreen: () => full };
