
export interface Product {
  id: string;
  name: string;
  price: number;
  unit: string;
  category: string;
  resi?: string;
  costPrice?: number;
  supplier?: string;
  warrantyDuration?: number;
  warrantyUnit?: 'day' | 'week' | 'month' | 'year';
}

export interface CartItem extends Product {
  quantity: number;
  warrantyValidUntil?: string; // YYYY-MM-DD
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
  invoiceLanguage?: 'id' | 'en'; // Bahasa khusus tampilan nota (ID / EN)
  slogan?: string; // Teks di bagian bawah nota
  invoiceNotes?: string; // Catatan/Kebijakan pengembalian
  adminPassword?: string;
  paidStampUrl?: string;
  enableDelivery?: boolean;
  enableTax?: boolean;
  taxRate?: number;
  enableDeposit?: boolean;
  enableEditStockPassword?: boolean;
  editStockPassword?: string;
  enableDeleteStockPassword?: boolean;
  showInventoryToCashier?: boolean;
  showSalesTrafficToCashier?: boolean;
  displayScale?: number; // Skala ukuran tampilan aplikasi (persen: 1 - 150)
  previewZoom?: number; // Zoom tampilan pratinjau nota (persen: 1 - 150)
  paperSize?: PaperSize; // Ukuran kertas nota cetak / PDF / JPG
  paperOrientation?: PaperOrientation; // Orientasi kertas (portrait / landscape)
  paperFullPage?: boolean; // Mode ukuran penuh A4/A5 portrait (true = full kertas normal, false = ikuti isi nota)
  enableWarranty?: boolean; // Fitur Garansi aktif secara default
  defaultWarrantyDuration?: number;
  defaultWarrantyUnit?: 'day' | 'week' | 'month' | 'year';
  appTheme?: AppTheme; // Tema tampilan antarmuka aplikasi
  invoiceTheme?: InvoiceTheme; // Tema tampilan nota cetak / PDF / JPG
  invoiceThemeColors?: InvoiceThemeColors; // Kustomisasi 1 atau 2 warna untuk tema Modern Color
  printerConfig?: PrinterConfig; // Pengaturan koneksi & driver printer
}

export type PaperOrientation = 'portrait' | 'landscape';

export type AppTheme = 'default' | 'classic' | 'professional' | 'dark' | 'ocean' | 'warm';
export type InvoiceTheme = 'default' | 'modern' | 'minimal';

export interface InvoiceThemeColors {
  primary: string;
  useDualColor: boolean;
  secondary: string;
}

export type PrinterConnectionMode = 'browser' | 'desktop' | 'webusb' | 'webbluetooth';

export interface PrinterConfig {
  mode: PrinterConnectionMode;
  selectedPrinterName?: string;
  autoPrintDirect?: boolean;
  usbDeviceName?: string;
  usbVendorId?: number;
  usbProductId?: number;
  bluetoothDeviceName?: string;
  thermalWidth?: 58 | 80;
  autoCut?: boolean;
}

export interface Transaction {
  id: string;
  date: string;
  customerName: string;
  customerPhone: string;
  expedition: string;
  items: CartItem[];
  total: number;
  tax?: number;
  taxRate?: number;
  discount?: number;
  downPayment: number;
  restPayment: number;
  deliveryInfo?: string;
  notes?: string;
  shippingFee?: number;
  status: 'Completed' | 'Pending' | 'Voided';
  warrantyEnabled?: boolean;
  warrantyDuration?: number;
  warrantyUnit?: 'day' | 'week' | 'month' | 'year';
  warrantyValidUntil?: string; // YYYY-MM-DD
  // Fitur Refund & Deposit Pelanggan
  isRefund?: boolean;
  refundSourceId?: string;
  refundMethod?: 'cash' | 'deposit';
  refundReason?: string;
  refundFee?: number;
  depositCode?: string;
  depositInitialAmount?: number;
  depositRemainingAmount?: number;
  depositUsages?: Array<{
    txId: string;
    date: string;
    amount: number;
    customerName: string;
  }>;
  depositUsedCode?: string;
  depositUsedAmount?: number;
  depositRefundTxId?: string;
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

