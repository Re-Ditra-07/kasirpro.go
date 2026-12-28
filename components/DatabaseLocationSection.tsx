import React, { useState, useRef } from 'react';
import { ActivityLog, Product, StoreSettings, Transaction } from '../types';
import {
  DatabasePayload,
  DatabaseLocationStatus,
  isDesktopDatabaseAvailable,
  isValidKasirProDatabaseObject,
} from '../utils/databaseStorage';
import {
  FolderOpen,
  FileJson,
  HardDrive,
  RotateCcw,
  Check,
  AlertTriangle,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';

interface DatabaseLocationSectionProps {
  products: Product[];
  transactions: Transaction[];
  settings: StoreSettings;
  activityLogs: ActivityLog[];
  dbStatus: DatabaseLocationStatus | null;
  onDbStatusChange: (status: DatabaseLocationStatus) => void;
  onApplyLoadedData: (data: DatabasePayload, sourceLabel: string) => void;
  onAddActivityLog: (action: string, details: string, category: 'product' | 'transaction' | 'system') => void;
}

const DatabaseLocationSection: React.FC<DatabaseLocationSectionProps> = ({
  products,
  transactions,
  settings,
  activityLogs,
  dbStatus,
  onDbStatusChange,
  onApplyLoadedData,
  onAddActivityLog,
}) => {
  const isDesktop = isDesktopDatabaseAvailable();
  const [isBusy, setIsBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const browserFileInputRef = useRef<HTMLInputElement>(null);

  const buildCurrentPayload = (): DatabasePayload => ({
    app: 'KasirPro Elite',
    version: '1.0',
    timestamp: new Date().toISOString(),
    products,
    transactions,
    settings,
    activityLogs,
  });

  const handleChooseFolder = async () => {
    if (!isDesktop || !window.desktopDatabase) return;
    setIsBusy(true);
    setStatusMessage(null);
    try {
      const res = await window.desktopDatabase.chooseFolder(buildCurrentPayload());
      if (res.canceled) return;
      if (!res.ok) {
        setStatusMessage({ type: 'error', text: res.error || 'Gagal mengatur folder database.' });
        return;
      }

      onDbStatusChange(res);
      if (res.action === 'loaded' && res.data) {
        onApplyLoadedData(res.data, res.filePath);
        setStatusMessage({
          type: 'success',
          text: `Database ditemukan di folder & langsung dimuat (${res.data.products.length} produk, ${res.data.transactions.length} transaksi).`,
        });
      } else {
        onAddActivityLog(
          'Ubah Lokasi Database',
          `Menyimpan dan memindahkan lokasi database aktif ke folder: ${res.folderPath}`,
          'system'
        );
        setStatusMessage({
          type: 'success',
          text: `Lokasi database aktif dipindahkan dan disimpan ke: ${res.filePath}`,
        });
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Terjadi kesalahan saat memilih folder.' });
    } finally {
      setIsBusy(false);
    }
  };

  const handleChooseFileDesktop = async () => {
    if (!isDesktop || !window.desktopDatabase) return;
    setIsBusy(true);
    setStatusMessage(null);
    try {
      const res = await window.desktopDatabase.chooseFile();
      if (res.canceled) return;
      if (!res.ok || !res.data) {
        setStatusMessage({ type: 'error', text: res.error || 'Gagal memuat file database.' });
        return;
      }

      onDbStatusChange(res);
      onApplyLoadedData(res.data, res.filePath);
      setStatusMessage({
        type: 'success',
        text: `File database berhasil dimuat & diaktifkan (${res.data.products.length} produk, ${res.data.transactions.length} transaksi).`,
      });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Gagal membaca file JSON.' });
    } finally {
      setIsBusy(false);
    }
  };

  const handleBrowserFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMessage(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const raw = event.target?.result;
        if (typeof raw !== 'string') throw new Error('Format file tidak didukung.');
        const parsed = JSON.parse(raw);
        if (!isValidKasirProDatabaseObject(parsed)) {
          throw new Error('File JSON tidak valid (tidak mengandung data produk & transaksi KasirPro).');
        }
        onApplyLoadedData(parsed, file.name);
        setStatusMessage({
          type: 'success',
          text: `File "${file.name}" berhasil dimuat (${parsed.products.length} produk, ${parsed.transactions.length} transaksi).`,
        });
      } catch (err: any) {
        setStatusMessage({ type: 'error', text: err?.message || 'Gagal membaca file database.' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleUseAppDir = async () => {
    if (!isDesktop || !window.desktopDatabase) return;
    setIsBusy(true);
    setStatusMessage(null);
    try {
      const res = await window.desktopDatabase.useAppDir(buildCurrentPayload());
      if (!res.ok) {
        setStatusMessage({ type: 'error', text: res.error || 'Gagal kembali ke lokasi aplikasi.' });
        return;
      }
      onDbStatusChange(res);
      if (res.action === 'loaded' && res.data) {
        onApplyLoadedData(res.data, res.filePath);
        setStatusMessage({
          type: 'success',
          text: `Lokasi dikembalikan ke folder aplikasi (.exe) & data dimuat (${res.data.products.length} produk, ${res.data.transactions.length} transaksi).`,
        });
      } else {
        onAddActivityLog(
          'Lokasi Database Default (.exe)',
          `Lokasi database dikembalikan mengikuti folder aplikasi: ${res.filePath}`,
          'system'
        );
        setStatusMessage({
          type: 'success',
          text: `Database kini mengikuti folder aplikasi (.exe): ${res.filePath}`,
        });
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Gagal mengatur lokasi aplikasi.' });
    } finally {
      setIsBusy(false);
    }
  };

  const handleOpenFolder = async () => {
    if (!isDesktop || !window.desktopDatabase) return;
    const res = await window.desktopDatabase.openFolder();
    if (!res.ok && res.error) {
      setStatusMessage({ type: 'error', text: res.error });
    }
  };

  return (
    <section className="space-y-4 border-t border-slate-100 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-50 pb-2">
        <div className="flex items-center gap-2.5">
          <HardDrive className="w-5 h-5 text-blue-600 shrink-0" />
          <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Lokasi Database</h3>
        </div>
        <span
          className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
            isDesktop
              ? dbStatus?.mode === 'custom'
                ? 'bg-indigo-100 text-indigo-700'
                : 'bg-emerald-100 text-emerald-700'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          {isDesktop
            ? dbStatus?.mode === 'custom'
              ? 'Lokasi Kustom'
              : 'Ikuti Lokasi Aplikasi (.exe)'
            : 'Mode Browser'}
        </span>
      </div>

      <p className="text-[11px] text-slate-500 leading-relaxed">
        Secara bawaan saat dijalankan sebagai aplikasi desktop <b>(.exe)</b>, file database (
        <span className="font-mono font-bold text-slate-700">kasirpro_database.json</span>) otomatis mengikuti folder tempat aplikasi berada. Anda juga dapat memilih folder atau file <span className="font-mono font-bold text-slate-700">.json</span> lain untuk langsung memuat dan menyinkronkan data aplikasi.
      </p>

      {/* Lokasi aktif saat ini */}
      <div className="bg-slate-50/70 border border-slate-200/80 rounded-xl p-3.5 space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
            {isDesktop ? 'File Database Aktif:' : 'Penyimpanan Saat Ini:'}
          </span>
          {isDesktop && dbStatus?.folderPath && (
            <button
              type="button"
              onClick={handleOpenFolder}
              className="text-[10px] font-bold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 w-fit"
            >
              <ExternalLink className="w-3 h-3" /> Buka Folder
            </button>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg px-3 py-2 font-mono text-[11px] text-slate-700 break-all select-all">
          {isDesktop
            ? dbStatus?.filePath || 'Menyiapkan jalur file database...'
            : 'Penyimpanan lokal browser (Otomatis menggunakan file kasirpro_database.json di sebelah file .exe saat aplikasi desktop dijalankan)'}
        </div>

        {isDesktop && dbStatus?.isFallbackUserData && (
          <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 font-medium">
            Folder aplikasi (<span className="font-mono">{dbStatus.exeDir}</span>) tidak memiliki izin tulis, sehingga database sementara disimpan di folder data pengguna Windows. Pilih folder lain (misal di drive D:) atau pindahkan file aplikasi ke folder yang bisa ditulis.
          </p>
        )}
      </div>

      {/* Tombol Aksi */}
      <div className="flex flex-wrap gap-2.5">
        {isDesktop ? (
          <>
            <button
              type="button"
              disabled={isBusy}
              onClick={handleChooseFolder}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-xs rounded-lg shadow-sm transition-all inline-flex items-center gap-1.5 active:scale-95"
            >
              {isBusy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <FolderOpen className="w-3.5 h-3.5" />}
              Pilih Folder Database
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={handleChooseFileDesktop}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold text-xs rounded-lg shadow-sm transition-all inline-flex items-center gap-1.5 active:scale-95"
            >
              <FileJson className="w-3.5 h-3.5" />
              Pilih File Database (.json)
            </button>

            {dbStatus?.mode === 'custom' && (
              <button
                type="button"
                disabled={isBusy}
                onClick={handleUseAppDir}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-700 font-bold text-xs rounded-lg border border-slate-200 transition-all inline-flex items-center gap-1.5 active:scale-95"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Ikuti Lokasi Aplikasi (.exe)
              </button>
            )}
          </>
        ) : (
          <>
            <input
              ref={browserFileInputRef}
              type="file"
              accept=".json"
              onChange={handleBrowserFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => browserFileInputRef.current?.click()}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg shadow-sm transition-all inline-flex items-center gap-1.5 active:scale-95"
            >
              <FileJson className="w-3.5 h-3.5" />
              Muat File Database (.json)
            </button>
          </>
        )}
      </div>

      {statusMessage && (
        <div
          className={`text-xs p-3 rounded-xl border flex items-center gap-2 font-bold animate-in fade-in duration-200 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
              : 'bg-red-50 text-red-700 border-red-100'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}
    </section>
  );
};

export default DatabaseLocationSection;
