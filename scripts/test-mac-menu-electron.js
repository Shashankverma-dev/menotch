'use strict';
// Run with Electron. No access to the user's desktop taskbar or shell actions.
const {app,BrowserWindow,ipcMain} = require('electron');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
app.setPath('userData',fs.mkdtempSync(path.join(os.tmpdir(),'menotch-menu-')));
const cfg = {enabled:true,style:'macos-tahoe-dock',theme:'liquid-glass',autoHide:false};
const dir = path.resolve(__dirname,'../src/renderer');
const tick = () => new Promise(resolve=>setTimeout(resolve,120));
let popup;
let opened;
let resizeCount=0;
ipcMain.handle('taskbar:resize-popup',(_,req)=>{
  resizeCount++;
  popup.setSize(req.width,req.height);
  return {ok:true};
});
ipcMain.handle('taskbar:sync-dwm-previews',(_,slots)=>slots.map(s=>({
  hwnd:s.hwnd,available:true,SrcW:1080,SrcH:1920
})));
ipcMain.handle('taskbar:get-settings',()=>cfg);
for (const name of ['get-windows','get-tray-apps','get-notifications','get-weather']) {
  ipcMain.handle('taskbar:'+name,()=>[]);
}
ipcMain.handle('taskbar:set-focusable',()=>true);
ipcMain.handle('taskbar:get-net-state',()=>({wifi:{on:true,connected:true,ssid:'Studio'},bt:{on:true}}));
for (const name of ['scan-wifi','get-bt-devices','get-brightness-info',
  'get-brightness','get-volume','close-popup','get-nightlight','get-hotspot',
  'get-vpn-list','get-battery-status','get-recycle-bin','get-dark-mode','set-dark-mode',
  'get-power-mode','set-power-mode','get-activity-state','get-calendar-events',
  'add-calendar-event','delete-calendar-event','get-shell-icon','get-glass-capabilities',
  'get-wallpaper-backdrop']) {
  ipcMain.handle('taskbar:'+name,()=>({ok:true,data:[]}));
}
ipcMain.handle('taskbar:open-popup',(_,req)=>{
  opened=req;
  popup.webContents.send('taskbar:popup-command',{...req,action:'open'});
  return {ok:true};
});
async function surface(role,width,height) {
  const win = new BrowserWindow({show:false,frame:false,width,height,
    webPreferences:{preload:path.join(dir,'taskbar-preload.js'),backgroundThrottling:false}});
  await win.loadFile(path.join(dir,'taskbar.html'),{query:{role,displayId:'1'}});
  win.webContents.send('taskbar:settings-updated',cfg);
  win.webContents.send('taskbar:set-revealed',true);
  await tick();
  return win;
}
app.whenReady().then(async()=>{
  popup=await surface('popup',272,210);
  const bar=await surface('bar',1080,32);
  async function capture(win,name){
    if (!process.env.MENOTCH_UI_REPORT) return;
    win.webContents.invalidate();
    await win.webContents.executeJavaScript("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))");
    console.log(name,await win.webContents.executeJavaScript(`Array.from(document.querySelectorAll('.taskbar-wrapper,.tb-dock-main-cluster,#tbMacActivityBay,.taskbar-island-tray,#qsMainView,#tbQuickSettingsFlyout,.tb-cc-controls-section,#tbQsMediaCard,#tbQsMacTileSettings')).map(e=>{const r=e.getBoundingClientRect();return [e.id||e.className,r.x,r.y,r.width,r.height,e.scrollHeight].join(' ')}).join(' | ')`));
    await tick();
    await win.webContents.capturePage(undefined,{stayHidden:true});
    await tick();
    const img=await win.webContents.capturePage(undefined,{stayHidden:true});
    fs.writeFileSync(path.join(process.env.MENOTCH_UI_REPORT,name+'.png'),img.toPNG());
  }
  const media={active:true,playing:true,title:'A very long track title for layout testing',artist:'Sample artist',
    art:'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="500" height="500"><rect width="500" height="500" fill="#b23b28"/></svg>')};
  const sendBattery=win=>win.webContents.send('taskbar:battery-updated',{available:true,percent:82});
  sendBattery(bar);
  bar.webContents.send('taskbar:media-updated',media);
  await tick();
  await capture(bar,'portrait');
  const wide=await surface('bar',1670,32);
  sendBattery(wide);
  wide.webContents.send('taskbar:media-updated',media);
  const dock=await surface('mac-dock',940,90);
  await tick();
  await capture(wide,'wide');
  await capture(dock,'dock');
  popup.setSize(372,452);
  popup.webContents.send('taskbar:media-updated',media);
  popup.webContents.send('taskbar:notifications-updated',[{id:1,app:'Mail',body:'Test message',timestamp:Date.now()}]);
  await wide.webContents.executeJavaScript("document.getElementById('tbBtnMacControlCenter').click()");
  await tick();
  await tick();
  await capture(popup,'center');
  for(const width of [1670,1280,1080,864,720,640]){
    const win=width===1670?wide:bar;
    win.setSize(width,32);
    await tick();
    const [leftEnd,centerStart,centerEnd,trayStart,duplicate]=await win.webContents.executeJavaScript(`(()=>{
      const rect=id=>document.getElementById(id).getBoundingClientRect();
      return [rect('tbDockMainCluster').right,rect('tbMacActivityBay').left,rect('tbMacActivityBay').right,
        rect('tbIslandTray').left,rect('tbMediaWidget').width];
    })()`);
    assert.ok(leftEnd<=centerStart && centerEnd<=trayStart && !duplicate,JSON.stringify({width,leftEnd,centerStart,centerEnd,trayStart,duplicate}));
  }
  bar.setSize(1080,32);
  await tick();
  assert.ok(await dock.webContents.executeJavaScript("document.querySelector('#tbDockMainCluster').getBoundingClientRect().bottom<=innerHeight-11"));
  assert.equal(opened?.align,'tray');
  assert.ok(await popup.webContents.executeJavaScript(`(()=>{
    const main=document.querySelector('#qsMainView');
    const tiles=[...document.querySelector('#tbQsUtilities').children].filter(x=>x.offsetWidth);
    return main.scrollWidth<=main.clientWidth+1 && tiles.length===8 && tiles.every(x=>x.getBoundingClientRect().right<=innerWidth)
      && main.querySelector('#tbNotifList')?.offsetWidth>0;
  })()`),'Control Center columns or notifications clipped');
  await wide.webContents.executeJavaScript("document.getElementById('tbClockItem').click()");
  await tick();
  assert.ok(await popup.webContents.executeJavaScript("!!document.querySelector('#tbNotifCalendarFlyout #tbNotifList')?.offsetWidth"));
  console.log('Mac bar separation, Dock clearance, eight tiles and shared notification list passed');
  for(const key of ['App','File','Edit','View','Window','Help']){
    opened=null;
    const rect=await bar.webContents.executeJavaScript(`(()=>{
      const b=document.getElementById('tbTahoeMenu${key}');
      const r=b.getBoundingClientRect();
      if(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)!==b) throw Error('Blocked '+b.id);
      b.click();
      return [r.top,r.bottom,r.width];
    })()`);
    assert.ok(rect[0]>=0 && rect[1]<=44 && rect[2]>0,JSON.stringify(rect));
    await tick();
    assert.equal(opened?.ownerKey,'mac-menu:'+key.toLowerCase());
    assert.ok(await popup.webContents.executeJavaScript("document.querySelector('#tbMacMenu .tb-mac-menu-item')?.getBoundingClientRect().height>0"));
  }
  console.log('Six menu buttons and popup renderers passed');
  popup.setSize(392,650);
  await bar.webContents.executeJavaScript("document.getElementById('tbWifiItem').click()");
  await tick();
  assert.equal(opened.payload.subView,'wifi');
  const view = id=>popup.webContents.executeJavaScript("document.getElementById('"+id+"').getBoundingClientRect().height");
  assert.ok(await view('qsWifiView'));
  await popup.webContents.executeJavaScript("document.getElementById('tbQsWifiBack').click();document.getElementById('tbQsBtSettings').click()");
  await tick();
  assert.ok(await view('qsBtView'));
  assert.equal(await view('qsWifiView'),0);
  console.log('Wi-Fi to Bluetooth panel navigation passed with stubbed device responses');
  for (const [count,width,height] of [[1,304,234],[3,684,214],[8,876,214],[12,326,398],[1,304,234]]) {
    const windows=Array.from({length:count},(_,i)=>({hwnd:String(i+1),title:'Long window title '.repeat(12)}));
    popup.setSize(width,height);
    popup.webContents.send('taskbar:popup-command',{action:'open',kind:'hover-preview',
      anchorSurface:'mac-dock',width,height,payload:{grp:{proc:'demo',windows}}});
    await tick();
    console.log('Preview',count,'host',popup.getSize(),'requested',width,height);
    const start=resizeCount;
    for(let pass=0;pass<4;pass++){
      await tick();
      const r=await popup.webContents.executeJavaScript("document.querySelector('#tbHoverPreview').getBoundingClientRect().toJSON()");
      assert.ok(r.width>100 && r.height>50 && r.width<=width && r.height<=height,JSON.stringify({count,pass,width,height,r}));
      assert.deepEqual(popup.getSize(),[width,height]);
      assert.equal(resizeCount,start,'preview resize feedback');
    }
  }
  console.log('Preview size stable for 1, 3, 8, 12 and 1 windows');
  app.exit(0);
}).catch(e=>{console.error(e);app.exit(1)});
