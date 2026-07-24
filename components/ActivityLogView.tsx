import React, { useState } from 'react';
import { ActivityLog } from '../types';
import { 
  Package, 
  ShoppingCart, 
  Settings, 
  Search, 
  FileText, 
  Lock, 
  AlertTriangle 
} from 'lucide-react';

interface ActivityLogViewProps {
  logs: ActivityLog[];
  onClearLogs: () => void;
  adminPassword?: string;
  onAddActivityLog?: (action: string, details: string, category: 'product' | 'transaction' | 'system') => void;
  t: any;
}

const ActivityLogView: React.FC<ActivityLogViewProps> = ({ logs, onClearLogs, adminPassword = '1234', onAddActivityLog, t }) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'product' | 'transaction'>('all');
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [inputPassword, setInputPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputPassword === adminPassword) {
      onClearLogs();
      setIsPasswordModalOpen(false);
      setInputPassword('');
      setErrorMsg('');
    } else {
      setErrorMsg('Password salah! Verifikasi keamanan gagal.');
      if (onAddActivityLog) {
        onAddActivityLog(
          'Gagal Bersihkan Log',
          'Seseorang mencoba menghapus seluruh riwayat log aktivitas dengan password yang salah.',
          'system'
        );
      }
    }
  };

  const filteredLogs = logs.filter(log => {
    // Category filter
    if (categoryFilter !== 'all' && log.category !== categoryFilter) {
      return false;
    }
    // Search query
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        log.action.toLowerCase().includes(q) ||
        log.details.toLowerCase().includes(q) ||
        log.timestamp.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const getCategoryBadge = (category: string) => {
    switch (category) {
      case 'product':
        return {
          bg: 'bg-blue-50 text-blue-600',
          label: 'Produk/Jasa',
          icon: Package
        };
      case 'transaction':
        return {
          bg: 'bg-emerald-50 text-emerald-600',
          label: 'Transaksi',
          icon: ShoppingCart
        };
      default:
        return {
          bg: 'bg-slate-50 text-slate-600',
          label: 'Sistem',
          icon: Settings
        };
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-2">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-opensans text-slate-800 tracking-tight flex items-center gap-2.5">
            <FileText className="w-6 h-6 md:w-7 md:h-7 text-blue-600 shrink-0" />
            Log Aktivitas
          </h1>
          <p className="text-slate-500 text-xs md:text-sm mt-1 font-medium">Catatan histori tindakan dan operasional sistem kasir Anda.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* Filter Category */}
          <div className="flex items-center bg-white border border-slate-200 rounded-xl p-1 shadow-sm text-xs">
            <button 
              onClick={() => setCategoryFilter('all')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${categoryFilter === 'all' ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              Semua
            </button>
            <button 
              onClick={() => setCategoryFilter('product')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${categoryFilter === 'product' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              Produk/Jasa
            </button>
            <button 
              onClick={() => setCategoryFilter('transaction')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${categoryFilter === 'transaction' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              Transaksi
            </button>
          </div>

          {/* Search Input */}
          <div className="flex items-center bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-sm flex-1 md:flex-none">
            <Search className="text-slate-400 mr-2 w-4 h-4" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Cari aktivitas..."
              className="bg-transparent border-none outline-none font-bold text-slate-700 text-xs w-full md:w-48 placeholder-slate-400"
            />
          </div>

          {/* Clear Logs Button */}
          {logs.length > 0 && (
            <button
              onClick={() => setIsPasswordModalOpen(true)}
              className="px-4 py-2 bg-red-50 hover:bg-red-100 text-red-600 font-bold text-xs rounded-xl transition-all"
            >
              Bersihkan Log
            </button>
          )}
        </div>
      </header>

      {/* Logs List Container */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        {filteredLogs.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {filteredLogs.map((log) => {
              const badge = getCategoryBadge(log.category);
              return (
                <div key={log.id} className="px-4 py-2.5 hover:bg-slate-50/40 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-3.5 flex-1 min-w-0">
                    <div className="shrink-0">
                      <span className={`px-2 py-0.5 rounded-md text-[9px] font-bold flex items-center gap-1 ${badge.bg}`}>
                        <badge.icon className="w-3 h-3" />
                        {badge.label}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-slate-800 text-xs leading-none flex items-center gap-1.5 flex-wrap">
                        <span>{log.action}</span>
                        <span className="text-slate-500 font-medium text-[11px] leading-relaxed">— {log.details}</span>
                      </h3>
                    </div>
                  </div>
                  
                  <div className="shrink-0 flex items-center justify-end sm:text-right">
                    <span className="font-mono text-[10px] text-slate-400 font-medium">
                      {log.timestamp}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <FileText className="w-12 h-12 text-slate-300 mb-4" />
            <h4 className="font-bold text-slate-600 text-sm">Tidak ada log aktivitas</h4>
            <p className="text-xs text-slate-400 mt-1 max-w-sm">
              Semua tindakan operasional kasir, penambahan, dan pengubahan barang akan terekam secara otomatis di sini.
            </p>
          </div>
        )}
      </div>

      {/* Security Verification Pop-up Modal */}
      {isPasswordModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-100 overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 text-center space-y-4">
              <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
                <Lock className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-black text-slate-800">Verifikasi Keamanan</h3>
                <p className="text-xs text-slate-400">
                  Tindakan ini membutuhkan verifikasi password Administrator untuk mengamankan riwayat log.
                </p>
              </div>
            </div>
            
            <form onSubmit={handleVerify} className="p-6 pt-0 space-y-4">
              <div className="space-y-2">
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider">Password Administrator</label>
                <input 
                  type="password"
                  value={inputPassword}
                  onChange={(e) => {
                    setInputPassword(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Masukkan password..."
                  className="w-full px-4 py-3 bg-slate-50 text-slate-900 rounded-xl border border-slate-100 focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all shadow-inner font-medium text-sm"
                  autoFocus
                />
                {errorMsg && (
                  <p className="text-xs text-red-500 font-bold flex items-center gap-1">
                    <AlertTriangle className="w-4 h-4 text-red-500" /> {errorMsg}
                  </p>
                )}
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsPasswordModalOpen(false);
                    setInputPassword('');
                    setErrorMsg('');
                  }}
                  className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs rounded-xl transition-all"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-100 transition-all active:scale-95"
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

export default ActivityLogView;
