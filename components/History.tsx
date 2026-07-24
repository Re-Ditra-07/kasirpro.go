
import React, { useState, useEffect } from 'react';
import { Transaction } from '../types';
import { Ban, Receipt, ArrowLeft, Lightbulb, Eye, Pencil, Copy, Search } from 'lucide-react';

interface HistoryProps {
  transactions: Transaction[];
  onPrint: (transaction: Transaction) => void;
  onSettle: (id: string) => void;
  onVoid: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (transaction: Transaction) => void;
  onCopy?: (transaction: Transaction) => void;
  highlightDate?: string | null;
  onClearHighlight?: () => void;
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

const History: React.FC<HistoryProps> = ({ transactions, onPrint, onSettle, onVoid, onDelete, onEdit, onCopy, highlightDate, onClearHighlight, t }) => {
  const [showVoided, setShowVoided] = useState(false);
  const [dateFilter, setDateFilter] = useState('');
  const [searchCustomer, setSearchCustomer] = useState('');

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

  const voidedCount = transactions.filter(tr => tr.status === 'Voided').length;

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
        </div>
      </header>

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
                return (
                  <tr 
                    key={String(tr.id)} 
                    className={`transition-all ${
                      isHighlighted 
                        ? 'bg-amber-50/80 hover:bg-amber-100/90 border-l-4 border-amber-400 font-medium' 
                        : 'hover:bg-slate-50/50'
                    }`}
                  >
                  <td className="px-4 py-2.5">
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                      tr.status === 'Completed' ? 'bg-emerald-100 text-emerald-700' : 
                      tr.status === 'Voided' ? 'bg-red-50 text-red-600' : 'bg-amber-100 text-amber-700'
                    }`}>
                      {tr.status === 'Voided' ? t.void_stamp : tr.status === 'Completed' ? t.settle : t.pending}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <p className="font-bold text-slate-800 text-sm">{tr.customerName || 'General Customer'}</p>
                    <p className="text-[10px] text-slate-400 font-medium">{new Date(tr.date).toLocaleDateString('id-ID', { dateStyle: 'medium' })}</p>
                  </td>
                  <td className="px-4 py-2.5 text-right font-black text-slate-700">{formatCurrency(tr.total - (tr.discount || 0))}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex justify-center items-center gap-1.5">
                      <button 
                        type="button"
                        onClick={() => onPrint(tr)} 
                        className="w-8 h-8 flex items-center justify-center hover:bg-blue-50 rounded-lg text-blue-600 border border-transparent hover:border-blue-100 transition-all"
                        title={t.view_note}
                      >
                        <Eye className="w-4 h-4" />
                      </button>
 
                      {!showVoided && tr.status === 'Completed' && onCopy && (
                        <button 
                          type="button"
                          onClick={() => onCopy(tr)} 
                          className="w-8 h-8 flex items-center justify-center hover:bg-indigo-50 rounded-lg text-indigo-600 border border-transparent hover:border-indigo-100 transition-all"
                          title={t.copy_as_new || 'Salin Jadi Nota Baru'}
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}
                      
                      {!showVoided && tr.status !== 'Completed' && (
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
                        <VoidButton onConfirm={() => onVoid(tr.id)} t={t} />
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
    </div>
  );
};

export default History;
