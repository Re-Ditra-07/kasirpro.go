
import React from 'react';
import { Transaction, StoreSettings, PaperSize, InvoiceType } from '../types';
import { translations } from '../translations';
import { formatWarrantyDuration, formatWarrantyDate, calculateWarrantyExpiry } from '../utils/warranty';

interface PrintInvoiceProps {
  transaction: Transaction;
  settings: StoreSettings;
  paperSize?: PaperSize;
  invoiceType?: InvoiceType;
  customWidth?: number;
  customHeight?: number;
  t: any;
}

const PrintInvoice: React.FC<PrintInvoiceProps> = ({ 
  transaction, 
  settings, 
  paperSize = 'A4',
  invoiceType = 'main',
  customWidth,
  customHeight,
  t
}) => {
  const invoiceLang = settings.invoiceLanguage || (settings.language === 'en' ? 'en' : 'id');
  const it = translations[invoiceLang] || t;

  const formatCurrency = (val: number) => 
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);

  const actualWidth = customWidth || settings.savedCustomSize?.width || 100;
  const actualHeight = customHeight || settings.savedCustomSize?.height || 150;

  const isThermal = paperSize === 'Thermal' || paperSize === 'Thermal50' || (paperSize === 'Custom' && actualWidth < 110);
  const isLarge = paperSize === 'A4' || paperSize === 'A5' || (paperSize === 'Custom' && actualWidth >= 110);
  const isDelivery = invoiceType === 'delivery';

  const warrantedItems = transaction.items.filter(
    item => item.id !== 'SHIPPING_FEE' && item.warrantyDuration && item.warrantyDuration > 0
  );
  const hasInvoiceWarranty = Boolean(
    transaction.warrantyEnabled && transaction.warrantyDuration && transaction.warrantyDuration > 0
  );
  const showWarrantyPerItem = warrantedItems.length >= 2 || (warrantedItems.length === 1 && hasInvoiceWarranty);
  const headerWarranty = !showWarrantyPerItem
    ? (hasInvoiceWarranty
        ? {
            duration: transaction.warrantyDuration!,
            unit: transaction.warrantyUnit || 'day',
            validUntil: transaction.warrantyValidUntil || calculateWarrantyExpiry(transaction.date, transaction.warrantyDuration!, transaction.warrantyUnit || 'day')
          }
        : warrantedItems.length === 1
          ? {
              duration: warrantedItems[0].warrantyDuration!,
              unit: warrantedItems[0].warrantyUnit || 'day',
              validUntil: warrantedItems[0].warrantyValidUntil || calculateWarrantyExpiry(transaction.date, warrantedItems[0].warrantyDuration!, warrantedItems[0].warrantyUnit || 'day')
            }
          : null)
    : (hasInvoiceWarranty && warrantedItems.length === 1
        ? {
            duration: transaction.warrantyDuration!,
            unit: transaction.warrantyUnit || 'day',
            validUntil: transaction.warrantyValidUntil || calculateWarrantyExpiry(transaction.date, transaction.warrantyDuration!, transaction.warrantyUnit || 'day')
          }
        : null);

  const containerStyle: React.CSSProperties = {
    width: paperSize === 'A4' ? '210mm' : 
           paperSize === 'A5' ? '148mm' : 
           paperSize === 'Thermal' ? '80mm' : 
           paperSize === 'Thermal50' ? '50mm' : 
           `${actualWidth}mm`,
    minHeight: paperSize === 'A4' ? '148.5mm' : 
               paperSize === 'Custom' ? `${actualHeight}mm` : 'auto',
    position: 'relative' as 'relative',
    overflow: 'hidden' as 'hidden',
    backgroundColor: 'white'
  };

  return (
    <div style={containerStyle} className={`invoice-paper text-black font-calibri leading-tight mx-auto border border-transparent ${isThermal ? 'p-1 text-[8px]' : 'p-8 text-sm'}`}>
      <style>
        {`
          @media print {
            @page {
              size: ${
                paperSize === 'A4' ? '210mm 297mm' :
                paperSize === 'A5' ? '148mm 210mm' :
                paperSize === 'Thermal' ? '80mm auto' :
                paperSize === 'Thermal50' ? '50mm auto' :
                `${actualWidth}mm ${actualHeight}mm`
              };
              margin: ${isThermal ? '0' : '5mm'};
            }
            body {
              margin: 0;
              padding: 0;
            }
          }
        `}
      </style>
      
      {/* CAP LUNAS / BATAL */}
      {transaction.status === 'Completed' && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-50 select-none overflow-hidden">
          {settings.paidStampUrl ? (
            <img 
              src={settings.paidStampUrl} 
              alt="Cap Lunas" 
              className={`${
                paperSize === 'Thermal50' ? 'w-32 h-auto' :
                paperSize === 'Thermal' ? 'w-48 h-auto' :
                'w-64 h-auto'
              } opacity-20 transform -rotate-12 object-contain`}
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="opacity-10 transform -rotate-12 border-[6px] border-green-500 text-green-500 font-black px-6 py-3 rounded-2xl text-6xl tracking-[0.2em]">
              {it.paid_stamp}
            </div>
          )}
        </div>
      )}
      {transaction.status === 'Voided' && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-50 select-none overflow-hidden">
          <div className="opacity-10 transform -rotate-12 border-[6px] border-red-500 text-red-500 font-black px-6 py-3 rounded-2xl text-6xl tracking-[0.2em]">
            {it.void_stamp}
          </div>
        </div>
      )}

      {/* Header Section */}
      <div className={`flex items-start justify-between mb-2 ${isThermal ? 'flex-col items-center text-center' : ''}`}>
        <div className={`flex gap-4 ${isThermal ? 'flex-col items-center' : 'items-start'}`}>
          {!isThermal && (
            <div className="w-16 h-16 overflow-hidden flex items-center justify-center">
              {settings.logoUrl ? (
                  <img src={settings.logoUrl} alt="Logo" className="w-full h-full object-contain" />
              ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <svg width="100%" height="100%" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <circle cx="50" cy="50" r="48" fill="#1e293b"/>
                      <rect x="25" y="40" width="50" height="40" rx="4" fill="white" stroke="#0f172a" strokeWidth="4"/>
                      <rect x="32" y="48" width="36" height="18" rx="2" fill="#cbd5e1"/>
                      <path d="M40 30V40H60V30H40Z" fill="white" stroke="#0f172a" strokeWidth="3"/>
                      <path d="M65 45L75 55L92 32" stroke="#22c55e" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
              )}
            </div>
          )}
          <div className={isThermal ? 'text-center' : 'text-left'}>
            <h1 className={`${isThermal ? 'text-[12px]' : 'text-2xl'} font-black uppercase tracking-tighter leading-none mb-1 text-slate-900`}>{settings.name}</h1>
            <p className={`${isThermal ? 'text-[7px]' : 'text-[10px]'} text-slate-600 italic mb-0.5`}>{settings.address}</p>
            <p className={`${isThermal ? 'text-[8px]' : 'text-xs'} font-bold text-slate-800`}>WA: {settings.phone}</p>
          </div>
        </div>
        <div className={`${isThermal ? 'w-full mt-2 pt-2 border-t border-dashed border-slate-300' : 'text-right pt-4'}`}>
          <h2 className={`${isThermal ? 'text-lg' : 'text-4xl'} font-black text-slate-900 uppercase tracking-tighter select-none leading-tight mb-1`}>
            {isDelivery ? it.delivery_label : it.invoice_label}
          </h2>
          <p className="font-mono text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">{transaction.id}</p>
        </div>
      </div>

      {/* Info Section - Customer on the LEFT */}
      <div className={`flex justify-between items-start mb-2 ${isThermal ? 'flex-col gap-4 text-left' : ''}`}>
        <div className="space-y-1 text-left flex-1">
          <p className="uppercase text-[9px] font-black text-slate-300 tracking-[0.2em]">{it.to_label}</p>
          <p className={`${isThermal ? 'text-sm' : 'text-xl'} font-black text-slate-900 leading-none`}>{transaction.customerName || '-'}</p>
          <p className={`${isThermal ? 'text-[10px]' : 'text-base'} text-slate-500 font-medium tracking-tight`}>{transaction.customerPhone || '-'}</p>
        </div>
        
        <div className={`${isThermal ? 'w-full' : 'flex flex-col items-end text-right'} flex-shrink-0`}>
          <div className="inline-grid grid-cols-[auto_auto] gap-x-4 gap-y-1 text-[9px]">
            <span className="font-black text-slate-300 uppercase text-right">{it.date_label}</span>
            <span className="font-black text-slate-900 text-left uppercase text-xs">
                {new Date(transaction.date).toLocaleDateString(invoiceLang === 'id' ? 'id-ID' : 'en-US', { day: '2-digit', month: 'short', year: 'numeric' })}
            </span>
            {settings.enableDelivery !== false && (
              <>
                <span className="font-black text-slate-300 uppercase text-right">{it.via_label}</span>
                <span className="font-black text-slate-900 text-left uppercase text-xs">{transaction.expedition}</span>
              </>
            )}
          </div>
          {headerWarranty && (
            <div className={`mt-1 flex items-center gap-2 ${isThermal ? 'justify-start' : 'justify-end'} text-[9px]`}>
              <span className="font-black text-slate-300 uppercase">{it.warranty_label || 'GARANSI:'}</span>
              <span className="font-black text-slate-900 uppercase text-xs flex items-center gap-1.5 whitespace-nowrap">
                <span>{formatWarrantyDuration(headerWarranty.duration, headerWarranty.unit, invoiceLang)}</span>
                {headerWarranty.validUntil && (
                  <span className="text-emerald-600 font-bold text-[9px] tracking-tight">
                    ({it.warranty_until_label || 'BERLAKU S/D:'} {formatWarrantyDate(headerWarranty.validUntil, invoiceLang)})
                  </span>
                )}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Table Section */}
      <table className="w-full border-collapse mb-6">
        <thead>
          <tr>
            <th className={`border-y-2 border-dashed border-slate-900 pt-1 pb-2.5 px-1 text-center font-black uppercase tracking-wider w-8 ${isThermal ? 'text-[10px]' : 'text-[13px]'}`}>NO</th>
            <th className={`border-y-2 border-dashed border-slate-900 pt-1 pb-2.5 px-2 text-center font-black uppercase tracking-wider ${isThermal ? 'text-[10px]' : 'text-[13px]'}`}>{it.product_name}</th>
            <th className={`border-y-2 border-dashed border-slate-900 pt-1 pb-2.5 px-1 text-center font-black uppercase tracking-wider ${isThermal ? 'text-[10px]' : 'text-[13px]'}`}>{it.qty}</th>
            <th className={`border-y-2 border-dashed border-slate-900 pt-1 pb-2.5 px-1 text-center font-black uppercase tracking-wider ${isThermal ? 'text-[10px]' : 'text-[13px]'}`}>{it.sat}</th>
            {isDelivery && <th className={`border-y-2 border-dashed border-slate-900 pt-1 pb-2.5 px-1 text-center font-black uppercase tracking-wider ${isThermal ? 'text-[10px]' : 'text-[13px]'}`}>{it.delivery_info}</th>}
            {!isDelivery && isLarge && <th className={`border-y-2 border-dashed border-slate-900 pt-1 pb-2.5 px-1 text-center font-black uppercase ${isThermal ? 'text-[10px]' : 'text-[13px]'}`}>{it.price}</th>}
            {!isDelivery && <th className={`border-y-2 border-dashed border-slate-900 pt-1 pb-2.5 px-1 text-center font-black uppercase ${isThermal ? 'text-[10px]' : 'text-[13px]'}`}>{it.total}</th>}
          </tr>
        </thead>
        <tbody>
          {transaction.items.map((item, index) => {
            const isLastRow = index === transaction.items.length - 1;
            const borderClass = isLastRow ? 'border-b-2 border-dashed border-slate-900' : '';
            return (
              <tr 
                key={item.id} 
                className={`${isThermal ? 'text-[9px]' : 'text-xs'} align-top`}
              >
                <td className={`pt-0.5 pb-2.5 px-1 text-center font-bold text-slate-400 ${borderClass}`}>{index + 1}</td>
                <td className={`pt-0.5 pb-2.5 px-2 text-left ${borderClass}`}>
                  <p className="font-black text-slate-900 uppercase tracking-tight">{item.name}</p>
                  {showWarrantyPerItem && item.id !== 'SHIPPING_FEE' && item.warrantyDuration && item.warrantyDuration > 0 && (
                    <p className={`${isThermal ? 'text-[7px]' : 'text-[9px]'} font-bold text-emerald-700 mt-0.5 leading-tight tracking-tight uppercase`}>
                      {it.warranty_label || 'GARANSI:'} {formatWarrantyDuration(item.warrantyDuration, item.warrantyUnit || 'day', invoiceLang)} • {it.warranty_start_label || 'MULAI:'} {formatWarrantyDate(transaction.date, invoiceLang)} {it.warranty_end_label || 'S/D:'} {formatWarrantyDate(item.warrantyValidUntil || calculateWarrantyExpiry(transaction.date, item.warrantyDuration, item.warrantyUnit || 'day'), invoiceLang)}
                    </p>
                  )}
                </td>
                <td className={`pt-0.5 pb-2.5 px-1 text-center font-black text-slate-900 ${borderClass}`}>{item.quantity}</td>
                <td className={`pt-0.5 pb-2.5 px-1 text-center uppercase text-slate-400 font-bold text-[8px] ${borderClass}`}>{item.unit}</td>
                {isDelivery && (
                  <td className={`pt-0.5 pb-2.5 px-1 text-center text-slate-700 font-bold text-[9px] uppercase leading-tight max-w-[120px] ${borderClass}`}>
                    {index === 0 ? (transaction.deliveryInfo || '-') : '-'}
                  </td>
                )}
                {!isDelivery && isLarge && (
                  <td className={`pt-0.5 pb-2.5 px-1 text-center text-slate-500 font-medium ${borderClass}`}>
                    {formatCurrency(item.price)}
                  </td>
                )}
                {!isDelivery && (
                  <td className={`pt-0.5 pb-2.5 px-1 text-center font-black text-slate-900 ${borderClass}`}>
                    {formatCurrency(item.price * item.quantity)}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Summary Section */}
      {!isDelivery && (
        <div className={`flex gap-6 mb-8 ${isThermal ? 'flex-col' : 'justify-between items-start'}`}>
          <div className="flex-1">
            <div className="bg-slate-50/50 p-4 rounded-xl border-2 border-dashed border-slate-200">
              <p className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-300 mb-2">{it.payment_label}</p>
              <p className="text-[10px] italic leading-relaxed text-slate-600 font-bold whitespace-pre-wrap">{settings.bankInfo}</p>
            </div>
            <div className="mt-4 space-y-1">
              <p className={`font-black text-slate-900 uppercase tracking-widest ${isThermal ? 'text-[9px]' : 'text-xs'}`}>{it.notes_label}</p>
              <p className="font-bold text-slate-800 text-[10px] italic">{settings.invoiceNotes}</p>
            </div>
          </div>
          
          <div className={`${isThermal ? 'w-full' : 'w-72'} space-y-0.5 ${isThermal ? 'text-[9px]' : 'text-xs'}`}>
            {/* Jumlah */}
            <div className="flex justify-between items-center text-slate-500 font-bold uppercase tracking-wider">
              <span>{it.total_items_label || 'Jumlah'}</span>
              <span>{formatCurrency(transaction.total)}</span>
            </div>

            {/* Total Diskon */}
            {transaction.discount !== undefined && transaction.discount > 0 && (
              <div className="flex justify-between items-center text-amber-600 font-bold uppercase tracking-wider">
                <span>{it.total_discount_label || it.discount || 'Total Diskon'}</span>
                <span>-{formatCurrency(transaction.discount)}</span>
              </div>
            )}

            {/* Pajak */}
            {((transaction.tax !== undefined && transaction.tax > 0) || (transaction.taxRate !== undefined && transaction.taxRate > 0)) && (
              <div className="flex justify-between items-center text-blue-600 font-bold uppercase tracking-wider">
                <span>{it.total_tax_label || 'Pajak'}{transaction.taxRate ? ` (${transaction.taxRate}%)` : ''}</span>
                <span>+{formatCurrency(transaction.tax || 0)}</span>
              </div>
            )}

            {/* Total Pembayaran (Total Barang - Diskon + Pajak) tanpa garis */}
            <div className="flex justify-between items-center text-slate-900 font-black uppercase tracking-wider">
              <span className={isThermal ? 'text-[10px]' : 'text-xs'}>{it.total_payment_label || 'Total Pembayaran'}</span>
              <span className={isThermal ? 'text-xs' : 'text-sm'}>
                {formatCurrency(transaction.total - (transaction.discount || 0) + (transaction.tax || 0))}
              </span>
            </div>

            {/* DP / Pembayaran */}
            <div className="flex justify-between items-center text-emerald-600 font-bold uppercase tracking-wider">
              <span>{it.dp || 'DP / Pembayaran'}</span>
              <span>{formatCurrency(transaction.downPayment || 0)}</span>
            </div>

            {/* Sisa Pembayaran */}
            {transaction.restPayment > 0 && (
              <div className="flex justify-between items-center text-red-600 font-black uppercase tracking-wider">
                <span>{it.rest || 'Sisa Tagihan'}</span>
                <span>{formatCurrency(transaction.restPayment || 0)}</span>
              </div>
            )}

            {/* Kembalian */}
            {(transaction.downPayment || 0) > (transaction.total - (transaction.discount || 0) + (transaction.tax || 0)) && (
              <div className="flex justify-between items-center text-emerald-600 font-black uppercase tracking-wider">
                <span>{it.change || 'Kembalian'}</span>
                <span>{formatCurrency((transaction.downPayment || 0) - (transaction.total - (transaction.discount || 0) + (transaction.tax || 0)))}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {isDelivery && (
        <div className="mb-8 grid grid-cols-2 gap-6">
           <div className="space-y-4">
              <div className="pt-2">
                <p className={`font-black text-slate-900 uppercase tracking-widest ${isThermal ? 'text-[9px]' : 'text-xs'}`}>{it.notes_label || 'Catatan'}</p>
                <p className="font-bold text-slate-800 text-[10px] italic whitespace-pre-wrap">{transaction.notes || '-'}</p>
              </div>
           </div>
           <div className="bg-slate-50/50 p-4 rounded-xl border-2 border-dashed border-slate-200">
              <p className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-300 mb-2">{it.attention_label}</p>
              <ul className="text-[9px] italic leading-tight text-slate-600 font-bold space-y-1">
                {invoiceLang === 'id' ? (
                  <>
                    <li>1. Surat Jalan ini merupakan bukti resmi penerimaan barang</li>
                    <li>2. Surat Jalan ini bukan bukti penjualan</li>
                    <li>3. Surat Jalan ini akan dilengkapi Invoice sebagai bukti penjualan</li>
                  </>
                ) : (
                  <>
                    <li>1. This Delivery Note is official proof of goods receipt</li>
                    <li>2. This Delivery Note is not proof of sale</li>
                    <li>3. This Delivery Note will be followed by an Invoice as proof of sale</li>
                  </>
                )}
              </ul>
            </div>
        </div>
      )}



      {!isThermal && (
        <div className="mt-8 flex justify-between text-center text-xs">
          <div className="w-40">
            <p className="font-black text-slate-800 uppercase tracking-widest mb-12">
              {isDelivery ? it.recipient_label : it.regards_label}
            </p>
            <p className="text-slate-900 font-bold opacity-30">........................................</p>
          </div>
          {isDelivery && (
            <div className="w-40">
              <p className="font-black text-slate-800 uppercase tracking-widest mb-12">{it.shipping_label}</p>
              <p className="text-slate-900 font-bold opacity-30">........................................</p>
            </div>
          )}
          <div className="w-40">
            <p className="font-black text-slate-800 uppercase tracking-widest mb-12">
              {isDelivery ? it.regards_label : it.customer}
            </p>
            <p className="text-slate-900 font-bold opacity-30">........................................</p>
          </div>
        </div>
      )}

      <div className="mt-4 text-center opacity-40">
        <p className="text-[9px] text-slate-400 font-black uppercase tracking-[0.5em] leading-none">
          {settings.slogan}
        </p>
      </div>
    </div>
  );
};

export default PrintInvoice;
