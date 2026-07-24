
export interface Product {
  id: string;
  name: string;
  price: number;
  unit: string;
  category: string;
  resi?: string;
  costPrice?: number;
  supplier?: string;
}

export interface CartItem extends Product {
  quantity: number;
}

export interface CustomSize {
  width: number;
  height: number;
}

export interface StoreSettings {
  name: string;
  address: string;
  phone: string;
  bankInfo: string;
  logoUrl?: string;
  appName?: string;
  savedCustomSize?: CustomSize;
  units: string[];
  language: 'id' | 'en';
  slogan?: string; // Teks di bagian bawah nota
  invoiceNotes?: string; // Catatan/Kebijakan pengembalian
  adminPassword?: string;
  paidStampUrl?: string;
  enableDelivery?: boolean;
  enableEditStockPassword?: boolean;
  editStockPassword?: string;
  enableGDriveSync?: boolean;
  gdriveFileId?: string;
}

export interface Transaction {
  id: string;
  date: string;
  customerName: string;
  customerPhone: string;
  expedition: string;
  items: CartItem[];
  total: number;
  discount?: number;
  downPayment: number;
  restPayment: number;
  deliveryInfo?: string;
  notes?: string;
  status: 'Completed' | 'Pending' | 'Voided';
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  action: string;
  details: string;
  category: 'product' | 'transaction' | 'system';
}

export type View = 'dashboard' | 'cashier' | 'inventory' | 'settings' | 'history' | 'sales_traffic' | 'activity_log' | 'security';
export type PaperSize = 'A4' | 'A5' | 'Thermal' | 'Thermal50' | 'Custom';
export type InvoiceType = 'main' | 'delivery';

