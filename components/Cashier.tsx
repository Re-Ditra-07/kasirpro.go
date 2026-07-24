
import React, { useState, useMemo, useEffect } from 'react';
import { Product, CartItem, Transaction, StoreSettings } from '../types';
import { ShoppingCart, ShoppingBag, Eye, Check, Search, Truck, Plus, Trash2, X, ClipboardList, ChevronRight } from 'lucide-react';

interface CashierProps {
  products: Product[];
  editingTransaction: Transaction | null;
  onComplete: (transaction: Transaction) => void;
  onPreview: (transaction: Transaction) => void;
  onCancelEdit: () => void;
  t: any;
  transactions?: Transaction[];
  settings: StoreSettings;
}

const EXPEDITIONS = [
  'Ambil Sendiri',
  'Kurir Toko',
  'Gojek',
  'Grab',
  'Maxim',
  'JNE',
  'J&T',
  'SiCepat',
  'Anteraja',
  'Pos Indonesia',
  'Wahana',
  'Ninja Xpress',
  'ID Express'
];

const Cashier: React.FC<CashierProps> = ({ products, editingTransaction, onComplete, onPreview, onCancelEdit, t, transactions = [], settings }) => {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  
  const [expeditionList, setExpeditionList] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('kasir_pro_expeditions');
      return saved ? JSON.parse(saved) : EXPEDITIONS;
    } catch {
      return EXPEDITIONS;
    }
  });

  const [expedition, setExpedition] = useState(expeditionList[0] || 'Ambil Sendiri');
  const [newExpedition, setNewExpedition] = useState('');
  const [search, setSearch] = useState('');
  const [searchResi, setSearchResi] = useState('');
  const [searchPrice, setSearchPrice] = useState('');
  const [isPopOutOpen, setIsPopOutOpen] = useState(false);
  const [isDeliveryPopOutOpen, setIsDeliveryPopOutOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [downPayment, setDownPayment] = useState<number>(0);
  const [discount, setDiscount] = useState<number>(0);
  const [deliveryInfo, setDeliveryInfo] = useState('');
  const [notes, setNotes] = useState('');

  // Persist expedition list
  useEffect(() => {
    localStorage.setItem('kasir_pro_expeditions', JSON.stringify(expeditionList));
  }, [expeditionList]);

  const isActualEdit = useMemo(() => {
    if (!editingTransaction) return false;
    return transactions.some(tx => String(tx.id).trim() === String(editingTransaction.id).trim());
  }, [editingTransaction, transactions]);

  const generateId = () => {
    const now = new Date();
    const year = String(now.getFullYear()).slice(-2);
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const random = Math.floor(Math.random() * 1000000).toString().padStart(6, '0');
    return `PB-${year}${month}-${random}`;
  };

  const [currentTxId, setCurrentTxId] = useState(generateId());

  useEffect(() => {
    if (editingTransaction) {
      setCustomerName(editingTransaction.customerName);
      setCustomerPhone(editingTransaction.customerPhone);
      setDate(editingTransaction.date);
      setExpedition(editingTransaction.expedition);
      setCart(editingTransaction.items);
      setDownPayment(editingTransaction.downPayment);
      setDiscount(editingTransaction.discount || 0);
      setDeliveryInfo(editingTransaction.deliveryInfo || '');
      setNotes(editingTransaction.notes || '');
      setCurrentTxId(editingTransaction.id);
    }
  }, [editingTransaction]);

  const handleAddExpedition = () => {
    const trimmed = newExpedition.trim();
    if (!trimmed) return;
    if (expeditionList.some(ex => ex.toLowerCase() === trimmed.toLowerCase())) {
      alert('Jenis pengiriman sudah ada!');
      return;
    }
    setExpeditionList(prev => [...prev, trimmed]);
    setExpedition(trimmed);
    setNewExpedition('');
  };

  const allFilteredProducts = useMemo(() => {
    if (!search && !searchResi && !searchPrice) return [];
    
    return products.filter(p => {
      if (search && !p.name.toLowerCase().includes(search.toLowerCase())) {
        return false;
      }
      if (searchResi && (!p.resi || !p.resi.toLowerCase().includes(searchResi.toLowerCase()))) {
        return false;
      }
      if (searchPrice && !String(p.price).includes(searchPrice)) {
        return false;
      }
      return true;
    });
  }, [products, search, searchResi, searchPrice]);

  const filteredProducts = useMemo(() => {
    return allFilteredProducts.slice(0, 5);
  }, [allFilteredProducts]);

  const addToCart = (product: Product, keepSearch = false) => {
    const existing = cart.find(item => item.id === product.id);
    if (existing) {
      setCart(cart.map(item => 
        item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
      ));
    } else {
      setCart([...cart, { ...product, quantity: 1 }]);
    }
    if (!keepSearch) {
      setSearch('');
      setSearchResi('');
      setSearchPrice('');
    }
  };

  const removeFromCart = (id: string) => {
    setCart(cart.filter(item => item.id !== id));
  };

  const updateQuantity = (id: string, delta: number) => {
    setCart(cart.map(item => {
      if (item.id === id) {
        const newQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }));
  };

  const total = useMemo(() => 
    cart.reduce((sum, item) => sum + (item.price * item.quantity), 0), 
  [cart]);

  const restPayment = useMemo(() => Math.max(0, total - discount - downPayment), [total, discount, downPayment]);

  const createTransactionObject = (): Transaction => ({
    id: currentTxId,
    date: date,
    customerName,
    customerPhone,
    expedition,
    items: [...cart],
    total,
    discount,
    downPayment,
    restPayment,
    deliveryInfo,
    notes,
    status: restPayment === 0 ? 'Completed' : 'Pending'
  });

  const handlePreview = () => {
    if (cart.length === 0) return;
    onPreview(createTransactionObject());
  };

  const handleFinish = () => {
    if (cart.length === 0) {
      alert(t.cart_empty_alert);
      return;
    }
    const newTx = createTransactionObject();
    onComplete(newTx);
  };

  const formatCurrency = (val: number) => 
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);

  const formatNumberInput = (num: number) => {
    return String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };

  const parseNumberInput = (val: string) => {
    const numeric = val.replace(/\D/g, '');
    return numeric ? parseInt(numeric, 10) : 0;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      setIsPopOutOpen(true);
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 pb-1">
        <div>
          <h1 className="text-xl md:text-2xl font-bold font-opensans text-slate-800 tracking-tight flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 md:w-6 md:h-6 text-blue-600 shrink-0" />
            {isActualEdit ? t.edit_tx : editingTransaction ? (t.copy_as_new || 'Salin Jadi Nota Baru') : t.cashier}
          </h1>
          <p className="text-slate-500 text-[11px] md:text-xs mt-0.5 font-medium">
            {isActualEdit ? 'Ubah rincian transaksi nota belanja yang sudah tercatat.' : 'Kelola transaksi pembelian, kasir, dan pembayaran secara langsung.'}
          </p>
        </div>
        {editingTransaction && (
          <button 
            type="button"
            onClick={onCancelEdit}
            className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 font-bold text-[11px] rounded-lg border border-red-200 transition-all active:scale-95 flex items-center gap-1"
          >
            {t.cancel_edit}
          </button>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100">
            <div className={`grid grid-cols-1 md:grid-cols-2 ${settings.enableDelivery !== false ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-3 mb-4`}>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">{t.date_label}</label>
              <input 
                type="date" 
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 text-slate-900 rounded-lg border border-slate-100 focus:ring-2 focus:ring-blue-100 focus:border-blue-400 outline-none transition-all font-medium"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">{t.to_label}</label>
              <input 
                type="text" 
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={t.customer_placeholder}
                className="w-full px-3 py-2 text-xs bg-slate-50 text-slate-900 rounded-lg border border-slate-100 focus:ring-2 focus:ring-blue-100 focus:border-blue-400 outline-none transition-all font-medium"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">WhatsApp</label>
              <input 
                type="text" 
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="0812..."
                className="w-full px-3 py-2 text-xs bg-slate-50 text-slate-900 rounded-lg border border-slate-100 focus:ring-2 focus:ring-blue-100 focus:border-blue-400 outline-none transition-all font-medium"
              />
            </div>
            {settings.enableDelivery !== false && (
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">{t.via_label}</label>
                <button
                  type="button"
                  onClick={() => setIsDeliveryPopOutOpen(true)}
                  className="w-full flex items-center justify-between px-3 py-2 text-xs bg-slate-50 hover:bg-slate-100 text-slate-900 rounded-lg border border-slate-100 hover:border-slate-300 outline-none transition-all text-left"
                >
                  <div className="flex items-center gap-1.5 truncate">
                    <Truck className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                    <span className="font-bold text-xs truncate">{expedition}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {(deliveryInfo || notes) && (
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse flex-shrink-0" title="Ada Keterangan/Catatan" />
                    )}
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                  </div>
                </button>
              </div>
            )}
          </div>

          <div className="relative">
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">{t.search_product}</label>
            <div className="flex gap-2 mb-2">
              <input 
                type="text" 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.search_product_placeholder}
                onKeyDown={handleKeyDown}
                className="flex-1 px-3.5 py-2.5 text-xs bg-slate-50 text-slate-900 rounded-lg border border-slate-100 focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all shadow-inner font-medium"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
              <div>
                <label className="block text-[9px] font-black text-slate-400 uppercase mb-1 tracking-wider">{t.resi || 'Resi'}</label>
                <input 
                  type="text" 
                  value={searchResi}
                  onChange={(e) => setSearchResi(e.target.value)}
                  placeholder="Ketik nomor resi..."
                  onKeyDown={handleKeyDown}
                  className="w-full px-3 py-2 bg-slate-50 text-slate-900 rounded-lg border border-slate-100 focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all font-medium text-xs shadow-inner"
                />
              </div>
              <div>
                <label className="block text-[9px] font-black text-slate-400 uppercase mb-1 tracking-wider">{t.price || 'Harga'}</label>
                <input 
                  type="text" 
                  value={searchPrice}
                  onChange={(e) => setSearchPrice(e.target.value)}
                  placeholder="Ketik harga..."
                  onKeyDown={handleKeyDown}
                  className="w-full px-3 py-2 bg-slate-50 text-slate-900 rounded-lg border border-slate-100 focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all font-medium text-xs shadow-inner"
                />
              </div>
            </div>
            
            {filteredProducts.length > 0 && (
              <div className="absolute z-20 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden animate-in slide-in-from-top-2">
                {filteredProducts.map(p => (
                  <button
                    key={p.id}
                    onClick={() => addToCart(p)}
                    className="w-full px-4 py-2.5 text-left hover:bg-blue-50 flex justify-between items-center transition-colors group"
                  >
                    <div>
                      <p className="font-bold text-xs text-slate-800 group-hover:text-blue-700">{p.name}</p>
                      <p className="text-[9px] text-slate-400 uppercase font-black">
                        {p.resi ? `RESI: ${p.resi} • ` : ''}{p.category === 'JASA' ? t.service : t.goods} • {p.unit}
                      </p>
                    </div>
                    <p className="font-black text-xs text-blue-600">{formatCurrency(p.price)}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-50 flex justify-between items-center">
            <h3 className="font-bold text-slate-800 text-sm">{t.cart_items}</h3>
            <span className="text-[9px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-black uppercase tracking-widest">{cart.length} Items</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50 text-slate-400 text-[9px] font-bold uppercase tracking-widest border-b border-slate-100">
                  <th className="px-4 py-2.5">{t.product_name}</th>
                  <th className="px-4 py-2.5 text-right">{t.unit_price}</th>
                  <th className="px-4 py-2.5 text-center">{t.quantity}</th>
                  <th className="px-4 py-2.5 text-right">Subtotal</th>
                  <th className="px-4 py-2.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cart.map(item => (
                  <tr key={item.id} className="group hover:bg-slate-50/50">
                    <td className="px-4 py-2.5">
                      <p className="font-bold text-slate-800 text-xs">{item.name}</p>
                      <p className="text-[9px] text-slate-400 font-bold uppercase">
                        {item.resi ? `RESI: ${item.resi} • ` : ''}{item.unit}
                      </p>
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-500 font-medium text-xs">{formatCurrency(item.price)}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center justify-center gap-1.5">
                        <button 
                          onClick={() => updateQuantity(item.id, -1)}
                          className="w-6 h-6 rounded bg-slate-100 flex items-center justify-center hover:bg-slate-200 text-slate-500 font-bold text-xs transition-all"
                        >-</button>
                        <span className="w-6 text-center font-black text-slate-800 text-xs">{item.quantity}</span>
                        <button 
                          onClick={() => updateQuantity(item.id, 1)}
                          className="w-6 h-6 rounded bg-slate-100 flex items-center justify-center hover:bg-slate-200 text-slate-500 font-bold text-xs transition-all"
                        >+</button>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right font-black text-slate-800 text-xs">{formatCurrency(item.price * item.quantity)}</td>
                    <td className="px-4 py-2.5 text-right">
                      <button 
                        onClick={() => removeFromCart(item.id)}
                        className="w-6 h-6 flex items-center justify-center text-slate-200 hover:text-red-500 transition-colors text-xs"
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
                {cart.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-12 text-center">
                       <div className="flex flex-col items-center opacity-20">
                          <ShoppingBag className="w-10 h-10 mb-2" />
                          <p className="text-[10px] font-black uppercase tracking-widest">{t.empty_cart}</p>
                       </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="bg-blue-600 text-white p-5 sm:p-6 rounded-2xl shadow-xl sticky top-5 flex flex-col h-fit self-start">
        <p className="text-blue-100 font-bold text-[9px] uppercase tracking-wider mb-0.5">{t.total_shopping}</p>
        <h2 className="text-2xl sm:text-3xl font-black mb-4 tracking-tight">{formatCurrency(total)}</h2>
        
        <div className="space-y-3 mb-5">
          <div className="flex justify-between items-center">
            <span className="text-blue-200 font-bold uppercase text-[9px] tracking-widest">Down Payment (DP)</span>
            <div className="flex items-center bg-blue-700/50 rounded-lg px-2.5 py-1.5 border border-blue-500/30">
              <span className="text-[10px] font-bold mr-1.5 text-blue-300">Rp</span>
              <input 
                type="text" 
                inputMode="numeric"
                value={formatNumberInput(downPayment)}
                onChange={(e) => setDownPayment(parseNumberInput(e.target.value))}
                className="bg-transparent border-none outline-none font-black text-right w-24 text-white placeholder-blue-400 text-xs"
                placeholder="0"
              />
            </div>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-blue-200 font-bold uppercase text-[9px] tracking-widest">{t.discount}</span>
            <div className="flex items-center bg-blue-700/50 rounded-lg px-2.5 py-1.5 border border-blue-500/30">
              <span className="text-[10px] font-bold mr-1.5 text-blue-300">Rp</span>
              <input 
                type="text" 
                inputMode="numeric"
                value={formatNumberInput(discount)}
                onChange={(e) => setDiscount(parseNumberInput(e.target.value))}
                className="bg-transparent border-none outline-none font-black text-right w-24 text-white placeholder-blue-400 text-xs"
                placeholder="0"
              />
            </div>
          </div>
          <div className="flex justify-between items-center pt-2 border-t border-blue-400/20">
            <span className="text-blue-200 font-bold uppercase text-[9px] tracking-widest">{t.rest_payment}</span>
            <span className="font-black text-lg">{formatCurrency(restPayment)}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2">
          <button 
            type="button"
            disabled={cart.length === 0}
            onClick={handlePreview}
            className="bg-white text-blue-600 font-bold py-2.5 rounded-xl hover:bg-blue-50 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md flex items-center justify-center gap-2 text-xs active:scale-95"
          >
            <Eye className="w-4 h-4" /> {t.preview_note}
          </button>
          <button 
            type="button"
            disabled={cart.length === 0}
            onClick={handleFinish}
            className="bg-emerald-500 text-white font-bold py-2.5 rounded-xl hover:bg-emerald-400 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md flex items-center justify-center gap-2 text-xs active:scale-95 border border-emerald-400/30"
          >
            <Check className="w-4 h-4" /> {isActualEdit ? t.save_changes : t.save_finish}
          </button>
        </div>
      </div>
    </div>

      {isPopOutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-4xl max-h-[90vh] rounded-xl shadow-xl border border-slate-100 overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
            {/* Header */}
            <header className="px-5 py-3 bg-white border-b border-slate-100 flex justify-between items-center">
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  Hasil Pencarian ({allFilteredProducts.length})
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">Filter aktif dari katalog produk Anda.</p>
              </div>
              <button 
                onClick={() => setIsPopOutOpen(false)}
                className="w-7 h-7 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-all active:scale-95 text-xs"
              >
                ✕
              </button>
            </header>

            {/* Live Filter Controls inside the Modal */}
            <div className="px-5 py-3 bg-slate-50/50 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1 tracking-wider">Nama Produk</label>
                <input 
                  type="text" 
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Ketik nama produk..."
                  className="w-full px-2.5 py-1.5 bg-white text-slate-800 rounded-lg border border-slate-200 focus:ring-1 focus:ring-blue-500 outline-none transition-all font-medium text-xs shadow-none"
                />
              </div>
              <div>
                <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1 tracking-wider">Nomor Resi</label>
                <input 
                  type="text" 
                  value={searchResi}
                  onChange={(e) => setSearchResi(e.target.value)}
                  placeholder="Ketik nomor resi..."
                  className="w-full px-2.5 py-1.5 bg-white text-slate-800 rounded-lg border border-slate-200 focus:ring-1 focus:ring-blue-500 outline-none transition-all font-medium text-xs shadow-none"
                />
              </div>
              <div>
                <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1 tracking-wider">Harga</label>
                <input 
                  type="text" 
                  value={searchPrice}
                  onChange={(e) => setSearchPrice(e.target.value)}
                  placeholder="Ketik harga..."
                  className="w-full px-2.5 py-1.5 bg-white text-slate-800 rounded-lg border border-slate-200 focus:ring-1 focus:ring-blue-500 outline-none transition-all font-medium text-xs shadow-none"
                />
              </div>
            </div>

            {/* Results List */}
            <div className="flex-1 overflow-y-auto px-5 py-1 min-h-[160px]">
              {allFilteredProducts.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {allFilteredProducts.map(p => {
                    const cartItem = cart.find(item => item.id === p.id);
                    const qtyInCart = cartItem ? cartItem.quantity : 0;

                    return (
                      <div 
                        key={p.id} 
                        onClick={() => {
                          addToCart(p);
                          setIsPopOutOpen(false);
                        }}
                        className={`py-2 px-2.5 -mx-2.5 rounded-lg flex items-center justify-between gap-3 transition-all cursor-pointer hover:bg-slate-50 active:bg-slate-100 ${
                          qtyInCart > 0 ? 'bg-blue-50/25 hover:bg-blue-50/45' : ''
                        }`}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <h4 className="font-semibold text-slate-800 text-xs truncate">{p.name}</h4>
                            <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-500 text-[8px] font-bold uppercase tracking-wider">
                              {p.category === 'JASA' ? t.service : t.goods}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                            {p.resi && (
                              <>
                                <span className="bg-slate-100 px-1 py-0.2 rounded text-[8px] text-slate-600 font-semibold uppercase tracking-tight">RESI: {p.resi}</span>
                                <span>•</span>
                              </>
                            )}
                            <span className="text-[9px]">{p.unit}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 shrink-0">
                          <p className="font-bold text-slate-700 text-xs">{formatCurrency(p.price)}</p>

                          <div className="w-20 flex justify-end">
                            {qtyInCart > 0 ? (
                              <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
                                di Keranjang
                              </span>
                            ) : (
                              <div
                                className="px-2 py-1 bg-blue-50 text-blue-600 font-bold text-[10px] rounded-lg flex items-center gap-1"
                              >
                                <span>+</span> Tambah
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <Search className="w-6 h-6 text-slate-400 mb-1.5" />
                  <h4 className="font-bold text-slate-600 text-[11px]">Tidak ada produk terkait</h4>
                  <p className="text-[10px] text-slate-400 mt-0.5">Gunakan kombinasi pencarian lain.</p>
                  {(search || searchResi || searchPrice) && (
                    <button
                      onClick={() => {
                        setSearch('');
                        setSearchResi('');
                        setSearchPrice('');
                      }}
                      className="mt-2.5 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold text-[9px] rounded-lg transition-all"
                    >
                      Bersihkan Pencarian
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <footer className="px-5 py-3 bg-white border-t border-slate-100 flex justify-between items-center">
              <p className="text-[10px] text-slate-400 font-medium">
                {cart.length > 0 ? `Terdapat ${cart.length} jenis produk di keranjang` : 'Keranjang kosong'}
              </p>
              <button
                onClick={() => setIsPopOutOpen(false)}
                className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-lg shadow-none transition-all active:scale-95"
              >
                Selesai
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* Delivery Settings Pop-Out Modal */}
      {isDeliveryPopOutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-4xl max-h-[90vh] rounded-xl shadow-xl border border-slate-100 overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
            {/* Header */}
            <header className="px-5 py-3 bg-white border-b border-slate-100 flex justify-between items-center">
              <div>
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-blue-600" />
                  Opsi Pengiriman
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">Atur kurir/ekspedisi, keterangan pengantaran, dan catatan Surat Jalan.</p>
              </div>
              <button 
                type="button" 
                onClick={() => setIsDeliveryPopOutOpen(false)} 
                className="w-7 h-7 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-all active:scale-95 text-xs"
              >
                ✕
              </button>
            </header>
 
            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Left: Expedition List Management */}
                <div className="flex flex-col">
                  <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1 tracking-wider">Pilih Kurir / Ekspedisi</label>
                  <div className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50 flex-1 flex flex-col min-h-[140px]">
                    <div className="flex-1 overflow-y-auto divide-y divide-slate-100 max-h-[160px]">
                      {expeditionList.map((ex) => (
                        <div 
                          key={ex} 
                          className={`flex items-center justify-between px-3 py-1.5 cursor-pointer transition-colors ${expedition === ex ? 'bg-blue-50/50 text-blue-700 font-bold' : 'hover:bg-slate-100 text-slate-600'}`}
                          onClick={() => setExpedition(ex)}
                        >
                          <div className="flex items-center gap-1.5">
                            <span className={`w-1 h-1 rounded-full ${expedition === ex ? 'bg-blue-600' : 'bg-transparent'}`} />
                            <span className="text-[11px] uppercase font-semibold tracking-wide">{ex}</span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (expeditionList.length <= 1) {
                                alert('Harus ada setidaknya satu metode pengiriman.');
                                return;
                              }
                              if (expedition === ex) {
                                const filtered = expeditionList.filter(item => item !== ex);
                                setExpeditionList(filtered);
                                setExpedition(filtered[0]);
                              } else {
                                setExpeditionList(expeditionList.filter(item => item !== ex));
                              }
                            }}
                            className="p-0.5 hover:bg-red-50 hover:text-red-600 text-slate-400 rounded transition-colors"
                            title="Hapus"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
 
                  {/* Add New Expedition Inline */}
                  <div className="mt-2 flex gap-1.5">
                    <input
                      type="text"
                      value={newExpedition}
                      onChange={(e) => setNewExpedition(e.target.value)}
                      placeholder="Tambah jenis pengiriman..."
                      className="flex-1 px-2.5 py-1.5 bg-white text-slate-800 rounded-lg border border-slate-200 focus:ring-1 focus:ring-blue-500 outline-none transition-all font-medium text-xs shadow-none"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddExpedition();
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleAddExpedition}
                      className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-lg flex items-center gap-1 transition-all active:scale-95 shrink-0 shadow-none"
                    >
                      <Plus className="w-3 h-3" /> Tambah
                    </button>
                  </div>
                </div>
 
                {/* Right: Info and Delivery Note */}
                <div className="space-y-3">
                  <div>
                    <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1 tracking-wider">{t.delivery_info}</label>
                    <input 
                      type="text" 
                      value={deliveryInfo}
                      onChange={(e) => setDeliveryInfo(e.target.value)}
                      placeholder={t.delivery_info_placeholder || "Contoh: Kirim Sore, Taruh Pos Satpam"}
                      className="w-full px-2.5 py-1.5 bg-white text-slate-800 rounded-lg border border-slate-200 focus:ring-1 focus:ring-blue-500 outline-none transition-all font-medium text-xs shadow-none"
                    />
                  </div>
 
                  <div>
                    <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1 tracking-wider">Catatan Surat Jalan</label>
                    <textarea 
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Ketik catatan khusus yang akan langsung ditampilkan di bagian bawah nota Surat Jalan..."
                      rows={3}
                      className="w-full px-2.5 py-1.5 bg-white text-slate-800 rounded-lg border border-slate-200 focus:ring-1 focus:ring-blue-500 outline-none transition-all font-medium text-xs shadow-none resize-none"
                    />
                    <p className="text-[9px] text-slate-400 mt-0.5">Catatan ini akan otomatis tercetak di nota pengantar / Surat Jalan barang.</p>
                  </div>
                </div>
 
              </div>
            </div>
 
            {/* Footer */}
            <footer className="px-5 py-3 bg-white border-t border-slate-100 flex justify-between items-center">
              <p className="text-[10px] text-slate-400 font-medium">
                {expedition ? `Metode terpilih: ${expedition}` : 'Pilih metode pengiriman'}
              </p>
              <button
                type="button"
                onClick={() => setIsDeliveryPopOutOpen(false)}
                className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-lg shadow-none transition-all active:scale-95"
              >
                Selesai
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
};

export default Cashier;
