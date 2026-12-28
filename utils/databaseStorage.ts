import { ActivityLog, Product, StoreSettings, Transaction } from '../types';

export interface DatabasePayload {
  app?: string;
  version?: string;
  timestamp?: string;
  products: Product[];
  transactions: Transaction[];
  settings?: StoreSettings;
  activityLogs?: ActivityLog[];
}

export interface DatabaseLocationStatus {
  ok: boolean;
  exists?: boolean;
  canceled?: boolean;
  action?: 'loaded' | 'created' | 'saved';
  mode: 'app_dir' | 'custom';
  filePath: string;
  folderPath: string;
  exeDir: string;
  isFallbackUserData?: boolean;
  data?: DatabasePayload;
  error?: string;
}

export function isDesktopDatabaseAvailable(): boolean {
  return typeof window !== 'undefined' && Boolean(window.desktopDatabase?.isDesktop);
}

export function getDefaultStoreSettings(defaultPaidStamp: string): StoreSettings {
  return {
    name: 'Local Store',
    address: 'Jl. Local No. 123, Provinsi',
    phone: '0812-3456-7890',
    bankInfo: 'BCA 123456789 a/n Nama Pemilik',
    appName: 'KasirPro Elite',
    logoUrl: '',
    savedCustomSize: { width: 100, height: 150 },
    units: ['pcs', 'unit', 'box', 'kg', 'liter'],
    language: 'id',
    invoiceLanguage: 'id',
    slogan: 'PROFIT THROUGH PRECISION',
    invoiceNotes: 'Barang yang sudah di beli tidak dapat di kembalikan, kecuali bergaransi',
    adminPassword: '1234',
    paidStampUrl: defaultPaidStamp,
    enableDelivery: true,
    enableTax: false,
    taxRate: 12,
    enableDeposit: true,
    enableEditStockPassword: false,
    editStockPassword: '4321',
    enableDeleteStockPassword: true,
    showInventoryToCashier: false,
    showSalesTrafficToCashier: false,
    displayScale: 100,
    paperSize: 'A4',
    paperOrientation: 'portrait',
    paperFullPage: false,
    enableWarranty: false,
    defaultWarrantyDuration: 0,
    defaultWarrantyUnit: 'day',
    appTheme: 'default',
    invoiceTheme: 'default',
    invoiceThemeColors: {
      primary: '#1d4ed8',
      useDualColor: false,
      secondary: '#0d9488',
    },
    printerConfig: {
      mode: 'browser',
      autoPrintDirect: true,
      thermalWidth: 58,
      autoCut: true,
    },
  };
}

export function mergeStoreSettings(
  raw: Partial<StoreSettings> | undefined | null,
  defaultPaidStamp: string
): StoreSettings {
  const defaults = getDefaultStoreSettings(defaultPaidStamp);
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }
  const copy: any = { ...raw };
  if (copy.name === 'Toko Makmur Jaya') {
    copy.name = 'Local Store';
  }
  if (copy.address === 'Jl. Contoh No. 123, Jakarta') {
    copy.address = 'Jl. Local No. 123, Provinsi';
  }
  if (!copy.paidStampUrl || String(copy.paidStampUrl).startsWith('data:image/svg+xml')) {
    copy.paidStampUrl = defaultPaidStamp;
  }
  if (copy.printerConfig?.mode === 'qz' || copy.printerConfig?.mode === 'webserial') {
    copy.printerConfig = { ...copy.printerConfig, mode: 'browser' };
  }
  return { ...defaults, ...copy };
}

export function isValidKasirProDatabaseObject(data: any): data is DatabasePayload {
  return Boolean(
    data &&
      typeof data === 'object' &&
      Array.isArray(data.products) &&
      Array.isArray(data.transactions)
  );
}
