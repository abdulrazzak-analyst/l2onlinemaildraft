const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('l2Desktop', {
  status: () => ipcRenderer.invoke('l2:status'),
  generate: input => ipcRenderer.invoke('l2:generate', input)
});

