const { app, BrowserWindow, ipcMain, clipboard, ClipboardItem, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const store = require('./store');
const files = require('./files');

const isMac = process.platform === 'darwin';
let win = null;
let lastDir = null;

if (!app.requestSingleInstanceLock()) {
  app.quit();
}

function defaultDir() {
  return lastDir || app.getPath('documents');
}

function rememberDir(p) {
  if (p) lastDir = fs.existsSync(p) && fs.statSync(p).isDirectory() ? p : path.dirname(p);
}

function isSafeExternal(url) {
  return /^(https?:|mailto:)/i.test(String(url || ''));
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1120,
    minHeight: 680,
    title: 'İmza Stüdyosu',
    backgroundColor: '#f3f4f6',
    show: false,
    autoHideMenuBar: true,
    titleBarStyle: isMac ? 'hiddenInset' : 'default',
    trafficLightPosition: { x: 16, y: 16 },
    icon: path.join(__dirname, '..', '..', 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternal(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.on('will-frame-navigate', (e) => {
    const url = e.url || '';
    if (!e.isMainFrame && !url.startsWith('about:')) e.preventDefault();
  });
  win.on('closed', () => {
    win = null;
  });
}

function buildMenu() {
  const template = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about', label: 'İmza Stüdyosu Hakkında' },
              { type: 'separator' },
              { role: 'hide', label: 'Gizle' },
              { role: 'hideOthers', label: 'Diğerlerini Gizle' },
              { role: 'unhide', label: 'Tümünü Göster' },
              { type: 'separator' },
              { role: 'quit', label: 'Çık' },
            ],
          },
        ]
      : []),
    {
      label: 'Dosya',
      submenu: [
        { label: 'Yeni İmza', accelerator: 'CmdOrCtrl+N', click: () => send('menu', 'new') },
        { label: 'Kaydet', accelerator: 'CmdOrCtrl+S', click: () => send('menu', 'save') },
        { type: 'separator' },
        { label: 'İçe Aktar…', accelerator: 'CmdOrCtrl+O', click: () => send('menu', 'import') },
        { label: 'Tüm İmzaları Yedekle…', click: () => send('menu', 'backup') },
        ...(isMac ? [] : [{ type: 'separator' }, { role: 'quit', label: 'Çık' }]),
      ],
    },
    {
      label: 'Düzen',
      submenu: [
        { role: 'undo', label: 'Geri Al' },
        { role: 'redo', label: 'Yinele' },
        { type: 'separator' },
        { role: 'cut', label: 'Kes' },
        { role: 'copy', label: 'Kopyala' },
        { role: 'paste', label: 'Yapıştır' },
        { role: 'selectAll', label: 'Tümünü Seç' },
      ],
    },
    {
      label: 'Görünüm',
      submenu: [
        { role: 'resetZoom', label: 'Gerçek Boyut' },
        { role: 'zoomIn', label: 'Yakınlaştır' },
        { role: 'zoomOut', label: 'Uzaklaştır' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Tam Ekran' },
        ...(app.isPackaged ? [] : [{ type: 'separator' }, { role: 'reload' }, { role: 'toggleDevTools' }]),
      ],
    },
    {
      label: 'Yardım',
      submenu: [
        { label: 'İmzayı Mail\'e Ekleme Rehberi', click: () => send('menu', 'help') },
        ...(isMac ? [] : [{ type: 'separator' }, { label: 'Hakkında', click: showAbout }]),
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function showAbout() {
  dialog.showMessageBox(win, {
    type: 'info',
    title: 'İmza Stüdyosu Hakkında',
    message: `İmza Stüdyosu ${app.getVersion()}`,
    detail: 'Kurumsal e-posta imzaları\n\nGeliştiren: Hamza ALMALI\n© 2026 Hamza ALMALI',
    buttons: ['Tamam'],
    icon: path.join(__dirname, '..', '..', 'build', 'icon.png'),
  });
}

function send(channel, payload) {
  if (win) win.webContents.send(channel, payload);
}

ipcMain.handle('state:load', () => store.load());
ipcMain.handle('state:save', async (_e, state) => {
  await store.save(state);
  return true;
});

ipcMain.handle('clipboard:rich', async (_e, { html, text }) => {
  await clipboard.write([new ClipboardItem({ 'text/html': String(html || ''), 'text/plain': String(text || '') })]);
  return true;
});
ipcMain.handle('clipboard:text', async (_e, text) => {
  await clipboard.writeText(String(text || ''));
  return true;
});

ipcMain.handle('file:save-html', async (_e, { name, html }) => {
  const res = await dialog.showSaveDialog(win, {
    title: 'İmzayı HTML olarak kaydet',
    defaultPath: path.join(defaultDir(), files.safeFileName(name) + '.html'),
    filters: [{ name: 'HTML', extensions: ['html', 'htm'] }],
  });
  if (res.canceled || !res.filePath) return null;
  await fs.promises.writeFile(res.filePath, files.htmlDocument(name, html), 'utf8');
  rememberDir(res.filePath);
  return res.filePath;
});

ipcMain.handle('file:export-assets', async (_e, { assets }) => {
  const res = await dialog.showOpenDialog(win, {
    title: 'Görsellerin kaydedileceği klasörü seçin',
    defaultPath: defaultDir(),
    properties: ['openDirectory', 'createDirectory'],
  });
  if (res.canceled || !res.filePaths[0]) return null;
  await files.writeAssets(res.filePaths[0], assets);
  rememberDir(res.filePaths[0]);
  return res.filePaths[0];
});

ipcMain.handle('file:export-json', async (_e, { name, data }) => {
  const res = await dialog.showSaveDialog(win, {
    title: 'Dışa aktar',
    defaultPath: path.join(defaultDir(), files.safeFileName(name) + '.imza'),
    filters: [{ name: 'İmza Stüdyosu dosyası', extensions: ['imza', 'json'] }],
  });
  if (res.canceled || !res.filePath) return null;
  await fs.promises.writeFile(res.filePath, JSON.stringify(data, null, 2), 'utf8');
  rememberDir(res.filePath);
  return res.filePath;
});

ipcMain.handle('file:import-json', async () => {
  const res = await dialog.showOpenDialog(win, {
    title: 'İçe aktar',
    defaultPath: defaultDir(),
    filters: [{ name: 'İmza Stüdyosu dosyası', extensions: ['imza', 'json'] }],
    properties: ['openFile'],
  });
  if (res.canceled || !res.filePaths[0]) return null;
  rememberDir(res.filePaths[0]);
  const raw = await fs.promises.readFile(res.filePaths[0], 'utf8');
  try {
    return JSON.parse(raw.replace(/^\ufeff/, ''));
  } catch {
    throw new Error('Dosya okunamadı: geçerli bir İmza Stüdyosu dosyası değil.');
  }
});

ipcMain.handle('file:open-csv', async () => {
  const res = await dialog.showOpenDialog(win, {
    title: 'Çalışan listesini seçin (CSV)',
    defaultPath: defaultDir(),
    filters: [{ name: 'CSV / Metin', extensions: ['csv', 'txt', 'tsv'] }],
    properties: ['openFile'],
  });
  if (res.canceled || !res.filePaths[0]) return null;
  rememberDir(res.filePaths[0]);
  const buf = await fs.promises.readFile(res.filePaths[0]);
  return { name: path.basename(res.filePaths[0]), bytes: new Uint8Array(buf) };
});

ipcMain.handle('file:bulk-export', async (_e, { items }) => {
  const res = await dialog.showOpenDialog(win, {
    title: 'İmza dosyalarının kaydedileceği klasörü seçin',
    defaultPath: defaultDir(),
    properties: ['openDirectory', 'createDirectory'],
  });
  if (res.canceled || !res.filePaths[0]) return null;
  const dir = res.filePaths[0];
  const used = new Set();
  for (const item of items) {
    let base = files.safeFileName(item.name);
    let n = 2;
    while (used.has(base.toLowerCase())) base = `${files.safeFileName(item.name)} (${n++})`;
    used.add(base.toLowerCase());
    await fs.promises.writeFile(path.join(dir, base + '.html'), files.htmlDocument(item.name, item.html), 'utf8');
  }
  rememberDir(dir);
  return { dir, count: items.length };
});

ipcMain.handle('outlook:install', (_e, payload) => files.installOutlook(payload));
ipcMain.handle('outlook:open-folder', async () => {
  const dir = files.outlookSignaturesDir();
  await fs.promises.mkdir(dir, { recursive: true });
  const err = await shell.openPath(dir);
  if (err) throw new Error(err);
  return dir;
});

ipcMain.handle('shell:open-external', (_e, url) => {
  if (isSafeExternal(url)) return shell.openExternal(url);
  return false;
});
ipcMain.handle('shell:show-item', (_e, p) => {
  if (p) shell.showItemInFolder(p);
  return true;
});

ipcMain.handle('app:info', () => ({
  version: app.getVersion(),
  platform: process.platform,
  dataFile: store.dataFile(),
  assetDirToken: files.ASSET_DIR_TOKEN,
}));

app.on('second-instance', () => {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});

app.whenReady().then(() => {
  const iconPath = path.join(__dirname, '..', '..', 'build', 'icon.png');
  if (isMac && !app.isPackaged && app.dock) app.dock.setIcon(iconPath);
  app.setAboutPanelOptions({
    applicationName: 'İmza Stüdyosu',
    applicationVersion: app.getVersion(),
    version: '',
    copyright: '© 2026 Hamza ALMALI',
    credits: 'Geliştiren: Hamza ALMALI',
    authors: ['Hamza ALMALI'],
    iconPath,
  });
  buildMenu();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (!isMac) app.quit();
});
