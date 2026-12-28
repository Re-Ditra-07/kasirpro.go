import React, { useMemo, useState } from 'react';
import { Product, Transaction } from '../types';
import { 
  BarChart, Bar, 
  LineChart, Line, 
  AreaChart, Area, 
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer 
} from 'recharts';
import { TrendingUp, Calendar, Banknote, Tag, Gem } from 'lucide-react';
import { getShippingCostPrice, isShippingFeeItem } from '../utils/shipping';

interface SalesTrafficProps {
  products: Product[];
  transactions: Transaction[];
  t: any;
  onNavigateToHistory?: (date: string) => void;
}

type ChartType = 'stacked-bar' | 'side-bar' | 'line' | 'area';

const SalesTraffic: React.FC<SalesTrafficProps> = ({ products, transactions, t, onNavigateToHistory }) => {
  const [chartType, setChartType] = useState<ChartType>('stacked-bar');

  // Hanya hitung transaksi lunas (Completed) untuk laporan grafik penjualan & profit
  const validTransactions = useMemo(() => 
    transactions.filter(tx => tx.status === 'Completed'), 
  [transactions]);

  // Generate unique months from transaction history (and current month)
  const monthOptions = useMemo(() => {
    const monthsSet = new Set<string>();
    const currentMonthStr = new Date().toISOString().substring(0, 7); // YYYY-MM
    monthsSet.add(currentMonthStr);

    validTransactions.forEach(tx => {
      if (tx.date) {
        monthsSet.add(tx.date.substring(0, 7));
      }
    });

    return Array.from(monthsSet).sort().reverse();
  }, [validTransactions]);

  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    return new Date().toISOString().substring(0, 7);
  });

  // Calculate cost price for a line item
  const getItemCostPrice = (item: any, txExpedition?: string) => {
    if (isShippingFeeItem(item)) {
      const exp = txExpedition || item.supplier || '';
      return getShippingCostPrice(exp, Number(item.price || 0));
    }
    if (item.costPrice !== undefined && item.costPrice !== null && !isNaN(Number(item.costPrice))) {
      return Number(item.costPrice);
    }
    const foundProduct = products.find(p => p.id === item.id || p.name.toLowerCase() === item.name.toLowerCase());
    if (foundProduct && foundProduct.costPrice !== undefined && foundProduct.costPrice !== null) {
      return Number(foundProduct.costPrice);
    }
    return 0;
  };

  // Monthly stats and daily aggregation
  const analyticsData = useMemo(() => {
    const daysInMonth = new Date(
      parseInt(selectedMonth.split('-')[0]),
      parseInt(selectedMonth.split('-')[1]),
      0
    ).getDate();

    // Initialize map of all days in the selected month
    const dailyMap: { [key: string]: { date: string, revenue: number, modal: number, profit: number, txCount: number } } = {};
    for (let i = 1; i <= daysInMonth; i++) {
      const dayStr = `${selectedMonth}-${String(i).padStart(2, '0')}`;
      dailyMap[dayStr] = {
        date: dayStr,
        revenue: 0,
        modal: 0,
        profit: 0,
        txCount: 0
      };
    }

    let totalRevenue = 0;
    let totalCost = 0;
    const activeNonVoidedIds = new Set(
      transactions.filter(t => t.status !== 'Voided').map(t => String(t.id).trim())
    );

    // Aggregate transactions belonging to the selected month
    validTransactions.forEach(tx => {
      if (tx.date && tx.date.startsWith(selectedMonth)) {
        const dayStr = tx.date;
        if (!dailyMap[dayStr]) {
          dailyMap[dayStr] = { date: dayStr, revenue: 0, modal: 0, profit: 0, txCount: 0 };
        }

        const costRaw = tx.items.reduce((sum, item) => sum + (getItemCostPrice(item, tx.expedition) * item.quantity), 0);
        let rev = 0;
        let cost = 0;

        if (tx.isRefund) {
          const sourceStillExists = Boolean(tx.refundSourceId && activeNonVoidedIds.has(String(tx.refundSourceId).trim()));
          const netRefund = Math.max(0, tx.total - (tx.refundFee || 0) - (tx.discount || 0) + (tx.tax || 0));
          rev = sourceStillExists ? -netRefund : (tx.refundFee || 0);
          cost = sourceStillExists ? -costRaw : 0;
        } else {
          rev = tx.total - (tx.discount || 0) + (tx.tax || 0);
          cost = costRaw;
        }
        const profit = rev - cost;

        dailyMap[dayStr].revenue += rev;
        dailyMap[dayStr].modal += cost;
        dailyMap[dayStr].profit += profit;
        if (!tx.isRefund) {
          dailyMap[dayStr].txCount += 1;
        }

        totalRevenue += rev;
        totalCost += cost;
      }
    });

    const chartList = Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date));
    const totalProfit = totalRevenue - totalCost;

    return {
      chartList,
      totalRevenue,
      totalCost,
      totalProfit,
      profitMargin: totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0
    };
  }, [selectedMonth, validTransactions, transactions, products]);

  const formatCurrency = (val: number) => 
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);

  const formatMonthLabel = (yearMonth: string) => {
    const [year, month] = yearMonth.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1, 1);
    return date.toLocaleDateString(t.language === 'id' ? 'id-ID' : 'en-US', { year: 'numeric', month: 'long' });
  };

  const formatDayLabel = (dateStr: string) => {
    const parts = dateStr.split('-');
    return parts.length === 3 ? parts[2] : dateStr;
  };

  const handleChartClick = (state: any) => {
    if (state) {
      // Recharts activeLabel contains the X-Axis value (which is our date string, e.g. "2026-06-25" or "YYYY-MM")
      const clickedDate = state.activeLabel || (state.activePayload && state.activePayload.length > 0 ? state.activePayload[0].payload.date : null);
      if (clickedDate && onNavigateToHistory) {
        onNavigateToHistory(clickedDate);
      }
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-2">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-opensans text-slate-800 tracking-tight flex items-center gap-2.5">
            <TrendingUp className="w-6 h-6 md:w-7 md:h-7 text-blue-600 shrink-0" />
            {t.sales_traffic}
          </h1>
          <p className="text-slate-500 text-xs md:text-sm mt-1 font-medium">
            {t.language === 'id' ? 'Analisis keuntungan bersih (Omset - Modal) secara mendalam' : 'In-depth net profit (Revenue - Capital Cost) analysis'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Month Selector */}
          <div className="flex items-center bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-sm">
            <Calendar className="text-slate-400 mr-2 w-4 h-4" />
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-transparent border-none text-xs font-bold text-slate-700 focus:outline-none cursor-pointer"
            >
              {monthOptions.map(m => (
                <option key={m} value={m}>{formatMonthLabel(m)}</option>
              ))}
            </select>
          </div>

          {/* Chart Type Toggle */}
          <div className="flex items-center bg-white border border-slate-200 rounded-xl p-1 shadow-sm">
            <button
              onClick={() => setChartType('stacked-bar')}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-black transition-all ${chartType === 'stacked-bar' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              {t.language === 'id' ? 'Batang Menumpuk' : 'Stacked Bar'}
            </button>
            <button
              onClick={() => setChartType('side-bar')}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-black transition-all ${chartType === 'side-bar' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              {t.language === 'id' ? 'Batang Berdampingan' : 'Side-by-Side'}
            </button>
            <button
              onClick={() => setChartType('line')}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-black transition-all ${chartType === 'line' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              {t.language === 'id' ? 'Garis Berhimpit' : 'Overlapping Line'}
            </button>
            <button
              onClick={() => setChartType('area')}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-black transition-all ${chartType === 'area' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              {t.language === 'id' ? 'Area' : 'Area Chart'}
            </button>
          </div>
        </div>
      </header>

      {/* Cards Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Total Revenue */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-center group hover:border-blue-200 transition-all">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{t.sales_revenue}</p>
          <p className="text-2xl font-black text-blue-600 tracking-tight">{formatCurrency(analyticsData.totalRevenue)}</p>
          <p className="text-[10px] text-slate-400 font-semibold mt-1">
            {t.language === 'id' ? 'Total nilai penjualan kotor' : 'Total gross sales revenue'}
          </p>
        </div>

        {/* Total Cost */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-center group hover:border-red-200 transition-all">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{t.total_cost}</p>
          <p className="text-2xl font-black text-red-500 tracking-tight">{formatCurrency(analyticsData.totalCost)}</p>
          <p className="text-[10px] text-slate-400 font-semibold mt-1">
            {t.language === 'id' ? 'Total modal dasar produk terjual' : 'Total base cost of goods sold'}
          </p>
        </div>

        {/* Net Profit */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-center group hover:border-emerald-200 transition-all">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{t.net_profit}</p>
          <p className="text-2xl font-black text-emerald-600 tracking-tight">{formatCurrency(analyticsData.totalProfit)}</p>
          <div>
            <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 text-[10px] font-black px-2 py-0.5 rounded-full mt-1">
              Margin Laba: {analyticsData.profitMargin.toFixed(1)}%
            </span>
          </div>
        </div>
      </div>

      {/* Main Chart Container */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">
            {t.language === 'id' 
              ? `Visualisasi Penjualan & Modal - ${formatMonthLabel(selectedMonth)}` 
              : `Sales & Capital Visualization - ${formatMonthLabel(selectedMonth)}`
            }
          </h3>
          <div className="flex items-center gap-4 text-xs font-bold">
            <span className="flex items-center gap-1.5 text-blue-600">
              <span className="w-3 h-3 bg-blue-500 rounded-full inline-block"></span>
              {t.language === 'id' ? 'Harga Jual' : 'Selling Price'}
            </span>
            <span className="flex items-center gap-1.5 text-red-500">
              <span className="w-3 h-3 bg-red-400 rounded-full inline-block"></span>
              {t.language === 'id' ? 'Harga Modal' : 'Cost Price'}
            </span>
          </div>
        </div>

        <div className="w-full h-[360px] min-w-0 relative">
          <ResponsiveContainer width="100%" height="100%">
            {(() => {
              if (chartType === 'stacked-bar') {
                return (
                  <BarChart data={analyticsData.chartList} margin={{ top: 10, right: 10, left: -10, bottom: 0 }} onClick={handleChartClick} style={{ cursor: 'pointer' }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      dataKey="date" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{fill: '#94a3b8', fontSize: 10}} 
                      tickFormatter={formatDayLabel}
                    />
                    <YAxis 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{fill: '#94a3b8', fontSize: 10}}
                      tickFormatter={(val) => val >= 1000000 ? `${val/1000000}jt` : val >= 1000 ? `${val/1000}rb` : val}
                    />
                    <Tooltip 
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontSize: '11px' }}
                      formatter={(value: number, name: string) => {
                        let label = name;
                        if (name === 'revenue') label = t.sales_revenue;
                        else if (name === 'modal') label = t.total_cost;
                        else if (name === 'profit') label = t.net_profit;
                        return [formatCurrency(value), label];
                      }}
                      labelFormatter={(label) => `Tanggal: ${label}`}
                    />
                    <Bar 
                      dataKey="modal" 
                      stackId="a" 
                      fill="#f87171" 
                      radius={[0, 0, 0, 0]} 
                      name="modal" 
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
                    <Bar 
                      dataKey="profit" 
                      stackId="a" 
                      fill="#3b82f6" 
                      radius={[4, 4, 0, 0]} 
                      name="profit" 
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
                );
              } else if (chartType === 'side-bar') {
                return (
                  <BarChart data={analyticsData.chartList} margin={{ top: 10, right: 10, left: -10, bottom: 0 }} onClick={handleChartClick} style={{ cursor: 'pointer' }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      dataKey="date" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{fill: '#94a3b8', fontSize: 10}} 
                      tickFormatter={formatDayLabel}
                    />
                    <YAxis 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{fill: '#94a3b8', fontSize: 10}}
                      tickFormatter={(val) => val >= 1000000 ? `${val/1000000}jt` : val >= 1000 ? `${val/1000}rb` : val}
                    />
                    <Tooltip 
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontSize: '11px' }}
                      formatter={(value: number, name: string) => {
                        let label = name;
                        if (name === 'revenue') label = t.sales_revenue;
                        else if (name === 'modal') label = t.total_cost;
                        else if (name === 'profit') label = t.net_profit;
                        return [formatCurrency(value), label];
                      }}
                      labelFormatter={(label) => `Tanggal: ${label}`}
                    />
                    <Bar 
                      dataKey="revenue" 
                      fill="#3b82f6" 
                      radius={[4, 4, 0, 0]} 
                      name="revenue" 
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
                    <Bar 
                      dataKey="modal" 
                      fill="#f87171" 
                      radius={[4, 4, 0, 0]} 
                      name="modal" 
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
                );
              } else if (chartType === 'line') {
                return (
                  <LineChart data={analyticsData.chartList} margin={{ top: 10, right: 10, left: -10, bottom: 0 }} onClick={handleChartClick} style={{ cursor: 'pointer' }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      dataKey="date" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{fill: '#94a3b8', fontSize: 10}} 
                      tickFormatter={formatDayLabel}
                    />
                    <YAxis 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{fill: '#94a3b8', fontSize: 10}}
                      tickFormatter={(val) => val >= 1000000 ? `${val/1000000}jt` : val >= 1000 ? `${val/1000}rb` : val}
                    />
                    <Tooltip 
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontSize: '11px' }}
                      formatter={(value: number, name: string) => {
                        let label = name;
                        if (name === 'revenue') label = t.sales_revenue;
                        else if (name === 'modal') label = t.total_cost;
                        else if (name === 'profit') label = t.net_profit;
                        return [formatCurrency(value), label];
                      }}
                      labelFormatter={(label) => `Tanggal: ${label}`}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="revenue" 
                      stroke="#3b82f6" 
                      strokeWidth={3} 
                      dot={{ r: 4, cursor: 'pointer' }} 
                      activeDot={{ r: 6, cursor: 'pointer' }}
                      name="revenue" 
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
                    <Line 
                      type="monotone" 
                      dataKey="modal" 
                      stroke="#ef4444" 
                      strokeWidth={3} 
                      dot={{ r: 4, cursor: 'pointer' }} 
                      activeDot={{ r: 6, cursor: 'pointer' }}
                      name="modal" 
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
                  </LineChart>
                );
              } else {
                return (
                  <AreaChart data={analyticsData.chartList} margin={{ top: 10, right: 10, left: -10, bottom: 0 }} onClick={handleChartClick} style={{ cursor: 'pointer' }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      dataKey="date" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{fill: '#94a3b8', fontSize: 10}} 
                      tickFormatter={formatDayLabel}
                    />
                    <YAxis 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{fill: '#94a3b8', fontSize: 10}}
                      tickFormatter={(val) => val >= 1000000 ? `${val/1000000}jt` : val >= 1000 ? `${val/1000}rb` : val}
                    />
                    <Tooltip 
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontSize: '11px' }}
                      formatter={(value: number, name: string) => {
                        let label = name;
                        if (name === 'revenue') label = t.sales_revenue;
                        else if (name === 'modal') label = t.total_cost;
                        else if (name === 'profit') label = t.net_profit;
                        return [formatCurrency(value), label];
                      }}
                      labelFormatter={(label) => `Tanggal: ${label}`}
                    />
                    <defs>
                      <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorModal" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <Area 
                      type="monotone" 
                      dataKey="revenue" 
                      stroke="#3b82f6" 
                      fillOpacity={1} 
                      fill="url(#colorRevenue)" 
                      name="revenue" 
                      strokeWidth={2} 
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
                    <Area 
                      type="monotone" 
                      dataKey="modal" 
                      stroke="#ef4444" 
                      fillOpacity={1} 
                      fill="url(#colorModal)" 
                      name="modal" 
                      strokeWidth={2} 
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
                  </AreaChart>
                );
              }
            })()}
          </ResponsiveContainer>
        </div>
      </div>

      {/* Daily Breakdown Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100">
          <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">
            {t.language === 'id' ? 'Laporan Harian Detail' : 'Detailed Daily Report'}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-400 text-[10px] font-bold uppercase tracking-widest border-b border-slate-100">
                <th className="px-6 py-4">{t.language === 'id' ? 'Tanggal' : 'Date'}</th>
                <th className="px-6 py-4 text-center">{t.language === 'id' ? 'Transaksi' : 'Transactions'}</th>
                <th className="px-6 py-4 text-right">{t.sales_revenue}</th>
                <th className="px-6 py-4 text-right">{t.total_cost}</th>
                <th className="px-6 py-4 text-right">{t.net_profit}</th>
                <th className="px-6 py-4 text-center">Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {analyticsData.chartList
                .filter(day => day.revenue > 0 || day.modal > 0)
                .reverse() // show latest first
                .map(day => {
                  const dayProfit = day.revenue - day.modal;
                  const dayMargin = day.revenue > 0 ? (dayProfit / day.revenue) * 100 : 0;
                  
                  return (
                    <tr 
                      key={day.date} 
                      onClick={() => onNavigateToHistory?.(day.date)}
                      className="hover:bg-blue-50/50 cursor-pointer transition-colors"
                      title={t.language === 'id' ? 'Klik untuk melihat detail nota hari ini' : 'Click to view today\'s invoice details'}
                    >
                      <td className="px-6 py-4 font-bold text-slate-800 text-xs">
                        {new Date(day.date).toLocaleDateString(t.language === 'id' ? 'id-ID' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </td>
                      <td className="px-6 py-4 text-center font-bold text-xs text-slate-600">
                        {day.txCount}
                      </td>
                      <td className="px-6 py-4 text-right font-bold text-xs text-blue-600">
                        {formatCurrency(day.revenue)}
                      </td>
                      <td className="px-6 py-4 text-right font-bold text-xs text-red-500">
                        {formatCurrency(day.modal)}
                      </td>
                      <td className="px-6 py-4 text-right font-black text-xs text-emerald-600">
                        {formatCurrency(dayProfit)}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className={`inline-flex items-center text-[10px] font-black px-2 py-0.5 rounded-full ${dayProfit >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                          {dayMargin.toFixed(1)}%
                        </span>
                      </td>
                    </tr>
                  );
                })}
              {analyticsData.chartList.filter(day => day.revenue > 0 || day.modal > 0).length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center text-slate-400 font-bold text-xs">
                    {t.language === 'id' ? 'Tidak ada data penjualan di bulan ini' : 'No sales data for this month'}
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

export default SalesTraffic;
