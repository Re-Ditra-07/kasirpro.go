
import React, { useState } from 'react';
import { StoreSettings } from '../types';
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
  Trash2
} from 'lucide-react';

interface SettingsProps {
  settings: StoreSettings;
  setSettings: React.Dispatch<React.SetStateAction<StoreSettings>>;
  t: any;
  onAddActivityLog: (action: string, details: string, category: 'product' | 'transaction' | 'system') => void;
}

const Settings: React.FC<SettingsProps> = ({ 
  settings, 
  setSettings, 
  t,
  onAddActivityLog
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

        {/* Seksi Cap Lunas Resmi Toko (Dipindahkan dari menu Keamanan) */}
        <section className="space-y-4 pt-1 border-t border-slate-100">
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

      </div>
    </div>
  );
};

export default Settings;
