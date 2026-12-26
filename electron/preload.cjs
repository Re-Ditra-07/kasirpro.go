const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopPrinter', {
  isDesktop: true,
  getPrinters: () => ipcRenderer.invoke('printer:list'),
  printHtml: (options) => ipcRenderer.invoke('printer:print-html', options),
});
