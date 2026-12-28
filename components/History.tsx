
import React, { useState, useEffect, useMemo } from 'react';
import { CartItem, Transaction } from '../types';
import { Ban, Receipt, ArrowLeft, Lightbulb, Eye, Pencil, Copy, Search, FileSpreadsheet, Download, CheckCircle2, Calendar, ShieldCheck, RotateCcw, Lock, Banknote, Wallet } from 'lucide-react';
import * as XLSX from 'xlsx';
import { formatWarrantyDuration } from '../utils/warranty';
import { cleanCustomerName, generateDepositCode, hasActiveDepositBalance } from '../utils/deposit';

interface HistoryProps {
  transactions: Transaction[];
  onPrint: (transaction: Transaction) => void;
  onSettle: (id: string) => void;
  onVoid: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (transaction: Transaction) => void;
  onCopy?: (transaction: Transaction) => void;
  onCreateRefund?: (refundTx: Transaction) => void;
  highlightDate?: string | null;
  onClearHighlight?: () => void;
  enableDeposit?: boolean;
  t: any;
}

const VoidButton: React.FC<{ onConfirm: () => void; isCompleted?: boolean; t: any }> = ({ onConfirm, isCompleted, t }) => {
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    let timer: any;
    if (confirming) {
      timer = setTimeout(() => setConfirming(false), 3000);
    }
    return () => clearTimeout(timer);
  }, [confirming]);

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (confirming) {
      onConfirm();
      setConfirming(false);
    } else {
      setConfirming(true);
    }
  };

  return (
    <button 
      type="button"
      onClick={handleClick} 
      className={`px-3 py-1.5 rounded-xl text-[10px] font-bold transition-all shadow-sm active:scale-95 ${
        confirming 
          ? 'bg-red-600 text-white animate-pulse' 
          : 'bg-red-50 text-red-500 hover:bg-red-500 hover:text-white'
      }`}
      title={t.void}
    >
      {confirming ? t.confirm_void : t.void}
    </button>
  );
};

const History: React.FC<HistoryProps> = ({ transactions, onPrint, onSettle, onVoid, onDelete, onEdit, onCopy, onCreateRefund, highlightDate, onClearHighlight, enableDeposit = true, t }) => {
  const [showVoided, setShowVoided] = useState(false);
  const [dateFilter, setDateFilter] = useState('');
  const [searchCustomer, setSearchCustomer] = useState('');
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportScope, setExportScope] = useState<'all' | 'month' | 'filtered'>('all');
  const [includeVoided, setIncludeVoided] = useState(false);
  const [exportSuccessMessage, setExportSuccessMessage] = useState<string | null>(null);

  // State Modal Refund
  const [refundSourceTx, setRefundSourceTx] = useState<Transaction | null>(null);
  const [refundQtyMap, setRefundQtyMap] = useState<Record<string, number>>({});
  const [refundMethod, setRefundMethod] = useState<'cash' | 'deposit'>('cash');
  const [refundReason, setRefundReason] = useState('');
  const [refundFee, setRefundFee] = useState<number>(0);
  const [generatedDepositCode, setGeneratedDepositCode] = useState('');

  const openRefundModal = (tx: Transaction) => {
    const initialQtys: Record<string, number> = {};
    tx.items.forEach((item, idx) => {
      initialQtys[`${item.id}-${idx}`] = item.quantity;
    });
    setRefundSourceTx(tx);
    setRefundQtyMap(initialQtys);
    setRefundMethod('cash');
    setRefundReason('');
    setRefundFee(0);
    setGeneratedDepositCode(generateDepositCode(transactions));
  };

  const refundSelectedItems = useMemo<CartItem[]>(() => {
    if (!refundSourceTx) return [];
    return refundSourceTx.items
      .map((item, idx) => {
        const key = `${item.id}-${idx}`;
        const qty = Math.max(0, Math.min(item.quantity, refundQtyMap[key] ?? item.quantity));
        return { ...item, quantity: qty };
      })
      .filter((item) => item.quantity > 0);
  }, [refundSourceTx, refundQtyMap]);

  const refundTotalAmount = useMemo(() => {
    if (!refundSourceTx) return 0;
    const rawSelectedSum = refundSelectedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const isFullRefund =
      refundSourceTx.items.length > 0 &&
      refundSourceTx.items.every((item, idx) => (refundQtyMap[`${item.id}-${idx}`] ?? item.quantity) === item.quantity);
    if (isFullRefund) {
      return Math.max(0, refundSourceTx.total - (refundSourceTx.discount || 0) + (refundSourceTx.tax || 0));
    }
    return Math.max(0, rawSelectedSum);
  }, [refundSourceTx, refundSelectedItems, refundQtyMap]);

  const appliedRefundFee = useMemo(
    () => Math.max(0, Math.min(refundTotalAmount, refundFee || 0)),
    [refundTotalAmount, refundFee]
  );

  const refundNetAmount = useMemo(
    () => Math.max(0, refundTotalAmount - appliedRefundFee),
    [refundTotalAmount, appliedRefundFee]
  );

  const handleSubmitRefund = () => {
    if (!refundSourceTx || !onCreateRefund) return;
    if (refundSelectedItems.length === 0 || refundTotalAmount <= 0) {
      alert('Pilih minimal 1 produk/item yang ingin di-refund.');
      return;
    }
    const now = new Date();
    const year = String(now.getFullYear()).slice(-2);
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const random = Math.floor(100000 + Math.random() * 900000);
    const refundId = `RF-${year}${month}-${random}`;
    const cleanedName = cleanCustomerName(refundSourceTx.customerName) || 'Pelanggan';
    const effectiveMethod: 'cash' | 'deposit' = enableDeposit ? refundMethod : 'cash';
    const isDeposit = effectiveMethod === 'deposit';

    const refundTx: Transaction = {
      id: refundId,
      date: new Date().toISOString().split('T')[0],
      customerName: cleanedName,
      customerPhone: refundSourceTx.customerPhone || '',
      expedition: refundSourceTx.expedition || 'Ambil Sendiri',
      items: refundSelectedItems,
      total: refundTotalAmount,
      refundFee: appliedRefundFee > 0 ? appliedRefundFee : undefined,
      downPayment: refundNetAmount,
      restPayment: 0,
      status: 'Completed',
      isRefund: true,
      refundSourceId: refundSourceTx.id,
      refundMethod: effectiveMethod,
      refundReason: refundReason.trim() || undefined,
      depositCode: isDeposit ? generatedDepositCode : undefined,
      depositInitialAmount: isDeposit ? refundNetAmount : undefined,
      depositRemainingAmount: isDeposit ? refundNetAmount : undefined,
      depositUsages: isDeposit ? [] : undefined,
    };

    onCreateRefund(refundTx);
    setRefundSourceTx(null);
  };

  const getCurrentMonthStr = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  };

  const getPreviousMonthStr = () => {
    const now = new Date();
    now.setMonth(now.getMonth() - 1);
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  };

  const formatMonthYear = (monthStr: string) => {
    if (!monthStr) return '';
    const parts = monthStr.split('-');
    if (parts.length < 2) return monthStr;
    const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, 1);
    return d.toLocaleDateString(t.language === 'id' ? 'id-ID' : 'en-US', { month: 'long', year: 'numeric' });
  };

  const [exportMonth, setExportMonth] = useState<string>(() => {
    return getCurrentMonthStr();
  });

  useEffect(() => {
    if (highlightDate) {
      setDateFilter(highlightDate);
    }
  }, [highlightDate]);

  const formatCurrency = (val: number) => 
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);

  const formatHighlightLabel = (dateStr: string) => {
    const parts = dateStr.split('-');
    if (parts.length === 2) {
      // YYYY-MM
      const date = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, 1);
      return date.toLocaleDateString(t.language === 'id' ? 'id-ID' : 'en-US', { month: 'long', year: 'numeric' });
    }
    // YYYY-MM-DD
    return new Date(dateStr).toLocaleDateString(t.language === 'id' ? 'id-ID' : 'en-US', { dateStyle: 'long' });
  };

  const filteredTransactions = transactions.filter(tr => {
    const statusMatch = showVoided ? tr.status === 'Voided' : tr.status !== 'Voided';
    const dateMatch = dateFilter ? tr.date.startsWith(dateFilter) : true;
    const nameMatch = searchCustomer 
      ? (tr.customerName || '').toLowerCase().includes(searchCustomer.toLowerCase()) 
      : true;
    return statusMatch && dateMatch && nameMatch;
  });

  const monthlyTransactions = useMemo(() => {
    if (!exportMonth) return [];
    return transactions.filter(tr => {
      const isMonthMatch = tr.date && tr.date.startsWith(exportMonth);
      const statusMatch = includeVoided ? true : tr.status !== 'Voided';
      return isMonthMatch && statusMatch;
    });
  }, [transactions, exportMonth, includeVoided]);

  const voidedCount = transactions.filter(tr => tr.status === 'Voided').length;

  const handleExportExcel = () => {
    let list: Transaction[] = [];
    let fileSuffix = '';
    let sheetName = 'History Transaksi';

    if (exportScope === 'all') {
      list = includeVoided ? transactions : transactions.filter(tr => tr.status !== 'Voided');
      fileSuffix = `Semua_${new Date().toISOString().split('T')[0]}`;
      sheetName = 'Semua Transaksi';
    } else if (exportScope === 'month') {
      list = monthlyTransactions;
      fileSuffix = `Bulan_${exportMonth}`;
      sheetName = `Bulan ${exportMonth}`;
    } else {
      list = filteredTransactions;
      fileSuffix = `Filter_${new Date().toISOString().split('T')[0]}`;
      sheetName = 'Transaksi Terfilter';
    }

    if (list.length === 0) {
      alert(t.language === 'id' ? 'Tidak ada data transaksi untuk diekspor pada pilihan ini.' : 'No transaction data to export for this selection.');
      return;
    }

    // Exact requested columns:
    // 1. Nomer
    // 2. Nama Costumer
    // 3. Tanggal
    // 4. Jumlah Belanja
    // 5. ID Invoice
    const excelData = list.map((tr, index) => {
      const rawTotal = tr.total - (tr.discount || 0) + (tr.tax || 0);
      const grandTotal = tr.isRefund
        ? -Math.max(0, rawTotal - (tr.refundFee || 0))
        : rawTotal;
      return {
        'Nomer': index + 1,
        'Nama Costumer': tr.customerName || 'General Customer',
        'Tanggal': tr.date || '',
        'Jumlah Belanja': grandTotal,
        'ID Invoice': tr.id || ''
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(excelData);

    // Set appropriate column widths
    worksheet['!cols'] = [
      { wch: 8 },  // Nomer
      { wch: 28 }, // Nama Costumer
      { wch: 15 }, // Tanggal
      { wch: 18 }, // Jumlah Belanja
      { wch: 22 }  // ID Invoice
    ];

    // Set numeric format on column D (Jumlah Belanja)
    for (let i = 0; i < excelData.length; i++) {
      const cellAddress = XLSX.utils.encode_cell({ r: i + 1, c: 3 });
      if (worksheet[cellAddress]) {
        worksheet[cellAddress].t = 'n';
        worksheet[cellAddress].z = '#,##0';
      }
    }

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], { 
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `History_Transaksi_${fileSuffix}.xlsx`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);

    setIsExportModalOpen(false);
    setExportSuccessMessage(
      exportScope === 'month'
        ? `Berhasil menyimpan ${list.length} transaksi bulan ${formatMonthYear(exportMonth)} ke file Excel!`
        : `Berhasil menyimpan ${list.length} data riwayat transaksi ke file Excel!`
    );
    setTimeout(() => setExportSuccessMessage(null), 4000);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-2">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-opensans text-slate-800 tracking-tight flex items-center gap-2.5">
            {showVoided ? (
              <Ban className="w-6 h-6 md:w-7 md:h-7 text-amber-600 shrink-0" />
            ) : (
              <Receipt className="w-6 h-6 md:w-7 md:h-7 text-blue-600 shrink-0" />
            )}
            {showVoided ? t.void_notes : t.tx_history}
          </h1>
          <p className="text-slate-500 text-xs md:text-sm mt-1 font-medium">{t.manage_history}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <input 
              type="text"
              placeholder={t.language === 'id' ? 'Cari nama pelanggan...' : 'Search customer name...'}
              value={searchCustomer}
              onChange={(e) => setSearchCustomer(e.target.value)}
              className="pl-8 pr-8 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-600 outline-none focus:ring-2 focus:ring-blue-100 transition-all w-48 sm:w-56"
            />
            <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" />
            {searchCustomer && (
              <button 
                onClick={() => setSearchCustomer('')}
                className="absolute right-2 top-2 w-5 h-5 flex items-center justify-center text-slate-400 hover:text-slate-600 transition-colors text-[10px]"
              >
                ✕
              </button>
            )}
          </div>

          <div className="relative">
            <input 
              type={dateFilter.length === 7 ? 'month' : 'date'}
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                if (highlightDate && e.target.value !== highlightDate) {
                  onClearHighlight?.();
                }
              }}
              className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-600 outline-none focus:ring-2 focus:ring-blue-100 transition-all"
            />
            {dateFilter && (
              <button 
                onClick={() => {
                  setDateFilter('');
                  onClearHighlight?.();
                }}
                className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center text-[10px] shadow-sm hover:bg-red-600 transition-colors"
                title={t.all}
              >
                ✕
              </button>
            )}
          </div>

          <button 
            onClick={() => setShowVoided(!showVoided)}
            className={`px-4 py-2 rounded-xl font-bold text-xs transition-all flex items-center gap-2 border ${
              showVoided ? 'bg-amber-600 text-white border-amber-600 shadow-lg shadow-amber-100' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {showVoided ? (
              <>
                <ArrowLeft className="w-4 h-4" />
                {t.back}
              </>
            ) : (
              <>
                <Ban className="w-4 h-4" />
                {t.view_voided}
              </>
            )}
            <span className={`px-2 py-0.5 rounded-full text-[10px] ${showVoided ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-500'}`}>
              {voidedCount}
            </span>
          </button>

          <button 
            type="button"
            onClick={() => {
              if (dateFilter && dateFilter.length === 7) {
                setExportMonth(dateFilter);
                setExportScope('month');
              }
              setIsExportModalOpen(true);
            }}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 shadow-sm active:scale-95 border border-emerald-500"
            title={t.export_excel || 'Ekspor Excel'}
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-100" />
            <span>{t.export_excel || 'Ekspor Excel'}</span>
          </button>
        </div>
      </header>

      {exportSuccessMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl flex items-center justify-between gap-2 shadow-sm animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center gap-2 text-xs font-bold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{exportSuccessMessage}</span>
          </div>
          <button 
            type="button" 
            onClick={() => setExportSuccessMessage(null)}
            className="text-emerald-500 hover:text-emerald-700 text-xs font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {highlightDate && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-amber-500 shrink-0" />
            <p className="text-xs font-bold text-amber-800">
              Menampilkan & menyorot transaksi dari grafik tanggal: <span className="underline">{formatHighlightLabel(highlightDate)}</span>
            </p>
          </div>
          <button 
            type="button"
            onClick={() => {
              setDateFilter('');
              onClearHighlight?.();
            }}
            className="px-3 py-1.5 bg-amber-600 text-white font-black text-[10px] uppercase tracking-wider rounded-lg shadow-sm hover:bg-amber-700 transition-all active:scale-95"
          >
            Tampilkan Semua
          </button>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 text-slate-400 text-[10px] font-bold uppercase tracking-widest border-b border-slate-100">
                <th className="px-4 py-3">{t.status}</th>
                <th className="px-4 py-3">{t.customer_date}</th>
                <th className="px-4 py-3 text-right">{t.total_bill}</th>
                <th className="px-4 py-3 text-center">{t.action}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTransactions.map(tr => {
                const isHighlighted = highlightDate && tr.date.startsWith(highlightDate);
                const lockedByDeposit = hasActiveDepositBalance(tr);
                const displayName = cleanCustomerName(tr.customerName) || 'General Customer';
                return (
                  <tr 
                    key={String(tr.id)} 
                    className={`transition-all ${
                      isHighlighted 
                        ? 'bg-amber-50/80 hover:bg-amber-100/90 border-l-4 border-amber-400 font-medium' 
                        : tr.isRefund
                        ? 'bg-rose-50/20 hover:bg-rose-50/40'
                        : 'hover:bg-slate-50/50'
                    }`}
                  >
                  <td className="px-4 py-2.5">
                    <div className="flex flex-col gap-1 items-start">
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                        tr.isRefund ? 'bg-rose-100 text-rose-700' :
                        tr.status === 'Completed' ? 'bg-emerald-100 text-emerald-700' : 
                        tr.status === 'Voided' ? 'bg-red-50 text-red-600' : 'bg-amber-100 text-amber-700'
                      }`}>
                        {tr.isRefund ? 'REFUND' : tr.status === 'Voided' ? t.void_stamp : tr.status === 'Completed' ? t.settle : t.pending}
                      </span>
                      {tr.isRefund && (
                        <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider ${
                          tr.refundMethod === 'deposit'
                            ? lockedByDeposit
                              ? 'bg-indigo-100 text-indigo-700'
                              : 'bg-slate-100 text-slate-500'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}>
                          {tr.refundMethod === 'deposit'
                            ? lockedByDeposit
                              ? `Deposit ${tr.depositCode} • Sisa ${formatCurrency(tr.depositRemainingAmount || 0)}`
                              : `Deposit ${tr.depositCode} • Habis`
                            : 'Cash Tunai'}
                        </span>
                      )}
                      {!tr.isRefund && tr.depositUsedAmount && tr.depositUsedAmount > 0 && (
                        <span className="px-1.5 py-0.5 rounded text-[8px] font-black bg-indigo-50 text-indigo-700 border border-indigo-200/70">
                          Deposit -{formatCurrency(tr.depositUsedAmount)}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <p className="font-bold text-slate-800 text-sm">{displayName}</p>
                    <div className="flex items-center gap-2 flex-wrap mt-0.5">
                      <p className="text-[10px] text-slate-400 font-medium">
                        {new Date(tr.date).toLocaleDateString('id-ID', { dateStyle: 'medium' })}
                        {tr.isRefund && tr.refundSourceId ? ` • Ref #${tr.refundSourceId}` : ''}
                        {tr.isRefund && tr.refundReason ? ` • ${tr.refundReason}` : ''}
                      </p>
                      {!tr.isRefund && (() => {
                        const warrantedItems = tr.items.filter(
                          item => item.id !== 'SHIPPING_FEE' && item.warrantyDuration && item.warrantyDuration > 0
                        );
                        if (warrantedItems.length >= 2) {
                          return (
                            <span className="inline-flex items-center gap-1 text-[9px] bg-emerald-50 text-emerald-700 border border-emerald-200/80 px-1.5 py-0.2 rounded font-black">
                              <ShieldCheck className="w-2.5 h-2.5" />
                              <span>Garansi ({warrantedItems.length} Produk)</span>
                            </span>
                          );
                        }
                        if (warrantedItems.length === 1) {
                          return (
                            <span className="inline-flex items-center gap-1 text-[9px] bg-emerald-50 text-emerald-700 border border-emerald-200/80 px-1.5 py-0.2 rounded font-black">
                              <ShieldCheck className="w-2.5 h-2.5" />
                              <span>Garansi {formatWarrantyDuration(warrantedItems[0].warrantyDuration!, warrantedItems[0].warrantyUnit || 'day', 'id')}</span>
                            </span>
                          );
                        }
                        if (tr.warrantyEnabled && tr.warrantyDuration && tr.warrantyDuration > 0) {
                          return (
                            <span className="inline-flex items-center gap-1 text-[9px] bg-emerald-50 text-emerald-700 border border-emerald-200/80 px-1.5 py-0.2 rounded font-black">
                              <ShieldCheck className="w-2.5 h-2.5" />
                              <span>Garansi {formatWarrantyDuration(tr.warrantyDuration, tr.warrantyUnit || 'day', 'id')}</span>
                            </span>
                          );
                        }
                        return null;
                      })()}
                    </div>
                  </td>
                  <td className={`px-4 py-2.5 text-right font-black ${tr.isRefund ? 'text-rose-600' : 'text-slate-700'}`}>
                    {tr.isRefund ? '-' : ''}{formatCurrency(Math.max(0, tr.total - (tr.refundFee || 0) - (tr.discount || 0) + (tr.tax || 0)))}
                    {tr.isRefund && tr.refundFee && tr.refundFee > 0 && (
                      <span className="block text-[9px] font-bold text-slate-400">
                        Biaya Refund: {formatCurrency(tr.refundFee)}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex justify-center items-center gap-1.5 flex-wrap">
                      <button 
                        type="button"
                        onClick={() => onPrint(tr)} 
                        className="w-8 h-8 flex items-center justify-center hover:bg-blue-50 rounded-lg text-blue-600 border border-transparent hover:border-blue-100 transition-all"
                        title={t.view_note}
                      >
                        <Eye className="w-4 h-4" />
                      </button>
 
                      {!showVoided && !tr.isRefund && tr.status === 'Completed' && onCopy && (
                        <button 
                          type="button"
                          onClick={() => onCopy(tr)} 
                          className="w-8 h-8 flex items-center justify-center hover:bg-indigo-50 rounded-lg text-indigo-600 border border-transparent hover:border-indigo-100 transition-all"
                          title={t.copy_as_new || 'Salin Jadi Nota Baru'}
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {!showVoided && !tr.isRefund && tr.status === 'Completed' && onCreateRefund && (
                        <button
                          type="button"
                          onClick={() => openRefundModal(tr)}
                          className="px-2.5 py-1.5 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white text-[10px] font-bold transition-all flex items-center gap-1 active:scale-95"
                          title="Buat Refund Transaksi"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Refund</span>
                        </button>
                      )}
                      
                      {!showVoided && !tr.isRefund && tr.status !== 'Completed' && (
                        <>
                          <button 
                            type="button"
                            onClick={() => onEdit(tr)} 
                            className="w-8 h-8 flex items-center justify-center hover:bg-amber-50 rounded-lg text-amber-600 border border-transparent hover:border-amber-100 transition-all"
                            title={t.edit_tx}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button 
                            type="button"
                            onClick={() => onSettle(tr.id)} 
                            className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg text-[10px] font-bold hover:bg-emerald-700 transition-colors shadow-sm"
                          >
                            {t.settle}
                          </button>
                        </>
                      )}
 
                      {!showVoided && (
                        lockedByDeposit ? (
                          <span
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-500 border border-slate-200 text-[9px] font-black cursor-not-allowed"
                            title="Nota refund tidak bisa dibatalkan atau dihapus selama masih ada sisa deposit"
                          >
                            <Lock className="w-3 h-3 text-amber-600" />
                            <span>Saldo Aktif</span>
                          </span>
                        ) : (
                          <VoidButton onConfirm={() => onVoid(tr.id)} t={t} />
                        )
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {filteredTransactions.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-24 text-center">
                    <div className="flex flex-col items-center">
                      <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4 grayscale opacity-50">
                        {showVoided ? (
                          <Ban className="w-8 h-8 text-slate-400" />
                        ) : (
                          <Receipt className="w-8 h-8 text-slate-400" />
                        )}
                      </div>
                      <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">
                        {showVoided ? t.no_voided : t.no_history}
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Ekspor Excel */}
      {isExportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
            {/* Header Modal */}
            <div className="px-6 py-4 bg-emerald-600 text-white flex justify-between items-center">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-white/10 rounded-xl">
                  <FileSpreadsheet className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {t.export_excel_modal_title || 'Ekspor Riwayat Transaksi ke Excel'}
                  </h3>
                  <p className="text-[11px] text-emerald-100 mt-0.5">
                    Format file spreadsheet .xlsx resmi siap dibuka di Excel / Sheets
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsExportModalOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-white/10 text-white/80 hover:text-white flex items-center justify-center transition-all text-xs"
              >
                ✕
              </button>
            </div>

            {/* Body Modal */}
            <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {/* Pilihan Cakupan Data */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 block">Pilih Cakupan Data:</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setExportScope('all')}
                    className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                      exportScope === 'all'
                        ? 'border-emerald-500 bg-emerald-50/60 text-emerald-950 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs">{t.export_scope_all || 'Semua'}</span>
                      <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {includeVoided ? transactions.length : transactions.filter(t => t.status !== 'Voided').length}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">Seluruh riwayat transaksi</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExportScope('month')}
                    className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                      exportScope === 'month'
                        ? 'border-emerald-500 bg-emerald-50/60 text-emerald-950 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs">{t.export_scope_month || '1 Bulan'}</span>
                      <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {monthlyTransactions.length}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">Rekap 1 bulan kalender</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExportScope('filtered')}
                    className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                      exportScope === 'filtered'
                        ? 'border-emerald-500 bg-emerald-50/60 text-emerald-950 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs">{t.export_scope_filtered || 'Terfilter'}</span>
                      <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {filteredTransactions.length}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">
                      {dateFilter || searchCustomer || showVoided ? 'Sesuai filter aktif' : 'Sesuai tabel'}
                    </p>
                  </button>
                </div>
              </div>

              {/* Opsi Pemilihan Bulan jika Scope = 'month' */}
              {exportScope === 'month' && (
                <div className="p-3.5 bg-emerald-50/60 border border-emerald-200 rounded-xl space-y-2.5 animate-in fade-in duration-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <label className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                      {t.export_month_label || 'Pilih Periode Bulan:'}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setExportMonth(getCurrentMonthStr())}
                        className={`px-2.5 py-1 text-[10px] font-bold rounded-lg transition-all ${
                          exportMonth === getCurrentMonthStr()
                            ? 'bg-emerald-600 text-white shadow-2xs'
                            : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {t.this_month || 'Bulan Ini'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setExportMonth(getPreviousMonthStr())}
                        className={`px-2.5 py-1 text-[10px] font-bold rounded-lg transition-all ${
                          exportMonth === getPreviousMonthStr()
                            ? 'bg-emerald-600 text-white shadow-2xs'
                            : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {t.last_month || 'Bulan Lalu'}
                      </button>
                    </div>
                  </div>

                  <input 
                    type="month"
                    value={exportMonth}
                    onChange={(e) => setExportMonth(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all cursor-pointer"
                  />

                  <div className="flex items-center justify-between text-[11px] text-slate-600 pt-0.5">
                    <span>Periode terpilih: <strong className="text-emerald-800 capitalize">{formatMonthYear(exportMonth)}</strong></span>
                    <span className="font-bold text-emerald-700">{monthlyTransactions.length} transaksi</span>
                  </div>
                </div>
              )}

              {/* Opsi Voided jika Scope = 'all' atau 'month' */}
              {(exportScope === 'all' || exportScope === 'month') && (
                <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-slate-600 pt-1">
                  <input 
                    type="checkbox"
                    checked={includeVoided}
                    onChange={(e) => setIncludeVoided(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                  />
                  <span>Sertakan transaksi yang berstatus Batal (Voided)</span>
                </label>
              )}

              {/* Ringkasan */}
              <div className="bg-emerald-50/70 rounded-xl p-3 border border-emerald-100 text-xs flex justify-between items-center text-emerald-900">
                <span className="font-medium">Total yang akan diekspor:</span>
                <span className="font-black text-sm">
                  {exportScope === 'all' 
                    ? (includeVoided ? transactions.length : transactions.filter(t => t.status !== 'Voided').length)
                    : exportScope === 'month'
                    ? monthlyTransactions.length
                    : filteredTransactions.length} Transaksi
                </span>
              </div>
            </div>

            {/* Footer Modal */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end items-center gap-2">
              <button
                type="button"
                onClick={() => setIsExportModalOpen(false)}
                className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-600 font-bold text-xs rounded-xl border border-slate-200 transition-all active:scale-95"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleExportExcel}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md transition-all active:scale-95 flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                {t.download_excel || 'Unduh Excel (.xlsx)'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal Refund Transaksi */}
      {refundSourceTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 bg-rose-600 text-white flex justify-between items-center">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-white/15 rounded-xl">
                  <RotateCcw className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Proses Refund Transaksi</h3>
                  <p className="text-[11px] text-rose-100 mt-0.5">
                    Nota #{refundSourceTx.id} • {cleanCustomerName(refundSourceTx.customerName) || 'Pelanggan'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRefundSourceTx(null)}
                className="w-8 h-8 rounded-full hover:bg-white/10 text-white/80 hover:text-white flex items-center justify-center transition-all text-xs"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Daftar Item Refund */}
              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-wider text-slate-600 block">
                  Pilih Item &amp; Jumlah yang Direfund
                </label>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-slate-50/40">
                  {refundSourceTx.items.map((item, idx) => {
                    const key = `${item.id}-${idx}`;
                    const currentQty = refundQtyMap[key] ?? item.quantity;
                    return (
                      <div key={key} className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white">
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-slate-800 truncate">{item.name}</p>
                          <p className="text-[10px] text-slate-400">
                            {formatCurrency(item.price)} / {item.unit} • Maks: {item.quantity}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setRefundQtyMap((prev) => ({
                                ...prev,
                                [key]: Math.max(0, currentQty - 1),
                              }))
                            }
                            className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs"
                          >
                            -
                          </button>
                          <span className="w-8 text-center text-xs font-black text-slate-900">
                            {currentQty}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setRefundQtyMap((prev) => ({
                                ...prev,
                                [key]: Math.min(item.quantity, currentQty + 1),
                              }))
                            }
                            className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Metode Pengembalian Dana */}
              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-wider text-slate-600 block">
                  Keterangan Pengembalian Dana
                </label>
                <div className={`grid grid-cols-1 ${enableDeposit ? 'sm:grid-cols-2' : ''} gap-2.5`}>
                  <button
                    type="button"
                    onClick={() => setRefundMethod('cash')}
                    className={`p-3 rounded-xl border-2 text-left transition-all flex items-start gap-2.5 ${
                      refundMethod === 'cash' || !enableDeposit
                        ? 'border-rose-600 bg-rose-50/70'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className={`p-2 rounded-lg shrink-0 ${refundMethod === 'cash' || !enableDeposit ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                      <Banknote className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-black text-slate-800">Dikembalikan Cash Tunai</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">Uang dikembalikan langsung secara tunai/transfer.</p>
                    </div>
                  </button>

                  {enableDeposit && (
                    <button
                      type="button"
                      onClick={() => setRefundMethod('deposit')}
                      className={`p-3 rounded-xl border-2 text-left transition-all flex items-start gap-2.5 ${
                        refundMethod === 'deposit'
                          ? 'border-indigo-600 bg-indigo-50/70'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className={`p-2 rounded-lg shrink-0 ${refundMethod === 'deposit' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                        <Wallet className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-black text-slate-800">Simpan Sebagai Deposit</p>
                        <p className="text-[10px] text-slate-500 mt-0.5">Saldo tersimpan di Dashboard dengan Kode Deposit.</p>
                      </div>
                    </button>
                  )}
                </div>

                {enableDeposit && refundMethod === 'deposit' && (
                  <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-wider text-indigo-700">
                        Kode Deposit Otomatis
                      </span>
                      <span className="font-mono text-xs font-black px-2 py-0.5 rounded bg-white border border-indigo-200 text-indigo-700">
                        {generatedDepositCode}
                      </span>
                    </div>
                    <p className="text-[10px] text-indigo-800/80">
                      Atas nama <strong>{cleanCustomerName(refundSourceTx.customerName) || 'Pelanggan'}</strong>. Nota refund ini tidak dapat dibatalkan/dihapus selama sisa deposit masih ada.
                    </p>
                  </div>
                )}
              </div>

              {/* Biaya Refund (Potongan) */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-black uppercase tracking-wider text-slate-600">
                    Biaya Refund (Opsional)
                  </label>
                  {refundFee > 0 && (
                    <button
                      type="button"
                      onClick={() => setRefundFee(0)}
                      className="text-[10px] font-bold text-rose-600 hover:text-rose-700"
                    >
                      Reset Rp 0
                    </button>
                  )}
                </div>
                <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus-within:ring-2 focus-within:ring-rose-200">
                  <span className="text-xs font-black text-slate-400 mr-2">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={String(refundFee).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/\D/g, '');
                      const num = raw ? parseInt(raw, 10) : 0;
                      setRefundFee(Math.min(refundTotalAmount, num));
                    }}
                    placeholder="0"
                    className="w-full bg-transparent outline-none text-xs font-black text-slate-800"
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Jika ada potongan biaya admin / pembatalan, nominal otomatis mengurangi total pengembalian.
                </p>
              </div>

              {/* Keterangan Refund */}
              <div>
                <label className="text-xs font-black uppercase tracking-wider text-slate-600 block mb-1">
                  Keterangan Refund
                </label>
                <textarea
                  rows={2}
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder="Tulis keterangan refund (misal: tukar barang, batal pesanan, kondisi barang...)"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 outline-none focus:ring-2 focus:ring-rose-200 resize-none"
                />
              </div>

              {/* Total Ringkasan Refund */}
              <div className="p-4 rounded-xl bg-slate-900 text-white space-y-1.5">
                {appliedRefundFee > 0 && (
                  <>
                    <div className="flex items-center justify-between text-[11px] text-slate-300 font-semibold">
                      <span>Subtotal Barang Refund</span>
                      <span>{formatCurrency(refundTotalAmount)}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-amber-300 font-semibold pb-1.5 border-b border-slate-700/80">
                      <span>Biaya Refund</span>
                      <span>-{formatCurrency(appliedRefundFee)}</span>
                    </div>
                  </>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Total Nilai Refund
                  </span>
                  <span className="text-xl font-black text-rose-300">
                    {formatCurrency(refundNetAmount)}
                  </span>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRefundSourceTx(null)}
                className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-600 font-bold text-xs rounded-xl border border-slate-200 transition-all"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleSubmitRefund}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-md transition-all active:scale-95 flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Buat Nota Refund
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default History;
