const { app, BrowserWindow, Menu, shell, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;

function createWindow() {
  const iconPath = path.join(__dirname, '../build/icon.ico');
  const windowOptions = {
    width: 1280,
    height: 850,
    minWidth: 900,
    minHeight: 650,
    title: 'KasirPro Elite — Aplikasi Kasir Desktop',
    backgroundColor: '#FFFFFF',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
    },
  };

  if (fs.existsSync(iconPath)) {
    windowOptions.icon = iconPath;
  }

  mainWindow = new BrowserWindow(windowOptions);

  // Clean native POS look without default menu bar
  Menu.setApplicationMenu(null);

  mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https:') || url.startsWith('http:')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Native Windows / OS printer driver discovery (no QZ Tray required inside desktop EXE)
ipcMain.handle('printer:list', async () => {
  if (!mainWindow || mainWindow.isDestroyed()) return [];
  try {
    const printers = await mainWindow.webContents.getPrintersAsync();
    return printers.map((p) => ({
      name: p.name,
      displayName: p.displayName || p.name,
      isDefault: Boolean(p.isDefault),
      status: p.status || 0,
    }));
  } catch (err) {
    console.error('Failed to list printers:', err);
    return [];
  }
});

// Native silent/dialog HTML printing via hidden offscreen window
ipcMain.handle('printer:print-html', async (_event, options) => {
  const { html, deviceName, silent = true, widthMm, heightMm } = options || {};
  if (!html) return { ok: false, error: 'Konten cetak kosong.' };

  let printWin = null;
  try {
    printWin = new BrowserWindow({
      show: false,
      width: 900,
      height: 1200,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
      },
    });

    const dataUrl = `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
    await printWin.loadURL(dataUrl);

    // Give images a brief moment to decode
    await new Promise((r) => setTimeout(r, 150));

    const printOptions = {
      silent: Boolean(silent),
      printBackground: true,
      margins: { marginType: 'none' },
    };

    if (deviceName) {
      printOptions.deviceName = deviceName;
    }

    if (widthMm && heightMm) {
      printOptions.pageSize = {
        width: Math.round(Number(widthMm) * 1000),
        height: Math.round(Number(heightMm) * 1000),
      };
    }

    return await new Promise((resolve) => {
      printWin.webContents.print(printOptions, (success, failureReason) => {
        if (printWin && !printWin.isDestroyed()) {
          printWin.close();
        }
        if (success) {
          resolve({ ok: true });
        } else {
          resolve({ ok: false, error: failureReason || 'Gagal mengirim perintah cetak.' });
        }
      });
    });
  } catch (err) {
    if (printWin && !printWin.isDestroyed()) {
      printWin.close();
    }
    return { ok: false, error: err && err.message ? err.message : String(err) };
  }
});

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(createWindow);

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
