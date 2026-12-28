export function isStoreCourier(expedition?: string): boolean {
  return String(expedition || '').trim().toLowerCase() === 'kurir toko';
}

export function isShippingFeeItem(item: {
  id?: string;
  category?: string;
  name?: string;
}): boolean {
  return (
    item.id === 'SHIPPING_FEE' ||
    item.id === 'shipping-fee' ||
    (item.category === 'JASA' &&
      String(item.name || '').toLowerCase().startsWith('ongkos kirim'))
  );
}

export function getShippingCostPrice(
  expedition: string | undefined,
  fee: number
): number {
  if (!fee || fee <= 0) return 0;
  return isStoreCourier(expedition) ? 0 : fee;
}
