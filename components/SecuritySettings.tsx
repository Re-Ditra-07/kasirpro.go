import React, { useState } from 'react';
import { StoreSettings, Transaction, Product, ActivityLog } from '../types';
import { 
  Lock, 
  Key, 
  Eye, 
  EyeOff, 
  Check, 
  Trash2, 
  Ban, 
  Sparkles, 
  AlertTriangle,
  Download,
  Upload,
  Cloud,
  Database,
  RefreshCw,
  FileJson
} from 'lucide-react';

interface SecuritySettingsProps {
  settings: StoreSettings;
  setSettings: React.Dispatch<React.SetStateAction<StoreSettings>>;
  onResetDatabase: () => void;
  onAddActivityLog: (action: string, details: string, category: 'product' | 'transaction' | 'system') => void;
  transactions: Transaction[];
  onDeleteVoidedTransactionsByMonth: (yearMonth: string) => void;
  products: Product[];
  setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
  setTransactions: React.Dispatch<React.SetStateAction<Transaction[]>>;
  setActivityLogs: React.Dispatch<React.SetStateAction<ActivityLog[]>>;
  activityLogs: ActivityLog[];
  t: any;
}

const SecuritySettings: React.FC<SecuritySettingsProps> = ({
  settings,
  setSettings,
  onResetDatabase,
  onAddActivityLog,
  transactions,
  onDeleteVoidedTransactionsByMonth,
  products,
  setProducts,
  setTransactions,
  setActivityLogs,
  activityLogs,
  t
}) => {
  const [password, setPassword] = useState(settings.adminPassword || '1234');
  const [showPassword, setShowPassword] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Stock edit security states
  const [enableEditStock, setEnableEditStock] = useState(settings.enableEditStockPassword || false);
  const [editStockPass, setEditStockPass] = useState(settings.editStockPassword || '4321');
  const [showEditStockPass, setShowEditStockPass] = useState(false);
  const [saveStockSuccess, setSaveStockSuccess] = useState(false);

  // States for deleting voided invoices by month
  const [selectedMonthToDelete, setSelectedMonthToDelete] = useState<string | null>(null);
  const [selectedMonthCount, setSelectedMonthCount] = useState<number>(0);
  const [isVerifyOpen, setIsVerifyOpen] = useState(false);
  const [verifyPassword, setVerifyPassword] = useState('');
  const [verifyError, setVerifyError] = useState('');

  // Backup & Restore states
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState(false);
  const [isRestoreConfirmOpen, setIsRestoreConfirmOpen] = useState(false);
  const [pendingBackupData, setPendingBackupData] = useState<any>(null);
  const [restorePassword, setRestorePassword] = useState('');
  const [restorePassError, setRestorePassError] = useState('');

  const handleExportBackup = () => {
    try {
      const backupData = {
        app: 'KasirPro Elite',
        version: '1.0',
        timestamp: new Date().toISOString(),
        products,
        transactions,
        settings,
        activityLogs
      };

      const dataStr = JSON.stringify(backupData, null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      const link = document.createElement('a');
      const now = new Date();
      const dateString = now.toISOString().split('T')[0];
      const timeString = now.toTimeString().split(' ')[0].replace(/:/g, '-').substring(0, 5);
      
      link.href = url;
      link.download = `kasirpro_backup_${dateString}_${timeString}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      onAddActivityLog(
        'Ekspor Cadangan',
        'Administrator mengekspor cadangan database lengkap ke file JSON',
        'system'
      );
      alert('Pencadangan berhasil! File JSON telah diunduh. Anda bisa menyimpannya ke Google Drive, OneDrive, atau penyimpanan cloud Anda.');
    } catch (err) {
      console.error(err);
      alert('Gagal mengekspor cadangan.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportError(null);
    setImportSuccess(false);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const result = event.target?.result;
        if (typeof result !== 'string') {
          throw new Error('Format file tidak didukung');
        }

        const data = JSON.parse(result);
        
        // Validation check
        if (!data || typeof data !== 'object') {
          throw new Error('File cadangan tidak valid (bukan JSON object)');
        }
        
        if (!Array.isArray(data.products) || !Array.isArray(data.transactions)) {
          throw new Error('File cadangan tidak lengkap (tidak mengandung data produk atau transaksi)');
        }

        setPendingBackupData(data);
        setIsRestoreConfirmOpen(true);
        setRestorePassword('');
        setRestorePassError('');
      } catch (err: any) {
        setImportError(err?.message || 'Gagal membaca file cadangan');
        onAddActivityLog(
          'Gagal Impor Cadangan',
          `Gagal mengimpor file cadangan: ${err?.message || 'Format tidak valid'}`,
          'system'
        );
      }
    };

    reader.readAsText(file);
    // Clear input so same file can be selected again
    e.target.value = '';
  };

  const handleConfirmRestore = (e: React.FormEvent) => {
    e.preventDefault();
    if (restorePassword === (settings.adminPassword || '1234')) {
      if (pendingBackupData) {
        // Update states
        if (pendingBackupData.products) setProducts(pendingBackupData.products);
        if (pendingBackupData.transactions) setTransactions(pendingBackupData.transactions);
        if (pendingBackupData.settings) setSettings(pendingBackupData.settings);
        
        // Combine logs
        const restoreLog: ActivityLog = {
          id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          timestamp: new Date().toLocaleString('id-ID', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
          action: 'Impor Cadangan',
          details: 'Berhasil memulihkan database lengkap dari file cadangan JSON',
          category: 'system'
        };
        
        const newLogs = pendingBackupData.activityLogs 
          ? [restoreLog, ...pendingBackupData.activityLogs]
          : [restoreLog];
        setActivityLogs(newLogs);

        // Save directly to localStorage to guarantee instant persistence
        localStorage.setItem('kasir_pro_products', JSON.stringify(pendingBackupData.products));
        localStorage.setItem('kasir_pro_history', JSON.stringify(pendingBackupData.transactions));
        localStorage.setItem('kasir_pro_settings', JSON.stringify(pendingBackupData.settings));
        localStorage.setItem('kasir_pro_activity_logs', JSON.stringify(newLogs));

        setImportSuccess(true);
        setIsRestoreConfirmOpen(false);
        setPendingBackupData(null);
        setRestorePassword('');

        // Reload page after a short timeout to make sure everything initializes cleanly with the new data
        setTimeout(() => {
          window.location.reload();
        }, 1500);
      }
    } else {
      setRestorePassError('Password salah! Verifikasi keamanan gagal.');
    }
  };

  const handleSavePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      alert('Password tidak boleh kosong!');
      return;
    }

    setSettings(prev => ({ ...prev, adminPassword: password.trim() }));
    onAddActivityLog(
      'Ubah Password Admin',
      'Administrator mengubah password keamanan sistem',
      'system'
    );
    
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleSaveStockSecurity = (e: React.FormEvent) => {
    e.preventDefault();
    if (enableEditStock && !editStockPass.trim()) {
      alert('Sandi edit stok tidak boleh kosong jika fitur diaktifkan!');
      return;
    }
    if (enableEditStock && editStockPass.trim() === (settings.adminPassword || '1234')) {
      alert('Sandi edit stok harus berbeda dengan Password Administrator untuk alasan keamanan!');
      return;
    }

    setSettings(prev => ({
      ...prev,
      enableEditStockPassword: enableEditStock,
      editStockPassword: editStockPass.trim()
    }));

    onAddActivityLog(
      'Ubah Keamanan Stok',
      `Administrator mengatur keamanan edit stok menjadi: ${enableEditStock ? 'Aktif' : 'Nonaktif'}.`,
      'system'
    );

    setSaveStockSuccess(true);
    setTimeout(() => setSaveStockSuccess(false), 3000);
  };

  // Filter out only voided transactions
  const voidedTransactions = (transactions || []).filter(t => t.status === 'Voided');

  // Extract unique months (YYYY-MM)
  const uniqueVoidedMonths: string[] = Array.from(new Set(
    voidedTransactions.map(t => {
      return t.date.substring(0, 7); // Get "YYYY-MM"
    })
  )).sort().reverse() as string[];

  const getMonthLabel = (yearMonthStr: string) => {
    const parts = yearMonthStr.split('-');
    if (parts.length < 2) return yearMonthStr;
    const [year, month] = parts;
    const monthIdx = parseInt(month, 10) - 1;
    const indonesianMonths = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    return `${indonesianMonths[monthIdx]} ${year}`;
  };

  const handleTriggerDeleteVoided = (yearMonth: string, count: number) => {
    setSelectedMonthToDelete(yearMonth);
    setSelectedMonthCount(count);
    setIsVerifyOpen(true);
    setVerifyPassword('');
    setVerifyError('');
  };

  const handleConfirmDeleteVoided = (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyPassword === (settings.adminPassword || '1234')) {
      if (selectedMonthToDelete) {
        onDeleteVoidedTransactionsByMonth(selectedMonthToDelete);
        
        onAddActivityLog(
          'Hapus Nota Batal',
          `Menghapus permanen sebanyak ${selectedMonthCount} nota batal untuk bulan ${getMonthLabel(selectedMonthToDelete)}`,
          'transaction'
        );
        
        setIsVerifyOpen(false);
        setSelectedMonthToDelete(null);
        setVerifyPassword('');
        setVerifyError('');
      }
    } else {
      setVerifyError('Password salah! Verifikasi keamanan gagal.');
      onAddActivityLog(
        'Gagal Hapus Nota Batal',
        `Gagal memverifikasi tindakan penghapusan nota batal bulan ${selectedMonthToDelete ? getMonthLabel(selectedMonthToDelete) : ''} karena password salah.`,
        'system'
      );
    }
  };

  return (
    <div className="space-y-4 pb-6 animate-in fade-in duration-300" id="security-settings-view">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 pb-1">
        <div>
          <h1 className="text-xl md:text-2xl font-bold font-opensans text-slate-800 tracking-tight flex items-center gap-2">
            <Lock className="w-5 h-5 md:w-6 md:h-6 text-blue-600 shrink-0" />
            {t.security || 'Keamanan & Akses'}
          </h1>
          <p className="text-slate-500 text-xs mt-0.5 font-medium">Kelola kredensial administrator dan pemeliharaan data penting sistem Anda.</p>
        </div>
      </header>

      <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 space-y-6">
         {/* Seksi 1: Password Administrator */}
        <section className="space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-50 pb-2">
            <Key className="w-5 h-5 text-slate-500 shrink-0" />
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Kredensial Admin</h3>
          </div>

          <form onSubmit={handleSavePassword} className="space-y-3 max-w-md">
            <div>
              <label className="block text-[10px] font-black text-slate-500 mb-1.5 uppercase tracking-widest">Password Administrator</label>
              <div className="relative flex items-center">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Masukkan password..."
                  className="w-full pl-3 pr-10 py-2 bg-slate-50 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-blue-100 font-bold text-slate-900 text-sm shadow-sm transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 text-slate-400 hover:text-slate-600 transition-colors p-1"
                >
                  {showPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[9px] text-slate-400 mt-1 leading-tight font-medium">
                Password ini digunakan untuk memverifikasi tindakan sensitif seperti menghapus Log Aktivitas (Default: 1234).
              </p>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg shadow-lg shadow-blue-100 transition-all active:scale-95"
              >
                Simpan Password Baru
              </button>
              {saveSuccess && (
                <span className="text-xs text-emerald-600 font-bold flex items-center gap-1.5 animate-in fade-in duration-300">
                  <Check className="w-4 h-4 text-emerald-600" /> Password disimpan!
                </span>
              )}
            </div>
          </form>
        </section>

        {/* Seksi Keamanan Stok */}
        <section className="space-y-4 border-t border-slate-100 pt-5">
          <div className="flex items-center gap-2.5 border-b border-slate-50 pb-2">
            <Lock className="w-5 h-5 text-slate-500 shrink-0" />
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Keamanan Operasional & Stok</h3>
          </div>

          <form onSubmit={handleSaveStockSecurity} className="space-y-4 max-w-md">
            {/* Toggle Switch */}
            <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-100">
              <div>
                <p className="text-xs font-bold text-slate-800">Sandi Pengubahan Stok</p>
                <p className="text-[9px] text-slate-400 mt-0.5 font-medium leading-tight">
                  Minta sandi khusus saat kasir mengubah harga atau detail barang/jasa di stok.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEnableEditStock(!enableEditStock)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                  enableEditStock ? 'bg-blue-600' : 'bg-slate-200'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                    enableEditStock ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {enableEditStock && (
              <div className="space-y-1.5 animate-in slide-in-from-top-2 duration-200">
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">Sandi Khusus Edit Stok</label>
                <div className="relative flex items-center">
                  <input
                    type={showEditStockPass ? 'text' : 'password'}
                    value={editStockPass}
                    onChange={e => setEditStockPass(e.target.value)}
                    placeholder="Sandi edit stok..."
                    className="w-full pl-3 pr-10 py-2 bg-slate-50 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-blue-100 font-bold text-slate-900 text-sm shadow-sm transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditStockPass(!showEditStockPass)}
                    className="absolute right-2.5 text-slate-400 hover:text-slate-600 transition-colors p-1"
                  >
                    {showEditStockPass ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[9px] text-slate-400 mt-1 leading-tight font-medium">
                  Harus berbeda dengan Password Administrator (Default: 4321).
                </p>
              </div>
            )}

            <div className="flex items-center gap-3 pt-1">
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg shadow-lg shadow-blue-100 transition-all active:scale-95"
              >
                Simpan Aturan Stok
              </button>
              {saveStockSuccess && (
                <span className="text-xs text-emerald-600 font-bold flex items-center gap-1.5 animate-in fade-in duration-300">
                  <Check className="w-4 h-4 text-emerald-600" /> Aturan diperbarui!
                </span>
              )}
            </div>
          </form>
        </section>

        {/* Seksi 3: Hapus Nota Batal Berdasarkan Bulan */}
        <section className="space-y-4 border-t border-slate-100 pt-5">
          <div className="flex items-center gap-2.5 border-b border-slate-50 pb-2">
            <Trash2 className="w-5 h-5 text-slate-500 shrink-0" />
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Hapus Nota Batal</h3>
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Hapus riwayat nota yang telah dibatalkan (Voided) secara permanen berdasarkan bulan tertentu untuk merapikan database transaksi Anda.
          </p>

          {uniqueVoidedMonths.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {uniqueVoidedMonths.map(ym => {
                const count = voidedTransactions.filter(t => t.date.startsWith(ym)).length;
                return (
                  <div key={ym} className="bg-slate-50/50 border border-slate-100 rounded-xl p-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-800 text-sm">{getMonthLabel(ym)}</p>
                      <p className="text-[10px] text-amber-600 font-bold mt-0.5 flex items-center gap-1">
                        <Ban className="w-4 h-4 text-amber-500 shrink-0" /> {count} Nota Batal
                      </p>
                    </div>
                    <button
                      onClick={() => handleTriggerDeleteVoided(ym, count)}
                      className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 font-bold text-xs rounded-lg transition-all"
                    >
                      Hapus Nota
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-slate-50 rounded-xl p-5 text-center border border-dashed border-slate-200">
              <p className="text-xs text-slate-500 font-bold mt-1.5">Tidak ada riwayat nota batal (voided) di database.</p>
            </div>
          )}
        </section>

        {/* Seksi 4: Pencadangan & Pemulihan (Backup & Restore) */}
        <section className="space-y-4 border-t border-slate-100 pt-5">
          <div className="flex items-center gap-2.5 border-b border-slate-50 pb-2">
            <Database className="w-5 h-5 text-slate-500 shrink-0" />
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Pencadangan & Pemulihan Manual</h3>
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Amankan data transaksi, produk, log, dan pengaturan toko Anda dengan mengunduh file cadangan manual. File cadangan ini dapat Anda simpan dengan aman atau unggah ke penyimpanan cloud (seperti <b>OneDrive</b>, <b>Google Drive</b>, <b>iCloud</b>, dsb) untuk sinkronisasi antar perangkat.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
            {/* Download Backup */}
            <div className="bg-slate-50/50 border border-slate-100 rounded-xl p-4 space-y-3 flex flex-col justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
                    <Download className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-bold text-slate-800">Ekspor Cadangan (.json)</h4>
                </div>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  Unduh seluruh data database lokal Anda ke dalam satu file berkas aman. Lakukan hal ini secara berkala untuk menjaga keamanan data Anda.
                </p>
              </div>

              <button
                type="button"
                onClick={handleExportBackup}
                className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-1.5 active:scale-95"
              >
                <Download className="w-4 h-4" /> Unduh File Cadangan
              </button>
            </div>

            {/* Upload Backup */}
            <div className="bg-slate-50/50 border border-slate-100 rounded-xl p-4 space-y-3 flex flex-col justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg">
                    <Upload className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-bold text-slate-800">Impor Cadangan (.json)</h4>
                </div>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  Pulihkan data toko dari file cadangan JSON yang sebelumnya telah Anda unduh. Tindakan ini akan menimpa seluruh data saat ini.
                </p>
              </div>

              <div className="relative">
                <input
                  type="file"
                  accept=".json"
                  onChange={handleFileChange}
                  className="hidden"
                  id="backup-file-upload"
                />
                <label
                  htmlFor="backup-file-upload"
                  className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer text-center"
                >
                  <Upload className="w-4 h-4" /> Pilih & Impor Cadangan
                </label>
              </div>
            </div>
          </div>

          {importError && (
            <div className="bg-red-50 text-red-700 text-xs p-3 rounded-xl border border-red-100 flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
              <span>Gagal memulihkan cadangan: {importError}</span>
            </div>
          )}

          {importSuccess && (
            <div className="bg-emerald-50 text-emerald-700 text-xs p-3 rounded-xl border border-emerald-100 flex items-center gap-2 font-medium">
              <RefreshCw className="w-4 h-4 text-emerald-500 shrink-0 animate-spin" />
              <span>Berhasil memulihkan database! Aplikasi sedang memuat ulang halaman...</span>
            </div>
          )}

          {/* Cloud Sync Info Guide */}
          <div className="bg-gradient-to-br from-slate-50 to-blue-50/20 border border-blue-100/50 rounded-2xl p-4 space-y-2.5 mt-2">
            <div className="flex items-center gap-2 text-slate-800">
              <Cloud className="w-4.5 h-4.5 text-blue-500 shrink-0" />
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-700">Petunjuk Sinkronisasi Cloud (OneDrive / Google Drive)</h4>
            </div>
            <p className="text-[10px] text-slate-500 leading-relaxed">
              Karena KasirPro Elite beroperasi penuh secara lokal (Offline-First) untuk performa instan dan keamanan privasi maksimal, sinkronisasi cloud dilakukan secara mandiri menggunakan file cadangan:
            </p>
            <ul className="text-[10px] text-slate-500 space-y-1 pl-4 list-disc font-medium leading-relaxed">
              <li><b>Langkah 1:</b> Klik tombol <b>Unduh File Cadangan</b> di atas untuk mengekspor database toko Anda ke file JSON.</li>
              <li><b>Langkah 2:</b> Simpan/unggah file JSON tersebut ke penyimpanan awan pribadi Anda (seperti folder OneDrive atau Google Drive).</li>
              <li><b>Langkah 3:</b> Di perangkat lain, unduh file JSON dari cloud drive Anda, lalu gunakan tombol <b>Pilih & Impor Cadangan</b> untuk memulihkan seluruh data secara instan!</li>
            </ul>
          </div>
        </section>
      </div>

      {/* Security Verification Pop-up Modal for Restore Backup */}
      {isRestoreConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full shadow-2xl border border-slate-100 overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-5 text-center space-y-3">
              <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
                <FileJson className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-black text-slate-800">Verifikasi Pemulihan Data</h3>
                <p className="text-xs text-slate-400 leading-normal text-amber-700 font-medium">
                  PERINGATAN: Tindakan ini akan menimpa seluruh produk, transaksi, log aktivitas, dan pengaturan toko saat ini dengan data dari file cadangan!
                </p>
                {pendingBackupData && (
                  <div className="bg-slate-50 rounded-lg p-2.5 text-left text-[10px] text-slate-500 space-y-1 mt-2 border border-slate-100 font-medium leading-relaxed">
                    <p>📦 <b>Produk:</b> {pendingBackupData.products?.length || 0} item</p>
                    <p>📝 <b>Transaksi:</b> {pendingBackupData.transactions?.length || 0} nota</p>
                    <p>🏷️ <b>Toko:</b> {pendingBackupData.settings?.name || 'Local Store'}</p>
                    <p>🕒 <b>Dibuat Pada:</b> {pendingBackupData.timestamp ? new Date(pendingBackupData.timestamp).toLocaleString('id-ID') : 'Tidak diketahui'}</p>
                  </div>
                )}
              </div>
            </div>
            
            <form onSubmit={handleConfirmRestore} className="p-5 pt-0 space-y-3">
              <div className="space-y-1.5">
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider">Masukkan Password Administrator</label>
                <input 
                  type="password"
                  value={restorePassword}
                  onChange={(e) => {
                    setRestorePassword(e.target.value);
                    if (restorePassError) setRestorePassError('');
                  }}
                  placeholder="Masukkan password admin..."
                  className="w-full px-3 py-2 bg-slate-50 text-slate-900 rounded-lg border border-slate-100 focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all shadow-inner font-bold text-sm"
                  autoFocus
                />
                {restorePassError && (
                  <p className="text-xs text-red-500 font-bold flex items-center gap-1">
                    <AlertTriangle className="w-4 h-4 text-red-500" /> {restorePassError}
                  </p>
                )}
              </div>
              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsRestoreConfirmOpen(false);
                    setRestorePassword('');
                    setRestorePassError('');
                    setPendingBackupData(null);
                  }}
                  className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs rounded-lg transition-all"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg shadow-lg shadow-indigo-100 transition-all active:scale-95"
                >
                  Verifikasi & Pulihkan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Security Verification Pop-up Modal for Deletion of Voided Invoices */}
      {isVerifyOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full shadow-2xl border border-slate-100 overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-5 text-center space-y-3">
              <div className="w-12 h-12 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
                <Lock className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-black text-slate-800">Verifikasi Keamanan</h3>
                <p className="text-xs text-slate-400 leading-normal">
                  Tindakan ini membutuhkan verifikasi password Administrator untuk menghapus secara permanen {selectedMonthCount} nota batal di bulan {selectedMonthToDelete ? getMonthLabel(selectedMonthToDelete) : ''}.
                </p>
              </div>
            </div>
            
            <form onSubmit={handleConfirmDeleteVoided} className="p-5 pt-0 space-y-3">
              <div className="space-y-1.5">
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider">Password Administrator</label>
                <input 
                  type="password"
                  value={verifyPassword}
                  onChange={(e) => {
                    setVerifyPassword(e.target.value);
                    if (verifyError) setVerifyError('');
                  }}
                  placeholder="Masukkan password..."
                  className="w-full px-3 py-2 bg-slate-50 text-slate-900 rounded-lg border border-slate-100 focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all shadow-inner font-bold text-sm"
                  autoFocus
                />
                {verifyError && (
                  <p className="text-xs text-red-500 font-bold flex items-center gap-1">
                    <AlertTriangle className="w-4 h-4 text-red-500" /> {verifyError}
                  </p>
                )}
              </div>
              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsVerifyOpen(false);
                    setVerifyPassword('');
                    setVerifyError('');
                    setSelectedMonthToDelete(null);
                  }}
                  className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs rounded-lg transition-all"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-lg shadow-lg shadow-red-100 transition-all active:scale-95"
                >
                  Verifikasi & Hapus
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SecuritySettings;
