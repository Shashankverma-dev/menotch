'use strict';
const assert = require('node:assert/strict');
const Module = require('node:module');
const displays = [[0,0,1920,1080,1],[-1536,0,1536,864,1.25],[0,-960,1080,960,1.5]]
  .map(([x,y,width,height,scaleFactor],id) => ({ id: id+1, bounds:{x,y,width,height},
    scaleFactor, workArea:{x,y:y+36,width,height:height-36} }));
const screen = { getAllDisplays:()=>displays, getPrimaryDisplay:()=>displays[0] };
const load = Module._load;
Module._load = function(id,...args) {
  return id === 'electron' ? {screen} : load.call(this,id,...args);
};
const Manager = require('../src/modules/taskbar-manager');
Module._load = load;
const Controller = require('../src/modules/taskbar-window-controller');
const c = new Controller();
const cfg = {style:'macos-tahoe-dock',enabled:true,autoHide:false};
const m = Object.assign(Object.create(Manager.prototype),{
  windows:new Map(), displayMap:new Map(), workAreaStatusByDisplay:new Map(),
  settings:{customTaskbar:cfg}, windowController:c, workAreaGen:0, isNativeHidden:true,
  fullscreenWorkAreaReleasedDisplays:new Set(), ignoreMouseState:new Map(),
  getHwndString:()=>null, broadcast(){}, broadcastDisplayInfo(){},
  scheduleMacTopSurfaceSafetyVerification(){}, syncMacTopSurfaceSafety(){}, updateBounds(){},
  workAreaBaseline:{monitors:[{mon:[0,0,1920,1080]},{mon:[-1920,0,0,1080]},{mon:[0,-1440,1620,0]}]}
});
for(const d of displays) {
  const bar=c.computeBarBounds(d,cfg,{avoidNativeWorkArea:true});
  assert.equal(bar.y,d.bounds.y+2);
  assert.equal(bar.height,32);
  const panel=c.computePopupBounds(d,bar,{align:'tray',position:'top',width:384,height:540,anchorX:30});
  assert.equal(panel.x+panel.width,d.bounds.x+d.bounds.width-8);
  assert.ok(panel.y>=d.workArea.y && panel.y+panel.height<=d.bounds.y+d.bounds.height);
  let current={...bar,y:d.workArea.y};
  const win={isDestroyed:()=>false,getNativeWindowHandle:()=>Buffer.alloc(8),getBounds:()=>current,setBounds:r=>{current=r}};
  c.commitBounds(d.id,win,bar,d);
  assert.deepEqual(current,bar);
  const host = {getBounds:()=>({...bar,height:64}),isDestroyed:()=>false};
  const cursor = {x:bar.x+bar.width-10,y:bar.y+15};
  assert.equal(m.isCursorInsideDockOrPopup(d,host,cursor),true);
  assert.equal(m.isCursorInsideDockOrPopup(d,host,{...cursor,y:bar.y+44}),false);
  const dock=m.getMacDockBounds(d,cfg);
  assert.equal(dock.y+dock.height,d.workArea.y+d.workArea.height);
  const kept = {...d,workArea:{...d.workArea,height:d.workArea.height-48}};
  assert.equal(m.getMacDockBounds(kept,cfg).y,dock.y-48);
}
let calls=0;
for(let i=0;i<2;i++) m.setWinIgnoreMouse({isDestroyed:()=>false,setIgnoreMouseEvents(){calls++}},1,true,'popup');
assert.equal(calls,2);
let requests=[];
m.mediaController={async syncAppBarsAsync(specs){
  requests.push(specs);
  return {ok:true,data:{monitors:specs.map(s=>({reservedConfirmed:true,
    monitor:m.workAreaBaseline.monitors.find(d=>d.mon[0]===s.left && d.mon[1]===s.top)?.mon,
    actualWork:[s.left,s.edge===1?s.bottom:34,s.right,s.edge===3?s.top:1080]}))}};
}};
(async()=>{
  const first=m.applyWorkAreaMode();
  await m.applyWorkAreaMode();
  assert.equal((await first).ok,true);
  assert.equal(requests.length,1);
  assert.deepEqual(requests[0].map(s=>s.edge),[1,1,1]);
  assert.equal(requests[0][1].bottom,45);
  assert.equal(requests[0][2].bottom,-1386);
  const visible=[true,true,true];
  Object.assign(m,{macDockPeek:new Set(),macDockCovered:new Set(),lastFullscreenByDisplay:new Map(),
    openPopupDisplays:new Set(),macDockWindows:new Map(displays.map((d,i)=>[d.id,{
      isDestroyed:()=>false,isVisible:()=>visible[i],hide(){visible[i]=false},showInactive(){visible[i]=true},
      getNativeWindowHandle:()=>Buffer.alloc(8),setIgnoreMouseEvents(){},webContents:{send(){},setBackgroundThrottling(){}}
    }]))});
  m.cachedWindows=[{isMax:true,screen:'-1920,0,1920,1080'}];
  displays.forEach(d=>m.syncMacDockCoverage(d));
  assert.deepEqual(visible,[true,false,true]);
  m.syncMacDockCoverage(displays[1],{x:-750,y:863});
  assert.equal(visible[1],true);
  m.syncMacDockCoverage(displays[1],{x:50,y:580});
  assert.equal(visible[1],false);
  m.cachedWindows[0].isMin=true;
  m.syncMacDockCoverage(displays[1]);
  assert.equal(visible[1],true);
  m.cachedWindows=[{isMax:true,screen:'0,-1440,1620,1440',bounds:{left:0,top:-1440,right:1620,bottom:0}}];
  assert.equal(m.hasMacTopCaptionOverlap(1,displays[0]),false);
  assert.equal(m.hasMacTopCaptionOverlap(3,displays[2]),true);
  m.fullscreenWorkAreaReleasedDisplays.add(2);
  await m.applyWorkAreaMode();
  assert.deepEqual(requests[1],requests[0].filter(s=>s.left>=0));
  m.fullscreenWorkAreaReleasedDisplays.clear();
  await m.applyWorkAreaMode();
  assert.deepEqual(requests[2],requests[0]);
  cfg.workAreaMode='overlay';
  cfg.autoHide=true;
  await m.applyWorkAreaMode();
  assert.deepEqual(requests[3].map(s=>s.edge),[1,1,1]);
  cfg.style='full';
  cfg.workAreaMode='reserved';
  cfg.autoHide=false;
  await m.applyWorkAreaMode();
  assert.deepEqual(requests[4].map(s=>s.edge),[3,3,3]);
  console.log('Taskbar layout and reservation simulations passed');
})().catch(err=>{console.error(err);process.exitCode=1});
