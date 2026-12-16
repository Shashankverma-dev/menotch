const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8');
const helper = read('src/modules/media-session.ps1');
const controller = read('src/modules/media-controller.js');
const manager = read('src/modules/taskbar-manager.js');
const taskbarRenderer = read('src/renderer/taskbar.js');
const notchRenderer = read('src/renderer/renderer.js');
const settingsRenderer = read('src/renderer/settings.js');
const notchHtml = read('src/renderer/index.html');
const main = read('src/main.js');
const schema = read('src/modules/settings-schema.js');
const windowController = read('src/modules/taskbar-window-controller.js');
const taskbarHtml = read('src/renderer/taskbar.html');
const taskbarCss = read('src/renderer/taskbar.css');

assert.match(helper, /GetNativeTaskbarVisibilityDetailed\(bool includeSecondary\)/,
  'native helper must report primary and secondary taskbar visibility separately');
assert.match(helper, /\$hOk = \(\$total -gt 0 -and \$primaryTotal -gt 0 -and \$primaryVisible -eq 0\)/,
  'a hidden primary taskbar must be accepted even if a secondary taskbar remains visible');
assert.match(helper, /\$partial = \(\$hOk -and \$secondaryVisible -gt 0\)/,
  'secondary visibility must be represented as a partial result');
assert.match(helper, /ShowWindow\(hWnd, 0\)[\s\S]{0,260}SetWindowPos\(hWnd, IntPtr.Zero, 0, 0, 0, 0, 0x0097\)/,
  'hide operation must make a bounded synchronous and SWP_HIDEWINDOW attempt');

assert.match(controller, /primaryVisible: res\.data\?\.primaryVisible !== undefined/,
  'IPC controller must preserve primary visibility telemetry');
assert.match(controller, /partial: Boolean\(res\.data\?\.partial\)/,
  'IPC controller must preserve partial visibility telemetry');
assert.match(controller, /left: Math\.round\(Number\(b\.left\) \|\| 0\)/,
  'AppBar IPC must preserve physical left coordinates, including negative monitors');
assert.match(controller, /top: Math\.round\(Number\(b\.top\) \|\| 0\)/,
  'AppBar IPC must preserve physical top coordinates');
assert.match(controller, /right: Math\.round\(Number\(b\.right\) \|\| 0\)/,
  'AppBar IPC must preserve physical right coordinates');
assert.match(controller, /bottom: Math\.round\(Number\(b\.bottom\) \|\| 0\)/,
  'AppBar IPC must preserve physical bottom coordinates');
assert.doesNotMatch(controller, /barWidth: b\.barWidth/,
  'obsolete abstract AppBar dimensions must not replace the physical rectangle');

assert.match(manager, /const primaryHidden = result\?\.ok === true && result\?\.primaryVisible === false/,
  'manager must accept a verified hidden primary taskbar');
assert.match(manager, /this\._nativePartialVisibility = !show && Boolean\(result\?\.partial\)/,
  'manager must retain partial-monitor state');
assert.match(manager, /activeDisplays\.filter\(display => display\.id === primary\.id\)/,
  'only the primary display may reserve replacement work area during a partial hide');
assert.match(manager, /if \(!st\?\.ok \|\| st\.primaryVisible == null\) return;\s*if \(st\.primaryVisible === true\)/,
  'secondary visibility must not trigger the global fallback path');

assert.match(taskbarRenderer, /function getEffectiveTaskbarPosition\(cfg = activeSettings\)[\s\S]{0,160}return 'top';/,
  'the taskbar renderer must force the Tahoe preset to the top menu-bar edge');
assert.doesNotMatch(taskbarRenderer, /activeSettings\?\.position === 'top'/,
  'renderer-side flyouts and fallback layout must not bypass the effective macOS dock position');
assert.strictEqual((main.match(/--restore-taskbar recovery read failed/g) || []).length, 1,
  'only the actual recovery-file read path may use the restore-taskbar diagnostic label');

assert.match(schema, /macDockPosition: 'top'/,
  'the Tahoe preset default must be a top menu bar');
assert.match(schema, /resolvedTbStyle === 'macos-tahoe-dock'\s*\? 'hide'/,
  'the Tahoe preset must request hiding the native Windows taskbar');
assert.match(schema, /workAreaMode: resolvedTbStyle === 'macos-tahoe-dock'\s*\? 'reserved'/,
  'the Tahoe preset must persist a reserved work area');
assert.match(windowController, /if \(this\.isMacTahoeDock\(tbCfg\)\) \{\s*return 'top';/,
  'native placement must force the Tahoe preset to the top edge');
assert.match(windowController, /if \(this\.isMacTahoeDock\(tbCfg\)\) \{\s*return MAC_MENU_BAR_METRICS\.topInset \+ MAC_MENU_BAR_METRICS\.height \+ MAC_MENU_BAR_METRICS\.bottomClearance;/,
  'the Tahoe top bar must reserve only its slim menu edge');
assert.doesNotMatch(taskbarHtml, /id="tbBtnNotch"/,
  'the Tahoe tray must not render the former round MeNotch orb');
assert.match(taskbarHtml, /id="tbTahoeMenu"/,
  'the Tahoe top bar must expose its compact menu controls');
assert.match(taskbarHtml, /id="tbTahoeMenuWindow"/,
  'the Tahoe menu bar must separate window management from View controls');
assert.match(taskbarHtml, /id="tbMacMenu" role="menu"/,
  'the Tahoe menu labels must open a dedicated accessible menu surface');
assert.match(taskbarRenderer, /tahoeMenuWindow\.addEventListener\('click'/,
  'the Tahoe Window menu item must have a real action');
assert.match(taskbarRenderer, /const MAC_MENU_DEFINITIONS = Object\.freeze/,
  'Tahoe menu commands must be declared as a bounded set of supported actions');
assert.match(taskbarRenderer, /function showMacMenu\(menuId, anchorEl\)/,
  'Tahoe labels must open a menu rather than immediately triggering unrelated shell actions');
assert.match(taskbarRenderer, /case 'clipboard':[\s\S]{0,100}triggerClipboard/,
  'the Edit menu must use the existing real Windows clipboard action');
assert.match(taskbarRenderer, /case 'task-view':[\s\S]{0,100}triggerTaskView/,
  'the Window menu must use the existing real Windows Task View action');
assert.match(taskbarCss, /body\.role-popup \.tb-mac-menu/,
  'the Tahoe menu must render inside the bounded popup window, not over the entire display');
assert.doesNotMatch(notchHtml, /notchDockAccentDot/,
  'the requested notch accent dot must not be rendered in macOS taskbar mode');
assert.doesNotMatch(notchRenderer, /updateNotchDockIndicator|notchDockIndicatorEnabled/,
  'the removed notch-dot feature must not retain an idle renderer update path');
assert.doesNotMatch(settingsRenderer, /chkNotchDockIndicator|notchDockIndicatorEnabled/,
  'settings must not expose an option for a removed visual feature');
assert.match(taskbarRenderer, /const IS_MAC_DOCK_ROLE = \(WINDOW_ROLE === 'mac-dock'\)/,
  'the renderer must distinguish the bottom macOS Dock from the top menu bar');
assert.match(taskbarRenderer, /tahoeMenu\.classList\.toggle\('hidden', !isMacTahoe \|\| IS_MAC_DOCK_ROLE\)/,
  'menu controls must appear only on the Tahoe top menu surface');
assert.match(taskbarCss, /macOS TAHOE TOP MENU BAR/,
  'the Tahoe preset must have a dedicated slim top-bar visual layer');
assert.match(taskbarCss, /#tbIslandApps \{\s*display: none !important;/,
  'running app icons must not crowd the Tahoe top menu bar');
assert.match(manager, /const isTahoeTopMenuBar = String\(tbCfg\.style \|\| tbCfg\.look \|\| ''\)\.toLowerCase\(\) === 'macos-tahoe-dock';/,
  'the work-area manager must recognize the Tahoe menu-bar preset');
assert.match(manager, /isTahoeTopMenuBar \|\| \(rawWorkAreaMode === 'reserved' && !autoHide\)/,
  'the Tahoe preset must reserve the top edge even when an old saved work-area mode was overlay');
assert.match(windowController, /computeMacDockBounds\(display, tbCfg = \{\}\)/,
  'the window controller must compute a separate bottom overlay Dock bounds');
assert.match(manager, /this\.macDockWindows = new Map\(\)/,
  'each display must own a separately managed macOS Dock window');
assert.match(manager, /this\.macDockRects = new Map\(\)/,
  'top-menu and bottom-Dock geometry must be kept in separate caches');
assert.match(manager, /loadFile\(htmlPath, \{ query: \{ role: 'mac-dock'/,
  'the bottom Dock must use an explicit renderer role rather than reusing the top menu surface');
assert.match(manager, /visibleOnFullScreen: fullscreenRevealEnabled/,
  'macOS menu and Dock surfaces must be eligible for edge reveal in fullscreen');
assert.match(manager, /distanceFromTop <= triggerSensitivity \|\| distanceFromBottom <= triggerSensitivity/,
  'fullscreen macOS mode must reveal from both the top menu edge and bottom Dock edge');
assert.match(manager, /const rectMap = fromMacDock \? this\.macDockRects : this\.dockRects/,
  'renderer geometry reports must be routed to the correct visual surface');
assert.match(manager, /isCursorInsideDockOrPopup\(display, dockWin, cursor, this\.macDockRects\)/,
  'bottom-Dock pointer hit testing must never use top-bar coordinates');
assert.match(manager, /anchorSurface: fromMacDock \? 'mac-dock'/,
  'Dock-originated popups must anchor above the bottom Dock on their owning display');
assert.match(manager, /const dockWin = this\.macDockWindows\.get\(displayId\);[\s\S]{0,140}this\.sendDisplayInfo\(dockWin, display, primary\.id\);/,
  'each macOS Dock must receive fresh display geometry after monitor changes');
assert.match(manager, /setMacTopSurfaceSafety\(displayId, suppress, reason = ''\)/,
  'macOS top surfaces must have an explicit no-overlap safety gate');
assert.match(manager, /status\?\.mode !== 'reserved' \|\| status\?\.reservedConfirmed !== true/,
  'unconfirmed work-area reservation must suppress the top surface instead of covering caption controls');
assert.match(manager, /isMacTopWorkAreaVerified\(displayId, display, tbCfg/,
  'the top Mac surface must validate the live Electron work area, not trust helper telemetry alone');
assert.match(manager, /const topInset = Math\.round\(Number\(display\.workArea\.y\) - Number\(display\.bounds\.y\)\)/,
  'caption safety must detect whether Windows has actually reserved the top edge');
assert.match(manager, /show: !isMacTahoe/,
  'a Tahoe top surface must start hidden until its AppBar reservation is proven');
assert.match(manager, /const canShowMacTop = !this\.isMacTahoeDesktop\(tbCfg\) \|\| this\.isMacTopWorkAreaVerified/,
  'settings changes must not force-show an unverified Tahoe top surface');
assert.match(manager, /scheduleMacTopSurfaceSafetyVerification\(activeDisplays, tbCfg/,
  'the live work area must be rechecked after Windows applies AppBar changes');
assert.match(manager, /topSurfaceSuppressed: this\.suppressedMacTopDisplays\.has\(display\.id\)/,
  'the renderer must receive the current top-surface safety state');
assert.match(helper, /public int Left;[\s\S]{0,180}public int Bottom;/,
  'native running-window snapshots must include a physical rectangle for overlap safety');
assert.match(helper, /bounds\s*=\s*@\{ left = \[int\]\$w\.Left; top = \[int\]\$w\.Top; right = \[int\]\$w\.Right; bottom = \[int\]\$w\.Bottom \}/,
  'the worker must deliver physical window rectangles to the taskbar manager');
assert.match(manager, /hasMacTopCaptionOverlap\(displayId, display, tbCfg/,
  'Tahoe top surfaces must verify active maximized-window geometry after AppBar reservation');
assert.match(manager, /active-maximized-window-overlaps-top-edge/,
  'an unsafe maximized window must suppress the top surface rather than overlap caption controls');
assert.match(manager, /this\.mediaController\?\.getRunningWindows\?\.\(\);/,
  'AppBar changes must request a fresh geometry snapshot instead of relying on stale window state');
assert.match(helper, /public static bool IsAppBarFullscreenActive\(\)\s*\{\s*return _abFullscreenActive;/,
  'the native AppBar fullscreen notification must be exposed to the worker loop');
assert.match(helper, /\$appBarFullscreen = \[TwoCode\.Front\]::IsAppBarFullscreenActive\(\)/,
  'fullscreen detection must consume the native AppBar notification');
assert.match(helper, /\$f = \(\$q -eq 3\) -or \[TwoCodeMon\.Front\]::Covers\(\)/,
  'an F11 or borderless fullscreen transition must not depend only on QUNS state');
assert.match(manager, /this\.fullscreenWorkAreaReleasedDisplays = new Set\(\)/,
  'fullscreen work-area reservations must be tracked per display');
assert.match(manager, /\.filter\(display => !this\.fullscreenWorkAreaReleasedDisplays\.has\(display\.id\)\)/,
  'only the fullscreen monitor may release its AppBar reservation');
assert.match(manager, /this\.fullscreenWorkAreaReleasedDisplays\.add\(displayId\)/,
  'fullscreen entry must release the affected display work area');
assert.match(manager, /this\.fullscreenWorkAreaReleasedDisplays\.delete\(displayId\)/,
  'fullscreen exit must restore that display work-area reservation');
assert.match(manager, /fullscreen-exit-await-reservation/,
  'the Tahoe menu must stay hidden until reservation is restored after fullscreen');
assert.match(taskbarCss, /body\.role-mac-dock .taskbar-wrapper/,
  'the bottom renderer must have dedicated macOS Dock visual rules');
assert.match(taskbarCss, /body\.role-mac-dock .taskbar-container\.look-macos-tahoe-dock .taskbar-island-start/,
  'Windows-only Start controls must not appear inside the macOS Dock');

console.log('native taskbar visibility contract: PASS');
