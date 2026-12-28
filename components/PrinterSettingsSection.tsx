import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bluetooth,
  Check,
  CheckCircle2,
  HardDrive,
  Loader2,
  Maximize2,
  Minimize2,
  Monitor,
  Printer,
  RectangleHorizontal,
  RectangleVertical,
  RefreshCw,
  Ruler,
  Usb,
  AlertCircle,
  Unplug,
} from 'lucide-react';
import { PaperOrientation, PaperSize, PrinterConfig, PrinterConnectionMode, StoreSettings } from '../types';
import {
  connectBluetoothPrinter,
  connectUsbPrinter,
  disconnectBluetoothPrinter,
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
  t?: Record<string, any>;
}

const DEFAULT_PRINTER_CONFIG: PrinterConfig = {
  mode: 'browser',
  autoPrintDirect: true,
  thermalWidth: 58,
  autoCut: true,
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
    desc: 'Membaca langsung semua driver printer di Windows & cetak langsung.',
    badge: 'Desktop .EXE',
    icon: HardDrive,
  },
  {
    id: 'webusb',
    label: 'Thermal USB',
    desc: 'Hubungkan printer struk thermal ESC/POS langsung lewat kabel USB.',
    badge: 'Chrome / Edge',
    icon: Usb,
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
  t = {} as Record<string, any>,
}) => {
  const rawCfg = { ...DEFAULT_PRINTER_CONFIG, ...(settings.printerConfig || {}) };
  const normalizedMode: PrinterConnectionMode =
    rawCfg.mode === 'desktop' || rawCfg.mode === 'webusb' || rawCfg.mode === 'webbluetooth'
      ? rawCfg.mode
      : 'browser';
  const cfg: PrinterConfig = { ...rawCfg, mode: normalizedMode };

  const support = getPrinterApiSupport();
  const desktopMode = isDesktopApp();
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [desktopPrinters, setDesktopPrinters] = useState<DesktopPrinterInfo[]>([]);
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
        mode:
          prev.printerConfig?.mode === 'desktop' ||
          prev.printerConfig?.mode === 'webusb' ||
          prev.printerConfig?.mode === 'webbluetooth'
            ? prev.printerConfig.mode
            : 'browser',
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
    if (cfg.mode === 'webusb') return Boolean(liveState.usbConnectedName);
    if (cfg.mode === 'webbluetooth') return Boolean(liveState.bluetoothConnectedName);
    return false;
  };

  const handleModeChange = (mode: PrinterConnectionMode) => {
    setFeedback(null);
    updateConfig({ mode });
    const modeLabel = MODE_OPTIONS.find((m) => m.id === mode)?.label || mode;
    onAddActivityLog('Ubah Metode Printer', `Metode printer diubah menjadi "${modeLabel}".`, 'system');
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
  const isStandardPaperMode = cfg.mode === 'browser' || cfg.mode === 'desktop';
  const isThermalMode = cfg.mode === 'webusb' || cfg.mode === 'webbluetooth';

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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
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
                  Saat ini aplikasi berjalan di browser web. Mode <strong>Driver Windows (Otomatis)</strong> aktif secara otomatis saat Anda membuka aplikasi versi <strong>Windows (.EXE)</strong> — langsung membaca semua driver printer Windows. Untuk mencetak dari browser sekarang, pilih <strong>Dialog Browser</strong>.
                </span>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] text-slate-600 leading-relaxed max-w-xl">
                    Aplikasi desktop <strong>.EXE</strong> membaca langsung daftar driver printer yang terinstall di Windows tanpa konfigurasi tambahan.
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

        {/* WEBUSB */}
        {cfg.mode === 'webusb' && (
          <div className="space-y-3">
            {!support.webusb && (
              <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-3 text-[11px] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Browser ini tidak mendukung <strong>WebUSB</strong>. Gunakan <strong>Google Chrome</strong> atau <strong>Microsoft Edge</strong> versi desktop, atau pilih mode Dialog Browser / Driver Windows (Otomatis).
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

      {/* Menu Ukuran Kertas di bawah menu koneksi */}
      {isStandardPaperMode && (
        <div className="bg-slate-50/50 rounded-2xl p-4 border border-slate-100 space-y-4 animate-in fade-in duration-200">
          <div>
            <h4 className="text-xs font-black text-slate-700 uppercase tracking-widest flex items-center gap-1.5">
              <Ruler className="w-4 h-4 text-blue-600 shrink-0" /> Ukuran Kertas Nota
            </h4>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Pilih ukuran dan orientasi kertas untuk pratinjau nota, cetak printer, ekspor PDF, dan JPG.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {(
              [
                {
                  id: 'A4',
                  label: 'A4',
                  desc: (settings.paperOrientation || 'portrait') === 'landscape' ? '297 × 210 mm' : '210 × 297 mm',
                },
                {
                  id: 'A5',
                  label: 'A5',
                  desc: (settings.paperOrientation || 'portrait') === 'landscape' ? '210 × 148 mm' : '148 × 210 mm',
                },
                { id: 'Thermal', label: '80mm', desc: 'Thermal 80 mm' },
                { id: 'Thermal50', label: '50mm', desc: 'Thermal 50 mm' },
                { id: 'Custom', label: 'Custom', desc: 'Ukuran Bebas (mm)' },
              ] as Array<{ id: PaperSize; label: string; desc: string }>
            ).map((item) => {
              const active = (settings.paperSize || 'A4') === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSettings((prev) => ({ ...prev, paperSize: item.id }));
                    onAddActivityLog(
                      'Ubah Ukuran Kertas',
                      `Administrator mengubah ukuran kertas nota menjadi ${item.label} (${item.desc}).`,
                      'system'
                    );
                  }}
                  className={`text-left rounded-2xl p-3 border-2 transition-all active:scale-[0.98] flex items-center justify-between gap-2 ${
                    active
                      ? 'border-blue-600 bg-blue-50/70 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="min-w-0">
                    <p className={`text-xs font-black ${active ? 'text-blue-700' : 'text-slate-800'}`}>{item.label}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5 truncate">{item.desc}</p>
                  </div>
                  {active && (
                    <div className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Orientasi Kertas & Mode Tinggi A4/A5 (berdampingan) */}
          <div className="pt-2 border-t border-slate-200/60 grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Kiri: Orientasi Kertas Portrait & Landscape */}
            <div className="space-y-2">
              <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                Orientasi Kertas (Portrait / Landscape)
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    {
                      id: 'portrait',
                      label: 'Portrait',
                      desc: 'Tegak / Vertikal',
                      icon: RectangleVertical,
                    },
                    {
                      id: 'landscape',
                      label: 'Landscape',
                      desc: 'Mendatar / Horizontal',
                      icon: RectangleHorizontal,
                    },
                  ] as Array<{
                    id: PaperOrientation;
                    label: string;
                    desc: string;
                    icon: React.FC<{ className?: string }>;
                  }>
                ).map((ori) => {
                  const Icon = ori.icon;
                  const active = (settings.paperOrientation || 'portrait') === ori.id;
                  return (
                    <button
                      key={ori.id}
                      type="button"
                      onClick={() => {
                        setSettings((prev) => ({ ...prev, paperOrientation: ori.id }));
                        onAddActivityLog(
                          'Ubah Orientasi Kertas',
                          `Administrator mengubah orientasi kertas menjadi ${ori.label} (${ori.desc}).`,
                          'system'
                        );
                      }}
                      className={`text-left rounded-2xl p-3 border-2 transition-all active:scale-[0.98] flex items-center justify-between gap-2 ${
                        active
                          ? 'border-blue-600 bg-blue-50/70 shadow-sm'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className={`text-xs font-black ${active ? 'text-blue-700' : 'text-slate-800'}`}>{ori.label}</p>
                          <p className="text-[10px] text-slate-500 truncate">{ori.desc}</p>
                        </div>
                      </div>
                      {active && (
                        <div className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Kanan: Tinggi Kertas A4 & A5 Setengah/Ikuti Isi vs Full (khusus Portrait) */}
            {(() => {
              const activePaper = settings.paperSize || 'A4';
              const isPortrait = (settings.paperOrientation || 'portrait') === 'portrait';
              const isA4OrA5Portrait = isPortrait && (activePaper === 'A4' || activePaper === 'A5');
              const isFullPage = Boolean(settings.paperFullPage);

              return (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      Tinggi Kertas A4 &amp; A5 (Setengah / Full)
                    </p>
                    {!isA4OrA5Portrait && (
                      <span className="text-[9px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                        Khusus A4 / A5 Portrait
                      </span>
                    )}
                  </div>
                  <div className={`grid grid-cols-2 gap-2.5 ${!isA4OrA5Portrait ? 'opacity-50' : ''}`}>
                    {[
                      {
                        full: false,
                        label: 'Ikuti Isi Nota',
                        desc: 'Mati • Sesuai isi nota',
                        icon: Minimize2,
                      },
                      {
                        full: true,
                        label: 'Full Kertas',
                        desc: activePaper === 'A5' ? 'Penuh • 148 × 210 mm' : 'Penuh • 210 × 297 mm',
                        icon: Maximize2,
                      },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      const active = isFullPage === opt.full;
                      return (
                        <button
                          key={String(opt.full)}
                          type="button"
                          disabled={!isA4OrA5Portrait}
                          onClick={() => {
                            setSettings((prev) => ({ ...prev, paperFullPage: opt.full }));
                            onAddActivityLog(
                              'Ubah Mode Tinggi Kertas',
                              `Administrator mengubah tinggi kertas ${activePaper} Portrait menjadi ${opt.label}.`,
                              'system'
                            );
                          }}
                          className={`text-left rounded-2xl p-3 border-2 transition-all flex items-center justify-between gap-2 ${
                            isA4OrA5Portrait ? 'active:scale-[0.98]' : 'cursor-not-allowed'
                          } ${
                            active
                              ? 'border-blue-600 bg-blue-50/70 shadow-sm'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className={`text-xs font-black ${active ? 'text-blue-700' : 'text-slate-800'}`}>{opt.label}</p>
                              <p className="text-[10px] text-slate-500 truncate">{opt.desc}</p>
                            </div>
                          </div>
                          {active && (
                            <div className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>

          {(settings.paperSize || 'A4') === 'Custom' && (
            <div className="bg-white rounded-xl p-3.5 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 animate-in fade-in duration-200">
              <div>
                <label className="block text-[10px] font-black text-slate-500 mb-1.5 uppercase tracking-widest">
                  {t.width || 'Lebar (mm)'}
                </label>
                <input
                  type="number"
                  min={30}
                  max={500}
                  value={settings.savedCustomSize?.width ?? 100}
                  onChange={(e) => {
                    const raw = parseInt(e.target.value, 10);
                    const width = Number.isNaN(raw) ? 100 : Math.max(30, Math.min(500, raw));
                    setSettings((prev) => ({
                      ...prev,
                      savedCustomSize: {
                        width,
                        height: prev.savedCustomSize?.height ?? 150,
                      },
                    }));
                  }}
                  className="w-full px-3 py-2 bg-slate-50 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-blue-100 font-bold text-slate-900 text-sm shadow-2xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-500 mb-1.5 uppercase tracking-widest">
                  {t.height || 'Tinggi (mm)'}
                </label>
                <input
                  type="number"
                  min={30}
                  max={500}
                  value={settings.savedCustomSize?.height ?? 150}
                  onChange={(e) => {
                    const raw = parseInt(e.target.value, 10);
                    const height = Number.isNaN(raw) ? 150 : Math.max(30, Math.min(500, raw));
                    setSettings((prev) => ({
                      ...prev,
                      savedCustomSize: {
                        width: prev.savedCustomSize?.width ?? 100,
                        height,
                      },
                    }));
                  }}
                  className="w-full px-3 py-2 bg-slate-50 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-blue-100 font-bold text-slate-900 text-sm shadow-2xs"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Ukuran Kertas Thermal Khusus Mode Thermal USB / Thermal Bluetooth */}
      {isThermalMode && (
        <div className="bg-slate-50/50 rounded-2xl p-4 border border-slate-100 space-y-3 animate-in fade-in duration-200">
          <div>
            <h4 className="text-xs font-black text-slate-700 uppercase tracking-widest flex items-center gap-1.5">
              <Ruler className="w-4 h-4 text-blue-600 shrink-0" /> Ukuran Kertas Thermal
            </h4>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Atur lebar gulungan kertas thermal dan pemotongan otomatis untuk printer struk USB / Bluetooth.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { val: 58 as const, label: '58mm (32 kol)' },
                { val: 80 as const, label: '80mm (48 kol)' },
              ].map((w) => {
                const active = (cfg.thermalWidth || 58) === w.val;
                return (
                  <button
                    key={w.val}
                    type="button"
                    onClick={() => updateConfig({ thermalWidth: w.val })}
                    className={`px-3.5 py-2 rounded-xl border-2 text-xs font-black transition-all inline-flex items-center gap-2 ${
                      active
                        ? 'border-blue-600 bg-blue-50/70 text-blue-700 shadow-2xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span>{w.label}</span>
                    {active && <Check className="w-3.5 h-3.5 text-blue-600 stroke-[3]" />}
                  </button>
                );
              })}
            </div>

            <label className="flex items-center gap-2 cursor-pointer text-[11px] font-bold text-slate-700 select-none bg-white px-3 py-2 rounded-xl border border-slate-200">
              <input
                type="checkbox"
                checked={cfg.autoCut !== false}
                onChange={(e) => updateConfig({ autoCut: e.target.checked })}
                className="w-4 h-4 accent-blue-600 rounded"
              />
              Potong Kertas Otomatis (Auto-Cut)
            </label>
          </div>
        </div>
      )}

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
