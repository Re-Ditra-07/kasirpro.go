const { app, BrowserWindow, Menu, shell, ipcMain, dialog, session } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;

function resolveAppIconPath() {
  const candidates = [
    path.join(process.resourcesPath || '', 'icon.ico'),
    path.join(__dirname, '../build/icon.ico').replace('app.asar', 'app.asar.unpacked'),
    path.join(__dirname, '../build/icon.ico'),
    path.join(__dirname, '../build/icon.png').replace('app.asar', 'app.asar.unpacked'),
    path.join(__dirname, '../build/icon.png'),
  ];
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return undefined;
}

function setupHardwarePermissions(win) {
  const ses = win.webContents.session || session.defaultSession;

  ses.setPermissionCheckHandler((_webContents, permission) => {
    if (permission === 'usb' || permission === 'serial' || permission === 'bluetooth' || permission === 'hid') {
      return true;
    }
    return false;
  });

  ses.setDevicePermissionHandler((details) => {
    if (details.deviceType === 'usb' || details.deviceType === 'serial' || details.deviceType === 'hid') {
      return true;
    }
    return false;
  });

  // WebUSB picker inside Electron (without this, navigator.usb.requestDevice immediately cancels)
  ses.on('select-usb-device', async (event, details, callback) => {
    event.preventDefault();
    const list = Array.isArray(details.deviceList) ? details.deviceList : [];
    if (list.length === 0) {
      await dialog.showMessageBox(win, {
        type: 'info',
        title: 'Pilih Printer USB',
        message: 'Tidak ada perangkat USB yang tersedia untuk WebUSB.',
        detail:
          'Jika printer Anda sudah terinstall driver Windows, gunakan mode "Driver Windows (Otomatis)" agar langsung membaca semua printer tanpa WebUSB.',
      });
      callback('');
      return;
    }

    const labels = list.map(
      (d, idx) =>
        d.productName ||
        d.manufacturerName ||
        `Perangkat USB #${idx + 1} (${d.vendorId}:${d.productId})`
    );
    const { response } = await dialog.showMessageBox(win, {
      type: 'question',
      title: 'Pilih Printer USB',
      message: 'Pilih perangkat USB yang ingin dihubungkan:',
      buttons: [...labels, 'Batal'],
      cancelId: labels.length,
      noLink: true,
    });

    if (response >= 0 && response < list.length) {
      callback(list[response].deviceId);
    } else {
      callback('');
    }
  });

  // Web Serial picker inside Electron
  ses.on('select-serial-port', async (event, portList, _webContents, callback) => {
    event.preventDefault();
    const list = Array.isArray(portList) ? portList : [];
    if (list.length === 0) {
      await dialog.showMessageBox(win, {
        type: 'info',
        title: 'Pilih Port Serial / COM',
        message: 'Tidak ada port Serial / COM yang terdeteksi.',
        detail: 'Pastikan kabel USB-to-Serial atau printer COM terpasang, atau gunakan mode "Driver Windows (Otomatis)".',
      });
      callback('');
      return;
    }

    const labels = list.map((p) => p.displayName || p.portName || p.portId);
    const { response } = await dialog.showMessageBox(win, {
      type: 'question',
      title: 'Pilih Port Serial / COM',
      message: 'Pilih port COM printer:',
      buttons: [...labels, 'Batal'],
      cancelId: labels.length,
      noLink: true,
    });

    if (response >= 0 && response < list.length) {
      callback(list[response].portId);
    } else {
      callback('');
    }
  });

  // Web Bluetooth picker inside Electron
  win.webContents.on('select-bluetooth-device', (event, deviceList, callback) => {
    event.preventDefault();
    if (!Array.isArray(deviceList) || deviceList.length === 0) {
      return;
    }
    const named = deviceList.find((d) => d.deviceName && d.deviceName.trim() !== '');
    if (named) {
      callback(named.deviceId);
    }
  });
}

function createWindow() {
  const iconPath = resolveAppIconPath();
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

  if (iconPath) {
    windowOptions.icon = iconPath;
  }

  mainWindow = new BrowserWindow(windowOptions);
  setupHardwarePermissions(mainWindow);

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

  app.whenReady().then(() => {
    if (process.platform === 'win32') {
      app.setAppUserModelId('com.kasirpro.elite');
    }
    createWindow();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
