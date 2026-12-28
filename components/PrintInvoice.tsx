import React from 'react';
import { Transaction, StoreSettings, PaperSize, InvoiceType, InvoiceTheme } from '../types';
import { translations } from '../translations';
import { formatWarrantyDuration, formatWarrantyDate, calculateWarrantyExpiry } from '../utils/warranty';
import { normalizeInvoiceTheme, resolveModernPalette } from '../utils/invoiceThemes';
import { resolvePaperDimensions } from '../utils/paper';
import { paginateInvoiceItems } from '../utils/invoicePagination';
import { cleanCustomerName } from '../utils/deposit';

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
  t,
}) => {
  const invoiceLang = settings.invoiceLanguage || (settings.language === 'en' ? 'en' : 'id');
  const it = translations[invoiceLang] || t;
  const activeTheme: InvoiceTheme = normalizeInvoiceTheme(settings.invoiceTheme);
  const mp = resolveModernPalette(settings.invoiceThemeColors);

  const isDefault = activeTheme === 'default';
  const isModern = activeTheme === 'modern';
  const isMinimal = activeTheme === 'minimal';

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);

  const orientation = settings.paperOrientation || 'portrait';
  const activePaperSize: PaperSize = (paperSize || 'A4') as PaperSize;
  const dims = resolvePaperDimensions(
    activePaperSize,
    orientation,
    customWidth,
    customHeight,
    Boolean(settings.paperFullPage)
  );
  const actualWidth = dims.widthMm;

  const isThermal =
    paperSize === 'Thermal' ||
    paperSize === 'Thermal50' ||
    (paperSize === 'Custom' && actualWidth < 110);
  const isThermal50 =
    paperSize === 'Thermal50' || (paperSize === 'Custom' && actualWidth <= 60);
  const isLarge =
    paperSize === 'A4' ||
    paperSize === 'A5' ||
    (paperSize === 'Custom' && actualWidth >= 110);
  const isDelivery = !transaction.isRefund && invoiceType === 'delivery';
  const isRefund = Boolean(transaction.isRefund);

  const displayCustomerName = cleanCustomerName(transaction.customerName) || '-';

  const warrantedItems = transaction.items.filter(
    (item) =>
      item.id !== 'SHIPPING_FEE' && item.warrantyDuration && item.warrantyDuration > 0
  );
  const hasInvoiceWarranty = Boolean(
    transaction.warrantyEnabled &&
      transaction.warrantyDuration &&
      transaction.warrantyDuration > 0
  );
  const showWarrantyPerItem =
    !isRefund &&
    (warrantedItems.length >= 2 ||
      (warrantedItems.length === 1 && hasInvoiceWarranty));
  const headerWarranty = !isRefund
    ? !showWarrantyPerItem
      ? hasInvoiceWarranty
        ? {
            duration: transaction.warrantyDuration!,
            unit: transaction.warrantyUnit || 'day',
            validUntil:
              transaction.warrantyValidUntil ||
              calculateWarrantyExpiry(
                transaction.date,
                transaction.warrantyDuration!,
                transaction.warrantyUnit || 'day'
              ),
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
            calculateWarrantyExpiry(
              transaction.date,
              transaction.warrantyDuration!,
              transaction.warrantyUnit || 'day'
            ),
        }
      : null
    : null;

  const grandTotal =
    transaction.total - (transaction.discount || 0) + (transaction.tax || 0);
  const depositUsedAmount = Math.max(0, transaction.depositUsedAmount || 0);
  const totalPaidAndDeposit = (transaction.downPayment || 0) + depositUsedAmount;

  const pages = paginateInvoiceItems(transaction.items, {
    paperSize: activePaperSize,
    dims,
    isThermal,
    isDelivery,
    showWarrantyPerItem,
    hasDiscountOrTax: Boolean(
      (transaction.discount && transaction.discount > 0) ||
        (transaction.tax && transaction.tax > 0) ||
        (transaction.taxRate && transaction.taxRate > 0)
    ),
    hasDepositUsed: depositUsedAmount > 0,
    isDepositRefund: Boolean(isRefund && transaction.refundMethod === 'deposit'),
  });

  // Explicit theme-specific inline style helpers (protected from Dark Mode overrides)
  const headerWrapperStyle: React.CSSProperties | undefined = isDefault
    ? undefined
    : isThermal
    ? {
        borderBottom: isMinimal ? '1px solid #cbd5e1' : `2px solid ${mp.primary}`,
        paddingBottom: '6px',
        marginBottom: '8px',
      }
    : isModern
    ? {
        backgroundColor: isRefund ? '#fff1f2' : mp.primarySoft,
        borderRadius: '10px',
        padding: '14px 18px',
        border: `1px solid ${isRefund ? '#fecdd3' : mp.primaryBorder}`,
        marginBottom: '16px',
      }
    : {
        borderBottom: '1px solid #cbd5e1',
        paddingBottom: '14px',
        marginBottom: '14px',
      };

  const thStyle: React.CSSProperties | undefined = isDefault
    ? undefined
    : isThermal
    ? isMinimal
      ? {
          borderTop: '1px solid #0f172a',
          borderBottom: '1px solid #0f172a',
          color: '#334155',
          backgroundColor: 'transparent',
        }
      : {
          borderTop: `1.5px solid ${isRefund ? '#e11d48' : mp.primary}`,
          borderBottom: `1.5px solid ${isRefund ? '#e11d48' : mp.primary}`,
          color: isRefund ? '#be123c' : mp.primary,
          backgroundColor: isRefund ? '#fff1f2' : mp.primarySoft,
        }
    : isMinimal
    ? {
        borderTop: '1px solid #0f172a',
        borderBottom: '1px solid #0f172a',
        color: '#334155',
        backgroundColor: 'transparent',
      }
    : {
        backgroundColor: isRefund ? '#be123c' : mp.primary,
        color: '#ffffff',
        borderTop: `1px solid ${isRefund ? '#be123c' : mp.primary}`,
        borderBottom: `1px solid ${isRefund ? '#be123c' : mp.primary}`,
      };

  const getRowBorderStyle = (
    isLastRow: boolean
  ): React.CSSProperties | undefined => {
    if (isDefault) return undefined;
    if (isLastRow) {
      return {
        borderBottom: isMinimal
          ? '1px solid #0f172a'
          : `2px solid ${isRefund ? '#fb7185' : mp.secondary}`,
      };
    }
    return {
      borderBottom: `1px solid ${isModern ? mp.primaryBorder : '#e2e8f0'}`,
    };
  };

  const infoBoxStyle: React.CSSProperties | undefined = isDefault
    ? undefined
    : isMinimal
    ? {
        backgroundColor: '#ffffff',
        border: '1px solid #cbd5e1',
        borderRadius: '8px',
      }
    : {
        backgroundColor: isRefund ? '#fff1f2' : mp.secondarySoft,
        border: `1px solid ${isRefund ? '#fecdd3' : mp.secondaryBorder}`,
        borderLeft: `4px solid ${isRefund ? '#e11d48' : mp.secondary}`,
        borderRadius: '8px',
      };

  const totalRowStyle: React.CSSProperties | undefined = isDefault
    ? undefined
    : isMinimal
    ? {
        backgroundColor: '#f8fafc',
        borderTop: '1px solid #0f172a',
        borderBottom: '1px solid #0f172a',
        padding: isThermal50 ? '5px 7px' : '8px 10px',
        color: '#0f172a',
        lineHeight: '1.2',
      }
    : {
        backgroundColor: isRefund ? '#ffe4e6' : mp.secondarySoft,
        color: isRefund ? '#9f1239' : mp.secondaryDark,
        borderRadius: '8px',
        padding: isThermal50 ? '6px 8px' : '8px 12px',
        border: `1px solid ${isRefund ? '#fda4af' : mp.secondaryBorder}`,
        lineHeight: '1.2',
      };

  const tableBorderHeaderClass = isDefault
    ? 'border-y-2 border-dashed border-slate-900'
    : '';

  const headerTitleText = isRefund
    ? invoiceLang === 'en'
      ? 'REFUND NOTE'
      : 'NOTA REFUND'
    : isDelivery
    ? it.delivery_label
    : it.invoice_label;

  return (
    <div className="invoice-pages-stack flex flex-col gap-6 print:block print:gap-0">
      <style>
        {`
          @media print {
            @page {
              size: ${isThermal ? `${dims.widthMm}mm auto` : `${dims.widthMm}mm ${dims.heightMm}mm`};
              margin: 0;
            }
            html, body {
              margin: 0 !important;
              padding: 0 !important;
            }
            .invoice-paper-break {
              page-break-after: always !important;
              break-after: page !important;
            }
          }
        `}
      </style>

      {pages.map((page) => {
        const isMultiPage = page.totalPages > 1;
        const pagePadding = isThermal50 ? '6px' : isThermal ? '8px' : '32px';
        const containerStyle: React.CSSProperties = {
          width: `${dims.widthMm}mm`,
          minWidth: `${dims.widthMm}mm`,
          maxWidth: `${dims.widthMm}mm`,
          minHeight: !page.isLastPage ? `${dims.heightMm}mm` : dims.minCssHeight,
          height: !page.isLastPage ? `${dims.heightMm}mm` : undefined,
          padding: pagePadding,
          margin: 0,
          boxSizing: 'border-box',
          position: 'relative',
          overflow: 'hidden',
          backgroundColor: '#ffffff',
          display: 'flex',
          flexDirection: 'column',
        };

        return (
          <div
            key={page.pageNumber}
            style={containerStyle}
            className={`invoice-paper ${!page.isLastPage ? 'invoice-paper-break' : ''} text-black font-calibri leading-snug mx-auto ${
              isThermal50
                ? 'text-[8px]'
                : isThermal
                ? 'text-[8px]'
                : 'text-sm'
            }`}
          >
            {/* CAP LUNAS / BATAL / REFUND — hanya di lembar terakhir */}
            {page.isLastPage && isRefund && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-50 select-none overflow-hidden">
                <div className="opacity-15 transform -rotate-12 border-[6px] border-rose-500 text-rose-500 font-black px-6 py-3 rounded-2xl text-6xl tracking-[0.2em]">
                  REFUND
                </div>
              </div>
            )}
            {page.isLastPage && !isRefund && transaction.status === 'Completed' && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-50 select-none overflow-hidden">
                {settings.paidStampUrl ? (
                  <img
                    src={settings.paidStampUrl}
                    alt="Cap Lunas"
                    className={`${
                      paperSize === 'Thermal50'
                        ? 'w-32 h-auto'
                        : paperSize === 'Thermal'
                        ? 'w-48 h-auto'
                        : 'w-64 h-auto'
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
            {page.isLastPage && !isRefund && transaction.status === 'Voided' && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-50 select-none overflow-hidden">
                <div className="opacity-10 transform -rotate-12 border-[6px] border-red-500 text-red-500 font-black px-6 py-3 rounded-2xl text-6xl tracking-[0.2em]">
                  {it.void_stamp}
                </div>
              </div>
            )}

            {/* Header Section — Logo, Identitas Toko, Judul & Nomor Nota muncul di SEMUA lembar */}
            <div
              style={{ width: '100%', boxSizing: 'border-box', ...headerWrapperStyle }}
              className={`w-full flex items-start justify-between ${isDefault ? 'mb-2' : ''} ${
                isThermal ? 'flex-col items-center text-center' : ''
              }`}
            >
              <div
                className={`flex gap-4 ${
                  isThermal ? 'flex-col items-center' : 'items-start'
                }`}
              >
                {!isThermal && (
                  <div className="w-16 h-16 overflow-hidden flex items-center justify-center shrink-0">
                    {settings.logoUrl ? (
                      <img
                        src={settings.logoUrl}
                        alt="Logo"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <svg
                          width="100%"
                          height="100%"
                          viewBox="0 0 100 100"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <circle
                            cx="50"
                            cy="50"
                            r="48"
                            fill={isModern ? mp.primary : '#1e293b'}
                          />
                          <rect
                            x="25"
                            y="40"
                            width="50"
                            height="40"
                            rx="4"
                            fill="white"
                            stroke="#0f172a"
                            strokeWidth="4"
                          />
                          <rect
                            x="32"
                            y="48"
                            width="36"
                            height="18"
                            rx="2"
                            fill="#cbd5e1"
                          />
                          <path
                            d="M40 30V40H60V30H40Z"
                            fill="white"
                            stroke="#0f172a"
                            strokeWidth="3"
                          />
                          <path
                            d="M65 45L75 55L92 32"
                            stroke={
                              isModern && mp.useDual ? mp.secondary : '#22c55e'
                            }
                            strokeWidth="10"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>
                    )}
                  </div>
                )}
                <div className={isThermal ? 'text-center' : 'text-left'}>
                  <h1
                    style={isModern ? { color: mp.primaryDark } : undefined}
                    className={`${
                      isThermal ? 'text-[12px]' : 'text-2xl'
                    } font-black uppercase tracking-tighter leading-none mb-1 text-slate-900`}
                  >
                    {settings.name}
                  </h1>
                  <p
                    className={`${
                      isThermal ? 'text-[7px]' : 'text-[10px]'
                    } text-slate-600 italic mb-0.5`}
                  >
                    {settings.address}
                  </p>
                  <p
                    className={`${
                      isThermal ? 'text-[8px]' : 'text-xs'
                    } font-bold text-slate-800`}
                  >
                    WA: {settings.phone}
                  </p>
                </div>
              </div>

              <div
                className={`${
                  isThermal
                    ? 'w-full mt-2 pt-2 border-t border-dashed border-slate-300 flex flex-col items-center gap-1'
                    : `flex flex-col items-end text-right gap-1.5 ${
                        isDefault ? 'pt-3' : 'pt-0.5'
                      }`
                }`}
              >
                <h2
                  style={
                    isDefault
                      ? { margin: 0, lineHeight: '1.05', color: isRefund ? '#be123c' : undefined }
                      : isThermal && isModern
                      ? {
                          backgroundColor: isRefund ? '#be123c' : mp.primary,
                          color: '#ffffff',
                          padding: '4px 10px',
                          borderRadius: '4px',
                          display: 'inline-block',
                          lineHeight: '1.15',
                          margin: 0,
                        }
                      : isModern
                      ? { color: isRefund ? '#be123c' : mp.primary, lineHeight: '1.05', margin: 0 }
                      : { color: isRefund ? '#be123c' : '#334155', lineHeight: '1.05', margin: 0 }
                  }
                  className={`${
                    isThermal50
                      ? 'text-sm'
                      : isThermal
                      ? 'text-lg'
                      : isMinimal
                      ? 'text-3xl tracking-widest'
                      : 'text-4xl tracking-tighter'
                  } font-black text-slate-900 uppercase select-none`}
                >
                  {headerTitleText}
                </h2>
                <div className={`flex items-center gap-1.5 ${isThermal ? 'justify-center' : 'justify-end'}`}>
                  <span
                    style={
                      isModern
                        ? {
                            color: isRefund ? '#be123c' : mp.secondary,
                            backgroundColor: '#ffffff',
                            border: `1px solid ${isRefund ? '#fda4af' : mp.secondaryBorder}`,
                            padding: '4px 10px',
                            borderRadius: '9999px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            lineHeight: '1.1',
                          }
                        : {
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            lineHeight: '1.1',
                          }
                    }
                    className={`font-mono ${
                      isThermal50 ? 'text-[8px]' : 'text-[10px]'
                    } text-slate-400 font-bold uppercase tracking-widest`}
                  >
                    {transaction.id}
                  </span>
                  {isMultiPage && (
                    <span
                      style={{
                        backgroundColor: '#f1f5f9',
                        color: '#475569',
                        border: '1px solid #cbd5e1',
                        padding: '3px 8px',
                        borderRadius: '9999px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        lineHeight: '1.1',
                      }}
                      className="text-[9px] font-black uppercase tracking-wider"
                    >
                      Lembar {page.pageNumber} / {page.totalPages}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Info Customer & Tanggal — HANYA di lembar terakhir */}
            {page.isLastPage && (
              <div
                className={`w-full flex justify-between items-start ${
                  isDefault ? 'mb-2' : 'mb-3'
                } ${isThermal ? 'flex-col gap-3 text-left' : ''}`}
              >
                <div className="space-y-1 text-left flex-1 min-w-0">
                  <p
                    style={isModern ? { color: isRefund ? '#e11d48' : mp.secondary } : undefined}
                    className="uppercase text-[9px] font-black text-slate-300 tracking-[0.2em]"
                  >
                    {it.to_label}
                  </p>
                  <p
                    className={`${
                      isThermal50 ? 'text-xs' : isThermal ? 'text-sm' : 'text-xl'
                    } font-black text-slate-900 leading-snug break-words`}
                  >
                    {displayCustomerName}
                  </p>
                  <p
                    className={`${
                      isThermal50 ? 'text-[9px]' : isThermal ? 'text-[10px]' : 'text-base'
                    } text-slate-500 font-medium tracking-tight`}
                  >
                    {transaction.customerPhone || '-'}
                  </p>
                </div>

                <div
                  className={`${
                    isThermal ? 'w-full' : 'flex flex-col items-end text-right'
                  } flex-shrink-0`}
                >
                  <table className="border-collapse text-[9px]">
                    <tbody>
                      <tr>
                        <td
                          className={`font-black text-slate-300 uppercase pr-3 py-0.5 ${
                            isThermal ? 'text-left' : 'text-right'
                          }`}
                        >
                          {it.date_label}
                        </td>
                        <td
                          className={`font-black text-slate-900 uppercase py-0.5 ${
                            isThermal50 ? 'text-[10px]' : 'text-xs'
                          } text-left`}
                        >
                          {new Date(transaction.date).toLocaleDateString(
                            invoiceLang === 'id' ? 'id-ID' : 'en-US',
                            { day: '2-digit', month: 'short', year: 'numeric' }
                          )}
                        </td>
                      </tr>
                      {isRefund && transaction.refundSourceId && (
                        <tr>
                          <td
                            className={`font-black text-slate-300 uppercase pr-3 py-0.5 ${
                              isThermal ? 'text-left' : 'text-right'
                            }`}
                          >
                            REF. NOTA:
                          </td>
                          <td
                            className={`font-black text-rose-700 uppercase py-0.5 ${
                              isThermal50 ? 'text-[10px]' : 'text-xs'
                            } text-left`}
                          >
                            {transaction.refundSourceId}
                          </td>
                        </tr>
                      )}
                      {!isRefund && settings.enableDelivery !== false && (
                        <tr>
                          <td
                            className={`font-black text-slate-300 uppercase pr-3 py-0.5 ${
                              isThermal ? 'text-left' : 'text-right'
                            }`}
                          >
                            {it.via_label}
                          </td>
                          <td
                            className={`font-black text-slate-900 uppercase py-0.5 ${
                              isThermal50 ? 'text-[10px]' : 'text-xs'
                            } text-left`}
                          >
                            {transaction.expedition}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                  {headerWarranty && (
                    <div
                      className={`mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 ${
                        isThermal ? 'justify-start' : 'justify-end'
                      } text-[9px]`}
                    >
                      <span className="font-black text-slate-300 uppercase">
                        {it.warranty_label || 'GARANSI:'}
                      </span>
                      <span
                        className={`font-black text-slate-900 uppercase ${
                          isThermal50 ? 'text-[9px]' : 'text-xs'
                        } flex flex-wrap items-center gap-1`}
                      >
                        <span>
                          {formatWarrantyDuration(
                            headerWarranty.duration,
                            headerWarranty.unit,
                            invoiceLang
                          )}
                        </span>
                        {headerWarranty.validUntil && (
                          <span className="text-emerald-600 font-bold text-[8.5px] tracking-tight">
                            ({it.warranty_until_label || 'BERLAKU S/D:'}{' '}
                            {formatWarrantyDate(headerWarranty.validUntil, invoiceLang)})
                          </span>
                        )}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Table Section — selalu muncul di tiap lembar */}
            <table
              className={`w-full border-collapse ${page.isLastPage ? 'mb-6' : 'mb-3'} ${
                isThermal50 ? 'table-fixed' : ''
              }`}
            >
              <thead>
                <tr>
                  <th
                    style={{ ...thStyle, lineHeight: '1.2', verticalAlign: 'middle' }}
                    className={`${tableBorderHeaderClass} ${
                      isThermal50
                        ? 'py-1.5 px-0.5 w-[16px] text-[7px]'
                        : isDefault
                        ? 'py-2 px-1 w-8'
                        : 'py-2.5 px-1 w-8'
                    } text-center font-black uppercase tracking-wider ${
                      !isThermal50 && (isThermal ? 'text-[10px]' : 'text-[13px]')
                    }`}
                  >
                    NO
                  </th>
                  <th
                    style={{ ...thStyle, lineHeight: '1.2', verticalAlign: 'middle' }}
                    className={`${tableBorderHeaderClass} ${
                      isThermal50
                        ? 'py-1.5 px-1 text-[7px] text-left'
                        : isDefault
                        ? 'py-2 px-2 text-center'
                        : 'py-2.5 px-2 text-center'
                    } font-black uppercase tracking-wider ${
                      !isThermal50 && (isThermal ? 'text-[10px]' : 'text-[13px]')
                    }`}
                  >
                    {it.product_name}
                  </th>
                  <th
                    style={{ ...thStyle, lineHeight: '1.2', verticalAlign: 'middle' }}
                    className={`${tableBorderHeaderClass} ${
                      isThermal50
                        ? 'py-1.5 px-0.5 w-[20px] text-[7px]'
                        : isDefault
                        ? 'py-2 px-1'
                        : 'py-2.5 px-1'
                    } text-center font-black uppercase tracking-wider ${
                      !isThermal50 && (isThermal ? 'text-[10px]' : 'text-[13px]')
                    }`}
                  >
                    {it.qty}
                  </th>
                  <th
                    style={{ ...thStyle, lineHeight: '1.2', verticalAlign: 'middle' }}
                    className={`${tableBorderHeaderClass} ${
                      isThermal50
                        ? 'py-1.5 px-0.5 w-[22px] text-[7px]'
                        : isDefault
                        ? 'py-2 px-1'
                        : 'py-2.5 px-1'
                    } text-center font-black uppercase tracking-wider ${
                      !isThermal50 && (isThermal ? 'text-[10px]' : 'text-[13px]')
                    }`}
                  >
                    {it.sat}
                  </th>
                  {isDelivery && (
                    <th
                      style={{ ...thStyle, lineHeight: '1.2', verticalAlign: 'middle' }}
                      className={`${tableBorderHeaderClass} ${
                        isThermal50
                          ? 'py-1.5 px-0.5 w-[50px] text-[7px]'
                          : isDefault
                          ? 'py-2 px-1'
                          : 'py-2.5 px-1'
                      } text-center font-black uppercase tracking-wider ${
                        !isThermal50 && (isThermal ? 'text-[10px]' : 'text-[13px]')
                      }`}
                    >
                      {it.delivery_info}
                    </th>
                  )}
                  {!isDelivery && isLarge && (
                    <th
                      style={{ ...thStyle, lineHeight: '1.2', verticalAlign: 'middle' }}
                      className={`${tableBorderHeaderClass} ${
                        isDefault ? 'py-2' : 'py-2.5'
                      } px-1 text-center font-black uppercase ${
                        isThermal ? 'text-[10px]' : 'text-[13px]'
                      }`}
                    >
                      {it.price}
                    </th>
                  )}
                  {!isDelivery && (
                    <th
                      style={{ ...thStyle, lineHeight: '1.2', verticalAlign: 'middle' }}
                      className={`${tableBorderHeaderClass} ${
                        isThermal50
                          ? 'py-1.5 px-0.5 w-[54px] text-[7px] text-right'
                          : isDefault
                          ? 'py-2 px-1 text-center'
                          : 'py-2.5 px-1 text-center'
                      } font-black uppercase ${
                        !isThermal50 && (isThermal ? 'text-[10px]' : 'text-[13px]')
                      }`}
                    >
                      {it.total}
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {page.items.map((item, index) => {
                  const rowNo = page.startIndex + index + 1;
                  const isLastRow = index === page.items.length - 1;
                  const borderClass =
                    isDefault && isLastRow
                      ? 'border-b-2 border-dashed border-slate-900'
                      : '';
                  const rowBorderStyle = getRowBorderStyle(isLastRow);
                  const zebraBg =
                    isModern && !isThermal && index % 2 === 1
                      ? { backgroundColor: isRefund ? '#fff5f6' : mp.zebraBg }
                      : undefined;
                  const cellStyle = { ...rowBorderStyle, ...zebraBg };

                  return (
                    <tr
                      key={`${page.pageNumber}-${item.id}-${rowNo}`}
                      className={`${
                        isThermal50 ? 'text-[7.5px]' : isThermal ? 'text-[9px]' : 'text-xs'
                      } align-top`}
                    >
                      <td
                        style={cellStyle}
                        className={`${
                          isThermal50 ? 'py-1 px-0.5' : 'py-2.5 px-1'
                        } text-center font-bold text-slate-400 ${borderClass}`}
                      >
                        {rowNo}
                      </td>
                      <td
                        style={cellStyle}
                        className={`${
                          isThermal50 ? 'py-1 px-1 break-words' : 'py-2.5 px-2'
                        } text-left ${borderClass}`}
                      >
                        <p className="font-black text-slate-900 uppercase tracking-tight break-words">
                          {item.name}
                        </p>
                        {Boolean(
                          showWarrantyPerItem &&
                            item.id !== 'SHIPPING_FEE' &&
                            item.warrantyDuration &&
                            item.warrantyDuration > 0
                        ) && (
                          <p
                            className={`${
                              isThermal ? 'text-[7px]' : 'text-[9px]'
                            } font-bold text-emerald-700 mt-1 pb-0.5 leading-tight tracking-tight uppercase`}
                          >
                            {it.warranty_label || 'GARANSI:'}{' '}
                            {formatWarrantyDuration(
                              item.warrantyDuration!,
                              item.warrantyUnit || 'day',
                              invoiceLang
                            )}{' '}
                            • {it.warranty_start_label || 'MULAI:'}{' '}
                            {formatWarrantyDate(transaction.date, invoiceLang)}{' '}
                            {it.warranty_end_label || 'S/D:'}{' '}
                            {formatWarrantyDate(
                              item.warrantyValidUntil ||
                                calculateWarrantyExpiry(
                                  transaction.date,
                                  item.warrantyDuration!,
                                  item.warrantyUnit || 'day'
                                ),
                              invoiceLang
                            )}
                          </p>
                        )}
                      </td>
                      <td
                        style={cellStyle}
                        className={`${
                          isThermal50 ? 'py-1 px-0.5' : 'py-2.5 px-1'
                        } text-center font-black text-slate-900 ${borderClass}`}
                      >
                        {item.quantity}
                      </td>
                      <td
                        style={cellStyle}
                        className={`${
                          isThermal50
                            ? 'py-1 px-0.5 text-[6.5px]'
                            : 'py-2.5 px-1 text-[8px]'
                        } text-center uppercase text-slate-400 font-bold ${borderClass}`}
                      >
                        {item.unit}
                      </td>
                      {isDelivery && (
                        <td
                          style={cellStyle}
                          className={`${
                            isThermal50
                              ? 'py-1 px-0.5 text-[7px] break-words'
                              : 'py-2.5 px-1 text-[9px] max-w-[120px]'
                          } text-center text-slate-700 font-bold uppercase leading-tight ${borderClass}`}
                        >
                          {rowNo === 1 ? transaction.deliveryInfo || '-' : '-'}
                        </td>
                      )}
                      {!isDelivery && isLarge && (
                        <td
                          style={cellStyle}
                          className={`py-2.5 px-1 text-center text-slate-500 font-medium whitespace-nowrap ${borderClass}`}
                        >
                          {formatCurrency(item.price)}
                        </td>
                      )}
                      {!isDelivery && (
                        <td
                          style={cellStyle}
                          className={`${
                            isThermal50
                              ? 'py-1 px-0.5 text-right whitespace-nowrap'
                              : 'py-2.5 px-1 text-center whitespace-nowrap'
                          } font-black text-slate-900 ${borderClass}`}
                        >
                          {formatCurrency(item.price * item.quantity)}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Halaman lanjutan (non-terakhir): informasi bersambung ke lembar berikutnya */}
            {!page.isLastPage && (
              <div className="w-full mt-auto pt-3">
                <div className="flex justify-between items-center border-t border-dashed border-slate-300 pt-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  <span>
                    Bersambung ke Lembar {page.pageNumber + 1} dari {page.totalPages}...
                  </span>
                  <span>No. Nota: {transaction.id}</span>
                </div>
                <div className="mt-3 text-center opacity-40">
                  <p
                    style={isModern ? { color: mp.secondary } : undefined}
                    className="text-[9px] text-slate-400 font-black uppercase tracking-[0.5em] leading-none"
                  >
                    {settings.slogan}
                  </p>
                </div>
              </div>
            )}

            {/* Summary, Pembayaran, Catatan, Hormat Kami — HANYA di lembar terakhir */}
            {page.isLastPage && (
              <>
                {/* Refund Summary Section */}
                {isRefund && (
                  <div
                    className={`w-full flex gap-6 mb-8 ${
                      isThermal ? 'flex-col gap-3' : 'justify-between items-start'
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div
                        style={infoBoxStyle}
                        className={
                          isDefault
                            ? `bg-rose-50/50 ${
                                isThermal50 ? 'p-2.5' : 'p-4'
                              } rounded-xl border-2 border-dashed border-rose-200`
                            : `${isThermal50 ? 'p-2.5' : 'p-4'}`
                        }
                      >
                        <p className="text-[9px] font-black uppercase tracking-[0.2em] text-rose-500 mb-1.5">
                          KETERANGAN PENGEMBALIAN DANA:
                        </p>
                        <p
                          className={`${
                            isThermal50 ? 'text-[9px]' : 'text-xs'
                          } font-black text-slate-900 uppercase`}
                        >
                          {transaction.refundMethod === 'deposit'
                            ? 'DISIMPAN SEBAGAI SALDO DEPOSIT PELANGGAN'
                            : 'DIKEMBALIKAN CASH / TUNAI'}
                        </p>
                        {transaction.refundMethod === 'deposit' && (
                          <div className="mt-2 pt-2 border-t border-rose-200/70 text-[10px]">
                            <p className="font-bold text-slate-700">
                              Kode Deposit:{' '}
                              <span className="font-mono font-black text-rose-700">
                                {transaction.depositCode}
                              </span>
                            </p>
                          </div>
                        )}
                      </div>
                      {transaction.refundReason && (
                        <div className="mt-3 space-y-1">
                          <p
                            className={`font-black text-slate-900 uppercase tracking-widest ${
                              isThermal ? 'text-[9px]' : 'text-xs'
                            }`}
                          >
                            KETERANGAN REFUND :
                          </p>
                          <p
                            className={`font-bold text-slate-800 ${
                              isThermal50 ? 'text-[8.5px]' : 'text-[10px]'
                            } italic break-words whitespace-pre-wrap`}
                          >
                            {transaction.refundReason}
                          </p>
                        </div>
                      )}
                    </div>

                    {(() => {
                      const refundFeeAmount = Math.max(0, transaction.refundFee || 0);
                      const netRefundTotal = Math.max(0, grandTotal - refundFeeAmount);
                      return (
                        <div
                          className={`${
                            isThermal ? 'w-full' : 'w-72'
                          } flex flex-col gap-1.5 ${
                            isThermal50 ? 'text-[8px]' : isThermal ? 'text-[9px]' : 'text-xs'
                          }`}
                        >
                          {refundFeeAmount > 0 && (
                            <>
                              <div className="flex justify-between items-center gap-2 text-slate-500 font-bold uppercase tracking-wider">
                                <span>NILAI BARANG</span>
                                <span className="whitespace-nowrap">
                                  {formatCurrency(grandTotal)}
                                </span>
                              </div>
                              <div className="flex justify-between items-center gap-2 text-rose-600 font-bold uppercase tracking-wider">
                                <span>BIAYA REFUND</span>
                                <span className="whitespace-nowrap">
                                  -{formatCurrency(refundFeeAmount)}
                                </span>
                              </div>
                            </>
                          )}
                          <div
                            style={totalRowStyle}
                            className={`flex justify-between items-center gap-2 font-black uppercase tracking-wider ${
                              isDefault ? 'text-rose-700' : ''
                            }`}
                          >
                            <span
                              className={
                                isThermal50
                                  ? 'text-[8.5px]'
                                  : isThermal
                                  ? 'text-[10px]'
                                  : 'text-xs'
                              }
                            >
                              TOTAL REFUND
                            </span>
                            <span
                              className={`${
                                isThermal50
                                  ? 'text-[9.5px]'
                                  : isThermal
                                  ? 'text-xs'
                                  : 'text-sm'
                              } whitespace-nowrap`}
                            >
                              {formatCurrency(netRefundTotal)}
                            </span>
                          </div>
                          <div className="flex justify-between items-center text-slate-600 font-bold uppercase tracking-wider">
                            <span>METODE</span>
                            <span>
                              {transaction.refundMethod === 'deposit'
                                ? 'DEPOSIT'
                                : 'CASH TUNAI'}
                            </span>
                          </div>
                          {transaction.refundMethod === 'deposit' && (
                            <>
                              <div className="flex justify-between items-center text-slate-600 font-bold uppercase tracking-wider">
                                <span>DEPOSIT AWAL</span>
                                <span>
                                  {formatCurrency(
                                    transaction.depositInitialAmount ?? netRefundTotal
                                  )}
                                </span>
                              </div>
                              <div className="flex justify-between items-center text-emerald-700 font-black uppercase tracking-wider">
                                <span>SISA SALDO</span>
                                <span>
                                  {formatCurrency(transaction.depositRemainingAmount ?? 0)}
                                </span>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* Regular Invoice Summary Section */}
                {!isRefund && !isDelivery && (
                  <div
                    className={`w-full flex gap-6 mb-8 ${
                      isThermal ? 'flex-col gap-3' : 'justify-between items-start'
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div
                        style={infoBoxStyle}
                        className={
                          isDefault
                            ? `bg-slate-50/50 ${
                                isThermal50 ? 'p-2.5' : 'p-4'
                              } rounded-xl border-2 border-dashed border-slate-200`
                            : `${isThermal50 ? 'p-2.5' : 'p-4'}`
                        }
                      >
                        <p
                          style={isModern ? { color: mp.secondary } : undefined}
                          className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-300 mb-1.5"
                        >
                          {it.payment_label}
                        </p>
                        <p
                          className={`${
                            isThermal50 ? 'text-[8.5px]' : 'text-[10px]'
                          } italic leading-relaxed text-slate-600 font-bold whitespace-pre-wrap break-words`}
                        >
                          {settings.bankInfo}
                        </p>
                      </div>
                      <div className="mt-3 space-y-1">
                        <p
                          className={`font-black text-slate-900 uppercase tracking-widest ${
                            isThermal ? 'text-[9px]' : 'text-xs'
                          }`}
                        >
                          {it.notes_label}
                        </p>
                        <p
                          className={`font-bold text-slate-800 ${
                            isThermal50 ? 'text-[8.5px]' : 'text-[10px]'
                          } italic break-words`}
                        >
                          {settings.invoiceNotes}
                        </p>
                      </div>
                    </div>

                    <div
                      className={`${
                        isThermal ? 'w-full' : 'w-72'
                      } flex flex-col gap-1.5 ${
                        isThermal50 ? 'text-[8px]' : isThermal ? 'text-[9px]' : 'text-xs'
                      }`}
                    >
                      {/* Jumlah */}
                      <div className="flex justify-between items-center gap-2 text-slate-500 font-bold uppercase tracking-wider">
                        <span>{it.total_items_label || 'Jumlah'}</span>
                        <span className="whitespace-nowrap">
                          {formatCurrency(transaction.total)}
                        </span>
                      </div>

                      {/* Total Diskon */}
                      {transaction.discount !== undefined &&
                        transaction.discount > 0 && (
                          <div className="flex justify-between items-center gap-2 text-amber-600 font-bold uppercase tracking-wider">
                            <span>
                              {it.total_discount_label || it.discount || 'Total Diskon'}
                            </span>
                            <span className="whitespace-nowrap">
                              -{formatCurrency(transaction.discount)}
                            </span>
                          </div>
                        )}

                      {/* Pajak */}
                      {((transaction.tax !== undefined && transaction.tax > 0) ||
                        (transaction.taxRate !== undefined &&
                          transaction.taxRate > 0)) && (
                        <div className="flex justify-between items-center gap-2 text-blue-600 font-bold uppercase tracking-wider">
                          <span>
                            {it.total_tax_label || 'Pajak'}
                            {transaction.taxRate ? ` (${transaction.taxRate}%)` : ''}
                          </span>
                          <span className="whitespace-nowrap">
                            +{formatCurrency(transaction.tax || 0)}
                          </span>
                        </div>
                      )}

                      {/* Total Pembayaran */}
                      <div
                        style={totalRowStyle}
                        className={`flex justify-between items-center gap-2 font-black uppercase tracking-wider ${
                          isDefault ? 'text-slate-900' : ''
                        }`}
                      >
                        <span
                          className={
                            isThermal50
                              ? 'text-[8.5px]'
                              : isThermal
                              ? 'text-[10px]'
                              : 'text-xs'
                          }
                        >
                          {it.total_payment_label || 'Total Pembayaran'}
                        </span>
                        <span
                          className={`${
                            isThermal50
                              ? 'text-[9.5px]'
                              : isThermal
                              ? 'text-xs'
                              : 'text-sm'
                          } whitespace-nowrap`}
                        >
                          {formatCurrency(grandTotal)}
                        </span>
                      </div>

                      {/* Potong Deposit Pelanggan */}
                      {depositUsedAmount > 0 && (
                        <div className="flex justify-between items-center gap-2 text-indigo-700 font-black uppercase tracking-wider">
                          <span>
                            POTONG DEPOSIT
                            {transaction.depositUsedCode
                              ? ` (${transaction.depositUsedCode})`
                              : ''}
                          </span>
                          <span className="whitespace-nowrap">
                            -{formatCurrency(depositUsedAmount)}
                          </span>
                        </div>
                      )}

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
                      {totalPaidAndDeposit > grandTotal && (
                        <div className="flex justify-between items-center text-emerald-600 font-black uppercase tracking-wider">
                          <span>{it.change || 'Kembalian'}</span>
                          <span>
                            {formatCurrency(totalPaidAndDeposit - grandTotal)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {isDelivery && (
                  <div className="w-full mb-8 grid grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <div className="pt-2">
                        <p
                          className={`font-black text-slate-900 uppercase tracking-widest ${
                            isThermal ? 'text-[9px]' : 'text-xs'
                          }`}
                        >
                          {it.notes_label || 'Catatan'}
                        </p>
                        <p className="font-bold text-slate-800 text-[10px] italic whitespace-pre-wrap">
                          {transaction.notes || '-'}
                        </p>
                      </div>
                    </div>
                    <div
                      style={infoBoxStyle}
                      className={
                        isDefault
                          ? 'bg-slate-50/50 p-4 rounded-xl border-2 border-dashed border-slate-200'
                          : 'p-4'
                      }
                    >
                      <p
                        style={isModern ? { color: mp.secondary } : undefined}
                        className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-300 mb-2"
                      >
                        {it.attention_label}
                      </p>
                      <ul className="text-[9px] italic leading-tight text-slate-600 font-bold space-y-1">
                        {invoiceLang === 'id' ? (
                          <>
                            <li>
                              1. Surat Jalan ini merupakan bukti resmi penerimaan barang
                            </li>
                            <li>2. Surat Jalan ini bukan bukti penjualan</li>
                            <li>
                              3. Surat Jalan ini akan dilengkapi Invoice sebagai bukti
                              penjualan
                            </li>
                          </>
                        ) : (
                          <>
                            <li>
                              1. This Delivery Note is official proof of goods receipt
                            </li>
                            <li>2. This Delivery Note is not proof of sale</li>
                            <li>
                              3. This Delivery Note will be followed by an Invoice as
                              proof of sale
                            </li>
                          </>
                        )}
                      </ul>
                    </div>
                  </div>
                )}

                {!isThermal && (
                  <div className="w-full mt-8 flex justify-between text-center text-xs">
                    <div className="w-40">
                      <p className="font-black text-slate-800 uppercase tracking-widest mb-12">
                        {isDelivery ? it.recipient_label : it.regards_label}
                      </p>
                      <p
                        style={
                          !isDefault
                            ? {
                                borderTop: `1px solid ${
                                  isModern ? mp.primaryBorder : '#cbd5e1'
                                }`,
                                paddingTop: '2px',
                                opacity: 1,
                              }
                            : undefined
                        }
                        className="text-slate-900 font-bold opacity-30"
                      >
                        {isDefault ? '........................................' : ''}
                      </p>
                    </div>
                    {isDelivery && (
                      <div className="w-40">
                        <p className="font-black text-slate-800 uppercase tracking-widest mb-12">
                          {it.shipping_label}
                        </p>
                        <p
                          style={
                            !isDefault
                              ? {
                                  borderTop: `1px solid ${
                                    isModern ? mp.primaryBorder : '#cbd5e1'
                                  }`,
                                  paddingTop: '2px',
                                  opacity: 1,
                                }
                              : undefined
                          }
                          className="text-slate-900 font-bold opacity-30"
                        >
                          {isDefault ? '........................................' : ''}
                        </p>
                      </div>
                    )}
                    <div className="w-40">
                      <p className="font-black text-slate-800 uppercase tracking-widest mb-12">
                        {isDelivery ? it.regards_label : it.customer}
                      </p>
                      <p
                        style={
                          !isDefault
                            ? {
                                borderTop: `1px solid ${
                                  isModern ? mp.primaryBorder : '#cbd5e1'
                                }`,
                                paddingTop: '2px',
                                opacity: 1,
                              }
                            : undefined
                        }
                        className="text-slate-900 font-bold opacity-30"
                      >
                        {isDefault ? '........................................' : ''}
                      </p>
                    </div>
                  </div>
                )}

                <div
                  style={
                    !isDefault && !isThermal
                      ? {
                          borderTop: `1px solid ${
                            isModern ? mp.primaryBorder : '#cbd5e1'
                          }`,
                          paddingTop: '10px',
                          opacity: 0.8,
                        }
                      : undefined
                  }
                  className="w-full mt-4 text-center opacity-40"
                >
                  <p
                    style={isModern ? { color: mp.secondary } : undefined}
                    className="text-[9px] text-slate-400 font-black uppercase tracking-[0.5em] leading-none"
                  >
                    {settings.slogan}
                  </p>
                </div>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default PrintInvoice;
