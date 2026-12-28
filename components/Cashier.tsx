
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Product, CartItem, Transaction, StoreSettings } from '../types';
import { ShoppingCart, ShoppingBag, Eye, Check, Search, Truck, Plus, Trash2, X, ClipboardList, ChevronRight, Globe, ShieldCheck, Calendar, Wallet } from 'lucide-react';
import {
  WarrantyUnit,
  calculateWarrantyExpiry,
  formatWarrantyDuration,
  formatWarrantyDate,
  smartConvertWarranty,
  stepWarrantyValue,
  normalizeWarrantyUnit
} from '../utils/warranty';
import {
  getShippingCostPrice,
  isShippingFeeItem,
  isStoreCourier
} from '../utils/shipping';
import {
  cleanCustomerName,
  findCustomerActiveDeposits,
  getActiveDeposits,
  hasDepositTriggerPrefix,
  matchDepositByCode,
  normalizeCustomerMatchKey
} from '../utils/deposit';

interface CashierProps {
  products: Product[];
  editingTransaction: Transaction | null;
  onComplete: (transaction: Transaction) => void;
  onPreview: (transaction: Transaction) => void;
  onCancelEdit: () => void;
  t: any;
  transactions?: Transaction[];
  settings: StoreSettings;
  onInvoiceLanguageChange?: (lang: 'id' | 'en') => void;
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

const Cashier: React.FC<CashierProps> = ({ 
  products, 
  editingTransaction, 
  onComplete, 
  onPreview, 
  onCancelEdit, 
  t, 
  transactions = [], 
  settings,
  onInvoiceLanguageChange
}) => {
  const currentInvoiceLang = settings.invoiceLanguage || 'id';

  const handleToggleInvoiceLang = () => {
    const nextLang = currentInvoiceLang === 'id' ? 'en' : 'id';
    if (onInvoiceLanguageChange) {
      onInvoiceLanguageChange(nextLang);
    }
  };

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
  const [shippingFee, setShippingFee] = useState<number>(0);
  const [deliveryInfo, setDeliveryInfo] = useState('');
  const [notes, setNotes] = useState('');
  const [depositCodeInput, setDepositCodeInput] = useState('');
  const [showDepositSuggestions, setShowDepositSuggestions] = useState(false);
  const [activeDepositSuggestionIdx, setActiveDepositSuggestionIdx] = useState(0);
  const [activeProductIndex, setActiveProductIndex] = useState(0);
  const [activePopOutIndex, setActivePopOutIndex] = useState(0);
  const popOutItemRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Fitur Garansi Nota (Mati / Hidup dikendalikan dari Pengaturan)
  const isWarrantyFeatureEnabled = Boolean(
    settings.enableWarranty ||
    (editingTransaction && (
      editingTransaction.warrantyEnabled ||
      editingTransaction.items?.some(item => item.id !== 'SHIPPING_FEE' && item.warrantyDuration && item.warrantyDuration > 0)
    ))
  );
  const [editingItemWarrantyId, setEditingItemWarrantyId] = useState<string | null>(null);

  const [warrantyDuration, setWarrantyDuration] = useState<number>(() => {
    if (editingTransaction && editingTransaction.warrantyDuration !== undefined) {
      return editingTransaction.warrantyDuration;
    }
    return settings.defaultWarrantyDuration ?? 0;
  });

  const [warrantyUnit, setWarrantyUnit] = useState<WarrantyUnit>(() => {
    if (editingTransaction && editingTransaction.warrantyUnit) {
      return editingTransaction.warrantyUnit;
    }
    return settings.defaultWarrantyUnit ?? 'day';
  });

  const calculatedWarrantyExpiry = useMemo(() => {
    if (!isWarrantyFeatureEnabled || warrantyDuration <= 0) return '';
    return calculateWarrantyExpiry(date, warrantyDuration, warrantyUnit);
  }, [isWarrantyFeatureEnabled, date, warrantyDuration, warrantyUnit]);

  const [durationInputStr, setDurationInputStr] = useState<string>(() => String(warrantyDuration));

  useEffect(() => {
    setDurationInputStr(String(warrantyDuration));
  }, [warrantyDuration]);

  const handleDurationInputChange = (rawVal: string) => {
    const clean = rawVal.replace(/\D/g, '');
    setDurationInputStr(clean);
    if (!clean) {
      setWarrantyDuration(0);
      return;
    }
    const num = parseInt(clean, 10);
    if (isNaN(num) || num < 0) return;
    if (num === 0) {
      setWarrantyDuration(0);
      setDurationInputStr('0');
      return;
    }
    const converted = smartConvertWarranty(num, warrantyUnit);
    setWarrantyDuration(converted.duration);
    setWarrantyUnit(converted.unit);
    setDurationInputStr(String(converted.duration));
  };

  const handleDurationBlur = () => {
    if (!durationInputStr || isNaN(parseInt(durationInputStr, 10)) || parseInt(durationInputStr, 10) < 0) {
      setWarrantyDuration(0);
      setDurationInputStr('0');
    }
  };

  const handleStepDuration = (delta: number) => {
    const next = stepWarrantyValue(warrantyDuration, warrantyUnit, delta);
    setWarrantyDuration(next.duration);
    setWarrantyUnit(next.unit);
    setDurationInputStr(String(next.duration));
  };

  const handleSelectWarrantyUnit = (unitId: WarrantyUnit) => {
    const next = normalizeWarrantyUnit(warrantyDuration, unitId);
    setWarrantyDuration(next.duration);
    setWarrantyUnit(next.unit);
    setDurationInputStr(String(next.duration));
  };

  const handleItemWarrantyInput = (itemId: string, rawVal: string) => {
    const clean = rawVal.replace(/\D/g, '');
    setCart(prev => prev.map(item => {
      if (item.id !== itemId) return item;
      const curUnit: WarrantyUnit = item.warrantyUnit ?? 'day';
      if (!clean) return { ...item, warrantyDuration: 0, warrantyValidUntil: undefined };
      const num = parseInt(clean, 10);
      if (isNaN(num) || num <= 0) return { ...item, warrantyDuration: 0, warrantyValidUntil: undefined };
      const converted = smartConvertWarranty(num, curUnit);
      return {
        ...item,
        warrantyDuration: converted.duration,
        warrantyUnit: converted.unit,
        warrantyValidUntil: calculateWarrantyExpiry(date, converted.duration, converted.unit)
      };
    }));
  };

  const handleStepItemWarranty = (itemId: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.id !== itemId) return item;
      const next = stepWarrantyValue(item.warrantyDuration ?? 0, item.warrantyUnit ?? 'day', delta);
      return {
        ...item,
        warrantyDuration: next.duration,
        warrantyUnit: next.unit,
        warrantyValidUntil: next.duration > 0 ? calculateWarrantyExpiry(date, next.duration, next.unit) : undefined
      };
    }));
  };

  const handleSelectItemWarrantyUnit = (itemId: string, unitId: WarrantyUnit) => {
    setCart(prev => prev.map(item => {
      if (item.id !== itemId) return item;
      const next = normalizeWarrantyUnit(item.warrantyDuration ?? 0, unitId);
      return {
        ...item,
        warrantyDuration: next.duration,
        warrantyUnit: next.unit,
        warrantyValidUntil: next.duration > 0 ? calculateWarrantyExpiry(date, next.duration, next.unit) : undefined
      };
    }));
  };

  const warrantedCartItems = useMemo(() => {
    if (!isWarrantyFeatureEnabled) return [];
    return cart.filter(item => item.id !== 'SHIPPING_FEE' && item.warrantyDuration && item.warrantyDuration > 0);
  }, [cart, isWarrantyFeatureEnabled]);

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
      setDownPayment(editingTransaction.downPayment);
      setDiscount(editingTransaction.discount || 0);
      setDeliveryInfo(editingTransaction.deliveryInfo || '');
      setNotes(editingTransaction.notes || '');
      setDepositCodeInput(editingTransaction.depositUsedCode || '');
      setCurrentTxId(editingTransaction.id);
      setWarrantyDuration(editingTransaction.warrantyDuration ?? (settings.defaultWarrantyDuration ?? 0));
      setWarrantyUnit(editingTransaction.warrantyUnit ?? (settings.defaultWarrantyUnit ?? 'day'));
      setDurationInputStr(String(editingTransaction.warrantyDuration ?? (settings.defaultWarrantyDuration ?? 0)));

      // Find existing shipping fee item or field
      const shippingItem = editingTransaction.items.find(item => 
        item.id === 'SHIPPING_FEE' || item.id === 'shipping-fee' ||
        (item.category === 'JASA' && item.name.toLowerCase().startsWith('ongkos kirim'))
      );
      const fee = editingTransaction.shippingFee ?? (shippingItem ? shippingItem.price : 0);
      setShippingFee(fee);

      // Normalize items: ensure shipping fee is placed at the very bottom
      const nonShipping = editingTransaction.items.filter(item => 
        item.id !== 'SHIPPING_FEE' && item.id !== 'shipping-fee' &&
        !(item.category === 'JASA' && item.name.toLowerCase().startsWith('ongkos kirim'))
      );

      if (fee > 0) {
        const normalizedShippingItem: CartItem = {
          id: 'SHIPPING_FEE',
          name: shippingItem ? shippingItem.name : (editingTransaction.expedition && editingTransaction.expedition !== 'Ambil Sendiri' ? `Ongkos Kirim (${editingTransaction.expedition})` : 'Ongkos Kirim'),
          price: fee,
          quantity: 1,
          unit: 'Trip',
          category: 'JASA',
          costPrice: getShippingCostPrice(editingTransaction.expedition, fee),
          supplier: editingTransaction.expedition
        };
        setCart([...nonShipping, normalizedShippingItem]);
      } else {
        setCart(nonShipping);
      }
    } else {
      setCustomerName('');
      setCustomerPhone('');
      setDate(new Date().toISOString().split('T')[0]);
      setCart([]);
      setDownPayment(0);
      setDiscount(0);
      setShippingFee(0);
      setDeliveryInfo('');
      setNotes('');
      setDepositCodeInput('');
      setCurrentTxId(generateId());
      setWarrantyDuration(settings.defaultWarrantyDuration ?? 0);
      setWarrantyUnit(settings.defaultWarrantyUnit ?? 'day');
      setDurationInputStr(String(settings.defaultWarrantyDuration ?? 0));
    }
  }, [editingTransaction]);

  const updateShippingFee = (fee: number, currentExp: string = expedition) => {
    setShippingFee(fee);
    setCart(prevCart => {
      const nonShipping = prevCart.filter(item => !isShippingFeeItem(item));
      if (fee > 0) {
        const shippingItem: CartItem = {
          id: 'SHIPPING_FEE',
          name: currentExp && currentExp !== 'Ambil Sendiri' ? `Ongkos Kirim (${currentExp})` : 'Ongkos Kirim',
          price: fee,
          quantity: 1,
          unit: 'Trip',
          category: 'JASA',
          costPrice: getShippingCostPrice(currentExp, fee),
          supplier: currentExp
        };
        return [...nonShipping, shippingItem];
      }
      return nonShipping;
    });
  };

  const handleSelectExpedition = (selectedExp: string) => {
    setExpedition(selectedExp);
    if (shippingFee > 0) {
      setCart(prevCart => {
        return prevCart.map(item => {
          if (isShippingFeeItem(item)) {
            return {
              ...item,
              id: 'SHIPPING_FEE',
              name: selectedExp && selectedExp !== 'Ambil Sendiri' ? `Ongkos Kirim (${selectedExp})` : 'Ongkos Kirim',
              costPrice: getShippingCostPrice(selectedExp, item.price),
              supplier: selectedExp
            };
          }
          return item;
        });
      });
    }
  };

  const handleAddExpedition = () => {
    const trimmed = newExpedition.trim();
    if (!trimmed) return;
    if (expeditionList.some(ex => ex.toLowerCase() === trimmed.toLowerCase())) {
      alert('Jenis pengiriman sudah ada!');
      return;
    }
    setExpeditionList(prev => [...prev, trimmed]);
    handleSelectExpedition(trimmed);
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

  useEffect(() => {
    setActiveProductIndex(0);
  }, [search, searchResi, searchPrice, filteredProducts.length]);

  useEffect(() => {
    if (isPopOutOpen) {
      setActivePopOutIndex(0);
    }
  }, [isPopOutOpen, allFilteredProducts.length]);

  useEffect(() => {
    if (!isPopOutOpen) return;
    const el = popOutItemRefs.current[activePopOutIndex];
    if (el) {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [activePopOutIndex, isPopOutOpen]);

  const addToCart = (product: Product, keepSearch = false) => {
    if (product.id === 'SHIPPING_FEE') return;

    const existing = cart.find(item => item.id === product.id);
    if (existing) {
      setCart(cart.map(item => 
        item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
      ));
    } else {
      const nonShipping = cart.filter(item => item.id !== 'SHIPPING_FEE');
      const shippingItem = cart.find(item => item.id === 'SHIPPING_FEE');
      if (shippingItem) {
        // Always place the new product before the shipping fee item so shipping fee remains at the very bottom
        setCart([...nonShipping, { ...product, quantity: 1 }, shippingItem]);
      } else {
        setCart([...cart, { ...product, quantity: 1 }]);
      }
    }
    if (!keepSearch) {
      setSearch('');
      setSearchResi('');
      setSearchPrice('');
    }
  };

  const removeFromCart = (id: string) => {
    if (id === 'SHIPPING_FEE') {
      setShippingFee(0);
    }
    setCart(cart.filter(item => item.id !== id));
  };

  const updateQuantity = (id: string, delta: number) => {
    if (id === 'SHIPPING_FEE') return;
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

  const effectiveTaxRate = useMemo(() => {
    if (editingTransaction && editingTransaction.taxRate !== undefined) {
      return editingTransaction.taxRate;
    }
    return settings?.enableTax ? (settings.taxRate ?? 12) : 0;
  }, [editingTransaction, settings?.enableTax, settings?.taxRate]);

  const isTaxActive = useMemo(() => {
    if (editingTransaction) {
      if (editingTransaction.tax !== undefined) return editingTransaction.tax > 0;
      if (editingTransaction.taxRate !== undefined) return editingTransaction.taxRate > 0;
    }
    return Boolean(settings?.enableTax);
  }, [editingTransaction, settings?.enableTax]);

  const taxAmount = useMemo(() => {
    if (!isTaxActive || effectiveTaxRate <= 0) return 0;
    const taxableBase = Math.max(0, total - discount);
    return Math.round(taxableBase * (effectiveTaxRate / 100));
  }, [isTaxActive, effectiveTaxRate, total, discount]);

  const grandTotal = useMemo(() => {
    return Math.max(0, total - discount + taxAmount);
  }, [total, discount, taxAmount]);

  const isDepositFeatureEnabled = settings.enableDeposit !== false;

  const anyActiveDepositsExist = useMemo(
    () => isDepositFeatureEnabled && getActiveDeposits(transactions).length > 0,
    [isDepositFeatureEnabled, transactions]
  );
  const isDepositPrefixActive = useMemo(
    () => isDepositFeatureEnabled && hasDepositTriggerPrefix(customerName),
    [isDepositFeatureEnabled, customerName]
  );
  const cleanedCustomerName = useMemo(
    () => cleanCustomerName(customerName),
    [customerName]
  );
  const activeDepositSuggestions = useMemo(() => {
    if (!isDepositPrefixActive) return [];
    const query = cleanedCustomerName.toLowerCase();
    const all = getActiveDeposits(transactions);
    if (!query) return all;
    return all.filter((tx) =>
      cleanCustomerName(tx.customerName).toLowerCase().includes(query)
    );
  }, [isDepositPrefixActive, cleanedCustomerName, transactions]);
  const uniqueMatchingDepositNames = useMemo(() => {
    const names = new Set<string>();
    activeDepositSuggestions.forEach((tx) => {
      const key = normalizeCustomerMatchKey(tx.customerName);
      if (key) names.add(key);
    });
    return Array.from(names);
  }, [activeDepositSuggestions]);
  const matchingCustomerDeposits = useMemo(
    () =>
      isDepositPrefixActive
        ? findCustomerActiveDeposits(transactions, cleanedCustomerName)
        : [],
    [isDepositPrefixActive, transactions, cleanedCustomerName]
  );
  const matchedDepositTx = useMemo(
    () =>
      isDepositPrefixActive
        ? matchDepositByCode(transactions, cleanedCustomerName, depositCodeInput)
        : null,
    [isDepositPrefixActive, transactions, cleanedCustomerName, depositCodeInput]
  );
  const availableMatchedDeposit = matchedDepositTx?.depositRemainingAmount || 0;
  const effectiveDepositUsed = matchedDepositTx
    ? Math.min(grandTotal, availableMatchedDeposit)
    : 0;
  const remainingAfterDeposit = Math.max(0, grandTotal - effectiveDepositUsed);

  const applyDepositCustomerSuggestion = (tx: Transaction) => {
    const cleaned = cleanCustomerName(tx.customerName);
    setCustomerName(`+${cleaned}`);
    if (tx.customerPhone) {
      setCustomerPhone(tx.customerPhone);
    }
    if (tx.depositCode) {
      setDepositCodeInput(tx.depositCode);
    }
    setShowDepositSuggestions(false);
  };

  const restPayment = useMemo(
    () => Math.max(0, remainingAfterDeposit - downPayment),
    [remainingAfterDeposit, downPayment]
  );
  const changePayment = useMemo(
    () => Math.max(0, downPayment - remainingAfterDeposit),
    [remainingAfterDeposit, downPayment]
  );

  const createTransactionObject = (): Transaction => {
    const normalizedItems: CartItem[] = cart.map(item => {
      const hasItemWarranty = Boolean(
        isWarrantyFeatureEnabled &&
        item.id !== 'SHIPPING_FEE' &&
        item.warrantyDuration &&
        item.warrantyDuration > 0
      );
      if (hasItemWarranty) {
        const unit: WarrantyUnit = item.warrantyUnit || 'day';
        return {
          ...item,
          warrantyDuration: item.warrantyDuration,
          warrantyUnit: unit,
          warrantyValidUntil: calculateWarrantyExpiry(date, item.warrantyDuration!, unit)
        };
      }
      return {
        ...item,
        warrantyDuration: item.id !== 'SHIPPING_FEE' ? 0 : undefined,
        warrantyValidUntil: undefined
      };
    });

    const itemsWithWarrantyCount = normalizedItems.filter(
      item => item.id !== 'SHIPPING_FEE' && item.warrantyDuration && item.warrantyDuration > 0
    ).length;

    const hasInvoiceWarranty = Boolean(isWarrantyFeatureEnabled && warrantyDuration > 0);

    return {
      id: currentTxId,
      date: date,
      customerName: cleanedCustomerName,
      customerPhone,
      expedition,
      items: normalizedItems,
      total, // total barang
      tax: isTaxActive && taxAmount > 0 ? taxAmount : undefined,
      taxRate: isTaxActive && effectiveTaxRate > 0 ? effectiveTaxRate : undefined,
      discount: discount > 0 ? discount : undefined,
      downPayment,
      restPayment,
      deliveryInfo,
      notes,
      shippingFee: shippingFee > 0 ? shippingFee : undefined,
      status: restPayment === 0 ? 'Completed' : 'Pending',
      warrantyEnabled: Boolean(isWarrantyFeatureEnabled && (hasInvoiceWarranty || itemsWithWarrantyCount > 0)),
      warrantyDuration: hasInvoiceWarranty ? warrantyDuration : undefined,
      warrantyUnit: hasInvoiceWarranty ? warrantyUnit : undefined,
      warrantyValidUntil: hasInvoiceWarranty ? calculatedWarrantyExpiry : undefined,
      depositUsedCode: effectiveDepositUsed > 0 ? matchedDepositTx?.depositCode : undefined,
      depositUsedAmount: effectiveDepositUsed > 0 ? effectiveDepositUsed : undefined,
      depositRefundTxId: effectiveDepositUsed > 0 ? matchedDepositTx?.id : undefined
    };
  };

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
    if (e.key === 'ArrowDown') {
      if (filteredProducts.length > 0) {
        e.preventDefault();
        setActiveProductIndex((prev) => (prev + 1) % filteredProducts.length);
      }
    } else if (e.key === 'ArrowUp') {
      if (filteredProducts.length > 0) {
        e.preventDefault();
        setActiveProductIndex((prev) => (prev - 1 + filteredProducts.length) % filteredProducts.length);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredProducts.length > 0) {
        const selected = filteredProducts[activeProductIndex] || filteredProducts[0];
        if (selected) {
          addToCart(selected);
          setActiveProductIndex(0);
          return;
        }
      }
      setIsPopOutOpen(true);
    } else if (e.key === 'Escape') {
      setSearch('');
      setSearchResi('');
      setSearchPrice('');
    }
  };

  const handlePopOutKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      if (allFilteredProducts.length > 0) {
        e.preventDefault();
        setActivePopOutIndex((prev) => (prev + 1) % allFilteredProducts.length);
      }
    } else if (e.key === 'ArrowUp') {
      if (allFilteredProducts.length > 0) {
        e.preventDefault();
        setActivePopOutIndex((prev) => (prev - 1 + allFilteredProducts.length) % allFilteredProducts.length);
      }
    } else if (e.key === 'Enter') {
      if (allFilteredProducts.length > 0) {
        e.preventDefault();
        const selected = allFilteredProducts[activePopOutIndex] || allFilteredProducts[0];
        if (selected) {
          addToCart(selected);
          setIsPopOutOpen(false);
        }
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsPopOutOpen(false);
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

        <div className="flex items-center gap-2.5 self-end md:self-auto">
          {/* Tombol ON/OFF Pengubah Bahasa Khusus Tampilan Nota (ID / EN) */}
          <div className="flex items-center gap-2 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200/90 shadow-xs">
            <div className="flex items-center gap-1.5 text-slate-600 select-none">
              <Globe className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-600 hidden sm:inline">
                Bahasa Nota:
              </span>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-600 sm:hidden">
                Nota:
              </span>
            </div>

            {/* Switch On/Off ID/EN */}
            <button
              type="button"
              onClick={handleToggleInvoiceLang}
              className={`relative w-16 h-7 rounded-full p-0.5 transition-colors duration-200 focus:outline-none cursor-pointer flex items-center border select-none ${
                currentInvoiceLang === 'en'
                  ? 'bg-blue-600 border-blue-600'
                  : 'bg-slate-200 border-slate-300'
              }`}
              title={`Bahasa Nota: ${currentInvoiceLang === 'en' ? 'English (EN)' : 'Indonesia (ID)'}. Klik untuk beralih.`}
              aria-label="Ubah Bahasa Nota"
            >
              {/* Background labels */}
              <div className="w-full flex justify-between items-center px-2 text-[9px] font-black pointer-events-none">
                <span className={`transition-opacity duration-200 ${currentInvoiceLang === 'id' ? 'opacity-0' : 'text-blue-100'}`}>ID</span>
                <span className={`transition-opacity duration-200 ${currentInvoiceLang === 'en' ? 'opacity-0' : 'text-slate-400'}`}>EN</span>
              </div>

              {/* Slider Knob */}
              <span
                className={`absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-white shadow-md flex items-center justify-center text-[10px] font-black transition-transform duration-200 ease-out ${
                  currentInvoiceLang === 'en'
                    ? 'translate-x-[34px] text-blue-600'
                    : 'translate-x-0 text-slate-800'
                }`}
              >
                {currentInvoiceLang === 'en' ? 'EN' : 'ID'}
              </span>
            </button>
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
        </div>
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
            <div className="relative">
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">{t.to_label}</label>
              <input 
                type="text" 
                value={customerName}
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomerName(val);
                  if (isDepositFeatureEnabled && hasDepositTriggerPrefix(val)) {
                    setShowDepositSuggestions(true);
                    setActiveDepositSuggestionIdx(0);
                  } else {
                    setDepositCodeInput('');
                    setShowDepositSuggestions(false);
                  }
                }}
                onFocus={() => {
                  if (isDepositPrefixActive && activeDepositSuggestions.length > 0) {
                    setShowDepositSuggestions(true);
                  }
                }}
                onBlur={() => {
                  setTimeout(() => setShowDepositSuggestions(false), 150);
                }}
                onKeyDown={(e) => {
                  if (!isDepositPrefixActive || activeDepositSuggestions.length === 0) return;
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setShowDepositSuggestions(true);
                    setActiveDepositSuggestionIdx((prev) => (prev + 1) % activeDepositSuggestions.length);
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setShowDepositSuggestions(true);
                    setActiveDepositSuggestionIdx((prev) => (prev - 1 + activeDepositSuggestions.length) % activeDepositSuggestions.length);
                  } else if (e.key === 'Escape') {
                    setShowDepositSuggestions(false);
                  } else if (e.key === 'Enter') {
                    if (uniqueMatchingDepositNames.length === 1 || showDepositSuggestions) {
                      e.preventDefault();
                      const chosen =
                        activeDepositSuggestions[activeDepositSuggestionIdx] ||
                        activeDepositSuggestions[0];
                      if (chosen) {
                        applyDepositCustomerSuggestion(chosen);
                      }
                    }
                  }
                }}
                placeholder={t.customer_placeholder}
                className="w-full px-3 py-2 text-xs bg-slate-50 text-slate-900 rounded-lg border border-slate-100 focus:ring-2 focus:ring-blue-100 focus:border-blue-400 outline-none transition-all font-medium"
              />
              {isDepositPrefixActive && showDepositSuggestions && activeDepositSuggestions.length > 0 && (
                <div className="absolute left-0 right-0 z-30 mt-1 bg-white border border-indigo-200 rounded-xl shadow-xl overflow-hidden max-h-52 overflow-y-auto">
                  {uniqueMatchingDepositNames.length === 1 && (
                    <div className="px-3 py-1 bg-indigo-50 border-b border-indigo-100 text-[9px] font-bold text-indigo-700 flex items-center justify-between">
                      <span>1 pelanggan ditemukan di deposit</span>
                      <span className="uppercase tracking-wider">Tekan Enter untuk auto-isi</span>
                    </div>
                  )}
                  {activeDepositSuggestions.map((dep, idx) => {
                    const isActive = idx === activeDepositSuggestionIdx;
                    return (
                      <button
                        key={dep.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          applyDepositCustomerSuggestion(dep);
                        }}
                        onMouseEnter={() => setActiveDepositSuggestionIdx(idx)}
                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors border-b border-slate-100 last:border-b-0 ${
                          isActive ? 'bg-indigo-50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-black text-slate-800 truncate">
                            {cleanCustomerName(dep.customerName)}
                          </p>
                          <p className="text-[9px] text-slate-400 font-semibold truncate">
                            {dep.depositCode} {dep.customerPhone ? `• ${dep.customerPhone}` : ''}
                          </p>
                        </div>
                        <span className="text-[10px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded shrink-0">
                          {formatCurrency(dep.depositRemainingAmount || 0)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              {isDepositFeatureEnabled && (
                isDepositPrefixActive ? (
                  <p className="text-[9px] font-bold text-indigo-600 mt-1">
                    Mode deposit aktif • Hapus <strong>+</strong> untuk kembali
                  </p>
                ) : anyActiveDepositsExist ? (
                  <p className="text-[9px] text-slate-400 mt-1">
                    Pakai <strong>+</strong> untuk deposit dan hapus <strong>+</strong> untuk kembali
                  </p>
                ) : null
              )}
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
                    <Truck className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                    <span className="font-bold text-xs truncate">{expedition}</span>
                    {shippingFee > 0 && (
                      <span className="text-[9px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-black shrink-0">
                        {formatCurrency(shippingFee)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {(deliveryInfo || notes || shippingFee > 0) && (
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse flex-shrink-0" title="Ada Keterangan / Ongkir" />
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
                {filteredProducts.map((p, idx) => {
                  const isSelected = idx === activeProductIndex;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onMouseEnter={() => setActiveProductIndex(idx)}
                      onClick={() => addToCart(p)}
                      className={`w-full px-4 py-2.5 text-left flex justify-between items-center transition-colors group ${
                        isSelected
                          ? 'bg-blue-50 border-l-4 border-l-blue-600'
                          : 'hover:bg-blue-50/70'
                      }`}
                    >
                      <div>
                        <p className={`font-bold text-xs ${isSelected ? 'text-blue-700' : 'text-slate-800 group-hover:text-blue-700'}`}>{p.name}</p>
                        <p className="text-[9px] text-slate-400 uppercase font-black flex items-center gap-1.5 flex-wrap">
                          <span>{p.resi ? `RESI: ${p.resi} • ` : ''}{p.category === 'JASA' ? t.service : t.goods} • {p.unit}</span>
                          {isWarrantyFeatureEnabled && p.warrantyDuration && p.warrantyDuration > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.2 rounded">
                              <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
                              {formatWarrantyDuration(p.warrantyDuration, p.warrantyUnit || 'day', settings.language || 'id')}
                            </span>
                          )}
                        </p>
                      </div>
                      <p className="font-black text-xs text-blue-600">{formatCurrency(p.price)}</p>
                    </button>
                  );
                })}
                <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[9px] font-bold text-slate-400">
                  <span>↑ ↓ Pilih produk • Enter tambah</span>
                  {allFilteredProducts.length > 5 && (
                    <button
                      type="button"
                      onClick={() => setIsPopOutOpen(true)}
                      className="text-blue-600 hover:text-blue-700 font-black uppercase tracking-wider"
                    >
                      Lihat semua ({allFilteredProducts.length})
                    </button>
                  )}
                </div>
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
                {cart.map(item => {
                  const isShipping = item.id === 'SHIPPING_FEE';
                  return (
                    <tr key={item.id} className={`group hover:bg-slate-50/50 ${isShipping ? 'bg-blue-50/40 border-t-2 border-blue-100/70' : ''}`}>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          {isShipping && (
                            <div className="p-1.5 bg-blue-100 text-blue-700 rounded-lg shrink-0">
                              <Truck className="w-3.5 h-3.5" />
                            </div>
                          )}
                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="font-bold text-slate-800 text-xs">{item.name}</p>
                              {isShipping && (
                                <span className="text-[8px] bg-blue-600 text-white font-black px-1.5 py-0.2 rounded uppercase tracking-wider">
                                  {t.shipping_fee_badge || 'Ongkir'}
                                </span>
                              )}
                            </div>
                            <p className="text-[9px] text-slate-400 font-bold uppercase">
                              {item.resi ? `RESI: ${item.resi} • ` : ''}{item.unit}
                            </p>
                            {!isShipping && isWarrantyFeatureEnabled && (
                              <div className="mt-1">
                                {editingItemWarrantyId === item.id ? (
                                  <div className="flex flex-wrap items-center gap-1.5 bg-slate-50 p-1.5 rounded-lg border border-slate-200">
                                    <div className="flex items-center bg-white border border-slate-200 rounded p-0.5">
                                      <button
                                        type="button"
                                        onClick={() => handleStepItemWarranty(item.id, -1)}
                                        disabled={(item.warrantyDuration ?? 0) <= 0}
                                        className={`w-5 h-5 rounded text-[10px] font-black flex items-center justify-center ${
                                          (item.warrantyDuration ?? 0) <= 0
                                            ? 'bg-slate-100 text-slate-300 cursor-not-allowed'
                                            : 'bg-slate-50 hover:bg-slate-200 text-slate-700 cursor-pointer'
                                        }`}
                                      >
                                        -
                                      </button>
                                      <input
                                        type="text"
                                        inputMode="numeric"
                                        value={item.warrantyDuration ?? 0}
                                        onChange={(e) => handleItemWarrantyInput(item.id, e.target.value)}
                                        className="w-8 text-center font-black text-[10px] text-slate-800 bg-transparent outline-none"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleStepItemWarranty(item.id, 1)}
                                        className="w-5 h-5 rounded bg-slate-50 hover:bg-slate-200 text-slate-700 font-black text-[10px] flex items-center justify-center cursor-pointer"
                                      >
                                        +
                                      </button>
                                    </div>
                                    <div className="flex items-center gap-0.5 bg-white p-0.5 rounded border border-slate-200">
                                      {[
                                        { id: 'day' as const, label: t.warranty_day || 'Hari' },
                                        { id: 'week' as const, label: t.warranty_week || 'Minggu' },
                                        { id: 'month' as const, label: t.warranty_month || 'Bulan' },
                                        { id: 'year' as const, label: t.warranty_year || 'Tahun' },
                                      ].map((u) => (
                                        <button
                                          key={u.id}
                                          type="button"
                                          onClick={() => handleSelectItemWarrantyUnit(item.id, u.id)}
                                          className={`px-1.5 py-0.5 rounded text-[9px] font-black transition-all ${
                                            (item.warrantyUnit ?? 'day') === u.id
                                              ? 'bg-emerald-600 text-white'
                                              : 'text-slate-600 hover:bg-slate-100'
                                          }`}
                                        >
                                          {u.label}
                                        </button>
                                      ))}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => setEditingItemWarrantyId(null)}
                                      className="px-2 py-0.5 rounded bg-slate-800 hover:bg-black text-white text-[9px] font-black cursor-pointer"
                                    >
                                      OK
                                    </button>
                                  </div>
                                ) : item.warrantyDuration && item.warrantyDuration > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => setEditingItemWarrantyId(item.id)}
                                    className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 px-1.5 py-0.5 rounded transition-colors cursor-pointer text-left flex-wrap"
                                    title="Klik untuk ubah garansi produk ini"
                                  >
                                    <ShieldCheck className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                                    <span>
                                      {formatWarrantyDuration(item.warrantyDuration, item.warrantyUnit || 'day', settings.language || 'id')}
                                    </span>
                                    <span className="text-emerald-600/80 font-semibold">
                                      ({t.warranty_start_label || 'MULAI:'} {formatWarrantyDate(date, settings.language || 'id')} {t.warranty_end_label || 'S/D:'} {formatWarrantyDate(calculateWarrantyExpiry(date, item.warrantyDuration, item.warrantyUnit || 'day'), settings.language || 'id')})
                                    </span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setEditingItemWarrantyId(item.id)}
                                    className="inline-flex items-center gap-1 text-[9px] font-bold text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 border border-dashed border-slate-200 hover:border-emerald-200 px-1.5 py-0.5 rounded transition-colors cursor-pointer"
                                    title="Klik untuk menambahkan garansi produk ini"
                                  >
                                    <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
                                    <span>+ {t.warranty || 'Garansi'}</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right text-slate-500 font-medium text-xs">{formatCurrency(item.price)}</td>
                      <td className="px-4 py-2.5">
                        {isShipping ? (
                          <div className="flex items-center justify-center">
                            <span className="w-6 text-center font-black text-slate-500 text-xs">1</span>
                          </div>
                        ) : (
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
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right font-black text-slate-800 text-xs">{formatCurrency(item.price * item.quantity)}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button 
                          onClick={() => removeFromCart(item.id)}
                          className="w-6 h-6 flex items-center justify-center text-slate-200 hover:text-red-500 transition-colors text-xs"
                          title={isShipping ? "Hapus Ongkir" : "Hapus Item"}
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  );
                })}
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

        {/* Menu Garansi Nota Simpel & Rapi di Bawah List Produk */}
        {isWarrantyFeatureEnabled && (
          <div className="mt-3 bg-white p-3 rounded-xl border border-slate-100 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="flex items-center gap-1.5 text-slate-800">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="text-xs font-black uppercase tracking-wider">{t.warranty || 'Garansi'}:</span>
              </div>

              {/* Stepper Jumlah Waktu */}
              <div className="flex items-center bg-slate-50 border border-slate-200 rounded-lg p-0.5 shadow-2xs">
                <button
                  type="button"
                  onClick={() => handleStepDuration(-1)}
                  disabled={warrantyDuration <= 0}
                  className={`w-6 h-6 rounded text-xs flex items-center justify-center transition-colors shadow-2xs active:scale-95 ${
                    warrantyDuration <= 0
                      ? 'bg-slate-100 text-slate-300 cursor-not-allowed'
                      : 'bg-white hover:bg-slate-200 text-slate-700 font-black cursor-pointer'
                  }`}
                  title="Kurangi"
                >
                  -
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  value={durationInputStr}
                  onChange={(e) => handleDurationInputChange(e.target.value)}
                  onBlur={handleDurationBlur}
                  className="w-10 text-center font-black text-xs text-slate-800 bg-transparent outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleStepDuration(1)}
                  className="w-6 h-6 rounded bg-white hover:bg-slate-200 text-slate-700 font-black text-xs flex items-center justify-center transition-colors shadow-2xs active:scale-95 cursor-pointer"
                  title="Tambah"
                >
                  +
                </button>
              </div>

              {/* Pilihan Type Garansi */}
              <div className="flex items-center gap-0.5 bg-slate-50 p-0.5 rounded-lg border border-slate-200 shadow-2xs">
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
                      warrantyUnit === u.id
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white'
                    }`}
                  >
                    {u.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Berlaku Sampai / Status Non-Garansi */}
            {warrantyDuration > 0 && calculatedWarrantyExpiry ? (
              <div className="flex items-center gap-1.5 text-xs font-black text-emerald-800 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200/70 shadow-2xs">
                <Calendar className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{t.warranty_valid_until || 'Berlaku s/d'}: {formatWarrantyDate(calculatedWarrantyExpiry, settings.language || 'id')}</span>
              </div>
            ) : warrantedCartItems.length >= 2 ? (
              <div className="flex items-center gap-1.5 text-xs font-black text-emerald-800 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200/70 shadow-2xs">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  {settings.language === 'en'
                    ? `${warrantedCartItems.length} warranted items (shown under product names)`
                    : `${warrantedCartItems.length} produk bergaransi (di bawah nama produk)`}
                </span>
              </div>
            ) : warrantedCartItems.length === 1 ? (
              <div className="flex items-center gap-1.5 text-xs font-black text-emerald-800 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200/70 shadow-2xs">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  {formatWarrantyDuration(warrantedCartItems[0].warrantyDuration!, warrantedCartItems[0].warrantyUnit || 'day', settings.language || 'id')} • {t.warranty_valid_until || 's/d'}: {formatWarrantyDate(calculateWarrantyExpiry(date, warrantedCartItems[0].warrantyDuration!, warrantedCartItems[0].warrantyUnit || 'day'), settings.language || 'id')}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-400 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200/60 shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-slate-300"></span>
                <span>{settings.language === 'en' ? 'No Warranty (hidden on invoice)' : `${t.no_warranty || 'Tanpa Garansi'} (tidak muncul di nota)`}</span>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="bg-blue-600 text-white p-5 sm:p-6 rounded-2xl shadow-xl sticky top-5 flex flex-col h-fit self-start">
        <p className="text-blue-100 font-bold text-[9px] uppercase tracking-wider mb-0.5">
          {isTaxActive || discount > 0 ? (t.total_payment_label || 'Total Pembayaran') : t.total_shopping}
        </p>
        <h2 className="text-2xl sm:text-3xl font-black mb-4 tracking-tight">{formatCurrency(grandTotal)}</h2>
        
        <div className="space-y-3 mb-5">
          {/* Total Barang / Subtotal */}
          <div className="flex justify-between items-center text-xs pb-1.5 border-b border-blue-500/30">
            <span className="text-blue-200 font-bold uppercase text-[9px] tracking-widest">{t.total_items_label || 'Jumlah'}</span>
            <span className="font-bold text-white text-xs">{formatCurrency(total)}</span>
          </div>

          {/* Diskon */}
          <div className="flex justify-between items-center">
            <span className="text-blue-200 font-bold uppercase text-[9px] tracking-widest">{t.total_discount_label || t.discount || 'Total Diskon'}</span>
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

          {/* Pajak (PPN) */}
          {isTaxActive && (
            <div className="flex justify-between items-center text-xs bg-blue-700/40 p-2 rounded-lg border border-blue-400/30">
              <div className="space-y-0.5">
                <span className="text-blue-200 font-bold uppercase text-[9px] tracking-widest block">{t.total_tax_label || 'Pajak'}</span>
                <span className="text-[9px] text-blue-300 font-semibold">{t.tax || 'PPN'} {effectiveTaxRate}%</span>
              </div>
              <span className="font-bold text-emerald-300 text-xs">+{formatCurrency(taxAmount)}</span>
            </div>
          )}

          {/* Pembayaran via Saldo Deposit (terbuka otomatis jika nama diawali tanda +) */}
          {isDepositPrefixActive && (
            <div className="bg-blue-700/60 rounded-xl p-3 border border-blue-400/40 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9px] font-black uppercase tracking-widest text-blue-100 flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  Bayar Pakai Deposit
                </span>
                {matchingCustomerDeposits.length > 0 && (
                  <span className="text-[9px] bg-emerald-500/25 text-emerald-200 px-1.5 py-0.5 rounded font-bold">
                    Saldo: {formatCurrency(matchingCustomerDeposits.reduce((s, d) => s + (d.depositRemainingAmount || 0), 0))}
                  </span>
                )}
              </div>

              <input
                type="text"
                value={depositCodeInput}
                onChange={(e) => setDepositCodeInput(e.target.value.toUpperCase())}
                placeholder="Masukkan Kode Deposit (DEP-...)"
                className="w-full px-2.5 py-1.5 bg-blue-800/70 border border-blue-400/40 rounded-lg text-xs font-mono font-bold text-white placeholder-blue-300/70 outline-none focus:ring-2 focus:ring-emerald-300/40 uppercase"
              />

              {matchedDepositTx ? (
                <div className="text-[10px] space-y-0.5 text-emerald-200 font-semibold">
                  <div className="flex justify-between">
                    <span>Potong Deposit ({matchedDepositTx.depositCode})</span>
                    <span className="font-black text-emerald-300">-{formatCurrency(effectiveDepositUsed)}</span>
                  </div>
                  <div className="flex justify-between text-blue-200">
                    <span>Sisa Saldo Nanti</span>
                    <span className="font-bold">{formatCurrency(Math.max(0, availableMatchedDeposit - effectiveDepositUsed))}</span>
                  </div>
                </div>
              ) : depositCodeInput.trim().length > 0 ? (
                <p className="text-[9px] text-amber-200 font-semibold">
                  Kode deposit tidak sesuai atau bukan milik {cleanedCustomerName || 'pelanggan ini'}.
                </p>
              ) : (
                <p className="text-[9px] text-blue-200/80">
                  {cleanedCustomerName
                    ? `Masukkan kode deposit atas nama ${cleanedCustomerName}.`
                    : 'Ketik nama pelanggan setelah tanda + lalu masukkan kode deposit.'}
                </p>
              )}
            </div>
          )}

          {/* Down Payment (DP / Bayar) */}
          <div className="flex justify-between items-center">
            <div className="space-y-0.5">
              <span className="text-blue-200 font-bold uppercase text-[9px] tracking-widest block">Down Payment (DP)</span>
              {remainingAfterDeposit > 0 && downPayment !== remainingAfterDeposit && (
                <button
                  type="button"
                  onClick={() => setDownPayment(remainingAfterDeposit)}
                  className="text-[8px] bg-blue-500/50 hover:bg-blue-400 text-blue-100 px-1.5 py-0.5 rounded font-bold uppercase tracking-wider transition-colors"
                >
                  Bayar Lunas
                </button>
              )}
            </div>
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

          {/* Sisa Pembayaran atau Kembalian */}
          <div className="flex justify-between items-center pt-2 border-t border-blue-400/20">
            <span className="text-blue-200 font-bold uppercase text-[9px] tracking-widest">
              {downPayment > remainingAfterDeposit ? (t.change || 'Kembalian') : t.rest_payment}
            </span>
            <span className={`font-black text-lg ${downPayment > remainingAfterDeposit ? 'text-emerald-300' : 'text-white'}`}>
              {formatCurrency(downPayment > remainingAfterDeposit ? changePayment : restPayment)}
            </span>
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
        <div
          onKeyDown={handlePopOutKeyDown}
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="bg-white w-full max-w-4xl max-h-[90vh] rounded-xl shadow-xl border border-slate-100 overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
            {/* Header */}
            <header className="px-5 py-3 bg-white border-b border-slate-100 flex justify-between items-center">
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  Hasil Pencarian ({allFilteredProducts.length})
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">Filter aktif dari katalog produk Anda. Gunakan ↑ / ↓ dan Enter untuk memilih.</p>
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
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={handlePopOutKeyDown}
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
                  onKeyDown={handlePopOutKeyDown}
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
                  onKeyDown={handlePopOutKeyDown}
                  placeholder="Ketik harga..."
                  className="w-full px-2.5 py-1.5 bg-white text-slate-800 rounded-lg border border-slate-200 focus:ring-1 focus:ring-blue-500 outline-none transition-all font-medium text-xs shadow-none"
                />
              </div>
            </div>

            {/* Results List */}
            <div className="flex-1 overflow-y-auto px-5 py-1 min-h-[160px]">
              {allFilteredProducts.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {allFilteredProducts.map((p, idx) => {
                    const cartItem = cart.find(item => item.id === p.id);
                    const qtyInCart = cartItem ? cartItem.quantity : 0;
                    const isHighlighted = idx === activePopOutIndex;

                    return (
                      <div 
                        key={p.id}
                        ref={(el) => {
                          popOutItemRefs.current[idx] = el;
                        }}
                        onMouseEnter={() => setActivePopOutIndex(idx)}
                        onClick={() => {
                          addToCart(p);
                          setIsPopOutOpen(false);
                        }}
                        className={`py-2 px-2.5 -mx-2.5 rounded-lg flex items-center justify-between gap-3 transition-all cursor-pointer active:bg-slate-100 ${
                          isHighlighted
                            ? 'bg-blue-50 ring-1 ring-blue-300'
                            : qtyInCart > 0
                            ? 'bg-blue-50/25 hover:bg-blue-50/45'
                            : 'hover:bg-slate-50'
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
                            {isWarrantyFeatureEnabled && p.warrantyDuration && p.warrantyDuration > 0 && (
                              <>
                                <span>•</span>
                                <span className="inline-flex items-center gap-0.5 text-[8px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-1 py-0.2 rounded">
                                  <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
                                  {formatWarrantyDuration(p.warrantyDuration, p.warrantyUnit || 'day', settings.language || 'id')}
                                </span>
                              </>
                            )}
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
                      {expeditionList.map((ex) => {
                        const isStore = isStoreCourier(ex);
                        const isPickup = ex.trim().toLowerCase() === 'ambil sendiri';
                        return (
                          <div 
                            key={ex} 
                            className={`flex items-center justify-between px-3 py-1.5 cursor-pointer transition-colors ${expedition === ex ? 'bg-blue-50/50 text-blue-700 font-bold' : 'hover:bg-slate-100 text-slate-600'}`}
                            onClick={() => handleSelectExpedition(ex)}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className={`w-1 h-1 rounded-full shrink-0 ${expedition === ex ? 'bg-blue-600' : 'bg-transparent'}`} />
                              <span className="text-[11px] uppercase font-semibold tracking-wide truncate">{ex}</span>
                              {!isPickup && (
                                <span
                                  className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded shrink-0 ${
                                    isStore
                                      ? 'bg-emerald-100 text-emerald-700'
                                      : 'bg-amber-100 text-amber-700'
                                  }`}
                                >
                                  {isStore ? 'Masuk Untung' : 'Masuk Modal'}
                                </span>
                              )}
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
                                  handleSelectExpedition(filtered[0]);
                                } else {
                                  setExpeditionList(expeditionList.filter(item => item !== ex));
                                }
                              }}
                              className="p-0.5 hover:bg-red-50 hover:text-red-600 text-slate-400 rounded transition-colors shrink-0"
                              title="Hapus"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      })}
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
 
                {/* Right: Ongkir, Info and Delivery Note */}
                <div className="space-y-3.5">
                  {/* Input Nominal Ongkir */}
                  <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Truck className="w-4 h-4 text-blue-600" />
                        <label className="text-[10px] font-black text-slate-700 uppercase tracking-wider">
                          {t.shipping_fee || 'Nominal Ongkir'}
                        </label>
                      </div>
                      {shippingFee > 0 && (
                        <span className="text-[9px] bg-emerald-100 text-emerald-700 font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          Aktif di List Item
                        </span>
                      )}
                    </div>

                    <p className="text-[10px] text-slate-500 leading-relaxed font-medium">
                      {isStoreCourier(expedition)
                        ? 'Kurir Toko: ongkos kirim otomatis masuk ke Keuntungan Toko (modal Rp 0).'
                        : expedition.trim().toLowerCase() === 'ambil sendiri'
                        ? (t.shipping_fee_desc || 'Nominal ongkir akan otomatis muncul di baris paling bawah daftar item keranjang & nota.')
                        : `${expedition}: ongkos kirim otomatis dihitung sebagai Modal / biaya kurir (tidak menambah laba).`}
                    </p>

                    <div className="flex items-center bg-white rounded-lg px-3 py-2 border border-blue-200 focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 transition-all shadow-sm">
                      <span className="text-xs font-black mr-2 text-blue-600">Rp</span>
                      <input 
                        type="text"
                        inputMode="numeric"
                        value={formatNumberInput(shippingFee)}
                        onChange={(e) => updateShippingFee(parseNumberInput(e.target.value))}
                        placeholder="0"
                        className="w-full bg-transparent border-none outline-none font-black text-slate-800 text-sm placeholder-slate-300"
                      />
                      {shippingFee > 0 && (
                        <button
                          type="button"
                          onClick={() => updateShippingFee(0)}
                          className="text-slate-400 hover:text-red-500 text-xs font-bold px-1 transition-colors"
                          title="Hapus Ongkir"
                        >
                          ✕
                        </button>
                      )}
                    </div>

                    {/* Quick Preset Buttons */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tight mr-0.5">Preset:</span>
                      {[0, 10000, 15000, 20000, 25000, 30000, 50000].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => updateShippingFee(preset)}
                          className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all ${
                            shippingFee === preset 
                              ? 'bg-blue-600 text-white shadow-sm' 
                              : 'bg-white hover:bg-blue-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {preset === 0 ? 'Gratis (Rp 0)' : `${preset / 1000}rb`}
                        </button>
                      ))}
                    </div>
                  </div>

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
                      rows={2}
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
