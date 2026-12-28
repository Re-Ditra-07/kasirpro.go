
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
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
import { hasActiveDepositBalance } from './utils/deposit';
import {
  DatabaseLocationStatus,
  DatabasePayload,
  getDefaultStoreSettings,
  isDesktopDatabaseAvailable,
  mergeStoreSettings,
} from './utils/databaseStorage';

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



  const handleDeleteVoidedTransactionsByMonth = (yearMonth: string) => {
    setTransactions(prev => prev.filter(tr => {
      if (hasActiveDepositBalance(tr)) return true;
      return !(tr.status === 'Voided' && tr.date.startsWith(yearMonth));
    }));
  };

  const handleDeleteAllVoidedTransactions = () => {
    setTransactions(prev => prev.filter(tr => hasActiveDepositBalance(tr) || tr.status !== 'Voided'));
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
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (saved) {
        return mergeStoreSettings(JSON.parse(saved), DEFAULT_LUNAS_STAMP);
      }
      return getDefaultStoreSettings(DEFAULT_LUNAS_STAMP);
    } catch {
      return getDefaultStoreSettings(DEFAULT_LUNAS_STAMP);
    }
  });

  const [dbStatus, setDbStatus] = useState<DatabaseLocationStatus | null>(null);
  const [isDbHydrated, setIsDbHydrated] = useState<boolean>(() => !isDesktopDatabaseAvailable());
  const dbWriteTimerRef = React.useRef<any>(null);

  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [resetTrigger, setResetTrigger] = useState(0); 
  const [currentTransaction, setCurrentTransaction] = useState<Transaction | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const paperSize: PaperSize = settings.paperSize || 'A4';
  const [invoiceType, setInvoiceType] = useState<InvoiceType>('main');

  const t = translations[settings.language];

  useEffect(() => {
    if (!isAdminLoggedIn) {
      if (['settings', 'activity_log', 'security'].includes(activeView)) {
        setActiveView('dashboard');
      } else if (activeView === 'inventory' && !settings.showInventoryToCashier) {
        setActiveView('dashboard');
      } else if (activeView === 'sales_traffic' && !settings.showSalesTrafficToCashier) {
        setActiveView('dashboard');
      }
    }
  }, [isAdminLoggedIn, activeView, settings.showInventoryToCashier, settings.showSalesTrafficToCashier]);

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

  // Terapkan skala ukuran tampilan aplikasi (zoom antarmuka 1% - 150%)
  useEffect(() => {
    const clampedPercent = Math.max(1, Math.min(150, settings.displayScale ?? 100));
    const scale = clampedPercent / 100;
    if (typeof document !== 'undefined') {
      const root = document.getElementById('root');
      if (root) {
        (root.style as any).zoom = `${scale}`;
      } else {
        (document.documentElement.style as any).zoom = `${scale}`;
      }
    }
  }, [settings.displayScale]);

  // Terapkan tema antarmuka aplikasi
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', settings.appTheme || 'default');
    }
  }, [settings.appTheme]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ACTIVITY_LOGS, JSON.stringify(activityLogs));
  }, [activityLogs]);

  // Hydrate database from local .exe file (kasirpro_database.json) on startup
  useEffect(() => {
    if (!isDesktopDatabaseAvailable() || !window.desktopDatabase) {
      setIsDbHydrated(true);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await window.desktopDatabase!.read();
        if (cancelled) return;
        setDbStatus(res);
        if (res.ok && res.exists && res.data) {
          const loadedProducts = Array.isArray(res.data.products) ? res.data.products : [];
          const loadedTransactions = Array.isArray(res.data.transactions) ? res.data.transactions : [];
          const loadedSettings = mergeStoreSettings(res.data.settings, DEFAULT_LUNAS_STAMP);
          const loadedLogs = Array.isArray(res.data.activityLogs) ? res.data.activityLogs : [];

          setProducts(loadedProducts);
          setTransactions(loadedTransactions);
          setSettings(loadedSettings);
          setActivityLogs(loadedLogs);

          localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(loadedProducts));
          localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(loadedTransactions));
          localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(loadedSettings));
          localStorage.setItem(STORAGE_KEYS.ACTIVITY_LOGS, JSON.stringify(loadedLogs));
        } else if (res.ok && !res.exists) {
          const writeRes = await window.desktopDatabase!.write({
            app: 'KasirPro Elite',
            version: '1.0',
            timestamp: new Date().toISOString(),
            products,
            transactions,
            settings,
            activityLogs,
          });
          if (!cancelled && writeRes.ok) {
            setDbStatus(writeRes);
          }
        }
      } catch (err) {
        console.error('Gagal membaca database lokal:', err);
      } finally {
        if (!cancelled) {
          setIsDbHydrated(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-sync changes to local .exe database file after hydration
  useEffect(() => {
    if (!isDbHydrated || !isDesktopDatabaseAvailable() || !window.desktopDatabase) return;
    if (dbWriteTimerRef.current) clearTimeout(dbWriteTimerRef.current);
    dbWriteTimerRef.current = setTimeout(() => {
      window.desktopDatabase
        ?.write({
          app: 'KasirPro Elite',
          version: '1.0',
          timestamp: new Date().toISOString(),
          products,
          transactions,
          settings,
          activityLogs,
        })
        .catch((err) => console.error('Gagal menyinkronkan database lokal:', err));
    }, 150);

    return () => {
      if (dbWriteTimerRef.current) clearTimeout(dbWriteTimerRef.current);
    };
  }, [isDbHydrated, products, transactions, settings, activityLogs]);

  const handleApplyLoadedDatabaseData = (data: DatabasePayload, sourceLabel: string) => {
    const loadedProducts = Array.isArray(data.products) ? data.products : [];
    const loadedTransactions = Array.isArray(data.transactions) ? data.transactions : [];
    const loadedSettings = data.settings
      ? mergeStoreSettings(data.settings, DEFAULT_LUNAS_STAMP)
      : settings;
    const baseLogs = Array.isArray(data.activityLogs) ? data.activityLogs : activityLogs;
    const loadLog: ActivityLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      timestamp: new Date().toLocaleString('id-ID', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
      action: 'Muat Database',
      details: `Memuat data aplikasi (${loadedProducts.length} produk, ${loadedTransactions.length} transaksi) dari "${sourceLabel}"`,
      category: 'system',
    };
    const nextLogs = [loadLog, ...baseLogs];

    setProducts(loadedProducts);
    setTransactions(loadedTransactions);
    setSettings(loadedSettings);
    setActivityLogs(nextLogs);

    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(loadedProducts));
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(loadedTransactions));
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(loadedSettings));
    localStorage.setItem(STORAGE_KEYS.ACTIVITY_LOGS, JSON.stringify(nextLogs));
  };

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
    const targetTx = transactions.find(tr => String(tr.id).trim() === targetId);
    if (targetTx && hasActiveDepositBalance(targetTx)) {
      alert('Nota refund tidak dapat dihapus selama masih memiliki sisa saldo deposit.');
      return;
    }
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
        return { ...tr, status: 'Completed', restPayment: 0, downPayment: tr.total - (tr.discount || 0) + (tr.tax || 0) };
      }
      return tr;
    }));
  };

  const handleVoidTransaction = (id: string) => {
    if (!id) return;
    const targetId = String(id).trim();
    const tr = transactions.find(t => String(t.id).trim() === targetId);
    if (tr && hasActiveDepositBalance(tr)) {
      alert('Nota refund tidak dapat dibatalkan selama masih memiliki sisa saldo deposit.');
      return;
    }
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
    if (transaction.isRefund) return;
    setEditingTransaction(transaction);
    setActiveView('cashier');
  };

  const handleCreateRefund = (refundTx: Transaction) => {
    if (!refundTx || !refundTx.id) return;
    const netRefund = Math.max(0, refundTx.total - (refundTx.refundFee || 0));
    const formattedTotal = new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(netRefund);

    addActivityLog(
      'Nota Refund Dibuat',
      `Nota #${refundTx.refundSourceId || '-'} ditukar menjadi Refund #${refundTx.id} a/n "${refundTx.customerName || 'Pelanggan'}" sebesar ${formattedTotal} (${refundTx.refundMethod === 'deposit' ? `Deposit ${refundTx.depositCode}` : 'Cash Tunai'}).`,
      'transaction'
    );

    setTransactions(prev => {
      const sourceId = refundTx.refundSourceId ? String(refundTx.refundSourceId).trim() : '';
      const filtered = sourceId
        ? prev.filter(t => String(t.id).trim() !== sourceId)
        : prev;
      return [{ ...refundTx }, ...filtered];
    });
    setCurrentTransaction(refundTx);
    setIsPreviewOpen(true);
  };

  const handleCompleteTransaction = (tr: Transaction, shouldResetCashier: boolean = true) => {
    if (!tr || !tr.id) return;
    
    const isEdit = transactions.some(t => String(t.id).trim() === String(tr.id).trim());
    const actionLabel = isEdit ? 'Mengedit Transaksi' : 'Simpan & Selesai';
    const grandTotal = tr.total - (tr.discount || 0) + (tr.tax || 0);
    const formattedTotal = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(grandTotal);
    const depositNote = tr.depositUsedAmount && tr.depositUsedAmount > 0
      ? ` (Potong deposit ${tr.depositUsedCode || ''} sebesar ${new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(tr.depositUsedAmount)})`
      : '';
    const detailLabel = `Transaksi #${tr.id} atas nama "${tr.customerName || 'Pelanggan'}" dengan total ${formattedTotal}${depositNote} berhasil disimpan`;
    
    addActivityLog(actionLabel, detailLabel, 'transaction');

    setTransactions(prev => {
      let nextList = prev.map(existing => {
        if (
          tr.depositRefundTxId &&
          tr.depositUsedAmount &&
          tr.depositUsedAmount > 0 &&
          String(existing.id).trim() === String(tr.depositRefundTxId).trim()
        ) {
          const alreadyRecorded = (existing.depositUsages || []).some(
            u => String(u.txId).trim() === String(tr.id).trim()
          );
          if (!alreadyRecorded) {
            const currentRem = existing.depositRemainingAmount ?? existing.depositInitialAmount ?? 0;
            const nextRem = Math.max(0, currentRem - tr.depositUsedAmount);
            return {
              ...existing,
              depositRemainingAmount: nextRem,
              depositUsages: [
                ...(existing.depositUsages || []),
                {
                  txId: tr.id,
                  date: tr.date,
                  amount: tr.depositUsedAmount,
                  customerName: tr.customerName,
                },
              ],
            };
          }
        }
        return existing;
      });

      const index = nextList.findIndex(t => String(t.id).trim() === String(tr.id).trim());
      if (index !== -1) {
        nextList = [...nextList];
        nextList[index] = { ...tr };
      } else {
        nextList = [{ ...tr }, ...nextList];
      }
      return nextList;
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
              enableDeposit={settings.enableDeposit !== false}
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
              onInvoiceLanguageChange={(lang) => setSettings(prev => ({ ...prev, invoiceLanguage: lang }))}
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
              onCreateRefund={handleCreateRefund}
              highlightDate={highlightDate}
              onClearHighlight={() => setHighlightDate(null)}
              enableDeposit={settings.enableDeposit !== false}
              t={t}
            />
          )}
          {activeView === 'settings' && (
            <Settings
              settings={settings}
              setSettings={setSettings}
              t={t}
              onAddActivityLog={addActivityLog}
              products={products}
              transactions={transactions}
              activityLogs={activityLogs}
              dbStatus={dbStatus}
              onDbStatusChange={setDbStatus}
              onApplyLoadedData={handleApplyLoadedDatabaseData}
            />
          )}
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
              onDeleteAllVoidedTransactions={handleDeleteAllVoidedTransactions}
              products={products}
              setProducts={setProducts}
              setTransactions={setTransactions}
              setActivityLogs={setActivityLogs}
              activityLogs={activityLogs}
              dbStatus={dbStatus}
              onDbStatusChange={setDbStatus}
              onApplyLoadedData={handleApplyLoadedDatabaseData}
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
      {typeof document !== 'undefined' &&
        createPortal(
          <div id="print-area" className="hidden print:block">
            {currentTransaction && (
              <PrintInvoice
                transaction={currentTransaction}
                settings={settings}
                paperSize={paperSize}
                invoiceType={settings.enableDelivery === false ? 'main' : invoiceType}
                customWidth={settings.savedCustomSize?.width}
                customHeight={settings.savedCustomSize?.height}
                t={t}
              />
            )}
          </div>,
          document.body
        )}
      {currentTransaction && (
        <InvoicePreviewModal
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          onConfirm={(mode = 'print') => { 
            handleCompleteTransaction(currentTransaction, true);
            setIsPreviewOpen(false); 
            if (mode === 'print') {
              document.body.classList.remove('printing-test');
              setTimeout(() => {
                try {
                  window.print();
                } catch (err) {
                  console.error('Gagal membuka dialog cetak:', err);
                }
              }, 150);
            }
          }}
          transaction={currentTransaction}
          settings={settings}
          setSettings={setSettings}
          paperSize={paperSize}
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
