
import React, { useState, useEffect } from 'react';
import { Product, StoreSettings } from '../types';
import { Search, Pencil, Sparkles, Package, Lock, AlertTriangle, ShieldCheck, X, Trash2 } from 'lucide-react';
import {
  WarrantyUnit,
  formatWarrantyDuration,
  smartConvertWarranty,
  stepWarrantyValue,
  normalizeWarrantyUnit
} from '../utils/warranty';

interface InventoryProps {
  products: Product[];
  setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
  onDeleteProduct: (id: string) => void;
  onAddActivityLog: (action: string, details: string, category: 'product' | 'transaction' | 'system') => void;
  units: string[];
  t: any;
  settings: StoreSettings;
}

const Inventory: React.FC<InventoryProps> = ({ products, setProducts, onDeleteProduct, onAddActivityLog, units, t, settings }) => {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    resi: '',
    price: '',
    unit: units[0] || 'pcs',
    category: 'BARANG',
    costPrice: '',
    supplier: '',
    warrantyDuration: 0,
    warrantyUnit: 'day' as WarrantyUnit
  });
  const [warrantyInputStr, setWarrantyInputStr] = useState('0');

  // Verification modal states for security edits and deletes
  const [isVerificationModalOpen, setIsVerificationModalOpen] = useState(false);
  const [verificationMode, setVerificationMode] = useState<'edit' | 'delete' | 'delete_confirm'>('edit');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [inputPassword, setInputPassword] = useState('');
  const [verificationError, setVerificationError] = useState('');

  useEffect(() => {
    if (!isAdding && !isVerificationModalOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isVerificationModalOpen) {
          setIsVerificationModalOpen(false);
          setInputPassword('');
          setVerificationError('');
          setPendingDeleteId(null);
        } else if (isAdding) {
          setIsAdding(false);
          setEditingId(null);
        }
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isAdding, isVerificationModalOpen]);

  const formatNumberInput = (val: string) => {
    const numericValue = String(val).replace(/\D/g, '');
    return numericValue.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };

  const parseNumberInput = (val: string) => {
    return String(val).replace(/\./g, '');
  };

  const handleWarrantyInputChange = (rawVal: string) => {
    const clean = rawVal.replace(/\D/g, '');
    setWarrantyInputStr(clean);
    if (!clean) {
      setFormData(prev => ({ ...prev, warrantyDuration: 0 }));
      return;
    }
    const num = parseInt(clean, 10);
    if (isNaN(num) || num < 0) return;
    if (num === 0) {
      setFormData(prev => ({ ...prev, warrantyDuration: 0 }));
      setWarrantyInputStr('0');
      return;
    }
    const converted = smartConvertWarranty(num, formData.warrantyUnit);
    setFormData(prev => ({
      ...prev,
      warrantyDuration: converted.duration,
      warrantyUnit: converted.unit
    }));
    setWarrantyInputStr(String(converted.duration));
  };

  const handleWarrantyBlur = () => {
    if (!warrantyInputStr || isNaN(parseInt(warrantyInputStr, 10)) || parseInt(warrantyInputStr, 10) < 0) {
      setFormData(prev => ({ ...prev, warrantyDuration: 0 }));
      setWarrantyInputStr('0');
    }
  };

  const handleStepWarranty = (delta: number) => {
    const next = stepWarrantyValue(formData.warrantyDuration, formData.warrantyUnit, delta);
    setFormData(prev => ({
      ...prev,
      warrantyDuration: next.duration,
      warrantyUnit: next.unit
    }));
    setWarrantyInputStr(String(next.duration));
  };

  const handleSelectWarrantyUnit = (unitId: WarrantyUnit) => {
    const next = normalizeWarrantyUnit(formData.warrantyDuration, unitId);
    setFormData(prev => ({
      ...prev,
      warrantyDuration: next.duration,
      warrantyUnit: next.unit
    }));
    setWarrantyInputStr(String(next.duration));
  };

  const resetForm = () => {
    setFormData({
      name: '',
      resi: '',
      price: '',
      unit: units[0] || 'pcs',
      category: 'BARANG',
      costPrice: '',
      supplier: '',
      warrantyDuration: 0,
      warrantyUnit: 'day'
    });
    setWarrantyInputStr('0');
  };

  const handleOpenEdit = (product: Product) => {
    if (!product || !product.id) return;
    setEditingId(String(product.id));
    const dur = product.warrantyDuration ?? 0;
    const unit: WarrantyUnit = product.warrantyUnit ?? 'day';
    setFormData({
      name: product.name,
      resi: product.resi || '',
      price: String(product.price),
      unit: product.unit,
      category: product.category || 'BARANG',
      costPrice: product.costPrice !== undefined ? String(product.costPrice) : '',
      supplier: product.supplier || '',
      warrantyDuration: dur,
      warrantyUnit: unit
    });
    setWarrantyInputStr(String(dur));
    setIsAdding(true);
  };

  const executePendingDelete = (id: string) => {
    const targetId = String(id).trim();
    const productToDelete = products.find(p => String(p.id).trim() === targetId);
    if (productToDelete) {
      onAddActivityLog(
        'Hapus Barang',
        `Menghapus produk "${productToDelete.name}" (${productToDelete.category === 'JASA' ? 'Jasa' : 'Barang'}) dari database`,
        'product'
      );
    }
    onDeleteProduct(targetId);
    if (editingId === targetId) {
      setIsAdding(false);
      setEditingId(null);
    }
  };

  const handleDelete = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!id) return;
    
    const requirePassword = settings?.enableDeleteStockPassword !== false;
    setVerificationMode(requirePassword ? 'delete' : 'delete_confirm');
    setPendingDeleteId(id);
    setIsVerificationModalOpen(true);
    setInputPassword('');
    setVerificationError('');
  };

  const saveProductChanges = () => {
    const rawPriceStr = parseNumberInput(formData.price);
    const rawPrice = parseFloat(rawPriceStr);
    const rawCostPriceStr = parseNumberInput(formData.costPrice);
    const rawCostPrice = formData.costPrice ? parseFloat(rawCostPriceStr) : 0;

    const targetId = String(editingId);
    const originalProduct = products.find(p => String(p.id).trim() === targetId);
    const originalName = originalProduct ? originalProduct.name : '';
    
    setProducts(prev => prev.map(p => 
      String(p.id).trim() === targetId 
        ? { 
            ...p, 
            name: formData.name.trim(), 
            resi: formData.resi.trim(),
            price: rawPrice, 
            unit: formData.unit, 
            category: formData.category,
            costPrice: isNaN(rawCostPrice) ? 0 : rawCostPrice,
            supplier: formData.supplier.trim(),
            warrantyDuration: formData.warrantyDuration > 0 ? formData.warrantyDuration : 0,
            warrantyUnit: formData.warrantyDuration > 0 ? formData.warrantyUnit : 'day'
          }
        : p
    ));

    const warrantyLogText = formData.warrantyDuration > 0
      ? `, garansi ${formatWarrantyDuration(formData.warrantyDuration, formData.warrantyUnit, 'id')}`
      : '';
    onAddActivityLog(
      'Mengubah Barang',
      `Mengubah detail barang "${originalName}" menjadi "${formData.name.trim()}" (${formData.category === 'JASA' ? 'Jasa' : 'Barang'}) dengan harga baru ${formatCurrency(rawPrice)}${warrantyLogText}`,
      'product'
    );

    resetForm();
    setIsAdding(false);
    setEditingId(null);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const rawPriceStr = parseNumberInput(formData.price);
    const rawPrice = parseFloat(rawPriceStr);
    
    if (!formData.name.trim()) {
      alert(t.name_empty_alert);
      return;
    }
    if (isNaN(rawPrice) || rawPrice < 0) {
      alert(t.price_invalid_alert);
      return;
    }

    if (editingId) {
      if (settings?.enableEditStockPassword) {
        setVerificationMode('edit');
        setIsVerificationModalOpen(true);
        setInputPassword('');
        setVerificationError('');
      } else {
        saveProductChanges();
      }
    } else {
      const rawCostPriceStr = parseNumberInput(formData.costPrice);
      const rawCostPrice = formData.costPrice ? parseFloat(rawCostPriceStr) : 0;

      const newProduct: Product = {
        id: `prod-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        name: formData.name.trim(),
        resi: formData.resi.trim(),
        price: rawPrice,
        unit: formData.unit,
        category: formData.category,
        costPrice: isNaN(rawCostPrice) ? 0 : rawCostPrice,
        supplier: formData.supplier.trim(),
        warrantyDuration: formData.warrantyDuration > 0 ? formData.warrantyDuration : 0,
        warrantyUnit: formData.warrantyDuration > 0 ? formData.warrantyUnit : 'day'
      };
      setProducts(prev => [...prev, newProduct]);

      const warrantyLogText = formData.warrantyDuration > 0
        ? ` (garansi ${formatWarrantyDuration(formData.warrantyDuration, formData.warrantyUnit, 'id')})`
        : '';
      onAddActivityLog(
        'Menambah Barang',
        `Menambah barang baru "${formData.name.trim()}" (${formData.category === 'JASA' ? 'Jasa' : 'Barang'}) seharga ${formatCurrency(rawPrice)}${warrantyLogText}`,
        'product'
      );

      resetForm();
      setIsAdding(false);
      setEditingId(null);
    }
  };

  const handleVerifyPassword = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (verificationMode === 'edit') {
      const targetPassword = settings?.editStockPassword || '4321';
      if (inputPassword === targetPassword) {
        setIsVerificationModalOpen(false);
        setInputPassword('');
        setVerificationError('');
        saveProductChanges();
      } else {
        setVerificationError('Sandi Edit Stok salah! Pengubahan dibatalkan.');
      }
    } else if (verificationMode === 'delete_confirm') {
      setIsVerificationModalOpen(false);
      setInputPassword('');
      setVerificationError('');
      if (pendingDeleteId) {
        executePendingDelete(pendingDeleteId);
        setPendingDeleteId(null);
      }
    } else {
      const targetPassword = settings?.adminPassword || '1234';
      if (inputPassword === targetPassword) {
        setIsVerificationModalOpen(false);
        setInputPassword('');
        setVerificationError('');
        
        if (pendingDeleteId) {
          executePendingDelete(pendingDeleteId);
          setPendingDeleteId(null);
        }
      } else {
        setVerificationError('Password Administrator salah! Penghapusan dibatalkan.');
      }
    }
  };

  const formatCurrency = (val: number) => 
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);

  const filteredProducts = [...products].reverse().filter(p => {
    const matchesCategory = filterCategory === 'ALL' ? true : p.category === filterCategory;
    if (!matchesCategory) return false;

    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      (p.category && p.category.toLowerCase().includes(q)) ||
      (p.supplier && p.supplier.toLowerCase().includes(q)) ||
      (p.resi && p.resi.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-2">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-opensans text-slate-800 tracking-tight flex items-center gap-2.5">
            <Package className="w-6 h-6 md:w-7 md:h-7 text-blue-600 shrink-0" />
            {t.inventory}
          </h1>
          <p className="text-slate-500 text-xs md:text-sm mt-1 font-medium">{t.inventory_desc}</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-white border border-slate-200 rounded-xl p-1 shadow-sm">
            <button 
              onClick={() => setFilterCategory('ALL')}
              className={`px-4 py-1.5 rounded-lg text-[10px] font-black transition-all ${filterCategory === 'ALL' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              {t.all}
            </button>
            <button 
              onClick={() => setFilterCategory('BARANG')}
              className={`px-4 py-1.5 rounded-lg text-[10px] font-black transition-all ${filterCategory === 'BARANG' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              {t.goods}
            </button>
            <button 
              onClick={() => setFilterCategory('JASA')}
              className={`px-4 py-1.5 rounded-lg text-[10px] font-black transition-all ${filterCategory === 'JASA' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              {t.service}
            </button>
          </div>

          <div className="flex items-center bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-sm">
            <Search className="text-slate-400 mr-2 w-4 h-4" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Cari nama, resi, supplier..."
              className="bg-transparent border-none outline-none font-bold text-slate-700 text-xs w-48 placeholder-slate-400"
            />
          </div>

          <button 
            type="button"
            onClick={() => {
              setEditingId(null);
              resetForm();
              setIsAdding(true);
            }}
            className="bg-blue-600 text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 active:scale-95 text-xs"
          >
            <svg className="pointer-events-none" xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            {t.add_product}
          </button>
        </div>
      </header>

      {/* Form Tambah / Edit Produk terpisah dalam Modal agar edit langsung di posisi produk */}
      {isAdding && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => { setIsAdding(false); setEditingId(null); }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 rounded-2xl shadow-2xl border animate-in zoom-in-95 duration-200 ${
              editingId ? 'bg-amber-50 border-amber-300' : 'bg-white border-blue-100'
            }`}
          >
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-slate-200/70 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  {editingId ? (
                    <>
                      <Pencil className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>{t.edit_product}</span>
                    </>
                  ) : (
                    <>
                      <Package className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>Tambah Produk / Jasa</span>
                    </>
                  )}
                </h3>
                {editingId && (
                  <p className="text-[11px] font-medium text-amber-700 mt-0.5">
                    Perubahan akan langsung disimpan tanpa mengubah posisi daftar produk Anda.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => { setIsAdding(false); setEditingId(null); }}
                className="w-8 h-8 rounded-lg bg-white/80 hover:bg-slate-200/80 text-slate-500 flex items-center justify-center transition-colors border border-slate-200/60"
                title="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
              {/* Row 1 */}
              <div className="md:col-span-5">
                <label className="block text-[9px] font-black text-slate-400 mb-1 uppercase tracking-widest">{t.product_name_label}</label>
                <input 
                  autoFocus
                  type="text" 
                  required
                  value={formData.name}
                  onChange={e => setFormData({...formData, name: e.target.value})}
                  placeholder={t.product_name_placeholder}
                  className="w-full px-3.5 py-2 bg-white text-slate-900 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-400 outline-none font-medium shadow-sm transition-all text-xs"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[9px] font-black text-slate-400 mb-1 uppercase tracking-widest">{t.resi}</label>
                <input 
                  type="text" 
                  value={formData.resi}
                  onChange={e => setFormData({...formData, resi: e.target.value})}
                  placeholder="Ex: RESI-01"
                  className="w-full px-3.5 py-2 bg-white text-slate-900 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-400 outline-none font-medium shadow-sm transition-all text-xs"
                />
              </div>
              <div className="md:col-span-4">
                <label className="block text-[9px] font-black text-slate-400 mb-1 uppercase tracking-widest">{t.price}</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">Rp</span>
                  <input 
                    type="text" 
                    required
                    inputMode="numeric"
                    value={formatNumberInput(formData.price)}
                    onChange={e => setFormData({...formData, price: parseNumberInput(e.target.value)})}
                    placeholder="0"
                    className="w-full pl-9 pr-3.5 py-2 bg-white text-slate-900 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-400 outline-none font-bold shadow-sm transition-all text-xs"
                  />
                </div>
              </div>
              
              {/* Row 2 */}
              <div className="md:col-span-3">
                <label className="block text-[9px] font-black text-slate-400 mb-1 uppercase tracking-widest">{t.category}</label>
                <select 
                  value={formData.category}
                  onChange={e => setFormData({...formData, category: e.target.value})}
                  className="w-full px-3.5 py-2 bg-white text-slate-900 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-400 outline-none font-bold shadow-sm text-xs"
                >
                  <option value="BARANG">{t.goods}</option>
                  <option value="JASA">{t.service}</option>
                </select>
              </div>
              <div className="md:col-span-3">
                <label className="block text-[9px] font-black text-slate-400 mb-1 uppercase tracking-widest">{t.sat}</label>
                <select 
                  value={formData.unit}
                  onChange={e => setFormData({...formData, unit: e.target.value})}
                  className="w-full px-3.5 py-2 bg-white text-slate-900 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-400 outline-none font-bold shadow-sm text-xs"
                >
                  {units.map(u => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3">
                <label className="block text-[9px] font-black text-slate-400 mb-1 uppercase tracking-widest">{t.cost_price}</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">Rp</span>
                  <input 
                    type="text" 
                    inputMode="numeric"
                    value={formatNumberInput(formData.costPrice)}
                    onChange={e => setFormData({...formData, costPrice: parseNumberInput(e.target.value)})}
                    placeholder="0"
                    className="w-full pl-9 pr-3.5 py-2 bg-white text-slate-900 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-400 outline-none font-bold shadow-sm transition-all text-xs"
                  />
                </div>
              </div>
              <div className="md:col-span-3">
                <label className="block text-[9px] font-black text-slate-400 mb-1 uppercase tracking-widest">{t.supplier}</label>
                <input 
                  type="text" 
                  value={formData.supplier}
                  onChange={e => setFormData({...formData, supplier: e.target.value})}
                  placeholder="Ex: PT. Jaya Abadi"
                  className="w-full px-3.5 py-2 bg-white text-slate-900 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-400 outline-none font-medium shadow-sm transition-all text-xs"
                />
              </div>

              {/* Row 3: Menu Garansi Produk / Jasa (Mengikuti status Fitur Garansi di Pengaturan) */}
              {settings.enableWarranty && (
              <div className="md:col-span-12">
                <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <div className="flex items-center gap-1.5 text-slate-800">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="text-xs font-black uppercase tracking-wider">{t.warranty || 'Garansi'}:</span>
                    </div>

                    {/* Stepper Jumlah Waktu */}
                    <div className="flex items-center bg-white border border-slate-200 rounded-lg p-0.5 shadow-2xs">
                      <button
                        type="button"
                        onClick={() => handleStepWarranty(-1)}
                        disabled={formData.warrantyDuration <= 0}
                        className={`w-6 h-6 rounded text-xs flex items-center justify-center transition-colors shadow-2xs active:scale-95 ${
                          formData.warrantyDuration <= 0
                            ? 'bg-slate-100 text-slate-300 cursor-not-allowed'
                            : 'bg-slate-50 hover:bg-slate-200 text-slate-700 font-black cursor-pointer'
                        }`}
                        title="Kurangi"
                      >
                        -
                      </button>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={warrantyInputStr}
                        onChange={(e) => handleWarrantyInputChange(e.target.value)}
                        onBlur={handleWarrantyBlur}
                        className="w-10 text-center font-black text-xs text-slate-800 bg-transparent outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleStepWarranty(1)}
                        className="w-6 h-6 rounded bg-slate-50 hover:bg-slate-200 text-slate-700 font-black text-xs flex items-center justify-center transition-colors shadow-2xs active:scale-95 cursor-pointer"
                        title="Tambah"
                      >
                        +
                      </button>
                    </div>

                    {/* Pilihan Type Garansi */}
                    <div className="flex items-center gap-0.5 bg-white p-0.5 rounded-lg border border-slate-200 shadow-2xs">
                      {[
                        { id: 'day' as const, label: t.warranty_day || 'Hari' },
                        { id: 'week' as const, label: t.warranty_week || 'Minggu' },
                        { id: 'month' as const, label: t.warranty_month || 'Bulan' },
                        { id: 'year' as const, label: t.warranty_year || 'Tahun' },
                      ].map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => handleSelectWarrantyUnit(u.id)}
                          className={`px-2.5 py-1 rounded-md text-[10px] font-black transition-all ${
                            formData.warrantyUnit === u.id
                              ? 'bg-emerald-600 text-white shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                          }`}
                        >
                          {u.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Status Ringkas */}
                  {formData.warrantyDuration > 0 ? (
                    <div className="flex items-center gap-1.5 text-[11px] font-black text-emerald-800 bg-emerald-50 px-3 py-1 rounded-lg border border-emerald-200/70 shadow-2xs">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{formatWarrantyDuration(formData.warrantyDuration, formData.warrantyUnit, settings.language || 'id')}</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 bg-white px-3 py-1 rounded-lg border border-slate-200/70 shadow-2xs">
                      <span className="w-2 h-2 rounded-full bg-slate-300"></span>
                      <span>{t.no_warranty || 'Tanpa Garansi'}</span>
                    </div>
                  )}
                </div>
              </div>
              )}
              <div className="md:col-span-12 flex justify-end gap-2 mt-2 border-t pt-4 border-slate-200/50">
                <button 
                  type="button" 
                  onClick={() => { setIsAdding(false); setEditingId(null); }}
                  className="px-4 py-2 text-slate-500 font-bold hover:bg-slate-100 rounded-lg transition-colors text-xs"
                >
                  {t.cancel}
                </button>
                <button 
                  type="submit" 
                  className={`${editingId ? 'bg-amber-600 hover:bg-amber-700' : 'bg-blue-600 hover:bg-blue-700'} text-white px-5 py-2 rounded-lg font-bold transition-all active:scale-95 shadow-md text-xs`}
                >
                  {editingId ? t.save_changes : t.add_to_db}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-400 text-[10px] font-bold uppercase tracking-widest border-b border-slate-100">
                <th className="px-4 py-3">{t.product_name}</th>
                <th className="px-4 py-3">{t.resi}</th>
                <th className="px-4 py-3">{t.category}</th>
                <th className="px-4 py-3">{t.sat}</th>
                <th className="px-4 py-3">{t.cost_price}</th>
                <th className="px-4 py-3">{t.price}</th>
                <th className="px-4 py-3">{t.supplier}</th>
                {settings.enableWarranty && <th className="px-4 py-3">{t.warranty || 'Garansi'}</th>}
                <th className="px-4 py-3 text-center">{t.action}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.map(p => (
                <tr key={String(p.id)} className={`group hover:bg-slate-50/50 transition-all duration-200 ${editingId === String(p.id) ? 'bg-amber-50/50' : ''}`}>
                  <td className="px-4 py-2.5">
                    <p className={`font-bold transition-colors ${editingId === String(p.id) ? 'text-amber-700' : 'text-slate-800'}`}>{p.name}</p>
                    {editingId === String(p.id) && <span className="text-[9px] font-black text-amber-500 uppercase tracking-widest animate-pulse">{t.editing_now}</span>}
                  </td>
                  <td className="px-4 py-2.5 text-slate-500 font-bold text-xs">
                    {p.resi || '-'}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                      p.category === 'JASA' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {p.category === 'JASA' ? t.service : t.goods}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-500 font-bold text-xs uppercase">{p.unit}</td>
                  <td className="px-4 py-2.5 font-black text-slate-600 tracking-tight text-xs">
                    {formatCurrency(p.costPrice || 0)}
                  </td>
                  <td className="px-4 py-2.5 font-black text-blue-600 tracking-tight">
                    {formatCurrency(p.price)}
                  </td>
                  <td className="px-4 py-2.5 text-slate-500 font-bold text-xs">
                    {p.supplier || '-'}
                  </td>
                  {settings.enableWarranty && (
                    <td className="px-4 py-2.5">
                      {p.warrantyDuration && p.warrantyDuration > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200/80 whitespace-nowrap">
                          <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
                          {formatWarrantyDuration(p.warrantyDuration, p.warrantyUnit || 'day', settings.language || 'id')}
                        </span>
                      ) : (
                        <span className="text-slate-300 font-bold text-xs">-</span>
                      )}
                    </td>
                  )}
                  <td className="px-4 py-2.5">
                    <div className="flex justify-center items-center gap-1.5">
                       <button 
                        type="button"
                        onClick={() => handleOpenEdit(p)}
                        className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all shadow-sm group/btn ${
                          editingId === String(p.id) ? 'bg-amber-500 text-white' : 'bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white'
                        }`}
                        title="Edit Item"
                       >
                         <svg className="pointer-events-none" xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                           <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                           <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                         </svg>
                       </button>
                       <button 
                        type="button"
                        onClick={(e) => handleDelete(e, p.id)}
                        className="w-8 h-8 rounded-lg bg-red-50 text-red-500 flex items-center justify-center hover:bg-red-500 hover:text-white transition-all shadow-sm active:scale-90"
                        title="Hapus Item"
                       >
                         <svg className="pointer-events-none" xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                           <polyline points="3 6 5 6 21 6"></polyline>
                           <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                           <line x1="10" y1="11" x2="10" y2="17"></line>
                           <line x1="14" y1="11" x2="14" y2="17"></line>
                         </svg>
                       </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredProducts.length === 0 && (
                <tr>
                  <td colSpan={settings.enableWarranty ? 9 : 8} className="px-6 py-32 text-center">
                    <div className="flex flex-col items-center opacity-30">
                      <div className="w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center mb-6">
                        <Package className="w-12 h-12 text-slate-400" />
                      </div>
                      <p className="text-sm font-bold uppercase tracking-widest text-slate-400">{t.empty_db}</p>
                      <p className="text-xs text-slate-300 mt-2">{t.empty_db_desc}</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Verification / Delete Confirmation Modal for Inventory editing / deleting */}
      {isVerificationModalOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-100 overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 text-center space-y-4">
              <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto shadow-inner ${
                verificationMode === 'delete_confirm' ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'
              }`}>
                {verificationMode === 'delete_confirm' ? (
                  <Trash2 className="w-6 h-6" />
                ) : (
                  <Lock className="w-6 h-6" />
                )}
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-black text-slate-800">
                  {verificationMode === 'edit'
                    ? 'Sandi Edit Stok Dibutuhkan'
                    : verificationMode === 'delete_confirm'
                    ? 'Hapus Produk Ini?'
                    : 'Hapus Stok Membutuhkan Admin'}
                </h3>
                <p className="text-xs text-slate-400">
                  {verificationMode === 'edit'
                    ? 'Masukkan sandi khusus edit stok untuk menyimpan perubahan barang.'
                    : verificationMode === 'delete_confirm'
                    ? `Yakin ingin menghapus "${
                        products.find(p => String(p.id).trim() === String(pendingDeleteId).trim())?.name || 'produk ini'
                      }" dari database?`
                    : 'Fitur penghapusan stok membutuhkan Password Administrator.'}
                </p>
              </div>
            </div>
            
            <form onSubmit={handleVerifyPassword} className="p-6 pt-0 space-y-4">
              {verificationMode !== 'delete_confirm' && (
                <div className="space-y-2">
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider">
                    {verificationMode === 'edit' ? 'Sandi Edit Stok' : 'Password Administrator'}
                  </label>
                  <input 
                    type="password"
                    value={inputPassword}
                    onChange={(e) => {
                      setInputPassword(e.target.value);
                      if (verificationError) setVerificationError('');
                    }}
                    placeholder="Masukkan password..."
                    className="w-full px-4 py-3 bg-slate-50 text-slate-900 rounded-xl border border-slate-100 focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all shadow-inner font-bold text-sm"
                    autoFocus
                  />
                  {verificationError && (
                    <p className="text-xs text-red-500 font-bold flex items-center gap-1">
                      <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" /> {verificationError}
                    </p>
                  )}
                </div>
              )}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsVerificationModalOpen(false);
                    setInputPassword('');
                    setVerificationError('');
                    setPendingDeleteId(null);
                  }}
                  className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs rounded-xl transition-all"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className={`flex-1 py-3 text-white font-bold text-xs rounded-xl shadow-lg transition-all active:scale-95 ${
                    verificationMode === 'delete_confirm'
                      ? 'bg-red-600 hover:bg-red-700 shadow-red-100'
                      : 'bg-blue-600 hover:bg-blue-700 shadow-blue-100'
                  }`}
                >
                  {verificationMode === 'delete_confirm' ? 'Ya, Hapus' : 'Verifikasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default Inventory;
