const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('khaznaConvert', {
  available: true,
  start: (opts) => ipcRenderer.invoke('kz:convert', opts),
  cancel: (id) => ipcRenderer.send('kz:cancel', id),
  cache: () => ipcRenderer.invoke('kz:cache'),
  clear: () => ipcRenderer.invoke('kz:clear'),
  onProgress: (cb) => {
    const h = (e, d) => cb(d);
    ipcRenderer.on('kz:progress', h);
    return () => ipcRenderer.removeListener('kz:progress', h);
  }
});
