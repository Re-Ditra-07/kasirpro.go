const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopPrinter', {
  isDesktop: true,
  getPrinters: () => ipcRenderer.invoke('printer:list'),
  printHtml: (options) => ipcRenderer.invoke('printer:print-html', options),
});

contextBridge.exposeInMainWorld('desktopDatabase', {
  isDesktop: true,
  getStatus: () => ipcRenderer.invoke('db:get-status'),
  read: () => ipcRenderer.invoke('db:read'),
  write: (payload) => ipcRenderer.invoke('db:write', payload),
  chooseFolder: (currentPayload) => ipcRenderer.invoke('db:choose-folder', currentPayload),
  chooseFile: () => ipcRenderer.invoke('db:choose-file'),
  useAppDir: (currentPayload) => ipcRenderer.invoke('db:use-app-dir', currentPayload),
  openFolder: () => ipcRenderer.invoke('db:open-folder'),
});
