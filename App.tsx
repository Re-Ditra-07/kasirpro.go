
import React, { useState, useEffect } from 'react';
import { View, Product, StoreSettings, Transaction, PaperSize, InvoiceType, ActivityLog } from './types';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import Cashier from './components/Cashier';
import Inventory from './components/Inventory';
import Settings from './components/Settings';
import History from './components/History';
import SalesTraffic from './components/SalesTraffic';
import ActivityLogView from './components/ActivityLogView';
import SecuritySettings from './components/SecuritySettings';
import PrintInvoice from './components/PrintInvoice';
import InvoicePreviewModal from './components/InvoicePreviewModal';
import { translations } from './translations';
import defaultLunasStamp from './assets/LUNAS.png';
import { Lock, AlertTriangle } from 'lucide-react';
import { 
  initAuth, 
  googleSignIn, 
  logout as googleSignOut, 
  findSyncFile, 
  uploadSyncFile, 
  getCachedAccessToken, 
  setCachedAccessToken 
} from './googleDrive';
import { User } from 'firebase/auth';

const STORAGE_KEYS = {
  PRODUCTS: 'kasir_pro_products',
  SETTINGS: 'kasir_pro_settings',
  HISTORY: 'kasir_pro_history',
  ACTIVITY_LOGS: 'kasir_pro_activity_logs'
};

const DEFAULT_LUNAS_STAMP = defaultLunasStamp;

const App: React.FC = () => {
  const [activeView, setActiveView] = useState<View>('dashboard');
  const [highlightDate, setHighlightDate] = useState<string | null>(null);
  
  // Google Drive sync states
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [isGDriveSyncing, setIsGDriveSyncing] = useState<boolean>(false);

  const handleNavigateToHistory = (date: string) => {
    setHighlightDate(date);
    setActiveView('history');
  };

  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(false);

  // Auto-logout after 5 minutes of inactivity
  useEffect(() => {
    if (!isAdminLoggedIn) return;

    let timeoutId: any;

    const resetTimer = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        setIsAdminLoggedIn(false);
        addActivityLog(
          'Logout Otomatis',
          'Sesi Administrator berakhir otomatis karena tidak ada aktivitas selama 5 menit.',
          'system'
        );
      }, 5 * 60 * 1000); // 5 minutes
    };

    // Initial timer setup
    resetTimer();

    // Listen for common user interaction events
    const activityEvents = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
    activityEvents.forEach(event => {
      window.addEventListener(event, resetTimer);
    });

    return () => {
      clearTimeout(timeoutId);
      activityEvents.forEach(event => {
        window.removeEventListener(event, resetTimer);
      });
    };
  }, [isAdminLoggedIn]);

  useEffect(() => {
    if (!isAdminLoggedIn && ['settings', 'activity_log', 'security'].includes(activeView)) {
      setActiveView('dashboard');
    }
  }, [isAdminLoggedIn, activeView]);

  const handleDeleteVoidedTransactionsByMonth = (yearMonth: string) => {
    setTransactions(prev => prev.filter(tr => {
      return !(tr.status === 'Voided' && tr.date.startsWith(yearMonth));
    }));
  };
  
  const [products, setProducts] = useState<Product[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.HISTORY);
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ACTIVITY_LOGS);
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  const addActivityLog = (action: string, details: string, category: 'product' | 'transaction' | 'system') => {
    const newLog: ActivityLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      timestamp: new Date().toLocaleString('id-ID', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
      action,
      details,
      category
    };
    setActivityLogs(prev => [newLog, ...prev]);
  };

  const [settings, setSettings] = useState<StoreSettings>(() => {
    const defaults: StoreSettings = {
      name: 'Local Store',
      address: 'Jl. Local No. 123, Provinsi',
      phone: '0812-3456-7890',
      bankInfo: 'BCA 123456789 a/n Nama Pemilik',
      appName: 'KasirPro Elite',
      logoUrl: '',
      savedCustomSize: { width: 100, height: 150 },
      units: ['pcs', 'unit', 'box', 'kg', 'liter'],
      language: 'id',
      slogan: 'PROFIT THROUGH PRECISION',
      invoiceNotes: 'Barang yang sudah di beli tidak dapat di kembalikan, kecuali bergaransi',
      adminPassword: '1234',
      paidStampUrl: DEFAULT_LUNAS_STAMP,
      enableDelivery: true,
      enableEditStockPassword: false,
      editStockPassword: '4321'
    };
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.name === 'Toko Makmur Jaya') {
          parsed.name = 'Local Store';
        }
        if (parsed.address === 'Jl. Contoh No. 123, Jakarta') {
          parsed.address = 'Jl. Local No. 123, Provinsi';
        }
        if (!parsed.paidStampUrl || parsed.paidStampUrl.startsWith('data:image/svg+xml')) {
          parsed.paidStampUrl = DEFAULT_LUNAS_STAMP;
        }
        return { ...defaults, ...parsed };
      }
      return defaults;
    } catch { return defaults; }
  });

  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [resetTrigger, setResetTrigger] = useState(0); 
  const [currentTransaction, setCurrentTransaction] = useState<Transaction | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [paperSize, setPaperSize] = useState<PaperSize>('A4');
  const [invoiceType, setInvoiceType] = useState<InvoiceType>('main');

  const t = translations[settings.language];

  const [isSecurityPasswordModalOpen, setIsSecurityPasswordModalOpen] = useState(false);
  const [securityInputPassword, setSecurityInputPassword] = useState('');
  const [securityErrorMsg, setSecurityErrorMsg] = useState('');

  const handleVerifySecurityAccess = (e: React.FormEvent) => {
    e.preventDefault();
    if (securityInputPassword === (settings.adminPassword || '1234')) {
      setIsAdminLoggedIn(true);
      setActiveView('security');
      setIsSecurityPasswordModalOpen(false);
      setSecurityInputPassword('');
      setSecurityErrorMsg('');
      addActivityLog(
        'Login Administrator',
        'Administrator berhasil login ke sistem.',
        'system'
      );
    } else {
      setSecurityErrorMsg('Password salah! Verifikasi keamanan gagal.');
      addActivityLog(
        'Gagal Login Administrator',
        'Seseorang mencoba login sebagai Administrator dengan password yang salah.',
        'system'
      );
    }
  };

  const handleLogoutAdmin = () => {
    setIsAdminLoggedIn(false);
    setActiveView('dashboard');
    addActivityLog(
      'Logout Administrator',
      'Administrator keluar dari sesi.',
      'system'
    );
  };

  // Sinkronisasi eksplisit ke LocalStorage setiap kali state berubah
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
  }, [products]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ACTIVITY_LOGS, JSON.stringify(activityLogs));
  }, [activityLogs]);

  // Inisialisasi Auth Google Drive pada saat memuat halaman
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setGoogleToken(token);
      },
      () => {
        setGoogleUser(null);
        setGoogleToken(null);
      }
    );
    return () => {
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, []);

  // Sinkronisasi otomatis (debounced) ke Google Drive
  const lastSyncContentRef = React.useRef<string>('');

  useEffect(() => {
    if (!settings.enableGDriveSync) return;
    const token = googleToken || getCachedAccessToken();
    if (!token) return;

    const currentContent = JSON.stringify({
      products,
      transactions,
      activityLogsLength: activityLogs.length,
      settingsName: settings.name,
      settingsAddress: settings.address,
      settingsPhone: settings.phone,
      settingsFootnote: settings.footnote
    });

    if (lastSyncContentRef.current === currentContent) return;

    const delayDebounceFn = setTimeout(async () => {
      try {
        setIsGDriveSyncing(true);
        
        const backupData = {
          app: 'KasirPro Elite',
          version: '1.0',
          timestamp: new Date().toISOString(),
          products,
          transactions,
          settings,
          activityLogs
        };

        let fileId = settings.gdriveFileId || null;
        if (!fileId) {
          fileId = await findSyncFile(token);
        }

        const newFileId = await uploadSyncFile(token, backupData, fileId);
        lastSyncContentRef.current = currentContent;
        
        if (newFileId !== settings.gdriveFileId) {
          setSettings(prev => ({ ...prev, gdriveFileId: newFileId }));
        }
      } catch (err) {
        console.error('Auto-sync to Google Drive failed:', err);
      } finally {
        setIsGDriveSyncing(false);
      }
    }, 5000);

    return () => clearTimeout(delayDebounceFn);
  }, [products, transactions, activityLogs, settings, googleToken]);

  const handleResetDatabase = () => {
    if (window.confirm(t.confirm_clear_all)) {
      localStorage.clear();
      window.location.reload();
    }
  };

  const handleDeleteProduct = (id: string) => {
    const targetId = String(id).trim();
    setProducts(prev => {
      const filtered = prev.filter(p => String(p.id).trim() !== targetId);
      return [...filtered]; // Memaksa referensi array baru
    });
  };

  const handleDeleteTransaction = (id: string) => {
    const targetId = String(id).trim();
    if (window.confirm("Hapus permanen transaksi ini dari database? Tindakan ini tidak bisa dibatalkan.")) {
      setTransactions(prev => {
        const filtered = prev.filter(tr => String(tr.id).trim() !== targetId);
        return [...filtered];
      });
    }
  };

  const handleOpenPreview = (transaction: Transaction) => {
    setCurrentTransaction(transaction);
    setIsPreviewOpen(true);
    addActivityLog(
      'Pratinjau Nota',
      `Membuka pratinjau nota untuk Transaksi #${transaction.id} atas nama "${transaction.customerName || 'Pelanggan'}"`,
      'transaction'
    );
  };

  const handleCopyTransaction = (transaction: Transaction) => {
    const now = new Date();
    const year = String(now.getFullYear()).slice(-2);
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const random = Math.floor(Math.random() * 1000000).toString().padStart(6, '0');
    const newId = `PB-${year}${month}-${random}`;
    
    const copiedTx: Transaction = {
      ...transaction,
      id: newId,
      date: new Date().toISOString().split('T')[0],
    };

    setEditingTransaction(copiedTx);
    setActiveView('cashier');
    addActivityLog(
      'Salin Nota',
      `Menyalin Transaksi #${transaction.id} atas nama "${transaction.customerName || 'Pelanggan'}" menjadi transaksi baru #${newId}`,
      'transaction'
    );
  };

  const handleSettleTransaction = (id: string) => {
    const targetId = String(id).trim();
    const tr = transactions.find(t => String(t.id).trim() === targetId);
    if (tr) {
      addActivityLog(
        'Transaksi Lunas',
        `Menyelesaikan pelunasan sisa tagihan untuk Transaksi #${tr.id} atas nama "${tr.customerName || 'Pelanggan'}"`,
        'transaction'
      );
    }
    setTransactions(prev => prev.map(tr => {
      if (String(tr.id).trim() === targetId) {
        return { ...tr, status: 'Completed', restPayment: 0, downPayment: tr.total - (tr.discount || 0) };
      }
      return tr;
    }));
  };

  const handleVoidTransaction = (id: string) => {
    if (!id) return;
    const targetId = String(id).trim();
    const tr = transactions.find(t => String(t.id).trim() === targetId);
    if (tr) {
      addActivityLog(
        'Transaksi Dibatalkan',
        `Membatalkan Transaksi #${tr.id} atas nama "${tr.customerName || 'Pelanggan'}" (Voided)`,
        'transaction'
      );
    }
    setTransactions(prev => prev.map(tr => {
      if (String(tr.id).trim() === targetId) {
        return { ...tr, status: 'Voided' as const };
      }
      return tr;
    }));
  };

  const handleEditTransaction = (transaction: Transaction) => {
    setEditingTransaction(transaction);
    setActiveView('cashier');
  };

  const handleCompleteTransaction = (tr: Transaction, shouldResetCashier: boolean = true) => {
    if (!tr || !tr.id) return;
    
    const isEdit = transactions.some(t => String(t.id).trim() === String(tr.id).trim());
    const actionLabel = isEdit ? 'Mengedit Transaksi' : 'Simpan & Selesai';
    const grandTotal = tr.total - (tr.discount || 0);
    const formattedTotal = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(grandTotal);
    const detailLabel = `Transaksi #${tr.id} atas nama "${tr.customerName || 'Pelanggan'}" dengan total ${formattedTotal} berhasil disimpan`;
    
    addActivityLog(actionLabel, detailLabel, 'transaction');

    setTransactions(prev => {
      const index = prev.findIndex(t => String(t.id).trim() === String(tr.id).trim());
      if (index !== -1) {
        const updated = [...prev];
        updated[index] = { ...tr };
        return updated;
      }
      return [{ ...tr }, ...prev];
    });
    
    if (shouldResetCashier) {
      setEditingTransaction(null);
      setResetTrigger(prev => prev + 1);
      setActiveView('history');
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <div className="no-print">
        <Sidebar 
          activeView={activeView} 
          onViewChange={(view) => { 
            if(view !== 'cashier') setEditingTransaction(null); 
            if(view !== 'history') setHighlightDate(null);
            setActiveView(view); 
          }} 
          settings={settings} 
          t={t} 
          isAdminLoggedIn={isAdminLoggedIn}
          onLoginClick={() => setIsSecurityPasswordModalOpen(true)}
          onLogoutClick={handleLogoutAdmin}
        />
      </div>
      <main className="flex-1 p-4 md:p-8 no-print overflow-y-auto h-screen">
        <div className="max-w-6xl mx-auto">
          {activeView === 'dashboard' && (
            <Dashboard 
              products={products} 
              transactions={transactions} 
              t={t} 
              onNavigateToHistory={handleNavigateToHistory} 
            />
          )}
          {activeView === 'cashier' && (
            <Cashier 
              key={resetTrigger}
              products={products} 
              editingTransaction={editingTransaction}
              onPreview={handleOpenPreview}
              onComplete={(tr) => handleCompleteTransaction(tr, true)} 
              onCancelEdit={() => { setEditingTransaction(null); setActiveView('history'); }}
              t={t} 
              transactions={transactions}
              settings={settings}
            />
          )}
          {activeView === 'inventory' && (
            <Inventory 
              products={products} 
              setProducts={setProducts} 
              onDeleteProduct={handleDeleteProduct}
              onAddActivityLog={addActivityLog}
              units={settings.units} 
              t={t} 
              settings={settings}
            />
          )}
          {activeView === 'history' && (
            <History 
              transactions={transactions} 
              onPrint={handleOpenPreview} 
              onSettle={handleSettleTransaction}
              onVoid={handleVoidTransaction}
              onDelete={handleDeleteTransaction}
              onEdit={handleEditTransaction}
              onCopy={handleCopyTransaction}
              highlightDate={highlightDate}
              onClearHighlight={() => setHighlightDate(null)}
              t={t}
            />
          )}
          {activeView === 'settings' && <Settings settings={settings} setSettings={setSettings} t={t} onAddActivityLog={addActivityLog} />}
          {activeView === 'activity_log' && (
            <ActivityLogView 
              logs={activityLogs} 
              onClearLogs={() => {
                setActivityLogs([]);
                // Add a fresh log indicating the clearance
                const timestampStr = new Date().toLocaleString('id-ID', {
                  year: 'numeric',
                  month: '2-digit',
                  day: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                });
                setActivityLogs([{
                  id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
                  timestamp: timestampStr,
                  action: 'Bersihkan Log',
                  details: 'Semua riwayat log aktivitas telah dihapus secara permanen oleh Administrator.',
                  category: 'system'
                }]);
              }} 
              adminPassword={settings.adminPassword}
              onAddActivityLog={addActivityLog}
              t={t} 
            />
          )}
          {activeView === 'security' && (
            <SecuritySettings 
              settings={settings}
              setSettings={setSettings}
              onResetDatabase={handleResetDatabase}
              onAddActivityLog={addActivityLog}
              transactions={transactions}
              onDeleteVoidedTransactionsByMonth={handleDeleteVoidedTransactionsByMonth}
              products={products}
              setProducts={setProducts}
              setTransactions={setTransactions}
              setActivityLogs={setActivityLogs}
              activityLogs={activityLogs}
              googleUser={googleUser}
              setGoogleUser={setGoogleUser}
              googleToken={googleToken}
              setGoogleToken={setGoogleToken}
              isGDriveSyncing={isGDriveSyncing}
              setIsGDriveSyncing={setIsGDriveSyncing}
              t={t}
            />
          )}
          {activeView === 'sales_traffic' && (
            <SalesTraffic 
              products={products} 
              transactions={transactions} 
              t={t} 
              onNavigateToHistory={handleNavigateToHistory} 
            />
          )}
        </div>
      </main>
      <div id="print-area" className="hidden print:block">
        {currentTransaction && <PrintInvoice transaction={currentTransaction} settings={settings} paperSize={paperSize} invoiceType={settings.enableDelivery === false ? 'main' : invoiceType} t={t} />}
      </div>
      {currentTransaction && (
        <InvoicePreviewModal
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          onConfirm={(mode = 'print') => { 
            handleCompleteTransaction(currentTransaction, true);
            setIsPreviewOpen(false); 
            if (mode === 'print') {
              setTimeout(() => window.print(), 200); 
            }
          }}
          transaction={currentTransaction}
          settings={settings}
          setSettings={setSettings}
          paperSize={paperSize}
          onPaperSizeChange={setPaperSize}
          invoiceType={invoiceType}
          onInvoiceTypeChange={setInvoiceType}
          t={t}
        />
      )}

      {/* Security Verification Modal for entering Keamanan & Akses */}
      {isSecurityPasswordModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-100 overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 text-center space-y-4">
              <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
                <Lock className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-black text-slate-800">Login Administrator</h3>
                <p className="text-xs text-slate-400">
                  Masukkan password Administrator untuk masuk ke mode Owner & Administrasi.
                </p>
              </div>
            </div>
            
            <form onSubmit={handleVerifySecurityAccess} className="p-6 pt-0 space-y-4">
              <div className="space-y-2">
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider">Password Administrator</label>
                <input 
                  type="password"
                  value={securityInputPassword}
                  onChange={(e) => {
                    setSecurityInputPassword(e.target.value);
                    if (securityErrorMsg) setSecurityErrorMsg('');
                  }}
                  placeholder="Masukkan password..."
                  className="w-full px-4 py-3 bg-slate-50 text-slate-900 rounded-xl border border-slate-100 focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all shadow-inner font-medium text-sm"
                  autoFocus
                />
                {securityErrorMsg && (
                  <p className="text-xs text-red-500 font-bold flex items-center gap-1">
                    <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" /> {securityErrorMsg}
                  </p>
                )}
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsSecurityPasswordModalOpen(false);
                    setSecurityInputPassword('');
                    setSecurityErrorMsg('');
                  }}
                  className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs rounded-xl transition-all"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-100 transition-all active:scale-95"
                >
                  Masuk Admin
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default App;
