const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  isOnline: () => ipcRenderer.invoke('is-online'),
  
  // Platform info
  platform: process.platform,
  isElectron: true,
});
