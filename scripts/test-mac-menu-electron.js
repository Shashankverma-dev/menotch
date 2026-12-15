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
for (const name of ['scan-wifi','get-bt-devices','get-net-state','get-brightness-info',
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
  const bar=await surface('bar',1080,64);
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
