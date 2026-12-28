
import React, { useState } from 'react';
import { ActivityLog, Product, StoreSettings, Transaction } from '../types';
import defaultStamp from '../assets/LUNAS.png';
import { 
  Palette, 
  Store, 
  FileText, 
  Languages, 
  Settings as SettingsIcon, 
  Truck,
  Award,
  Inbox,
  UploadCloud,
  RotateCcw,
  Trash2,
  Percent,
  Monitor,
  ShieldCheck,
  Check,
  Minus,
  Plus,
  Wallet
} from 'lucide-react';
import { APP_THEMES } from '../utils/themes';
import {
  DEFAULT_MODERN_COLORS,
  INVOICE_THEMES,
  MODERN_COLOR_PRESETS,
  normalizeInvoiceTheme,
  resolveModernPalette,
} from '../utils/invoiceThemes';
import PrinterSettingsSection from './PrinterSettingsSection';
import DatabaseLocationSection from './DatabaseLocationSection';
import { DatabaseLocationStatus, DatabasePayload } from '../utils/databaseStorage';

interface SettingsProps {
  settings: StoreSettings;
  setSettings: React.Dispatch<React.SetStateAction<StoreSettings>>;
  t: any;
  onAddActivityLog: (action: string, details: string, category: 'product' | 'transaction' | 'system') => void;
  products: Product[];
  transactions: Transaction[];
  activityLogs: ActivityLog[];
  dbStatus: DatabaseLocationStatus | null;
  onDbStatusChange: (status: DatabaseLocationStatus) => void;
  onApplyLoadedData: (data: DatabasePayload, sourceLabel: string) => void;
}

const Settings: React.FC<SettingsProps> = ({ 
  settings, 
  setSettings, 
  t,
  onAddActivityLog,
  products,
  transactions,
  activityLogs,
  dbStatus,
  onDbStatusChange,
  onApplyLoadedData,
}) => {
  const [newUnit, setNewUnit] = useState('');

  const handleStampUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type !== 'image/png') {
        alert('Format file harus berupa PNG transparan agar tampilan cap maksimal!');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setSettings(prev => ({ ...prev, paidStampUrl: reader.result as string }));
        onAddActivityLog(
          'Ubah Cap Lunas',
          'Administrator mengunggah file cap lunas baru (.png)',
          'system'
        );
      };
      reader.readAsDataURL(file);
    }
  };

  const handleResetStamp = () => {
    setSettings(prev => ({ ...prev, paidStampUrl: defaultStamp }));
    onAddActivityLog(
      'Reset Cap Lunas',
      'Administrator mengatur ulang cap lunas ke default',
      'system'
    );
  };

  const handleRemoveStamp = () => {
    setSettings(prev => ({ ...prev, paidStampUrl: '' }));
    onAddActivityLog(
      'Hapus Cap Lunas',
      'Administrator menghapus cap lunas dari nota',
      'system'
    );
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setSettings(prev => ({ ...prev, [name]: value }));
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSettings(prev => ({ ...prev, logoUrl: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const removeLogo = () => {
    setSettings(prev => ({ ...prev, logoUrl: '' }));
  };

  const addUnit = () => {
    if (!newUnit.trim()) return;
    if (settings.units.includes(newUnit.trim().toLowerCase())) {
      alert('Unit sudah ada!');
      return;
    }
    setSettings(prev => ({ ...prev, units: [...prev.units, newUnit.trim().toLowerCase()] }));
    setNewUnit('');
  };

  return (
    <div className="space-y-4 pb-6 animate-in fade-in duration-300">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 pb-1">
        <div>
          <h1 className="text-xl md:text-2xl font-bold font-opensans text-slate-800 tracking-tight flex items-center gap-2">
            <SettingsIcon className="w-5 h-5 md:w-6 md:h-6 text-blue-600 shrink-0" />
            {t.settings}
          </h1>
          <p className="text-slate-500 text-xs mt-0.5 font-medium">Kustomisasi identitas toko dan preferensi aplikasi Anda.</p>
        </div>
      </header>

      <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 space-y-6">
        
        {/* Seksi 1: Branding & Visual */}
        <section className="space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-50 pb-2">
            <Palette className="w-5 h-5 text-slate-500 shrink-0" />
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Branding & Visual</h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <div>
              <label className="block text-[10px] font-black text-slate-500 mb-2 uppercase tracking-widest">Logo Toko (Muncul di Nota)</label>
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-xl bg-slate-50 border-2 border-dashed border-slate-200 flex items-center justify-center overflow-hidden relative group shadow-inner">
                  {settings.logoUrl ? (
                    <>
                      <img src={settings.logoUrl} alt="Preview" className="w-full h-full object-contain p-1" />
                      <button 
                        onClick={removeLogo}
                        className="absolute inset-0 bg-red-500/80 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center font-bold text-[9px]"
                      >
                        Hapus Logo
                      </button>
                    </>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-3">
                      <svg width="100%" height="100%" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <circle cx="50" cy="50" r="48" fill="#3b82f6"/>
                        <rect x="25" y="40" width="50" height="40" rx="4" fill="white" stroke="#1e3a8a" strokeWidth="4"/>
                        <rect x="32" y="48" width="36" height="18" rx="2" fill="#93c5fd"/>
                        <path d="M40 30V40H60V30H40Z" fill="white" stroke="#1e3a8a" strokeWidth="3"/>
                        <path d="M65 45L75 55L92 32" stroke="#22c55e" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    </div>
                  )}
                </div>
                <div className="flex-1">
                  <label className="inline-block bg-blue-600 text-white px-4 py-2 rounded-lg font-bold text-xs cursor-pointer hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 active:scale-95">
                    Pilih File Logo
                    <input type="file" className="hidden" accept="image/*" onChange={handleLogoUpload} />
                  </label>
                  <p className="text-[9px] text-slate-400 mt-1 leading-tight font-medium">PNG/JPG transparan direkomendasikan.</p>
                </div>
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-black text-slate-500 mb-1.5 uppercase tracking-widest">Nama Aplikasi (Sidebar)</label>
              <input 
                name="appName" 
                value={settings.appName} 
                onChange={handleChange} 
                placeholder="Ex: KasirPro Elite"
                className="w-full px-3 py-2 bg-slate-50 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-blue-100 font-bold text-slate-900 text-sm shadow-sm" 
              />
            </div>
          </div>
        </section>

        {/* Seksi 2: Informasi Toko */}
        <section className="space-y-4 pt-1">
          <div className="flex items-center gap-2.5 border-b border-slate-50 pb-2">
            <Store className="w-5 h-5 text-slate-500 shrink-0" />
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Identitas Toko</h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-[10px] font-black text-slate-500 mb-1.5 uppercase tracking-widest">Nama Resmi Toko</label>
              <input 
                name="name" 
                value={settings.name} 
                onChange={handleChange} 
                className="w-full px-3 py-2 bg-white rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-blue-100 font-bold text-slate-900 text-sm shadow-sm" 
              />
            </div>
            <div>
              <label className="block text-[10px] font-black text-slate-500 mb-1.5 uppercase tracking-widest">Nomor Telepon / WA</label>
              <input 
                name="phone" 
                value={settings.phone} 
                onChange={handleChange} 
                className="w-full px-3 py-2 bg-white rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-blue-100 font-bold text-slate-900 text-sm shadow-sm" 
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[10px] font-black text-slate-500 mb-1.5 uppercase tracking-widest">Alamat Lengkap</label>
              <textarea 
                name="address" 
                rows={2}
                value={settings.address} 
                onChange={handleChange} 
                className="w-full px-3 py-2 bg-white rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-blue-100 font-medium text-slate-900 text-sm shadow-sm resize-none" 
              />
            </div>
          </div>
        </section>

        {/* Seksi 3: Pembayaran & Kebijakan Nota */}
        <section className="space-y-4 pt-1">
          <div className="flex items-center gap-2.5 border-b border-slate-50 pb-2">
            <FileText className="w-5 h-5 text-slate-500 shrink-0" />
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Kustomisasi Nota</h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-[10px] font-black text-slate-500 mb-1.5 uppercase tracking-widest">Instruksi Pembayaran (Bank/QR)</label>
              <textarea 
                name="bankInfo" 
                rows={2}
                value={settings.bankInfo} 
                onChange={handleChange} 
                placeholder="Ex: Transfer BCA 12345 a/n Toko Kami"
                className="w-full px-3 py-2 bg-white rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-blue-100 font-medium text-slate-900 text-sm shadow-sm resize-none" 
              />
            </div>
            <div>
              <label className="block text-[10px] font-black text-slate-500 mb-1.5 uppercase tracking-widest">Slogan Toko (Footer Nota)</label>
              <input 
                name="slogan" 
                value={settings.slogan} 
                onChange={handleChange} 
                className="w-full px-3 py-2 bg-white rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-blue-100 font-bold text-slate-900 text-sm shadow-sm" 
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[10px] font-black text-slate-500 mb-1.5 uppercase tracking-widest">Catatan / Kebijakan Pengembalian</label>
              <textarea 
                name="invoiceNotes" 
                rows={2}
                value={settings.invoiceNotes} 
                onChange={handleChange} 
                className="w-full px-3 py-2 bg-white rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-blue-100 font-medium text-slate-900 text-sm shadow-sm resize-none italic" 
              />
            </div>
          </div>
        </section>

        {/* Seksi Ukuran Tampilan Layar (1% - 150% dengan - dan +) */}
        <section className="border-t pt-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-black text-slate-700 uppercase tracking-widest flex items-center gap-1.5">
                <Monitor className="w-4 h-4 text-blue-600 shrink-0" /> {t.ui_scale || 'Ukuran Tampilan Aplikasi'}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {t.ui_scale_desc || 'Atur skala ukuran tampilan antarmuka kasir dan aplikasi (1% - 150%) agar nyaman di layar perangkat Anda.'}
              </p>
            </div>

            {(() => {
              const currentScale = Math.max(1, Math.min(150, Math.round(settings.displayScale ?? 100)));
              const updateScale = (next: number) => {
                const clamped = Math.max(1, Math.min(150, Math.round(next)));
                setSettings(prev => ({ ...prev, displayScale: clamped }));
              };
              return (
                <div className="flex items-center gap-1.5 bg-slate-50 p-1.5 rounded-xl border border-slate-200 w-fit">
                  <button
                    type="button"
                    disabled={currentScale <= 1}
                    onClick={() => updateScale(currentScale - (currentScale <= 10 ? 1 : 5))}
                    aria-label="Perkecil ukuran layar"
                    className="w-8 h-8 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40 text-slate-700 flex items-center justify-center transition-all active:scale-95 shadow-2xs"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>

                  <div className="flex items-center bg-white rounded-lg border border-slate-200 px-2 py-1 shadow-2xs">
                    <input
                      type="number"
                      min={1}
                      max={150}
                      value={currentScale}
                      onChange={(e) => {
                        const raw = parseInt(e.target.value, 10);
                        if (!Number.isNaN(raw)) updateScale(raw);
                      }}
                      aria-label="Persentase ukuran layar"
                      className="w-12 text-center text-xs font-black text-slate-900 bg-transparent outline-none"
                    />
                    <span className="text-xs font-black text-slate-400 select-none">%</span>
                  </div>

                  <button
                    type="button"
                    disabled={currentScale >= 150}
                    onClick={() => updateScale(currentScale + (currentScale < 10 ? 1 : 5))}
                    aria-label="Perbesar ukuran layar"
                    className="w-8 h-8 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40 text-slate-700 flex items-center justify-center transition-all active:scale-95 shadow-2xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>

                  {currentScale !== 100 && (
                    <button
                      type="button"
                      onClick={() => updateScale(100)}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[10px] font-black text-slate-600 transition-all"
                    >
                      100%
                    </button>
                  )}
                </div>
              );
            })()}
          </div>
        </section>

        {/* Seksi Cap Lunas Resmi Toko (Dipindahkan dari menu Keamanan) */}
        <section className="space-y-4 pt-5 border-t border-slate-100">
          <div className="flex items-center gap-2.5 border-b border-slate-50 pb-2">
            <Award className="w-4 h-4 text-slate-500" />
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Cap Lunas Toko</h3>
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Unggah file gambar cap lunas resmi toko Anda dalam format <strong>.PNG transparan</strong> untuk ditampilkan sebagai penanda lunas pada nota selesai. Tekan <strong>Reset ke Default</strong> untuk menggunakan cap standard bawaan.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
            {/* Left: Preview Box */}
            <div className="flex flex-col items-center justify-center p-3 bg-white rounded-xl border border-dashed border-slate-200 h-32 relative group overflow-hidden">
              {settings.paidStampUrl ? (
                <>
                  <img 
                    src={settings.paidStampUrl} 
                    alt="Cap Lunas Preview" 
                    className="max-h-24 max-w-full object-contain p-1.5 opacity-80 transform -rotate-6"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute bottom-1.5 right-1.5 bg-slate-900/60 text-white font-mono text-[8px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">
                    Aktif
                  </div>
                </>
              ) : (
                <div className="text-center p-2">
                  <Inbox className="w-6 h-6 text-slate-300 mx-auto" />
                  <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mt-1.5">Cap Dinonaktifkan</p>
                  <p className="text-[8px] text-slate-300 mt-0.5 leading-tight">Nota lunas tidak akan menampilkan cap watermark.</p>
                </div>
              )}
            </div>

            {/* Right: Actions */}
            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-black text-slate-500 mb-1.5 uppercase tracking-widest">Upload Cap Baru (.png)</label>
                <label className="inline-flex items-center justify-center bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-bold text-xs cursor-pointer shadow-lg shadow-blue-100 transition-all active:scale-95 w-full md:w-auto">
                  <UploadCloud className="w-3.5 h-3.5 mr-1.5" /> Pilih File Cap PNG
                  <input 
                    type="file" 
                    className="hidden" 
                    accept="image/png" 
                    onChange={handleStampUpload} 
                  />
                </label>
                <p className="text-[8px] text-slate-400 mt-1 font-medium">Hanya mendukung format <strong>.png</strong> transparan untuk hasil terbaik.</p>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-200/60">
                <button
                  type="button"
                  onClick={handleResetStamp}
                  className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-[9px] rounded-md transition-all uppercase tracking-wider inline-flex items-center"
                >
                  <RotateCcw className="w-3 h-3 mr-1" /> Reset ke Default
                </button>
                {settings.paidStampUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveStamp}
                    className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 font-bold text-[9px] rounded-md transition-all uppercase tracking-wider inline-flex items-center"
                  >
                    <Trash2 className="w-3 h-3 mr-1" /> Nonaktifkan
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Seksi Fitur Aplikasi */}
        <section className="space-y-4 pt-1 border-t border-slate-100">
          <div className="flex items-center gap-2.5 pb-1">
            <Truck className="w-4 h-4 text-slate-500" />
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Fitur Aplikasi</h3>
          </div>
          
          <div className="bg-slate-50/50 rounded-2xl p-4 border border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
            <div className="space-y-0.5">
              <h4 className="text-xs font-bold text-slate-800">Aktifkan Fitur Pengiriman (Expedition / Courier)</h4>
              <p className="text-[10px] text-slate-500 leading-normal max-w-xl">
                Jika diaktifkan, menu kasir akan menampilkan tombol opsi pengiriman ("Kirim Via") dan informasi pengantar. Opsi pengiriman dan catatan juga akan ditampilkan di nota Surat Jalan.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSettings(prev => ({ ...prev, enableDelivery: prev.enableDelivery === false ? true : false }))}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                settings.enableDelivery !== false ? 'bg-blue-600' : 'bg-slate-200'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                  settings.enableDelivery !== false ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Fitur Pajak (PPN / Tax) */}
          <div className="bg-slate-50/50 rounded-2xl p-4 border border-slate-100 space-y-3">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <Percent className="w-3.5 h-3.5 text-blue-600" />
                  <h4 className="text-xs font-bold text-slate-800">{t.enable_tax || 'Aktifkan Fitur Pajak (PPN)'}</h4>
                </div>
                <p className="text-[10px] text-slate-500 leading-normal max-w-xl">
                  {t.tax_desc || 'Jika diaktifkan, kasir akan otomatis menghitung pajak berdasarkan persentase yang ditentukan dan menampilkannya pada nota belanja.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettings(prev => ({ ...prev, enableTax: !prev.enableTax }))}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  settings.enableTax ? 'bg-blue-600' : 'bg-slate-200'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                    settings.enableTax ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {settings.enableTax && (
              <div className="pt-3 border-t border-slate-200/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-200">
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                    {t.tax_rate || 'Persentase Pajak (%)'}
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="relative w-32">
                      <input 
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        value={settings.taxRate ?? 12}
                        onChange={(e) => {
                          const val = Math.max(0, Math.min(100, parseFloat(e.target.value) || 0));
                          setSettings(prev => ({ ...prev, taxRate: val }));
                        }}
                        className="w-full px-3 py-1.5 pr-7 bg-white rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-blue-100 font-bold text-slate-900 text-xs shadow-2xs"
                      />
                      <span className="absolute right-2.5 top-1.5 text-xs font-bold text-slate-400">%</span>
                    </div>

                    <div className="flex gap-1">
                      {[10, 11, 12, 15].map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => setSettings(prev => ({ ...prev, taxRate: rate }))}
                          className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all ${
                            (settings.taxRate ?? 12) === rate
                              ? 'bg-blue-600 text-white shadow-2xs'
                              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {rate}%
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="bg-blue-50/70 border border-blue-100 rounded-xl px-3 py-2 text-[10px] text-blue-900 leading-relaxed max-w-sm">
                  <p className="font-bold text-blue-950 mb-0.5">Rumus Simulasi:</p>
                  <p>
                    Contoh: Belanja <strong>Rp 200.000</strong> × <strong>{(settings.taxRate ?? 12)}%</strong> = Pajak <strong>Rp {new Intl.NumberFormat('id-ID').format(200000 * ((settings.taxRate ?? 12) / 100))}</strong>.
                    Total Pembayaran = <strong>Rp {new Intl.NumberFormat('id-ID').format(200000 + (200000 * ((settings.taxRate ?? 12) / 100)))}</strong>.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Fitur Deposit Pelanggan */}
          <div className="bg-slate-50/50 rounded-2xl p-4 border border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-indigo-600" />
                <h4 className="text-xs font-bold text-slate-800">Aktifkan Fitur Deposit Pelanggan</h4>
                <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                  settings.enableDeposit !== false ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-500'
                }`}>
                  {settings.enableDeposit !== false ? (settings.language === 'en' ? 'ON' : 'HIDUP') : (settings.language === 'en' ? 'OFF' : 'MATI')}
                </span>
              </div>
              <p className="text-[10px] text-slate-500 leading-normal max-w-xl">
                Jika diaktifkan, hasil refund dapat disimpan sebagai saldo deposit pelanggan, tampil di Dashboard, dan bisa digunakan di Kasir dengan awalan <strong>+</strong> pada nama pelanggan.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const nextVal = settings.enableDeposit === false ? true : false;
                setSettings(prev => ({ ...prev, enableDeposit: nextVal }));
                onAddActivityLog(
                  'Ubah Pengaturan Deposit',
                  `Administrator ${nextVal ? 'menghidupkan' : 'mematikan'} fitur deposit pelanggan.`,
                  'system'
                );
              }}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                settings.enableDeposit !== false ? 'bg-indigo-600' : 'bg-slate-200'
              }`}
              title={`Status Deposit: ${settings.enableDeposit !== false ? 'Hidup (ON)' : 'Mati (OFF)'}. Klik untuk mengubah.`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                  settings.enableDeposit !== false ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Fitur Garansi Nota */}
          <div className="bg-slate-50/50 rounded-2xl p-4 border border-slate-100 space-y-3">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <h4 className="text-xs font-bold text-slate-800">{t.enable_warranty || 'Fitur Garansi Nota'}</h4>
                  <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                    settings.enableWarranty ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'
                  }`}>
                    {settings.enableWarranty ? (settings.language === 'en' ? 'ON' : 'HIDUP') : (settings.language === 'en' ? 'OFF' : 'MATI')}
                  </span>
                </div>
                <p className="text-[10px] text-slate-500 leading-normal max-w-xl">
                  {settings.language === 'en'
                    ? 'Turn the warranty feature ON or OFF for invoices. When turned ON, the warranty duration controls will appear in the cashier and on the invoice.'
                    : 'Pengaturan mati / hidup fitur garansi pada nota. Saat dihidupkan, menu waktu & tanggal garansi akan muncul di kasir dan tercantum pada nota.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const nextVal = !settings.enableWarranty;
                  setSettings(prev => ({ ...prev, enableWarranty: nextVal }));
                  onAddActivityLog(
                    'Ubah Pengaturan Garansi',
                    `Administrator ${nextVal ? 'menghidupkan' : 'mematikan'} fitur garansi nota.`,
                    'system'
                  );
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  settings.enableWarranty ? 'bg-emerald-600' : 'bg-slate-200'
                }`}
                title={`Status Garansi: ${settings.enableWarranty ? 'Hidup (ON)' : 'Mati (OFF)'}. Klik untuk mengubah.`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                    settings.enableWarranty ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {settings.enableWarranty && (
              <div className="pt-3 border-t border-slate-200/60 flex flex-wrap items-center justify-between gap-3 animate-in fade-in duration-200">
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                    {t.warranty_duration || 'Durasi Bawaan'}:
                  </label>
                  <div className="flex items-center gap-2">
                    <input 
                      type="number"
                      min="0"
                      max="100"
                      value={settings.defaultWarrantyDuration ?? 0}
                      onChange={(e) => {
                        const raw = parseInt(e.target.value, 10);
                        const val = isNaN(raw) ? 0 : Math.max(0, raw);
                        setSettings(prev => ({ ...prev, defaultWarrantyDuration: val }));
                      }}
                      className="w-20 px-3 py-1.5 bg-white rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-emerald-100 font-bold text-slate-900 text-xs shadow-2xs text-center"
                    />

                    <select
                      value={settings.defaultWarrantyUnit ?? 'day'}
                      onChange={(e) => {
                        const val = e.target.value as 'day' | 'week' | 'month' | 'year';
                        setSettings(prev => ({ ...prev, defaultWarrantyUnit: val }));
                      }}
                      className="px-3 py-1.5 bg-white rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-emerald-100 font-bold text-slate-800 text-xs shadow-2xs"
                    >
                      <option value="day">{t.warranty_day || 'Hari'}</option>
                      <option value="week">{t.warranty_week || 'Minggu'}</option>
                      <option value="month">{t.warranty_month || 'Bulan'}</option>
                      <option value="year">{t.warranty_year || 'Tahun'}</option>
                    </select>
                  </div>
                </div>

                <div className="bg-emerald-50/70 border border-emerald-100 rounded-xl px-3 py-2 text-[10px] text-emerald-900 leading-relaxed max-w-sm">
                  <p className="font-bold text-emerald-950 mb-0.5">Keterangan:</p>
                  <p>
                    {(settings.defaultWarrantyDuration ?? 0) === 0 ? (
                      <>
                        Transaksi baru di kasir akan dimulai dengan <strong>0 Hari (Tanpa Garansi)</strong>. Garansi hanya akan dicetak pada nota apabila waktu garansi diatur lebih dari 0.
                      </>
                    ) : (
                      <>
                        Transaksi baru di kasir akan langsung terisi garansi <strong>{settings.defaultWarrantyDuration} {settings.defaultWarrantyUnit === 'day' ? 'Hari' : settings.defaultWarrantyUnit === 'week' ? 'Minggu' : settings.defaultWarrantyUnit === 'year' ? 'Tahun' : 'Bulan'}</strong> dan tanggal berlaku s/d dihitung otomatis.
                      </>
                    )}
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Seksi 4: Regional & Satuan */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t pt-5">
          <div>
            <label className="block text-[10px] font-black text-slate-500 mb-2 uppercase tracking-widest flex items-center gap-1.5">
              <Languages className="w-4 h-4 text-slate-500 shrink-0" /> {t.language}
            </label>
            <select 
              name="language"
              value={settings.language}
              onChange={handleChange}
              className="w-full px-3 py-2 bg-slate-50 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-blue-100 font-bold text-slate-900 text-sm shadow-sm"
            >
              <option value="id">Bahasa Indonesia</option>
              <option value="en">English</option>
            </select>
          </div>
          <div className="space-y-3">
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">{t.unit_mgmt}</label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {settings.units.map(u => (
                <span key={u} className="px-2 py-1 bg-blue-50 text-blue-600 rounded-md text-[9px] font-black border border-blue-100 flex items-center gap-1.5 uppercase tracking-wider">
                  {u}
                  <button onClick={() => setSettings(prev => ({ ...prev, units: prev.units.filter(x => x !== u) }))} className="hover:text-red-500 transition-colors">✕</button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input 
                value={newUnit} 
                onChange={e => setNewUnit(e.target.value)} 
                onKeyPress={e => e.key === 'Enter' && addUnit()}
                placeholder="Tambah satuan..." 
                className="flex-1 px-3 py-2 bg-white text-slate-900 border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-100 shadow-sm font-medium" 
              />
              <button onClick={addUnit} className="bg-slate-800 text-white px-4 py-2 rounded-lg text-xs font-bold hover:bg-black transition-all active:scale-95 shadow-lg shadow-slate-200">
                Tambah
              </button>
            </div>
          </div>
        </section>

        {/* Seksi Koneksi & Driver Printer */}
        <PrinterSettingsSection
          settings={settings}
          setSettings={setSettings}
          onAddActivityLog={onAddActivityLog}
          t={t}
        />

        {/* Seksi Lokasi Database */}
        <DatabaseLocationSection
          products={products}
          transactions={transactions}
          settings={settings}
          activityLogs={activityLogs}
          dbStatus={dbStatus}
          onDbStatusChange={onDbStatusChange}
          onApplyLoadedData={onApplyLoadedData}
          onAddActivityLog={onAddActivityLog}
        />

        {/* Seksi 5: Tema Aplikasi */}
        <section className="border-t pt-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-black text-slate-700 uppercase tracking-widest flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-blue-600 shrink-0" /> Tema Aplikasi
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Pilih gaya tampilan sesuai suasana usaha Anda. Perubahan langsung diterapkan. Nota cetak, PDF, dan JPG tetap putih bersih.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {APP_THEMES.map((theme) => {
              const isActive = (settings.appTheme || 'default') === theme.id;
              const s = theme.swatches;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => {
                    setSettings(prev => ({ ...prev, appTheme: theme.id }));
                    onAddActivityLog(
                      'Ubah Tema Aplikasi',
                      `Administrator mengubah tema tampilan menjadi "${theme.name}" (${theme.badge}).`,
                      'system'
                    );
                  }}
                  className={`group text-left rounded-2xl p-3 border-2 transition-all active:scale-[0.98] ${
                    isActive
                      ? 'border-blue-600 bg-blue-50/70 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  {/* Mini UI Preview Swatch (isolated from active theme overrides) */}
                  <div
                    className="theme-swatch rounded-xl overflow-hidden border h-20 flex mb-2.5"
                    style={{ backgroundColor: s.bg, borderColor: s.cardBorder }}
                  >
                    {/* Mini Sidebar */}
                    <div
                      className="w-10 shrink-0 border-r p-1.5 flex flex-col gap-1"
                      style={{ backgroundColor: s.sidebar, borderColor: s.sidebarBorder }}
                    >
                      <div className="w-4 h-4 rounded-full mb-1" style={{ backgroundColor: s.primary }} />
                      <div className="h-2 rounded" style={{ backgroundColor: s.sidebarActive }} />
                      <div className="h-1.5 rounded w-4/5 opacity-60" style={{ backgroundColor: s.sidebarText }} />
                      <div className="h-1.5 rounded w-3/5 opacity-40" style={{ backgroundColor: s.sidebarText }} />
                    </div>
                    {/* Mini Canvas */}
                    <div className="flex-1 p-2 flex flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <div className="h-2 w-14 rounded" style={{ backgroundColor: s.textMain, opacity: 0.75 }} />
                        <div className="h-2.5 w-8 rounded-md" style={{ backgroundColor: s.primary }} />
                      </div>
                      <div
                        className="rounded-lg border p-1.5 flex items-center justify-between"
                        style={{ backgroundColor: s.card, borderColor: s.cardBorder }}
                      >
                        <div className="space-y-1 flex-1 pr-2">
                          <div className="h-1.5 w-full rounded" style={{ backgroundColor: s.textMain, opacity: 0.25 }} />
                          <div className="h-1.5 w-2/3 rounded" style={{ backgroundColor: s.textMuted, opacity: 0.45 }} />
                        </div>
                        <div className="w-6 h-4 rounded" style={{ backgroundColor: s.primarySoft }} />
                      </div>
                    </div>
                  </div>

                  {/* Label & Status */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-black text-slate-800">{theme.name}</span>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 uppercase tracking-wide">
                          {theme.badge}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1 leading-snug">{theme.subtitle}</p>
                    </div>
                    {isActive && (
                      <div className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Seksi 6: Tema Tampilan Nota */}
        <section className="border-t pt-5 space-y-4">
          <div>
            <h3 className="text-xs font-black text-slate-700 uppercase tracking-widest flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-blue-600 shrink-0" /> Tema Tampilan Nota
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Pilih desain nota untuk pratinjau, cetak printer, PDF, dan JPG. Desain nota bawaan tetap tersedia sebagai default. Tema <strong>Modern Color</strong> mendukung 1 atau 2 warna pilihan Anda.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {INVOICE_THEMES.map((theme) => {
              const currentInvoiceTheme = normalizeInvoiceTheme(settings.invoiceTheme);
              const isActive = currentInvoiceTheme === theme.id;
              const modernColors = settings.invoiceThemeColors || DEFAULT_MODERN_COLORS;
              const mp = resolveModernPalette(modernColors);
              const isModernCard = theme.id === 'modern';
              const p = isModernCard
                ? {
                    headerBg: mp.primarySoft,
                    headerText: mp.primaryDark,
                    accent: mp.primary,
                    accentSoft: mp.secondarySoft,
                    tableHeaderBg: mp.primary,
                    border: mp.secondaryBorder,
                    totalBg: mp.secondarySoft,
                    dashed: false,
                  }
                : theme.preview;

              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => {
                    setSettings(prev => ({ ...prev, invoiceTheme: theme.id }));
                    onAddActivityLog(
                      'Ubah Tema Nota',
                      `Administrator mengubah tema tampilan nota menjadi "${theme.name}" (${theme.badge}).`,
                      'system'
                    );
                  }}
                  className={`group text-left rounded-2xl p-3 border-2 transition-all active:scale-[0.98] ${
                    isActive
                      ? 'border-blue-600 bg-blue-50/70 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  {/* Mini Invoice Paper Swatch (always white paper) */}
                  <div
                    className="theme-swatch rounded-xl overflow-hidden border h-24 p-2 flex flex-col justify-between mb-2.5"
                    style={{
                      backgroundColor: '#ffffff',
                      borderColor: '#cbd5e1',
                    }}
                  >
                    {/* Mini Kop / Header */}
                    <div
                      className="rounded px-1.5 py-1 flex items-center justify-between"
                      style={{
                        backgroundColor: p.headerBg,
                        borderBottom:
                          theme.id === 'minimal' || theme.id === 'default'
                            ? `1px ${p.dashed ? 'dashed' : 'solid'} ${p.border}`
                            : undefined,
                      }}
                    >
                      <div className="space-y-0.5">
                        <div className="h-1.5 w-12 rounded" style={{ backgroundColor: p.headerText }} />
                        <div className="h-1 w-8 rounded opacity-45" style={{ backgroundColor: p.headerText }} />
                      </div>
                      <div
                        className="h-2 w-7 rounded-sm"
                        style={{ backgroundColor: isModernCard ? mp.secondary : p.accent }}
                      />
                    </div>

                    {/* Mini Table */}
                    <div className="space-y-1 my-1">
                      <div
                        className="h-2 rounded-sm w-full"
                        style={{
                          backgroundColor: p.tableHeaderBg === 'transparent' ? '#f8fafc' : p.tableHeaderBg,
                          borderTop:
                            p.tableHeaderBg === 'transparent'
                              ? `1px ${p.dashed ? 'dashed' : 'solid'} ${p.border}`
                              : undefined,
                          borderBottom:
                            p.tableHeaderBg === 'transparent'
                              ? `1px ${p.dashed ? 'dashed' : 'solid'} ${p.border}`
                              : undefined,
                        }}
                      />
                      <div className="h-1 w-full bg-slate-200 rounded" />
                      <div className="h-1 w-5/6 bg-slate-200 rounded" />
                    </div>

                    {/* Mini Total Row */}
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className="h-3 flex-1 rounded-sm"
                        style={{
                          backgroundColor: p.accentSoft,
                          border: `1px ${p.dashed ? 'dashed' : 'solid'} ${p.border}`,
                        }}
                      />
                      <div
                        className="h-3 w-12 rounded-sm"
                        style={{
                          backgroundColor: p.totalBg === 'transparent' ? '#e2e8f0' : p.totalBg,
                          border: p.totalBg === 'transparent' ? 'none' : `1px solid ${p.border}`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Label & Status */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-black text-slate-800">{theme.name}</span>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 uppercase tracking-wide">
                          {theme.badge}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1 leading-snug">{theme.subtitle}</p>
                    </div>
                    {isActive && (
                      <div className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Kustomisasi Warna untuk Tema Modern Color */}
          {normalizeInvoiceTheme(settings.invoiceTheme) === 'modern' && (() => {
            const colors = settings.invoiceThemeColors || DEFAULT_MODERN_COLORS;
            const updateColors = (patch: Partial<typeof colors>) => {
              setSettings(prev => ({
                ...prev,
                invoiceThemeColors: {
                  ...DEFAULT_MODERN_COLORS,
                  ...(prev.invoiceThemeColors || {}),
                  ...patch,
                },
              }));
            };
            return (
              <div className="bg-slate-50/50 rounded-2xl p-4 border border-slate-100 space-y-4 animate-in fade-in duration-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-black text-slate-800">Pengaturan Warna Modern Color</h4>
                    <p className="text-[10px] text-slate-500">
                      Pilih mode 1 warna (senada) atau 2 warna (kombinasi warna utama & aksen kedua).
                    </p>
                  </div>
                  <div className="inline-flex bg-white p-1 rounded-xl border border-slate-200 gap-1 w-fit">
                    <button
                      type="button"
                      onClick={() => updateColors({ useDualColor: false })}
                      className={`px-3 py-1 rounded-lg text-[10px] font-black transition-all ${
                        !colors.useDualColor ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      1 Warna
                    </button>
                    <button
                      type="button"
                      onClick={() => updateColors({ useDualColor: true })}
                      className={`px-3 py-1 rounded-lg text-[10px] font-black transition-all ${
                        colors.useDualColor ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      2 Warna
                    </button>
                  </div>
                </div>

                {/* Color Pickers */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-200">
                    <input
                      type="color"
                      value={colors.primary}
                      onChange={(e) => updateColors({ primary: e.target.value })}
                      className="w-10 h-10 rounded-lg border border-slate-200 cursor-pointer shrink-0 p-0.5 bg-white"
                      aria-label="Pilih Warna Utama Nota"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Warna Utama</p>
                      <p className="text-xs font-mono font-bold text-slate-800 uppercase">{colors.primary}</p>
                      <p className="text-[9px] text-slate-400">Header nota, judul & header tabel</p>
                    </div>
                  </div>

                  {colors.useDualColor && (
                    <div className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-200">
                      <input
                        type="color"
                        value={colors.secondary}
                        onChange={(e) => updateColors({ secondary: e.target.value })}
                        className="w-10 h-10 rounded-lg border border-slate-200 cursor-pointer shrink-0 p-0.5 bg-white"
                        aria-label="Pilih Warna Kedua Nota"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Warna Kedua (Aksen)</p>
                        <p className="text-xs font-mono font-bold text-slate-800 uppercase">{colors.secondary}</p>
                        <p className="text-[9px] text-slate-400">Kotak total, info bayar & nomor nota</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Preset Cepat */}
                <div className="space-y-1.5">
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Preset Warna Cepat</p>
                  <div className="flex flex-wrap gap-2">
                    {MODERN_COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          updateColors({
                            primary: preset.primary,
                            useDualColor: Boolean(preset.secondary),
                            secondary: preset.secondary || colors.secondary,
                          })
                        }
                        className="px-2.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-[10px] font-bold text-slate-700 inline-flex items-center gap-1.5 transition-all"
                      >
                        <span className="inline-flex items-center -space-x-1">
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-white shadow-sm"
                            style={{ backgroundColor: preset.primary }}
                          />
                          {preset.secondary && (
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-white shadow-sm"
                              style={{ backgroundColor: preset.secondary }}
                            />
                          )}
                        </span>
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}
        </section>

      </div>
    </div>
  );
};

export default Settings;
