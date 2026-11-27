const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('imzaAPI', {
  platform: process.platform,
  info: () => ipcRenderer.invoke('app:info'),

  loadState: () => ipcRenderer.invoke('state:load'),
  saveState: (state) => ipcRenderer.invoke('state:save', state),

  copyRich: (html, text) => ipcRenderer.invoke('clipboard:rich', { html, text }),
  copyText: (text) => ipcRenderer.invoke('clipboard:text', text),

  saveHtml: (name, html) => ipcRenderer.invoke('file:save-html', { name, html }),
  exportAssets: (assets) => ipcRenderer.invoke('file:export-assets', { assets }),
  exportJson: (name, data) => ipcRenderer.invoke('file:export-json', { name, data }),
  importJson: () => ipcRenderer.invoke('file:import-json'),
  openCsv: () => ipcRenderer.invoke('file:open-csv'),
  bulkExport: (items) => ipcRenderer.invoke('file:bulk-export', { items }),

  outlookInstall: (payload) => ipcRenderer.invoke('outlook:install', payload),
  outlookOpenFolder: () => ipcRenderer.invoke('outlook:open-folder'),

  openExternal: (url) => ipcRenderer.invoke('shell:open-external', url),
  showItem: (p) => ipcRenderer.invoke('shell:show-item', p),

  onMenu: (fn) => ipcRenderer.on('menu', (_e, action) => fn(action)),
});
