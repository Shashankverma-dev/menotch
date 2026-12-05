// The welcome tour (welcome.html, welcome-main.cjs): your current choices, connecting an AI, and saving the answers.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('welcome', {
  prefs: () => ipcRenderer.invoke('welcome:prefs'),
  connections: () => ipcRenderer.invoke('welcome:connections'),
  connect: (id, on) => ipcRenderer.invoke('welcome:connect', id, on !== false),
  finish: answers => ipcRenderer.invoke('welcome:finish', answers),
  // your account (beta 52): making one is buying TwoCode; a Founder makes a free one; or sign in
  account: () => ipcRenderer.invoke('welcome:account'),
  accountGo: what => ipcRenderer.invoke('welcome:account-go', String(what || '')),
  close: () => ipcRenderer.send('welcome:close')
});
