const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('larkDesktop', {
  scanDefaults: () => ipcRenderer.invoke('lark:scan-defaults'),
  pickFolder: () => ipcRenderer.invoke('lark:pick-folder'),
  fetchJson: (url) => ipcRenderer.invoke('lark:fetch-json', url),
  findYtId: (query) => ipcRenderer.invoke('lark:find-yt-id', query),
  downloadTrack: (payload) => ipcRenderer.invoke('lark:download-track', payload),
});