import { CartItem, PaperSize } from '../types';
import { PaperDimensions } from './paper';

export interface InvoicePageSlice {
  pageNumber: number;
  totalPages: number;
  items: CartItem[];
  startIndex: number;
  isLastPage: boolean;
}

interface PaginationOptions {
  paperSize: PaperSize;
  dims: PaperDimensions;
  isThermal: boolean;
  isDelivery: boolean;
  showWarrantyPerItem: boolean;
  hasDiscountOrTax: boolean;
  hasDepositUsed: boolean;
  isDepositRefund: boolean;
}

function estimateItemHeightMm(
  item: CartItem,
  charsPerLine: number,
  showWarrantyPerItem: boolean
): number {
  const baseRowMm = 9.5;
  const nameLen = String(item.name || '').trim().length;
  const wrappedLines = Math.max(1, Math.ceil(nameLen / Math.max(18, charsPerLine)));
  const extraWrapMm = (wrappedLines - 1) * 4.2;
  const hasItemWarranty = Boolean(
    showWarrantyPerItem &&
      item.id !== 'SHIPPING_FEE' &&
      item.warrantyDuration &&
      item.warrantyDuration > 0
  );
  const warrantyMm = hasItemWarranty ? 5.2 : 0;
  return baseRowMm + extraWrapMm + warrantyMm;
}

export function paginateInvoiceItems(
  items: CartItem[],
  options: PaginationOptions
): InvoicePageSlice[] {
  const {
    dims,
    isThermal,
    isDelivery,
    showWarrantyPerItem,
    hasDiscountOrTax,
    hasDepositUsed,
    isDepositRefund,
  } = options;

  // Do not paginate thermal rolls or empty/single-item invoices
  if (isThermal || items.length <= 1) {
    return [
      {
        pageNumber: 1,
        totalPages: 1,
        items,
        startIndex: 0,
        isLastPage: true,
      },
    ];
  }

  const charsPerLine = Math.max(26, Math.round((dims.widthMm - 95) * 0.45));
  const itemHeights = items.map((item) =>
    estimateItemHeightMm(item, charsPerLine, showWarrantyPerItem)
  );

  // Page vertical budget breakdown (mm at 96dpi):
  // Top/bottom padding: ~17mm, Store/Invoice header: ~25mm, Table header: ~10mm
  // Customer section + Warranty: ~24mm
  // Summary + Payment Box + Notes: ~52mm (+extra rows when tax/discount/deposit present)
  // Signatures (~28mm) + Slogan (~10mm) = ~38mm
  const extraSummaryMm =
    (hasDiscountOrTax ? 10 : 0) +
    (hasDepositUsed ? 6 : 0) +
    (isDepositRefund ? 12 : 0);

  const lastPageChromeMm = isDelivery
    ? 17 + 25 + 10 + 24 + 42 + 38
    : 17 + 25 + 10 + 24 + 52 + extraSummaryMm + 38;

  const nonLastPageChromeMm = 17 + 25 + 10 + 18; // Header + thead + continuation footer & slogan

  const lastPageBudgetMm = Math.max(24, dims.heightMm - lastPageChromeMm);
  const nonLastPageBudgetMm = Math.max(48, dims.heightMm - nonLastPageChromeMm);

  const totalItemsHeightMm = itemHeights.reduce((sum, h) => sum + h, 0);

  // Fits comfortably on a single full page
  if (totalItemsHeightMm <= lastPageBudgetMm) {
    return [
      {
        pageNumber: 1,
        totalPages: 1,
        items,
        startIndex: 0,
        isLastPage: true,
      },
    ];
  }

  const rawPages: Array<{ items: CartItem[]; startIndex: number; isLastPage: boolean }> = [];
  let cursor = 0;

  while (cursor < items.length) {
    const remainingHeights = itemHeights.slice(cursor);
    const remainingSum = remainingHeights.reduce((s, h) => s + h, 0);

    // Remaining items fit on the final sheet alongside customer/payment/summary/signatures
    if (remainingSum <= lastPageBudgetMm || cursor === items.length - 1) {
      rawPages.push({
        items: items.slice(cursor),
        startIndex: cursor,
        isLastPage: true,
      });
      cursor = items.length;
      break;
    }

    // Fill a continuation sheet (reserve at least 1 item for the final sheet)
    let accumulated = 0;
    let count = 0;
    const maxCanTake = items.length - cursor - 1;

    while (count < maxCanTake) {
      const nextH = itemHeights[cursor + count];
      if (count > 0 && accumulated + nextH > nonLastPageBudgetMm) {
        break;
      }
      accumulated += nextH;
      count++;
    }

    if (count === 0) count = 1;

    rawPages.push({
      items: items.slice(cursor, cursor + count),
      startIndex: cursor,
      isLastPage: false,
    });
    cursor += count;
  }

  const totalPages = rawPages.length;
  return rawPages.map((p, idx) => ({
    pageNumber: idx + 1,
    totalPages,
    items: p.items,
    startIndex: p.startIndex,
    isLastPage: idx === totalPages - 1,
  }));
}
