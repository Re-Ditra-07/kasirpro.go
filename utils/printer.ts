import { InvoiceType, PaperOrientation, PaperSize, PrinterConfig, StoreSettings, Transaction } from '../types';
import { calculateWarrantyExpiry, formatWarrantyDate, formatWarrantyDuration } from './warranty';
import { resolvePaperDimensions } from './paper';
import { cleanCustomerName } from './deposit';

// Keep live hardware handles in module memory so connections stay active across views
let activeUsbDevice: any = null;
let activeBluetoothDevice: any = null;
let activeBluetoothCharacteristic: any = null;

// Common Bluetooth GATT service/characteristic UUIDs used by portable ESC/POS thermal printers
const BT_PRINTER_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
];

export interface PrinterSupport {
  desktop: boolean;
  webusb: boolean;
  webbluetooth: boolean;
  isSecureContext: boolean;
}

export function isDesktopApp(): boolean {
  return typeof window !== 'undefined' && Boolean(window.desktopPrinter?.isDesktop);
}

export function getPrinterApiSupport(): PrinterSupport {
  const nav = typeof navigator !== 'undefined' ? (navigator as any) : {};
  return {
    desktop: isDesktopApp(),
    webusb: Boolean(nav.usb),
    webbluetooth: Boolean(nav.bluetooth),
    isSecureContext: typeof window !== 'undefined' ? window.isSecureContext : false,
  };
}

export interface LivePrinterState {
  desktopAvailable: boolean;
  usbConnectedName: string | null;
  bluetoothConnectedName: string | null;
}

export function getLivePrinterState(): LivePrinterState {
  return {
    desktopAvailable: isDesktopApp(),
    usbConnectedName: activeUsbDevice?.opened
      ? activeUsbDevice.productName || `USB Printer (${activeUsbDevice.vendorId}:${activeUsbDevice.productId})`
      : null,
    bluetoothConnectedName:
      activeBluetoothDevice?.gatt?.connected && activeBluetoothCharacteristic
        ? activeBluetoothDevice.name || 'Printer Bluetooth'
        : null,
  };
}

// =========================================================================
// 0. ELECTRON DESKTOP — Native Windows / OS Printer Drivers (Zero Setup)
// =========================================================================

export async function listDesktopPrinters(): Promise<DesktopPrinterInfo[]> {
  if (!window.desktopPrinter) {
    throw new Error('Fitur driver Windows otomatis hanya tersedia di aplikasi Desktop (.EXE).');
  }
  return await window.desktopPrinter.getPrinters();
}

export async function printImageViaDesktop(
  printerName: string | undefined,
  dataUrlOrList: string | string[],
  paperSize: PaperSize,
  silent: boolean,
  customWidth?: number,
  customHeight?: number,
  orientation: PaperOrientation = 'portrait',
  paperFullPage: boolean = false
): Promise<void> {
  if (!window.desktopPrinter) {
    throw new Error('Fitur driver Windows otomatis hanya tersedia di aplikasi Desktop (.EXE).');
  }

  const images = Array.isArray(dataUrlOrList) ? dataUrlOrList : [dataUrlOrList];
  const isThermalRoll = paperSize === 'Thermal' || paperSize === 'Thermal50';
  const dims = resolvePaperDimensions(paperSize, orientation, customWidth, customHeight, paperFullPage);
  const pageSizeCss = isThermalRoll ? `${dims.widthMm}mm auto` : `${dims.widthMm}mm ${dims.heightMm}mm`;

  const pagesHtml = images
    .map(
      (src, idx) =>
        `<div class="${idx < images.length - 1 ? 'sheet sheet-break' : 'sheet'}"><img src="${src}" alt="Nota Hal ${idx + 1}" /></div>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    @page { size: ${pageSizeCss}; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { background: #ffffff; width: 100%; }
    .sheet { width: 100%; }
    .sheet-break { page-break-after: always; break-after: page; }
    img { width: 100%; height: auto; display: block; }
  </style>
</head>
<body>
  ${pagesHtml}
</body>
</html>`;

  const result = await window.desktopPrinter.printHtml({
    html,
    deviceName: printerName || undefined,
    silent,
    widthMm: dims.widthMm,
    heightMm: isThermalRoll ? undefined : dims.heightMm,
  });

  if (!result.ok) {
    throw new Error(result.error || 'Gagal mencetak ke driver printer Windows.');
  }
}

export async function printTestViaDesktop(printerName: string | undefined, storeName: string): Promise<void> {
  if (!window.desktopPrinter) {
    throw new Error('Fitur driver Windows otomatis hanya tersedia di aplikasi Desktop (.EXE).');
  }
  const nowStr = new Date().toLocaleString('id-ID');
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: Arial, sans-serif; padding: 24px; color: #000; background: #fff; }
    .box { border: 2px dashed #0f172a; border-radius: 12px; padding: 20px; max-width: 420px; margin: 0 auto; }
    h2 { margin: 0 0 8px 0; font-size: 18px; }
    p { margin: 4px 0; font-size: 12px; }
  </style>
</head>
<body>
  <div class="box">
    <h2>TES CETAK BERHASIL</h2>
    <p><strong>Toko:</strong> ${escapeHtml(storeName)}</p>
    <p><strong>Driver Printer:</strong> ${escapeHtml(printerName || 'Default Sistem')}</p>
    <p><strong>Waktu:</strong> ${escapeHtml(nowStr)}</p>
    <p style="margin-top:12px;">Koneksi printer KasirPro Elite siap digunakan.</p>
  </div>
</body>
</html>`;

  const result = await window.desktopPrinter.printHtml({
    html,
    deviceName: printerName || undefined,
    silent: true,
  });

  if (!result.ok) {
    throw new Error(result.error || 'Gagal menjalankan tes cetak.');
  }
}

export function triggerBrowserTestPrint(): void {
  document.body.classList.add('printing-test');
  const mql = typeof window.matchMedia === 'function' ? window.matchMedia('print') : null;
  let cleaned = false;

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    document.body.classList.remove('printing-test');
    window.removeEventListener('afterprint', cleanup);
    if (mql) {
      if (typeof mql.removeEventListener === 'function') {
        mql.removeEventListener('change', onMediaChange);
      } else if (typeof (mql as any).removeListener === 'function') {
        (mql as any).removeListener(onMediaChange);
      }
    }
  };

  const onMediaChange = (e: MediaQueryListEvent | MediaQueryList) => {
    if (!e.matches) cleanup();
  };

  window.addEventListener('afterprint', cleanup);
  if (mql) {
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', onMediaChange);
    } else if (typeof (mql as any).addListener === 'function') {
      (mql as any).addListener(onMediaChange);
    }
  }

  setTimeout(() => {
    try {
      window.print();
    } catch (err) {
      cleanup();
      throw err;
    }
  }, 120);
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function formatPrinterError(err: any, mode: PrinterConfig['mode']): string {
  const msg = String(err?.message || err || '');
  if (msg.toLowerCase().includes('no device selected') || msg.toLowerCase().includes('no port selected') || msg.toLowerCase().includes('cancelled')) {
    if (mode === 'webusb' || mode === 'webbluetooth') {
      return isDesktopApp()
        ? 'Tidak ada perangkat dipilih atau perangkat tidak dapat diakses oleh WebUSB. Untuk printer yang sudah terinstall driver Windows, gunakan mode "Driver Windows (Otomatis)" agar langsung terbaca tanpa perlu Pilih Printer USB.'
        : 'Pemilihan perangkat dibatalkan atau tidak ada perangkat terdeteksi. Jika printer memakai driver Windows, gunakan mode "Dialog Browser".';
    }
    return 'Pemilihan perangkat dibatalkan.';
  }
  if (msg.toLowerCase().includes('access denied') || msg.toLowerCase().includes('claiminterface')) {
    return 'Perangkat USB sedang dipakai driver Windows. Gunakan mode Dialog Browser (atau Driver Windows Otomatis di aplikasi .EXE) untuk mencetak.';
  }
  return msg || 'Terjadi kesalahan saat menghubungkan ke printer.';
}

// =========================================================================
// 2. WEBUSB — Direct Thermal ESC/POS Printer
// =========================================================================

export async function getPairedUsbPrinters(): Promise<Array<{ productName: string; vendorId: number; productId: number }>> {
  const nav = navigator as any;
  if (!nav.usb) return [];
  try {
    const devices = await nav.usb.getDevices();
    return devices.map((d: any) => ({
      productName: d.productName || `USB Device (${d.vendorId}:${d.productId})`,
      vendorId: d.vendorId,
      productId: d.productId,
    }));
  } catch {
    return [];
  }
}

export async function connectUsbPrinter(existing?: { vendorId: number; productId: number }): Promise<{
  name: string;
  vendorId: number;
  productId: number;
}> {
  const nav = navigator as any;
  if (!nav.usb) {
    throw new Error('Browser ini tidak mendukung WebUSB. Gunakan Google Chrome atau Microsoft Edge.');
  }

  let device: any = null;
  if (existing) {
    const devices = await nav.usb.getDevices();
    device = devices.find((d: any) => d.vendorId === existing.vendorId && d.productId === existing.productId);
  }
  if (!device) {
    device = await nav.usb.requestDevice({ filters: [] });
  }

  if (!device.opened) {
    await device.open();
  }
  if (device.configuration === null) {
    await device.selectConfiguration(1);
  }

  // Find interface containing a bulk OUT endpoint
  const iface =
    device.configuration.interfaces.find((i: any) =>
      i.alternates.some((a: any) => a.endpoints.some((e: any) => e.direction === 'out' && e.type === 'bulk'))
    ) || device.configuration.interfaces[0];

  await device.claimInterface(iface.interfaceNumber);
  activeUsbDevice = device;

  return {
    name: device.productName || `USB Printer (${device.vendorId}:${device.productId})`,
    vendorId: device.vendorId,
    productId: device.productId,
  };
}

export async function disconnectUsbPrinter(): Promise<void> {
  if (activeUsbDevice) {
    try {
      await activeUsbDevice.close();
    } catch {
      // ignore close errors
    }
    activeUsbDevice = null;
  }
}

async function writeBytesToUsb(data: Uint8Array, config?: PrinterConfig): Promise<void> {
  if (!activeUsbDevice || !activeUsbDevice.opened) {
    if (config?.usbVendorId && config?.usbProductId) {
      await connectUsbPrinter({ vendorId: config.usbVendorId, productId: config.usbProductId });
    } else {
      throw new Error('Printer USB belum terhubung. Silakan hubungkan di menu Pengaturan.');
    }
  }

  const outEndpoint = activeUsbDevice.configuration.interfaces
    .flatMap((i: any) => i.alternates)
    .flatMap((a: any) => a.endpoints)
    .find((e: any) => e.direction === 'out' && e.type === 'bulk');

  if (!outEndpoint) {
    throw new Error('Endpoint cetak USB (bulk OUT) tidak ditemukan pada perangkat ini.');
  }

  const chunkSize = 1024;
  for (let i = 0; i < data.length; i += chunkSize) {
    const chunk = data.slice(i, i + chunkSize);
    await activeUsbDevice.transferOut(outEndpoint.endpointNumber, chunk);
  }
}

// =========================================================================
// 3. WEB BLUETOOTH — Direct Portable Thermal ESC/POS Printer
// =========================================================================

export async function connectBluetoothPrinter(): Promise<{ name: string }> {
  const nav = navigator as any;
  if (!nav.bluetooth) {
    throw new Error('Browser ini tidak mendukung Web Bluetooth. Gunakan Google Chrome atau Microsoft Edge.');
  }

  const device = await nav.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: BT_PRINTER_SERVICES,
  });

  const server = await device.gatt.connect();
  let characteristic: any = null;

  for (const serviceUuid of BT_PRINTER_SERVICES) {
    try {
      const service = await server.getPrimaryService(serviceUuid);
      const chars = await service.getCharacteristics();
      const writable = chars.find(
        (c: any) => c.properties?.write || c.properties?.writeWithoutResponse
      );
      if (writable) {
        characteristic = writable;
        break;
      }
    } catch {
      // Try next known service UUID
    }
  }

  if (!characteristic) {
    throw new Error(
      'Perangkat Bluetooth terhubung, tetapi layanan cetak ESC/POS standar tidak ditemukan.'
    );
  }

  activeBluetoothDevice = device;
  activeBluetoothCharacteristic = characteristic;
  return { name: device.name || 'Printer Bluetooth' };
}

export async function disconnectBluetoothPrinter(): Promise<void> {
  if (activeBluetoothDevice?.gatt?.connected) {
    try {
      activeBluetoothDevice.gatt.disconnect();
    } catch {
      // ignore disconnect errors
    }
  }
  activeBluetoothDevice = null;
  activeBluetoothCharacteristic = null;
}

async function writeBytesToBluetooth(data: Uint8Array): Promise<void> {
  if (!activeBluetoothDevice?.gatt?.connected || !activeBluetoothCharacteristic) {
    throw new Error('Printer Bluetooth belum terhubung. Silakan hubungkan kembali di menu Pengaturan.');
  }
  // BLE MTU safe chunk size
  const chunkSize = 100;
  for (let i = 0; i < data.length; i += chunkSize) {
    const chunk = data.slice(i, i + chunkSize);
    if (activeBluetoothCharacteristic.properties?.writeWithoutResponse) {
      await activeBluetoothCharacteristic.writeValueWithoutResponse(chunk);
    } else {
      await activeBluetoothCharacteristic.writeValue(chunk);
    }
    await new Promise((r) => setTimeout(r, 15));
  }
}

// =========================================================================
// 5. ESC/POS BINARY RECEIPT BUILDER (for USB / Serial / Bluetooth)
// =========================================================================

const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;

function sanitizeAscii(text: string): string {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7e]/g, ' ');
}

function formatRp(val: number): string {
  return `Rp${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(val)}`;
}

function padRow(left: string, right: string, width: number): string {
  const l = sanitizeAscii(left);
  const r = sanitizeAscii(right);
  const space = Math.max(1, width - l.length - r.length);
  if (l.length + r.length + 1 > width) {
    const maxLeft = Math.max(1, width - r.length - 1);
    return `${l.slice(0, maxLeft)} ${r}`;
  }
  return `${l}${' '.repeat(space)}${r}`;
}

function wrapText(text: string, width: number): string[] {
  const clean = sanitizeAscii(text);
  const words = clean.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= width) {
      current += ` ${w}`;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

export function buildEscPosTestReceipt(settings: StoreSettings, widthMm: 58 | 80 = 58): Uint8Array {
  const cols = widthMm === 80 ? 48 : 32;
  const enc = new TextEncoder();
  const bytes: number[] = [];
  const push = (arr: number[] | Uint8Array) => arr.forEach((b) => bytes.push(b));
  const line = (text = '') => push(enc.encode(`${sanitizeAscii(text)}\n`));

  push([ESC, 0x40]); // Init
  push([ESC, 0x61, 0x01]); // Center
  push([ESC, 0x45, 0x01]); // Bold on
  line(settings.name || 'KasirPro Elite');
  push([ESC, 0x45, 0x00]); // Bold off
  line('TES CETAK PRINTER BERHASIL');
  line('-'.repeat(cols));
  push([ESC, 0x61, 0x00]); // Left
  line(`Lebar Kertas: ${widthMm}mm (${cols} kolom)`);
  line(`Waktu: ${new Date().toLocaleString('id-ID')}`);
  line('-'.repeat(cols));
  push([ESC, 0x61, 0x01]); // Center
  line('Koneksi thermal ESC/POS siap!');
  push([LF, LF, LF, LF]);
  if (settings.printerConfig?.autoCut !== false) {
    push([GS, 0x56, 0x01]);
  }
  return new Uint8Array(bytes);
}

export function buildEscPosReceipt(
  transaction: Transaction,
  settings: StoreSettings,
  invoiceType: InvoiceType,
  widthMm: 58 | 80 = 58
): Uint8Array {
  const cols = widthMm === 80 ? 48 : 32;
  const enc = new TextEncoder();
  const bytes: number[] = [];
  const push = (arr: number[] | Uint8Array) => arr.forEach((b) => bytes.push(b));
  const line = (text = '') => push(enc.encode(`${sanitizeAscii(text)}\n`));
  const sep = (ch = '-') => line(ch.repeat(cols));
  const lang = settings.invoiceLanguage || (settings.language === 'en' ? 'en' : 'id');
  const isDelivery = invoiceType === 'delivery';
  const isRefund = Boolean(transaction.isRefund);

  // Init
  push([ESC, 0x40]);

  // Store Header
  push([ESC, 0x61, 0x01]); // Center
  push([ESC, 0x45, 0x01]); // Bold
  push([GS, 0x21, 0x01]); // Double height
  line((settings.name || 'KasirPro').toUpperCase());
  push([GS, 0x21, 0x00]);
  push([ESC, 0x45, 0x00]);
  for (const l of wrapText(settings.address || '', cols)) line(l);
  if (settings.phone) line(`WA: ${settings.phone}`);
  sep('=');

  push([ESC, 0x45, 0x01]);
  line(
    isRefund
      ? (lang === 'en' ? 'REFUND NOTE' : 'NOTA REFUND')
      : isDelivery
      ? (lang === 'en' ? 'DELIVERY NOTE' : 'SURAT JALAN')
      : (lang === 'en' ? 'INVOICE' : 'NOTA PENJUALAN')
  );
  push([ESC, 0x45, 0x00]);
  line(transaction.id);
  if (isRefund && transaction.refundSourceId) {
    line(`Ref: ${transaction.refundSourceId}`);
  }
  sep();

  // Meta
  push([ESC, 0x61, 0x00]); // Left
  line(padRow('Tgl:', new Date(transaction.date).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US'), cols));
  line(padRow('Plg:', cleanCustomerName(transaction.customerName) || '-', cols));
  if (transaction.customerPhone) line(padRow('HP:', transaction.customerPhone, cols));
  if (settings.enableDelivery !== false && transaction.expedition) {
    line(padRow('Via:', transaction.expedition, cols));
  }

  // Warranty calculation mirroring PrintInvoice
  const warrantedItems = transaction.items.filter(
    (item) => item.id !== 'SHIPPING_FEE' && item.warrantyDuration && item.warrantyDuration > 0
  );
  const hasInvoiceWarranty = Boolean(
    transaction.warrantyEnabled && transaction.warrantyDuration && transaction.warrantyDuration > 0
  );
  const showWarrantyPerItem = warrantedItems.length >= 2 || (warrantedItems.length === 1 && hasInvoiceWarranty);
  const headerWarranty = !showWarrantyPerItem
    ? hasInvoiceWarranty
      ? {
          duration: transaction.warrantyDuration!,
          unit: transaction.warrantyUnit || 'day',
          validUntil:
            transaction.warrantyValidUntil ||
            calculateWarrantyExpiry(transaction.date, transaction.warrantyDuration!, transaction.warrantyUnit || 'day'),
        }
      : warrantedItems.length === 1
      ? {
          duration: warrantedItems[0].warrantyDuration!,
          unit: warrantedItems[0].warrantyUnit || 'day',
          validUntil:
            warrantedItems[0].warrantyValidUntil ||
            calculateWarrantyExpiry(
              transaction.date,
              warrantedItems[0].warrantyDuration!,
              warrantedItems[0].warrantyUnit || 'day'
            ),
        }
      : null
    : hasInvoiceWarranty && warrantedItems.length === 1
    ? {
        duration: transaction.warrantyDuration!,
        unit: transaction.warrantyUnit || 'day',
        validUntil:
          transaction.warrantyValidUntil ||
          calculateWarrantyExpiry(transaction.date, transaction.warrantyDuration!, transaction.warrantyUnit || 'day'),
      }
    : null;

  if (headerWarranty) {
    const dur = formatWarrantyDuration(headerWarranty.duration, headerWarranty.unit, lang);
    const exp = headerWarranty.validUntil ? formatWarrantyDate(headerWarranty.validUntil, lang) : '';
    line(padRow('Garansi:', exp ? `${dur} (s/d ${exp})` : dur, cols));
  }

  sep();

  // Items
  for (const item of transaction.items) {
    for (const l of wrapText(item.name.toUpperCase(), cols)) line(l);
    if (showWarrantyPerItem && item.id !== 'SHIPPING_FEE' && item.warrantyDuration && item.warrantyDuration > 0) {
      const dur = formatWarrantyDuration(item.warrantyDuration, item.warrantyUnit || 'day', lang);
      const start = formatWarrantyDate(transaction.date, lang);
      const end = formatWarrantyDate(
        item.warrantyValidUntil ||
          calculateWarrantyExpiry(transaction.date, item.warrantyDuration, item.warrantyUnit || 'day'),
        lang
      );
      for (const wl of wrapText(`Garansi ${dur} (${start} s/d ${end})`, cols)) line(`  ${wl}`.slice(0, cols));
    }
    if (isDelivery) {
      line(padRow(`  ${item.quantity} ${item.unit}`, item.id === transaction.items[0]?.id ? transaction.deliveryInfo || '' : '', cols));
    } else {
      line(padRow(`  ${item.quantity} ${item.unit} x ${formatRp(item.price)}`, formatRp(item.price * item.quantity), cols));
    }
  }

  sep();

  if (isRefund) {
    const rawTotal = transaction.total - (transaction.discount || 0) + (transaction.tax || 0);
    const refundFeeAmount = Math.max(0, transaction.refundFee || 0);
    const netRefundTotal = Math.max(0, rawTotal - refundFeeAmount);
    if (refundFeeAmount > 0) {
      line(padRow('Nilai Barang', formatRp(rawTotal), cols));
      line(padRow('Biaya Refund', `-${formatRp(refundFeeAmount)}`, cols));
    }
    push([ESC, 0x45, 0x01]);
    line(padRow('TOTAL REFUND', formatRp(netRefundTotal), cols));
    push([ESC, 0x45, 0x00]);
    line(padRow('Metode', transaction.refundMethod === 'deposit' ? 'DEPOSIT' : 'CASH TUNAI', cols));
    if (transaction.refundMethod === 'deposit' && transaction.depositCode) {
      line(padRow('Kode Deposit', transaction.depositCode, cols));
    }
    if (transaction.refundReason) {
      sep();
      line('Keterangan Refund:');
      for (const l of wrapText(transaction.refundReason, cols)) line(l);
    }
    sep();
    if (settings.invoiceNotes) {
      for (const l of wrapText(settings.invoiceNotes, cols)) line(l);
    }
  } else if (!isDelivery) {
    const grandTotal = transaction.total - (transaction.discount || 0) + (transaction.tax || 0);
    line(padRow('Jumlah', formatRp(transaction.total), cols));
    if (transaction.discount && transaction.discount > 0) {
      line(padRow('Diskon', `-${formatRp(transaction.discount)}`, cols));
    }
    if (transaction.tax && transaction.tax > 0) {
      line(padRow(`Pajak${transaction.taxRate ? ` (${transaction.taxRate}%)` : ''}`, `+${formatRp(transaction.tax)}`, cols));
    }
    push([ESC, 0x45, 0x01]);
    line(padRow('TOTAL', formatRp(grandTotal), cols));
    push([ESC, 0x45, 0x00]);
    if (transaction.depositUsedAmount && transaction.depositUsedAmount > 0) {
      line(padRow(`Deposit${transaction.depositUsedCode ? ` (${transaction.depositUsedCode})` : ''}`, `-${formatRp(transaction.depositUsedAmount)}`, cols));
    }
    line(padRow('Bayar / DP', formatRp(transaction.downPayment || 0), cols));
    if (transaction.restPayment > 0) {
      line(padRow('Sisa Tagihan', formatRp(transaction.restPayment), cols));
    } else if ((transaction.downPayment || 0) + (transaction.depositUsedAmount || 0) > grandTotal) {
      line(padRow('Kembalian', formatRp((transaction.downPayment || 0) + (transaction.depositUsedAmount || 0) - grandTotal), cols));
    }
    line(padRow('Status', transaction.status === 'Completed' ? 'LUNAS' : transaction.status === 'Voided' ? 'BATAL' : 'BELUM LUNAS', cols));
    sep();
    if (settings.bankInfo) {
      for (const l of wrapText(settings.bankInfo, cols)) line(l);
      sep();
    }
    if (settings.invoiceNotes) {
      for (const l of wrapText(settings.invoiceNotes, cols)) line(l);
    }
  } else if (transaction.notes) {
    line('Catatan:');
    for (const l of wrapText(transaction.notes, cols)) line(l);
  }

  push([ESC, 0x61, 0x01]); // Center
  if (settings.slogan) {
    line('');
    line(settings.slogan);
  }
  push([LF, LF, LF, LF]);

  if (settings.printerConfig?.autoCut !== false) {
    push([GS, 0x56, 0x01]); // Partial cut
  }

  return new Uint8Array(bytes);
}

// =========================================================================
// 6. UNIFIED DIRECT PRINT HELPERS
// =========================================================================

export async function printTestDirect(settings: StoreSettings): Promise<void> {
  const cfg = settings.printerConfig || { mode: 'browser' };
  const widthMm = cfg.thermalWidth || 58;

  if (cfg.mode === 'desktop') {
    await printTestViaDesktop(cfg.selectedPrinterName, settings.name || 'KasirPro Elite');
    return;
  }

  if (cfg.mode === 'browser') {
    triggerBrowserTestPrint();
    return;
  }

  const bytes = buildEscPosTestReceipt(settings, widthMm);
  if (cfg.mode === 'webusb') {
    await writeBytesToUsb(bytes, cfg);
  } else if (cfg.mode === 'webbluetooth') {
    await writeBytesToBluetooth(bytes);
  } else {
    triggerBrowserTestPrint();
  }
}

export async function printTransactionDirect(
  transaction: Transaction,
  settings: StoreSettings,
  paperSize: PaperSize,
  invoiceType: InvoiceType,
  captureDataUrls: () => Promise<string[]>,
  customWidth?: number,
  customHeight?: number
): Promise<void> {
  const cfg = settings.printerConfig || { mode: 'browser' };
  const widthMm = cfg.thermalWidth || 58;

  if (cfg.mode === 'desktop') {
    const dataUrls = await captureDataUrls();
    if (!dataUrls || dataUrls.length === 0) {
      throw new Error('Gagal menyiapkan gambar nota untuk dicetak.');
    }
    await printImageViaDesktop(
      cfg.selectedPrinterName,
      dataUrls,
      paperSize,
      cfg.autoPrintDirect !== false,
      customWidth,
      customHeight,
      settings.paperOrientation || 'portrait',
      Boolean(settings.paperFullPage)
    );
    return;
  }

  const bytes = buildEscPosReceipt(transaction, settings, invoiceType, widthMm);
  if (cfg.mode === 'webusb') {
    await writeBytesToUsb(bytes, cfg);
  } else if (cfg.mode === 'webbluetooth') {
    await writeBytesToBluetooth(bytes);
  }
}

export function getActivePrinterLabel(config?: PrinterConfig): string {
  if (!config || config.mode === 'browser') return 'Dialog Browser';
  if (config.mode === 'desktop') return config.selectedPrinterName || 'Driver Windows (Default)';
  if (config.mode === 'webusb') return config.usbDeviceName || 'Thermal USB';
  if (config.mode === 'webbluetooth') return config.bluetoothDeviceName || 'Thermal Bluetooth';
  return 'Dialog Browser';
}
