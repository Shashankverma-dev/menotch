const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('meWidget', {
  getInit: (kind) => ipcRenderer.invoke('widget:get-init', kind),
  getWeather: () => ipcRenderer.invoke('widget:get-weather'),
  getEvents: () => ipcRenderer.invoke('widget:get-events'),
  addEvent: (payload) => ipcRenderer.invoke('widget:add-event', payload),
  deleteEvent: (id) => ipcRenderer.invoke('widget:delete-event', id),
  dragMove: (kind, x, y) => ipcRenderer.send('widget:drag-move', { kind, x, y }),
  dragEnd: (kind) => ipcRenderer.send('widget:drag-end', { kind }),
  hideSelf: (kind) => ipcRenderer.invoke('widget:hide-self', kind),
  resetPositions: () => ipcRenderer.invoke('widget:reset-positions'),
  openSettings: () => ipcRenderer.invoke('widget:open-settings'),
  setFocusable: (focusable) => ipcRenderer.invoke('widget:set-focusable', Boolean(focusable)),
  onWeatherUpdated: (cb) => {
    const fn = (_e, d) => cb(d);
    ipcRenderer.on('widget:weather-updated', fn);
    return () => ipcRenderer.removeListener('widget:weather-updated', fn);
  },
  onCalendarUpdated: (cb) => {
    const fn = (_e, d) => cb(d);
    ipcRenderer.on('widget:calendar-updated', fn);
    return () => ipcRenderer.removeListener('widget:calendar-updated', fn);
  },
  onToneUpdated: (cb) => {
    const fn = (_e, d) => cb(d);
    ipcRenderer.on('widget:tone-updated', fn);
    return () => ipcRenderer.removeListener('widget:tone-updated', fn);
  },
  onSettingsUpdated: (cb) => {
    const fn = (_e, d) => cb(d);
    ipcRenderer.on('widget:settings-updated', fn);
    return () => ipcRenderer.removeListener('widget:settings-updated', fn);
  }
});
