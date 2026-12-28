
import React, { useMemo, useState } from 'react';
import { Product, Transaction } from '../types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Banknote, Receipt, Package, Tag, ShoppingBag, Inbox, LayoutDashboard, AlertTriangle, Wallet, Copy, Check } from 'lucide-react';
import { cleanCustomerName, getActiveDeposits } from '../utils/deposit';

type TimeRange = '7d' | '1m' | '3m' | '6m' | '1y' | 'prev_year';

interface DashboardProps {
  products: Product[];
  transactions: Transaction[];
  t: any;
  onNavigateToHistory?: (date: string) => void;
  enableDeposit?: boolean;
}

const Dashboard: React.FC<DashboardProps> = ({ products, transactions, t, onNavigateToHistory, enableDeposit = true }) => {
  const [timeRange, setTimeRange] = useState<TimeRange>('7d');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Transaksi yang valid (Bukan Voided) untuk ditampilkan di riwayat/recent_tx
  const allValidTransactions = useMemo(() => 
    transactions.filter(t => t.status !== 'Voided'), 
  [transactions]);

  // Transaksi penjualan lunas (Completed) & refund untuk hitung omzet bersih
  const completedTransactions = useMemo(() => 
    transactions.filter(t => t.status === 'Completed'), 
  [transactions]);

  const activeDeposits = useMemo(() => getActiveDeposits(transactions), [transactions]);
  const totalActiveDepositAmount = useMemo(
    () => activeDeposits.reduce((sum, d) => sum + (d.depositRemainingAmount || 0), 0),
    [activeDeposits]
  );

  const nonVoidedTxIds = useMemo(
    () => new Set(transactions.filter(t => t.status !== 'Voided').map(t => String(t.id).trim())),
    [transactions]
  );

  const getTxRevenueDelta = (tx: Transaction) => {
    if (tx.isRefund) {
      const hasSource = Boolean(tx.refundSourceId && nonVoidedTxIds.has(String(tx.refundSourceId).trim()));
      const netRefund = Math.max(0, tx.total - (tx.refundFee || 0));
      return hasSource ? -netRefund : (tx.refundFee || 0);
    }
    return tx.total - (tx.discount || 0);
  };

  const stats = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    const todayTx = completedTransactions.filter(t => t.date === today);
    const revenue = todayTx.reduce((acc, t) => acc + getTxRevenueDelta(t), 0);
    const salesToday = todayTx.filter(t => !t.isRefund);
    const totalItems = salesToday.reduce((acc, t) => acc + t.items.length, 0);
    
    // Hitung seluruh transaksi pending (yang belum lunas)
    const pendingTx = transactions.filter(t => t.status === 'Pending');
    const totalPendingAmount = pendingTx.reduce((acc, t) => acc + (t.total - (t.discount || 0)), 0);
    
    return {
      revenueToday: Math.max(0, revenue),
      salesCountToday: salesToday.length,
      itemsSoldToday: totalItems,
      totalInventory: products.length,
      pendingCount: pendingTx.length,
      pendingAmount: totalPendingAmount
    };
  }, [products, completedTransactions, transactions, nonVoidedTxIds]);

  const chartData = useMemo(() => {
    const now = new Date();
    let startDate = new Date();
    let endDate = new Date();

    if (timeRange === '7d') {
      startDate.setDate(now.getDate() - 7);
    } else if (timeRange === '1m') {
      startDate.setMonth(now.getMonth() - 1);
    } else if (timeRange === '3m') {
      startDate.setMonth(now.getMonth() - 3);
    } else if (timeRange === '6m') {
      startDate.setMonth(now.getMonth() - 6);
    } else if (timeRange === '1y') {
      startDate.setFullYear(now.getFullYear() - 1);
    } else if (timeRange === 'prev_year') {
      startDate = new Date(now.getFullYear() - 1, 0, 1);
      endDate = new Date(now.getFullYear() - 1, 11, 31);
    }

    const startStr = startDate.toISOString().split('T')[0];
    const endStr = endDate.toISOString().split('T')[0];

    const filtered = completedTransactions.filter(tx => {
      if (timeRange === 'prev_year') {
        return tx.date >= startStr && tx.date <= endStr;
      }
      return tx.date >= startStr;
    });

    const dates = [...new Set(filtered.map(t => t.date))].sort();
    
    if (timeRange === '1y' || timeRange === 'prev_year') {
      // Group by month
      const months: Record<string, number> = {};
      filtered.forEach(tx => {
        const month = tx.date.substring(0, 7); // YYYY-MM
        months[month] = (months[month] || 0) + getTxRevenueDelta(tx);
      });
      return Object.keys(months).sort().map(month => ({
        date: month,
        total: Math.max(0, months[month])
      }));
    }
    
    return dates.map(date => ({
      date,
      total: Math.max(0, filtered.filter(t => t.date === date).reduce((acc, t) => acc + getTxRevenueDelta(t), 0))
    }));
  }, [completedTransactions, timeRange, nonVoidedTxIds]);

  const formatCurrency = (val: number) => 
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-2">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-opensans text-slate-800 tracking-tight flex items-center gap-2.5">
            <LayoutDashboard className="w-6 h-6 md:w-7 md:h-7 text-blue-600 shrink-0" />
            {t.welcome}, Admin
          </h1>
          <p className="text-slate-500 text-xs md:text-sm mt-1 font-medium">{t.summary}</p>
        </div>
        <div className="text-left md:text-right">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">{t.today_date}</p>
          <p className="text-sm md:text-base font-bold text-slate-700 mt-0.5">{new Date().toLocaleDateString(t.language === 'id' ? 'id-ID' : 'en-US', { dateStyle: 'long' })}</p>
        </div>
      </header>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 md:gap-6">
        <StatCard label={t.revenue} value={formatCurrency(stats.revenueToday)} color="blue" className="col-span-2" />
        <StatCard label={t.total_tx} value={stats.salesCountToday} color="emerald" />
        <StatCard label={t.items_sold} value={stats.itemsSoldToday} color="amber" />
        <StatCard label={t.pending || 'PENDING'} value={stats.pendingCount} color="rose" />
        <StatCard label={t.product_types} value={stats.totalInventory} color="indigo" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 min-w-0">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
            <h3 className="text-lg font-bold text-slate-800">{t.sales_trend}</h3>
            <select 
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value as TimeRange)}
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 outline-none focus:ring-2 focus:ring-blue-100 transition-all"
            >
              <option value="7d">{t.range_7d}</option>
              <option value="1m">{t.range_1m}</option>
              <option value="3m">{t.range_3m}</option>
              <option value="6m">{t.range_6m}</option>
              <option value="1y">{t.range_1y}</option>
              <option value="prev_year">{t.range_prev_year}</option>
            </select>
          </div>
          {/* Perbaikan: Menggunakan min-w-0 dan h-[300px] untuk stabilitas grafik */}
          <div className="w-full h-[300px] min-w-0 relative">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart 
                data={chartData} 
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                onClick={(state) => {
                  if (state) {
                    const idx =
                      state.activeTooltipIndex !== undefined && state.activeTooltipIndex !== null
                        ? Number(state.activeTooltipIndex)
                        : -1;
                    const clickedDate =
                      state.activeLabel ||
                      (!Number.isNaN(idx) && idx >= 0 && chartData[idx]
                        ? chartData[idx].date
                        : null);
                    if (clickedDate && onNavigateToHistory) {
                      onNavigateToHistory(String(clickedDate));
                    }
                  }
                }}
                style={{ cursor: 'pointer' }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis 
                  dataKey="date" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{fill: '#94a3b8', fontSize: 10}} 
                  tickFormatter={(val) => {
                    const parts = val.split('-');
                    if (parts.length === 3) return parts.slice(1).join('/'); // MM/DD
                    if (parts.length === 2) {
                      // YYYY-MM -> Month Name or MM/YY
                      const date = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1);
                      return date.toLocaleDateString(t.language === 'id' ? 'id-ID' : 'en-US', { month: 'short' });
                    }
                    return val;
                  }}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{fill: '#94a3b8', fontSize: 10}}
                  tickFormatter={(val) => val >= 1000000 ? `${val/1000000}jt` : val >= 1000 ? `${val/1000}rb` : val}
                />
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontSize: '12px' }}
                  formatter={(value: number) => [formatCurrency(value), t.sales]}
                />
                <Bar 
                  dataKey="total" 
                  fill="#3b82f6" 
                  radius={[4, 4, 0, 0]} 
                  onClick={(data) => {
                    if (data) {
                      const clickedDate = data.payload?.date || data.date;
                      if (clickedDate && onNavigateToHistory) {
                        onNavigateToHistory(clickedDate);
                      }
                    }
                  }}
                  style={{ cursor: 'pointer' }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 min-w-0">
          <h3 className="text-lg font-bold text-slate-800 mb-4">{t.recent_tx}</h3>
          <div className="space-y-1.5">
            {allValidTransactions.slice(0, 7).map(t => (
              <div key={t.id} className="flex items-center justify-between px-3 py-1.5 hover:bg-slate-50 rounded-xl transition-colors">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center text-slate-600 shrink-0">
                    <ShoppingBag className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-800 text-sm truncate flex items-center gap-2">
                      {cleanCustomerName(t.customerName) || 'General Customer'}
                      {t.isRefund && (
                        <span className="px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider bg-rose-100 text-rose-700 rounded-md shrink-0">
                          REFUND
                        </span>
                      )}
                      {t.status === 'Pending' && (
                        <span className="px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider bg-amber-100 text-amber-700 rounded-md shrink-0">
                          PENDING
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {t.items.length} items • {t.isRefund ? (t.refundMethod === 'deposit' ? 'Deposit Pelanggan' : 'Refund Cash') : t.expedition}
                    </p>
                  </div>
                </div>
                <p className={`font-bold text-sm ml-4 shrink-0 ${t.isRefund ? 'text-rose-600' : 'text-blue-600'}`}>
                  {t.isRefund ? '-' : ''}{formatCurrency(Math.max(0, t.total - (t.refundFee || 0) - (t.discount || 0)))}
                </p>
              </div>
            ))}
            {allValidTransactions.length === 0 && (
              <div className="h-48 flex flex-col items-center justify-center text-slate-400 opacity-50">
                <Inbox className="w-12 h-12 mb-2" />
                <p>{t.no_tx}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Saldo Deposit Pelanggan Aktif */}
      {enableDeposit && (
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">Saldo Deposit Pelanggan</h3>
              <p className="text-[11px] text-slate-400 font-medium">
                Daftar saldo deposit hasil refund yang masih aktif. Awali nama dengan tanda <strong>+</strong> di kasir untuk memakai saldo.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="px-3 py-1 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-100 text-xs font-black">
              {activeDeposits.length} Pelanggan • {formatCurrency(totalActiveDepositAmount)}
            </span>
          </div>
        </div>

        {activeDeposits.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {activeDeposits.map((dep) => {
              const remaining = dep.depositRemainingAmount || 0;
              const initial = dep.depositInitialAmount || dep.total;
              const code = dep.depositCode || '-';
              const isCopied = copiedCode === code;
              return (
                <div
                  key={dep.id}
                  className="rounded-xl border border-indigo-100 bg-indigo-50/30 p-3.5 flex flex-col justify-between gap-2.5 hover:border-indigo-300 transition-all"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-black text-slate-800 text-sm truncate">
                        {cleanCustomerName(dep.customerName) || 'Pelanggan'}
                      </p>
                      <p className="text-[10px] text-slate-400 font-semibold">
                        Nota Refund #{dep.id} • {new Date(dep.date).toLocaleDateString('id-ID', { dateStyle: 'medium' })}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (navigator.clipboard && code !== '-') {
                          navigator.clipboard.writeText(code);
                          setCopiedCode(code);
                          setTimeout(() => setCopiedCode(null), 2000);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-indigo-200 hover:bg-indigo-600 hover:text-white text-indigo-700 font-mono text-[10px] font-black transition-all shrink-0"
                      title="Salin kode deposit"
                    >
                      {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{code}</span>
                    </button>
                  </div>

                  <div className="flex items-end justify-between border-t border-indigo-100/80 pt-2">
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                        Sisa Deposit
                      </p>
                      <p className="text-base font-black text-emerald-700">
                        {formatCurrency(remaining)}
                      </p>
                    </div>
                    {remaining < initial && (
                      <p className="text-[10px] text-slate-400 font-semibold">
                        Awal: {formatCurrency(initial)}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-6 text-center text-slate-400 text-xs font-medium bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
            Belum ada saldo deposit pelanggan yang tersisa.
          </div>
        )}
      </div>
      )}
    </div>
  );
};

const StatCard = ({ label, value, color = "blue", className = "" }: { label: string; value: string | number; color?: string; className?: string }) => {
  const colorMap: Record<string, { hover: string }> = {
    blue: { hover: 'hover:border-blue-200' },
    emerald: { hover: 'hover:border-emerald-200' },
    amber: { hover: 'hover:border-amber-200' },
    rose: { hover: 'hover:border-rose-200' },
    indigo: { hover: 'hover:border-indigo-200' },
  };

  const style = colorMap[color] || colorMap.blue;

  return (
    <div className={`bg-white p-5 rounded-2xl shadow-sm border border-slate-100 group ${style.hover} transition-all hover:shadow-md flex flex-col justify-center ${className}`}>
      <p className="text-[10px] md:text-xs font-bold text-slate-400 uppercase tracking-wider mb-1 truncate">{label}</p>
      <p className="text-xl md:text-2xl font-black text-slate-800 tracking-tight truncate">{value}</p>
    </div>
  );
};

export default Dashboard;
