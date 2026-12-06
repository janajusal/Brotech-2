export interface AuthUserDto {
  id: number;
  email: string;
  name: string;
  phone: string | null;
  role: 'customer' | 'admin';
  loyaltyTier: string;
  preferredMode: 'retail' | 'wholesale';
}

export interface CategoryDto {
  id: number;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  accentColor: string;
  sortOrder: number;
  productCount?: number;
}

export interface BrandDto {
  id: number;
  name: string;
  slug: string;
  tagline: string;
  country: string;
}

export interface ProductCardDto {
  id: number;
  sku: string;
  name: string;
  slug: string;
  subtitle: string;
  priceInr: number;
  compareAtPriceInr: number | null;
  wholesaleMinQty: number;
  wholesalePriceInr: number | null;
  isFeatured: boolean;
  isBestseller: boolean;
  isNewArrival: boolean;
  isLimitedOffer: boolean;
  offerEndsAt: string | null;
  ratingAvg: number;
  reviewCount: number;
  stockAvailable: number;
  category: { id: number; name: string; slug: string; accentColor: string };
  brand: { id: number; name: string; slug: string };
  primaryImage: string;
  hoverImage: string | null;
  defaultVariantId: number | null;
}

export interface ProductDetailDto {
  id: number;
  sku: string;
  name: string;
  slug: string;
  subtitle: string;
  description: string;
  highlights: string[];
  specs: Array<{ group: string; label: string; value: string }>;
  priceInr: number;
  compareAtPriceInr: number | null;
  wholesaleMinQty: number;
  wholesalePriceInr: number | null;
  isFeatured: boolean;
  isBestseller: boolean;
  isNewArrival: boolean;
  isLimitedOffer: boolean;
  offerEndsAt: string | null;
  ratingAvg: number;
  reviewCount: number;
  stockAvailable: number;
  category: CategoryDto;
  brand: BrandDto;
  images: Array<{ id: number; url: string; altText: string; isPrimary: boolean }>;
  variants: Array<{
    id: number;
    sku: string;
    name: string;
    priceDeltaInr: number;
    colorHex: string | null;
    isDefault: boolean;
    stockAvailable: number;
  }>;
}

export interface CartItemDto {
  id: number;
  productId: number;
  variantId: number | null;
  slug: string;
  sku: string;
  name: string;
  variantName: string | null;
  imageUrl: string;
  quantity: number;
  unitPriceInr: number;
  retailUnitPriceInr: number;
  wholesaleApplied: boolean;
  wholesaleMinQty: number;
  lineTotalInr: number;
  availableStock: number;
}

export interface CartTotalsDto {
  cartId?: number;
  items: CartItemDto[];
  itemCount: number;
  subtotalInr: number;
  discountInr: number;
  shippingInr: number;
  freeShippingThresholdInr: number;
  amountToFreeShippingInr: number;
  taxInr: number;
  totalInr: number;
  appliedCoupon: {
    code: string;
    description: string;
    discountType: 'percent' | 'fixed';
    discountValue: number;
  } | null;
  couponError: string | null;
}

export interface CampaignDto {
  id: number;
  title: string;
  slug: string;
  subtitle: string;
  badgeText: string;
  ctaLabel: string;
  ctaHref: string;
  imageUrl: string | null;
  bannerType: 'announcement' | 'hero_promo' | 'mid_banner' | 'flash_deal';
  discountPercent: number | null;
  endsAt: string | null;
  isActive: boolean;
}

export interface HomeDataDto {
  settings: Record<string, Record<string, unknown>>;
  categories: CategoryDto[];
  brands: BrandDto[];
  campaigns: CampaignDto[];
  featured: ProductCardDto[];
  bestsellers: ProductCardDto[];
  newArrivals: ProductCardDto[];
  limitedOffers: ProductCardDto[];
  liveCounts: {
    totalProducts: number;
    totalCategories: number;
    totalBrands: number;
  };
}

export interface OrderDto {
  id: number;
  orderNumber: string;
  email: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: {
    fullName: string;
    phone: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  status: string;
  paymentMode: string;
  paymentStatus: string;
  paymentIntentRef: string | null;
  subtotalInr: number;
  discountInr: number;
  shippingInr: number;
  taxInr: number;
  totalInr: number;
  couponCode: string | null;
  trackingNumber: string | null;
  carrier: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  items: Array<{
    id: number;
    productId: number | null;
    productName: string;
    variantName: string | null;
    sku: string;
    unitPriceInr: number;
    quantity: number;
    totalPriceInr: number;
    imageUrl: string | null;
  }>;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      (data as { error?: string; message?: string })?.error ||
      (data as { message?: string })?.message ||
      `Request failed (${res.status})`;
    throw new ApiError(message, res.status);
  }
  return data as T;
}
