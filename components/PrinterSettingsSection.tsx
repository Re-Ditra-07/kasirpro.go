import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bluetooth,
  Cable,
  Check,
  CheckCircle2,
  ExternalLink,
  HardDrive,
  Loader2,
  Monitor,
  Printer,
  RefreshCw,
  Usb,
  AlertCircle,
  Unplug,
} from 'lucide-react';
import { PrinterConfig, PrinterConnectionMode, StoreSettings } from '../types';
import {
  connectBluetoothPrinter,
  connectQzAndListPrinters,
  connectSerialPrinter,
  connectUsbPrinter,
  disconnectBluetoothPrinter,
  disconnectQz,
  disconnectSerialPrinter,
  disconnectUsbPrinter,
  formatPrinterError,
  getActivePrinterLabel,
  getLivePrinterState,
  getPairedUsbPrinters,
  getPrinterApiSupport,
  isDesktopApp,
  listDesktopPrinters,
  printTestDirect,
} from '../utils/printer';

interface PrinterSettingsSectionProps {
  settings: StoreSettings;
  setSettings: React.Dispatch<React.SetStateAction<StoreSettings>>;
  onAddActivityLog: (action: string, details: string, category: 'product' | 'transaction' | 'system') => void;
}

const DEFAULT_PRINTER_CONFIG: PrinterConfig = {
  mode: 'browser',
  autoPrintDirect: true,
  thermalWidth: 58,
  autoCut: true,
  serialBaudRate: 9600,
};

const MODE_OPTIONS: Array<{
  id: PrinterConnectionMode;
  label: string;
  desc: string;
  badge: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'browser',
    label: 'Dialog Browser',
    desc: 'Menampilkan semua driver printer terinstall lewat jendela cetak standar.',
    badge: 'Bawaan',
    icon: Monitor,
  },
  {
    id: 'desktop',
    label: 'Driver Windows (Otomatis)',
    desc: 'Membaca langsung semua driver printer di Windows tanpa QZ Tray & cetak langsung.',
    badge: 'Desktop .EXE',
    icon: HardDrive,
  },
  {
    id: 'qz',
    label: 'Baca Driver OS (QZ Tray)',
    desc: 'Membaca langsung daftar driver printer Windows/Mac/Linux & cetak tanpa dialog.',
    badge: 'Semua Driver',
    icon: Printer,
  },
  {
    id: 'webusb',
    label: 'Thermal USB',
    desc: 'Hubungkan printer struk thermal ESC/POS langsung lewat kabel USB.',
    badge: 'Chrome / Edge',
    icon: Usb,
  },
  {
    id: 'webserial',
    label: 'Thermal Serial / COM',
    desc: 'Hubungkan printer thermal via port COM atau adaptor USB-to-Serial.',
    badge: 'Chrome / Edge',
    icon: Cable,
  },
  {
    id: 'webbluetooth',
    label: 'Thermal Bluetooth',
    desc: 'Hubungkan printer struk thermal Bluetooth portable secara nirkabel.',
    badge: 'Chrome / Edge',
  icon: Bluetooth,
  },
];

const PrinterSettingsSection: React.FC<PrinterSettingsSectionProps> = ({
  settings,
  setSettings,
  onAddActivityLog,
}) => {
  const cfg: PrinterConfig = { ...DEFAULT_PRINTER_CONFIG, ...(settings.printerConfig || {}) };
  const support = getPrinterApiSupport();

  const desktopMode = isDesktopApp();
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [desktopPrinters, setDesktopPrinters] = useState<DesktopPrinterInfo[]>([]);
  const [qzPrinters, setQzPrinters] = useState<string[]>([]);
  const [qzDefaultPrinter, setQzDefaultPrinter] = useState<string | null>(null);
  const [pairedUsb, setPairedUsb] = useState<Array<{ productName: string; vendorId: number; productId: number }>>([]);
  const [liveState, setLiveState] = useState(getLivePrinterState());

  const refreshLiveState = () => {
    setLiveState(getLivePrinterState());
  };

  const updateConfig = (patch: Partial<PrinterConfig>) => {
    setSettings((prev) => ({
      ...prev,
      printerConfig: {
        ...DEFAULT_PRINTER_CONFIG,
        ...(prev.printerConfig || {}),
        ...patch,
      },
    }));
  };

  const handleLoadDesktopPrinters = async (silent = false) => {
    if (!desktopMode) {
      if (!silent) {
        setFeedback({
          type: 'info',
          message: 'Mode Driver Windows (Otomatis) aktif saat aplikasi dijalankan sebagai file .EXE Windows.',
        });
      }
      return;
    }

    setIsBusy(true);
    if (!silent) setFeedback(null);
    try {
      const printers = await listDesktopPrinters();
      setDesktopPrinters(printers);
      refreshLiveState();

      if (printers.length === 0) {
        if (!silent) {
          setFeedback({
            type: 'info',
            message: 'Belum ada driver printer yang terdeteksi di sistem Windows ini.',
          });
        }
      } else {
        const defaultPrinter = printers.find((p) => p.isDefault);
        const currentValid =
          cfg.selectedPrinterName && printers.some((p) => p.name === cfg.selectedPrinterName);
        if (!currentValid) {
          const chosen = defaultPrinter?.name || printers[0].name;
          updateConfig({ selectedPrinterName: chosen });
        }
        if (!silent) {
          setFeedback({
            type: 'success',
            message: `Berhasil membaca ${printers.length} driver printer yang terinstall di Windows.`,
          });
          onAddActivityLog(
            'Baca Driver Windows',
            `Berhasil membaca ${printers.length} driver printer dari sistem Windows.`,
            'system'
          );
        }
      }
    } catch (err) {
      setFeedback({ type: 'error', message: formatPrinterError(err, 'desktop') });
    } finally {
      setIsBusy(false);
    }
  };

  useEffect(() => {
    refreshLiveState();
    if (desktopMode) {
      handleLoadDesktopPrinters(true);
    }
    if (support.webusb) {
      getPairedUsbPrinters().then(setPairedUsb);
    }
    return () => {
      document.body.classList.remove('printing-test');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isModeConnected = () => {
    if (cfg.mode === 'browser') return true;
    if (cfg.mode === 'desktop') return desktopMode && desktopPrinters.length > 0;
    if (cfg.mode === 'qz') return liveState.qzConnected;
    if (cfg.mode === 'webusb') return Boolean(liveState.usbConnectedName);
    if (cfg.mode === 'webserial') return liveState.serialConnected;
    if (cfg.mode === 'webbluetooth') return Boolean(liveState.bluetoothConnectedName);
    return false;
  };

  const handleModeChange = (mode: PrinterConnectionMode) => {
    setFeedback(null);
    updateConfig({ mode });
    const modeLabel = MODE_OPTIONS.find((m) => m.id === mode)?.label || mode;
    onAddActivityLog('Ubah Metode Printer', `Metode printer diubah menjadi "${modeLabel}".`, 'system');
  };

  const handleConnectQz = async () => {
    setIsBusy(true);
    setFeedback(null);
    try {
      const { printers, defaultPrinter } = await connectQzAndListPrinters();
      setQzPrinters(printers);
      setQzDefaultPrinter(defaultPrinter);
      refreshLiveState();

      if (printers.length === 0) {
        setFeedback({
          type: 'info',
          message: 'Terhubung ke QZ Tray, tetapi belum ada driver printer yang terdeteksi di sistem ini.',
        });
      } else {
        const chosen =
          cfg.selectedPrinterName && printers.includes(cfg.selectedPrinterName)
            ? cfg.selectedPrinterName
            : defaultPrinter && printers.includes(defaultPrinter)
            ? defaultPrinter
            : printers[0];
        updateConfig({ selectedPrinterName: chosen });
        setFeedback({
          type: 'success',
          message: `Terhubung! Berhasil membaca ${printers.length} driver printer yang terinstall di perangkat.`,
        });
        onAddActivityLog(
          'Baca Driver Printer',
          `Berhasil membaca ${printers.length} driver printer melalui QZ Tray (aktif: ${chosen}).`,
          'system'
        );
      }
    } catch (err) {
      refreshLiveState();
      setFeedback({ type: 'error', message: formatPrinterError(err, 'qz') });
    } finally {
      setIsBusy(false);
    }
  };

  const handleDisconnectQz = async () => {
    setIsBusy(true);
    try {
      await disconnectQz();
      setQzPrinters([]);
      setQzDefaultPrinter(null);
      refreshLiveState();
      setFeedback({ type: 'info', message: 'Koneksi ke QZ Tray diputuskan.' });
    } finally {
      setIsBusy(false);
    }
  };

  const handleConnectUsb = async (existing?: { vendorId: number; productId: number }) => {
    setIsBusy(true);
    setFeedback(null);
    try {
      const dev = await connectUsbPrinter(existing);
      updateConfig({
        usbDeviceName: dev.name,
        usbVendorId: dev.vendorId,
        usbProductId: dev.productId,
      });
      refreshLiveState();
      const updatedList = await getPairedUsbPrinters();
      setPairedUsb(updatedList);
      setFeedback({ type: 'success', message: `Printer USB terhubung: ${dev.name}` });
      onAddActivityLog('Hubungkan Printer USB', `Terhubung ke printer USB "${dev.name}".`, 'system');
    } catch (err) {
      refreshLiveState();
      setFeedback({ type: 'error', message: formatPrinterError(err, 'webusb') });
    } finally {
      setIsBusy(false);
    }
  };

  const handleDisconnectUsb = async () => {
    setIsBusy(true);
    try {
      await disconnectUsbPrinter();
      refreshLiveState();
      setFeedback({ type: 'info', message: 'Koneksi printer USB diputuskan.' });
    } finally {
      setIsBusy(false);
    }
  };

  const handleConnectSerial = async () => {
    setIsBusy(true);
    setFeedback(null);
    try {
      const baud = cfg.serialBaudRate || 9600;
      const dev = await connectSerialPrinter(baud);
      refreshLiveState();
      setFeedback({ type: 'success', message: `Terhubung ke ${dev.name}.` });
      onAddActivityLog('Hubungkan Printer Serial', `Terhubung ke ${dev.name}.`, 'system');
    } catch (err) {
      refreshLiveState();
      setFeedback({ type: 'error', message: formatPrinterError(err, 'webserial') });
    } finally {
      setIsBusy(false);
    }
  };

  const handleDisconnectSerial = async () => {
    setIsBusy(true);
    try {
      await disconnectSerialPrinter();
      refreshLiveState();
      setFeedback({ type: 'info', message: 'Koneksi port Serial diputuskan.' });
    } finally {
      setIsBusy(false);
    }
  };

  const handleConnectBluetooth = async () => {
    setIsBusy(true);
    setFeedback(null);
    try {
      const dev = await connectBluetoothPrinter();
      updateConfig({ bluetoothDeviceName: dev.name });
      refreshLiveState();
      setFeedback({ type: 'success', message: `Printer Bluetooth terhubung: ${dev.name}` });
      onAddActivityLog('Hubungkan Printer Bluetooth', `Terhubung ke printer Bluetooth "${dev.name}".`, 'system');
    } catch (err) {
      refreshLiveState();
      setFeedback({ type: 'error', message: formatPrinterError(err, 'webbluetooth') });
    } finally {
      setIsBusy(false);
    }
  };

  const handleDisconnectBluetooth = async () => {
    setIsBusy(true);
    try {
      await disconnectBluetoothPrinter();
      refreshLiveState();
      setFeedback({ type: 'info', message: 'Koneksi printer Bluetooth diputuskan.' });
    } finally {
      setIsBusy(false);
    }
  };

  const handleTestPrint = async () => {
    setIsBusy(true);
    setFeedback(null);
    try {
      if (cfg.mode === 'browser') {
        setFeedback({
          type: 'info',
          message: 'Membuka jendela cetak browser dengan halaman tes cetak...',
        });
      }
      await printTestDirect(settings);
      if (cfg.mode !== 'browser') {
        setFeedback({ type: 'success', message: 'Perintah tes cetak berhasil dikirim ke printer.' });
      }
      onAddActivityLog('Tes Cetak Printer', `Menjalankan tes cetak melalui mode "${cfg.mode}".`, 'system');
    } catch (err) {
      setFeedback({ type: 'error', message: formatPrinterError(err, cfg.mode) });
    } finally {
      setIsBusy(false);
    }
  };

  const connected = isModeConnected();
  const isThermalMode = cfg.mode === 'webusb' || cfg.mode === 'webserial' || cfg.mode === 'webbluetooth';

  return (
    <section className="border-t pt-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-black text-slate-700 uppercase tracking-widest flex items-center gap-1.5">
            <Printer className="w-4 h-4 text-blue-600 shrink-0" /> Koneksi & Driver Printer
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
            Hubungkan printer kasir langsung agar bisa membaca daftar driver yang terinstall atau mencetak struk thermal tanpa dialog.
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider shrink-0 w-fit ${
            connected
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-slate-100 text-slate-500 border border-slate-200'
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-emerald-500' : 'bg-slate-400'}`} />
          {cfg.mode === 'browser'
            ? 'Siap (Dialog Browser)'
            : cfg.mode === 'desktop'
            ? desktopMode
              ? desktopPrinters.length > 0
                ? `${desktopPrinters.length} Driver Terbaca`
                : 'Mode Desktop Siap'
              : 'Khusus .EXE Windows'
            : connected
            ? 'Terhubung'
            : 'Belum Terhubung'}
        </span>
      </div>

      {/* Mode Selection Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {MODE_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = cfg.mode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleModeChange(opt.id)}
              className={`text-left rounded-2xl p-3 border-2 transition-all active:scale-[0.98] flex flex-col gap-1.5 ${
                active
                  ? 'border-blue-600 bg-blue-50/70 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-black text-slate-800 truncate">{opt.label}</span>
                </div>
                {active && <Check className="w-4 h-4 text-blue-600 shrink-0 stroke-[3]" />}
              </div>
              <p className="text-[10px] text-slate-500 leading-snug">{opt.desc}</p>
              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded w-fit">
                {opt.id === 'desktop' && desktopMode ? 'Rekomendasi EXE' : opt.badge}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Mode Control Panel */}
      <div className="bg-slate-50/50 rounded-2xl p-4 border border-slate-100 space-y-3">
        {/* BROWSER */}
        {cfg.mode === 'browser' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-[11px] text-slate-600 leading-relaxed max-w-2xl">
              Mode bawaan menggunakan jendela cetak browser sehingga <strong>semua driver printer yang sudah terinstall</strong> di Windows, macOS, atau Linux langsung muncul dan bisa dipilih tanpa aplikasi tambahan.
            </p>
            <button
              type="button"
              onClick={handleTestPrint}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all active:scale-95 shrink-0 inline-flex items-center justify-center gap-1.5 shadow-sm"
            >
              <Printer className="w-3.5 h-3.5" /> Tes Cetak Browser
            </button>
          </div>
        )}

        {/* ELECTRON DESKTOP (NATIVE WINDOWS PRINTER DRIVERS) */}
        {cfg.mode === 'desktop' && (
          <div className="space-y-3">
            {!desktopMode ? (
              <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-3 text-[11px] flex items-start gap-2 leading-relaxed">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Saat ini aplikasi berjalan di browser web. Mode <strong>Driver Windows (Otomatis)</strong> aktif secara otomatis saat Anda membuka aplikasi versi <strong>Windows (.EXE)</strong> — langsung membaca semua driver printer Windows tanpa perlu QZ Tray. Untuk mencetak dari browser sekarang, pilih <strong>Dialog Browser</strong> atau <strong>QZ Tray</strong>.
                </span>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] text-slate-600 leading-relaxed max-w-xl">
                    Aplikasi desktop <strong>.EXE</strong> membaca langsung daftar driver printer yang terinstall di Windows <strong>tanpa perlu QZ Tray</strong> atau konfigurasi tambahan.
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleLoadDesktopPrinters(false)}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold rounded-xl transition-all active:scale-95 inline-flex items-center gap-1.5 shadow-sm"
                    >
                      {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                      Refresh Driver
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleTestPrint}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold rounded-xl transition-all active:scale-95 inline-flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" /> Tes Cetak
                    </button>
                  </div>
                </div>

                {desktopPrinters.length > 0 ? (
                  <div className="space-y-2 pt-1">
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      Driver Printer Windows Terdeteksi ({desktopPrinters.length})
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {desktopPrinters.map((printer) => {
                        const selected = cfg.selectedPrinterName === printer.name;
                        return (
                          <button
                            key={printer.name}
                            type="button"
                            onClick={() => {
                              updateConfig({ selectedPrinterName: printer.name });
                              setFeedback({
                                type: 'success',
                                message: `Driver aktif diatur ke: ${printer.displayName || printer.name}`,
                              });
                            }}
                            className={`text-left px-3 py-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                              selected
                                ? 'bg-blue-50 border-blue-500 text-blue-900'
                                : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <Printer className={`w-4 h-4 shrink-0 ${selected ? 'text-blue-600' : 'text-slate-400'}`} />
                              <div className="min-w-0">
                                <p className="text-xs font-bold truncate">{printer.displayName || printer.name}</p>
                                {printer.isDefault && (
                                  <span className="text-[9px] font-bold text-emerald-700 uppercase tracking-wider">
                                    Default Sistem
                                  </span>
                                )}
                              </div>
                            </div>
                            {selected && <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    Belum ada driver printer terdeteksi. Pastikan printer sudah terinstall di Control Panel Windows lalu klik <strong>Refresh Driver</strong>.
                  </p>
                )}
              </>
            )}
          </div>
        )}

        {/* QZ TRAY (REAL OS DRIVER ENUMERATION) */}
        {cfg.mode === 'qz' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] text-slate-600 leading-relaxed max-w-xl">
                Karena keamanan browser membatasi akses langsung ke driver OS, mode ini memakai jembatan resmi <strong>QZ Tray</strong> di komputer Anda untuk membaca seluruh driver printer terinstall dan mencetak otomatis tanpa dialog.
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleConnectQz}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold rounded-xl transition-all active:scale-95 inline-flex items-center gap-1.5 shadow-sm"
                >
                  {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  {liveState.qzConnected ? 'Refresh Driver' : 'Hubungkan & Baca Driver'}
                </button>
                {liveState.qzConnected && (
                  <>
                    <button
                      type="button"
                      disabled={isBusy || !cfg.selectedPrinterName}
                      onClick={handleTestPrint}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold rounded-xl transition-all active:scale-95 inline-flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" /> Tes Cetak
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleDisconnectQz}
                      className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold rounded-xl transition-all inline-flex items-center gap-1.5"
                    >
                      <Unplug className="w-3.5 h-3.5" /> Putuskan
                    </button>
                  </>
                )}
              </div>
            </div>

            {!liveState.qzConnected && (
              <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-3 text-[10px] text-blue-900 space-y-1">
                <p className="font-bold text-blue-950">Cara mengaktifkan pembacaan driver otomatis:</p>
                <ol className="list-decimal list-inside space-y-0.5 leading-relaxed">
                  <li>
                    Install dan jalankan aplikasi <strong>QZ Tray</strong> di komputer kasir:{' '}
                    <a
                      href="https://qz.io/download/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline font-bold inline-flex items-center gap-0.5"
                    >
                      qz.io/download <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </li>
                  <li>Pastikan ikon QZ Tray aktif di system tray pojok kanan bawah.</li>
                  <li>
                    Klik <strong>Hubungkan & Baca Driver</strong>, lalu klik <strong>Allow</strong> pada popup izin QZ Tray.
                  </li>
                </ol>
              </div>
            )}

            {/* Real OS Printer Driver List */}
            {qzPrinters.length > 0 && (
              <div className="space-y-2 pt-1">
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  Driver Printer Terdeteksi ({qzPrinters.length})
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {qzPrinters.map((printerName) => {
                    const selected = cfg.selectedPrinterName === printerName;
                    const isOsDefault = qzDefaultPrinter === printerName;
                    return (
                      <button
                        key={printerName}
                        type="button"
                        onClick={() => {
                          updateConfig({ selectedPrinterName: printerName });
                          setFeedback({
                            type: 'success',
                            message: `Driver aktif diatur ke: ${printerName}`,
                          });
                        }}
                        className={`text-left px-3 py-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                          selected
                            ? 'bg-blue-50 border-blue-500 text-blue-900'
                            : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Printer className={`w-4 h-4 shrink-0 ${selected ? 'text-blue-600' : 'text-slate-400'}`} />
                          <div className="min-w-0">
                            <p className="text-xs font-bold truncate">{printerName}</p>
                            {isOsDefault && (
                              <span className="text-[9px] font-bold text-emerald-700 uppercase tracking-wider">
                                Default Sistem
                              </span>
                            )}
                          </div>
                        </div>
                        {selected && <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {liveState.qzConnected && qzPrinters.length === 0 && cfg.selectedPrinterName && (
              <p className="text-[11px] text-slate-600">
                Driver tersimpan sebelumnya: <strong>{cfg.selectedPrinterName}</strong>
              </p>
            )}
          </div>
        )}

        {/* WEBUSB */}
        {cfg.mode === 'webusb' && (
          <div className="space-y-3">
            {!support.webusb && (
              <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-3 text-[11px] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Browser ini tidak mendukung <strong>WebUSB</strong>. Gunakan <strong>Google Chrome</strong> atau <strong>Microsoft Edge</strong> versi desktop, atau pilih mode Dialog Browser / QZ Tray.
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] text-slate-600 max-w-xl">
                Status:{' '}
                <strong className="text-slate-800">
                  {liveState.usbConnectedName || cfg.usbDeviceName || 'Belum ada printer USB dipilih'}
                </strong>
                {!liveState.usbConnectedName && cfg.usbDeviceName && (
                  <span className="text-slate-400"> (perlu dihubungkan ulang)</span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isBusy || !support.webusb}
                  onClick={() => handleConnectUsb()}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-all inline-flex items-center gap-1.5"
                >
                  {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Usb className="w-3.5 h-3.5" />}
                  Pilih Printer USB
                </button>
                {liveState.usbConnectedName && (
                  <>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleTestPrint}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" /> Tes Cetak
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleDisconnectUsb}
                      className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold rounded-xl inline-flex items-center gap-1.5"
                    >
                      <Unplug className="w-3.5 h-3.5" /> Putuskan
                    </button>
                  </>
                )}
              </div>
            </div>

            {pairedUsb.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  Perangkat USB Pernah Diizinkan
                </p>
                <div className="flex flex-wrap gap-2">
                  {pairedUsb.map((d) => (
                    <button
                      key={`${d.vendorId}-${d.productId}`}
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleConnectUsb({ vendorId: d.vendorId, productId: d.productId })}
                      className="px-3 py-1.5 bg-white border border-slate-200 hover:border-blue-400 rounded-lg text-[11px] font-bold text-slate-700 inline-flex items-center gap-1.5 transition-all"
                    >
                      <Usb className="w-3.5 h-3.5 text-blue-600" />
                      {d.productName}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* WEBSERIAL */}
        {cfg.mode === 'webserial' && (
          <div className="space-y-3">
            {!support.webserial && (
              <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-3 text-[11px] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Browser ini tidak mendukung <strong>Web Serial</strong>. Gunakan <strong>Google Chrome</strong> atau <strong>Microsoft Edge</strong> versi desktop.
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Baud Rate:</label>
                <select
                  value={cfg.serialBaudRate || 9600}
                  onChange={(e) => updateConfig({ serialBaudRate: Number(e.target.value) })}
                  className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800"
                >
                  {[9600, 19200, 38400, 115200].map((rate) => (
                    <option key={rate} value={rate}>
                      {rate}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isBusy || !support.webserial}
                  onClick={handleConnectSerial}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5"
                >
                  {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Cable className="w-3.5 h-3.5" />}
                  Pilih Port Serial / COM
                </button>
                {liveState.serialConnected && (
                  <>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleTestPrint}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" /> Tes Cetak
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleDisconnectSerial}
                      className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold rounded-xl inline-flex items-center gap-1.5"
                    >
                      <Unplug className="w-3.5 h-3.5" /> Putuskan
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* WEBBLUETOOTH */}
        {cfg.mode === 'webbluetooth' && (
          <div className="space-y-3">
            {!support.webbluetooth && (
              <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-3 text-[11px] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Browser ini tidak mendukung <strong>Web Bluetooth</strong>. Gunakan <strong>Google Chrome</strong> atau <strong>Microsoft Edge</strong> melalui HTTPS.
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] text-slate-600">
                Status:{' '}
                <strong className="text-slate-800">
                  {liveState.bluetoothConnectedName || cfg.bluetoothDeviceName || 'Belum ada printer Bluetooth dipilih'}
                </strong>
                {!liveState.bluetoothConnectedName && cfg.bluetoothDeviceName && (
                  <span className="text-slate-400"> (perlu dihubungkan ulang)</span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isBusy || !support.webbluetooth}
                  onClick={handleConnectBluetooth}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5"
                >
                  {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bluetooth className="w-3.5 h-3.5" />}
                  Cari Printer Bluetooth
                </button>
                {liveState.bluetoothConnectedName && (
                  <>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleTestPrint}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" /> Tes Cetak
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleDisconnectBluetooth}
                      className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold rounded-xl inline-flex items-center gap-1.5"
                    >
                      <Unplug className="w-3.5 h-3.5" /> Putuskan
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Thermal ESC/POS Paper Options */}
        {isThermalMode && (
          <div className="pt-3 border-t border-slate-200/60 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Lebar Kertas:</span>
              {[
                { val: 58 as const, label: '58mm (32 kol)' },
                { val: 80 as const, label: '80mm (48 kol)' },
              ].map((w) => (
                <button
                  key={w.val}
                  type="button"
                  onClick={() => updateConfig({ thermalWidth: w.val })}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                    (cfg.thermalWidth || 58) === w.val
                      ? 'bg-blue-600 text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2 cursor-pointer text-[11px] font-bold text-slate-700 select-none">
              <input
                type="checkbox"
                checked={cfg.autoCut !== false}
                onChange={(e) => updateConfig({ autoCut: e.target.checked })}
                className="w-4 h-4 accent-blue-600 rounded"
              />
              Potong Kertas Otomatis (Auto-Cut)
            </label>
          </div>
        )}

        {/* Auto Print Direct Toggle */}
        {cfg.mode !== 'browser' && (
          <div className="pt-3 border-t border-slate-200/60 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-slate-800">Cetak Langsung Tanpa Dialog Browser</p>
              <p className="text-[10px] text-slate-500">
                Saat tombol Cetak Nota ditekan, nota langsung dikirim ke printer yang terhubung di atas.
              </p>
            </div>
            <button
              type="button"
              onClick={() => updateConfig({ autoPrintDirect: !cfg.autoPrintDirect })}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                cfg.autoPrintDirect !== false ? 'bg-blue-600' : 'bg-slate-200'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                  cfg.autoPrintDirect !== false ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        )}

        {/* Inline Status Feedback */}
        {feedback && (
          <div
            className={`rounded-xl px-3 py-2 text-[11px] font-semibold flex items-start gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : feedback.type === 'error'
                ? 'bg-red-50 border border-red-200 text-red-700'
                : 'bg-blue-50 border border-blue-100 text-blue-800'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}
      </div>

      {/* Portal test print slip outside #root so @media print can print it cleanly */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div id="test-print-area">
            <div className="max-w-md mx-auto border-2 border-dashed border-slate-900 rounded-xl p-6 text-slate-900 bg-white">
              <h2 className="text-lg font-black tracking-tight uppercase mb-1">
                {settings.name || 'KasirPro Elite'}
              </h2>
              {settings.address && <p className="text-xs text-slate-700">{settings.address}</p>}
              {settings.phone && <p className="text-xs text-slate-700 mb-3">WA: {settings.phone}</p>}
              <div className="border-t border-b border-dashed border-slate-400 py-3 my-3 space-y-1 text-xs">
                <p className="text-sm font-black uppercase tracking-wide text-emerald-700">
                  TES CETAK BERHASIL
                </p>
                <p>
                  <strong>Mode Printer:</strong> {getActivePrinterLabel(cfg)}
                </p>
                <p>
                  <strong>Waktu Cetak:</strong> {new Date().toLocaleString('id-ID')}
                </p>
              </div>
              <p className="text-xs text-slate-600">
                Jika halaman ini tercetak dengan jelas, koneksi printer sudah siap digunakan untuk mencetak nota penjualan.
              </p>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
};

export default PrinterSettingsSection;
