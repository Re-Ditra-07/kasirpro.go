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

// =========================================================================
// LOCAL FILE DATABASE (FOLLOWS EXE LOCATION BY DEFAULT OR CUSTOM LOCATION)
// =========================================================================
const DB_FILENAME = 'kasirpro_database.json';

function getAppExeDir() {
  if (process.env.PORTABLE_EXECUTABLE_DIR && process.env.PORTABLE_EXECUTABLE_DIR.trim()) {
    return process.env.PORTABLE_EXECUTABLE_DIR.trim();
  }
  if (app.isPackaged) {
    return path.dirname(app.getPath('exe'));
  }
  return app.getAppPath();
}

function getLocationConfigPath() {
  return path.join(app.getPath('userData'), 'db-location.json');
}

function isDirWritable(dirPath) {
  try {
    fs.mkdirSync(dirPath, { recursive: true });
    const testFile = path.join(dirPath, `.kasirpro_write_test_${process.pid}.tmp`);
    fs.writeFileSync(testFile, 'ok', 'utf8');
    fs.unlinkSync(testFile);
    return true;
  } catch {
    return false;
  }
}

function readLocationConfig() {
  try {
    const cfgPath = getLocationConfigPath();
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (parsed && parsed.mode === 'custom' && typeof parsed.filePath === 'string' && parsed.filePath.trim()) {
        return { mode: 'custom', filePath: parsed.filePath.trim() };
      }
    }
  } catch (err) {
    console.error('Failed to read DB location config:', err);
  }
  return { mode: 'app_dir', filePath: '' };
}

function saveLocationConfig(config) {
  const cfgPath = getLocationConfigPath();
  fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
  fs.writeFileSync(cfgPath, JSON.stringify(config, null, 2), 'utf8');
}

function resolveDatabaseTarget() {
  const exeDir = getAppExeDir();
  const cfg = readLocationConfig();

  if (cfg.mode === 'custom' && cfg.filePath) {
    return {
      mode: 'custom',
      filePath: cfg.filePath,
      folderPath: path.dirname(cfg.filePath),
      exeDir,
      isFallbackUserData: false,
    };
  }

  const appDbPath = path.join(exeDir, DB_FILENAME);
  if (fs.existsSync(appDbPath)) {
    try {
      fs.accessSync(appDbPath, fs.constants.W_OK);
      return {
        mode: 'app_dir',
        filePath: appDbPath,
        folderPath: exeDir,
        exeDir,
        isFallbackUserData: false,
      };
    } catch {
      // Read-only location; fall through to test dir
    }
  }

  if (isDirWritable(exeDir)) {
    return {
      mode: 'app_dir',
      filePath: appDbPath,
      folderPath: exeDir,
      exeDir,
      isFallbackUserData: false,
    };
  }

  const fallbackDir = app.getPath('userData');
  return {
    mode: 'app_dir',
    filePath: path.join(fallbackDir, DB_FILENAME),
    folderPath: fallbackDir,
    exeDir,
    isFallbackUserData: true,
  };
}

function validateKasirProDbObject(data) {
  return Boolean(
    data &&
      typeof data === 'object' &&
      Array.isArray(data.products) &&
      Array.isArray(data.transactions)
  );
}

function readDbFileSafe(filePath) {
  if (!fs.existsSync(filePath)) {
    return { exists: false, data: null };
  }
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsed = JSON.parse(raw);
  if (!validateKasirProDbObject(parsed)) {
    throw new Error('Format file JSON bukan database KasirPro Elite yang valid.');
  }
  return { exists: true, data: parsed };
}

function writeDbFileSafe(filePath, payload) {
  if (!validateKasirProDbObject(payload)) {
    throw new Error('Data database tidak valid.');
  }
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const normalized = {
    app: 'KasirPro Elite',
    version: '1.0',
    timestamp: new Date().toISOString(),
    products: payload.products || [],
    transactions: payload.transactions || [],
    settings: payload.settings || {},
    activityLogs: Array.isArray(payload.activityLogs) ? payload.activityLogs : [],
  };
  const jsonStr = JSON.stringify(normalized, null, 2);
  const tmpPath = `${filePath}.tmp`;
  try {
    fs.writeFileSync(tmpPath, jsonStr, 'utf8');
    fs.renameSync(tmpPath, filePath);
  } catch {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore cleanup error
    }
    fs.writeFileSync(filePath, jsonStr, 'utf8');
  }
  return normalized;
}

ipcMain.handle('db:get-status', async () => {
  try {
    const target = resolveDatabaseTarget();
    return {
      ok: true,
      exists: fs.existsSync(target.filePath),
      ...target,
    };
  } catch (err) {
    return {
      ok: false,
      mode: 'app_dir',
      filePath: '',
      folderPath: '',
      exeDir: getAppExeDir(),
      error: err && err.message ? err.message : String(err),
    };
  }
});

ipcMain.handle('db:read', async () => {
  try {
    const target = resolveDatabaseTarget();
    const res = readDbFileSafe(target.filePath);
    return {
      ok: true,
      exists: res.exists,
      data: res.data || undefined,
      ...target,
    };
  } catch (err) {
    const target = resolveDatabaseTarget();
    return {
      ok: false,
      exists: fs.existsSync(target.filePath),
      ...target,
      error: err && err.message ? err.message : String(err),
    };
  }
});

ipcMain.handle('db:write', async (_event, payload) => {
  try {
    const target = resolveDatabaseTarget();
    writeDbFileSafe(target.filePath, payload);
    return {
      ok: true,
      exists: true,
      action: 'saved',
      ...target,
    };
  } catch (err) {
    const target = resolveDatabaseTarget();
    return {
      ok: false,
      exists: fs.existsSync(target.filePath),
      ...target,
      error: err && err.message ? err.message : String(err),
    };
  }
});

ipcMain.handle('db:choose-folder', async (_event, currentPayload) => {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return { ok: false, error: 'Jendela aplikasi tidak tersedia.' };
  }
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Pilih Folder Lokasi Database KasirPro',
    properties: ['openDirectory', 'createDirectory'],
  });

  if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
    return { ok: false, canceled: true, ...resolveDatabaseTarget() };
  }

  const selectedDir = result.filePaths[0];
  const exeDir = getAppExeDir();
  const targetFilePath = path.join(selectedDir, DB_FILENAME);

  try {
    let loadedData = null;

    // 1. Cek langsung file kasirpro_database.json di folder pilihan
    if (fs.existsSync(targetFilePath)) {
      const res = readDbFileSafe(targetFilePath);
      if (res.exists && res.data) {
        loadedData = res.data;
      }
    }

    // 2. Jika belum ada kasirpro_database.json, cek file .json cadangan/database KasirPro lain di folder tsb
    if (!loadedData) {
      const entries = fs
        .readdirSync(selectedDir)
        .filter((name) => name.toLowerCase().endsWith('.json'))
        .map((name) => {
          const fullPath = path.join(selectedDir, name);
          let mtimeMs = 0;
          try {
            mtimeMs = fs.statSync(fullPath).mtimeMs;
          } catch {
            mtimeMs = 0;
          }
          return { name, fullPath, mtimeMs };
        })
        .sort((a, b) => b.mtimeMs - a.mtimeMs);

      for (const entry of entries) {
        try {
          const raw = JSON.parse(fs.readFileSync(entry.fullPath, 'utf8'));
          if (validateKasirProDbObject(raw)) {
            loadedData = raw;
            break;
          }
        } catch {
          // Skip invalid JSON files
        }
      }
    }

    const isSameAsExeDir = path.resolve(selectedDir) === path.resolve(exeDir);
    saveLocationConfig(
      isSameAsExeDir ? { mode: 'app_dir', filePath: '' } : { mode: 'custom', filePath: targetFilePath }
    );

    if (loadedData) {
      // Pastikan kasirpro_database.json sinkron di folder pilihan
      if (!fs.existsSync(targetFilePath)) {
        writeDbFileSafe(targetFilePath, loadedData);
      }
      const target = resolveDatabaseTarget();
      return {
        ok: true,
        exists: true,
        action: 'loaded',
        data: loadedData,
        ...target,
      };
    }

    // Folder kosong / belum ada file data -> simpan database aktif saat ini ke folder tersebut
    writeDbFileSafe(targetFilePath, currentPayload || { products: [], transactions: [] });
    const target = resolveDatabaseTarget();
    return {
      ok: true,
      exists: true,
      action: 'created',
      ...target,
    };
  } catch (err) {
    return {
      ok: false,
      ...resolveDatabaseTarget(),
      error: err && err.message ? err.message : String(err),
    };
  }
});

ipcMain.handle('db:choose-file', async () => {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return { ok: false, error: 'Jendela aplikasi tidak tersedia.' };
  }
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Pilih File Database / Cadangan (.json)',
    properties: ['openFile'],
    filters: [{ name: 'File Database KasirPro (.json)', extensions: ['json'] }],
  });

  if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
    return { ok: false, canceled: true, ...resolveDatabaseTarget() };
  }

  const selectedFile = result.filePaths[0];
  try {
    const res = readDbFileSafe(selectedFile);
    if (!res.exists || !res.data) {
      throw new Error('File database tidak ditemukan atau kosong.');
    }

    const exeDir = getAppExeDir();
    const defaultAppDbPath = path.join(exeDir, DB_FILENAME);
    const isDefaultAppDb = path.resolve(selectedFile) === path.resolve(defaultAppDbPath);

    saveLocationConfig(
      isDefaultAppDb ? { mode: 'app_dir', filePath: '' } : { mode: 'custom', filePath: selectedFile }
    );

    const target = resolveDatabaseTarget();
    return {
      ok: true,
      exists: true,
      action: 'loaded',
      data: res.data,
      ...target,
    };
  } catch (err) {
    return {
      ok: false,
      ...resolveDatabaseTarget(),
      error: err && err.message ? err.message : String(err),
    };
  }
});

ipcMain.handle('db:use-app-dir', async (_event, currentPayload) => {
  try {
    saveLocationConfig({ mode: 'app_dir', filePath: '' });
    const target = resolveDatabaseTarget();
    if (fs.existsSync(target.filePath)) {
      const res = readDbFileSafe(target.filePath);
      if (res.exists && res.data) {
        return {
          ok: true,
          exists: true,
          action: 'loaded',
          data: res.data,
          ...target,
        };
      }
    }
    writeDbFileSafe(target.filePath, currentPayload || { products: [], transactions: [] });
    return {
      ok: true,
      exists: true,
      action: 'created',
      ...target,
    };
  } catch (err) {
    return {
      ok: false,
      ...resolveDatabaseTarget(),
      error: err && err.message ? err.message : String(err),
    };
  }
});

ipcMain.handle('db:open-folder', async () => {
  try {
    const target = resolveDatabaseTarget();
    if (fs.existsSync(target.filePath)) {
      shell.showItemInFolder(target.filePath);
      return { ok: true };
    }
    fs.mkdirSync(target.folderPath, { recursive: true });
    await shell.openPath(target.folderPath);
    return { ok: true };
  } catch (err) {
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
