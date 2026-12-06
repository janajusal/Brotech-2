export const STORE_INFO = {
  brandName: 'BRO TECH',
  odiaName: 'ବ୍ରୋ ଟେକ୍',
  tagline: 'TECHNOLOGY. INNOVATION. DISCOVERY.',
  motto: 'Tech for Better Tomorrow',
  tradeMode: 'Retail & Wholesale',
  deliveryCoverage: 'All Over Odisha & Pan-India Delivery Available',
  address: {
    street: 'Station Bazar, Jaleswar, Near Bharat Petroleum',
    district: 'Balasore',
    state: 'Odisha',
    postalCode: '756032',
    country: 'India',
    full: 'Station Bazar, Jaleswar, Near Bharat Petroleum, Balasore, Odisha - 756032',
  },
  phones: ['8847806091', '6372333303'],
  email: 'support@brotech.in',
  freeShippingThresholdInr: 1999,
  standardShippingInr: 149,
  gstIncludedNote: 'Prices inclusive of applicable GST',
} as const;

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function discountPercent(price: number, compareAt?: number | null): number {
  if (!compareAt || compareAt <= price) return 0;
  return Math.round(((compareAt - price) / compareAt) * 100);
}
