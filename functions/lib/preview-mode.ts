import { Hono } from 'hono';
import {
  SEED_BRANDS,
  SEED_CAMPAIGNS,
  SEED_CATEGORIES,
  SEED_COUPONS,
  SEED_PRODUCTS,
  SEED_SETTINGS,
} from '../../shared/db/catalog-seed-items';
import { STORE_INFO } from '../../shared/constants/store';
import {
  createOrderSchema,
  loginSchema,
  newsletterSchema,
  registerSchema,
  reviewCreateSchema,
  sanitizePlainText,
} from '../../shared/validators';
import { isHttpsRequest, parseCookieHeader, type AuthUser } from './auth';
import { constantTimeEqualStrings, generateRandomToken } from './crypto';
import type { AppBindings } from './env';
import { getActivePaymentAdapter } from './payments';

const PREVIEW_CART_COOKIE = 'brotech_preview_cart';
const PREVIEW_AUTH_COOKIE = 'brotech_preview_auth';
const PREVIEW_WL_COOKIE = 'brotech_preview_wl';
const PREVIEW_ORDERS_COOKIE = 'brotech_preview_orders';

interface PreviewCartEntry {
  id: number;
  productId: number;
  variantId: number | null;
  quantity: number;
}

interface PreviewOrderRecord {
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
  paymentIntentRef: string;
  subtotalInr: number;
  discountInr: number;
  shippingInr: number;
  taxInr: number;
  totalInr: number;
  couponCode: string | null;
  trackingNumber: string;
  carrier: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  items: Array<{
    id: number;
    productId: number;
    productName: string;
    variantName: string | null;
    sku: string;
    unitPriceInr: number;
    quantity: number;
    totalPriceInr: number;
    imageUrl: string | null;
  }>;
}

// Build indexed in-memory snapshot from shared catalog definitions
const CATEGORIES = SEED_CATEGORIES.map((c, i) => ({ id: i + 1, ...c }));
const CAT_BY_SLUG = new Map<string, (typeof CATEGORIES)[number]>(CATEGORIES.map((c) => [c.slug, c]));
const BRANDS = SEED_BRANDS.map((b, i) => ({ id: i + 1, ...b }));
const BRAND_BY_SLUG = new Map<string, (typeof BRANDS)[number]>(BRANDS.map((b) => [b.slug, b]));

let variantSeq = 1;
const PRODUCTS = SEED_PRODUCTS.map((p, idx) => {
  const id = idx + 1;
  const cat = CAT_BY_SLUG.get(p.categorySlug)!;
  const brand = BRAND_BY_SLUG.get(p.brandSlug)!;
  const variants = p.variants.map((v) => ({
    id: variantSeq++,
    productId: id,
    sku: v.sku,
    name: v.name,
    priceDeltaInr: v.priceDeltaInr,
    colorHex: v.colorHex,
    isDefault: v.isDefault,
    stockAvailable: v.stock,
  }));
  const images = p.images.map((img, i) => ({
    id: idx * 10 + i + 1,
    productId: id,
    url: img.url,
    altText: img.altText,
    isPrimary: img.isPrimary,
  }));

  return {
    id,
    sku: p.sku,
    name: p.name,
    slug: p.slug,
    subtitle: p.subtitle,
    description: p.description,
    highlights: p.highlights,
    specs: p.specs,
    priceInr: p.priceInr,
    compareAtPriceInr: p.compareAtPriceInr,
    wholesaleMinQty: p.wholesaleMinQty,
    wholesalePriceInr: p.wholesalePriceInr,
    isFeatured: p.isFeatured,
    isBestseller: p.isBestseller,
    isNewArrival: p.isNewArrival,
    isLimitedOffer: p.isLimitedOffer,
    ratingAvg: 4.8,
    reviewCount: 2,
    stockAvailable: p.stock,
    status: 'active' as const,
    category: cat,
    brand,
    images,
    variants,
    primaryImage: images[0]?.url || '/images/products/smartwatch-gadget.jpg',
    hoverImage: images[1]?.url || null,
    defaultVariantId: variants[0]?.id ?? null,
  };
});

function getPreviewOfferEndsAt(isLimitedOffer: boolean): string | null {
  return isLimitedOffer ? new Date(Date.now() + 72 * 3600_000).toISOString() : null;
}

function toProductCard(p: (typeof PRODUCTS)[number]) {
  return {
    id: p.id,
    sku: p.sku,
    name: p.name,
    slug: p.slug,
    subtitle: p.subtitle,
    priceInr: p.priceInr,
    compareAtPriceInr: p.compareAtPriceInr,
    wholesaleMinQty: p.wholesaleMinQty,
    wholesalePriceInr: p.wholesalePriceInr,
    isFeatured: p.isFeatured,
    isBestseller: p.isBestseller,
    isNewArrival: p.isNewArrival,
    isLimitedOffer: p.isLimitedOffer,
    offerEndsAt: getPreviewOfferEndsAt(p.isLimitedOffer),
    ratingAvg: p.ratingAvg,
    reviewCount: p.reviewCount,
    stockAvailable: p.stockAvailable,
    category: {
      id: p.category.id,
      name: p.category.name,
      slug: p.category.slug,
      accentColor: p.category.accentColor,
    },
    brand: {
      id: p.brand.id,
      name: p.brand.name,
      slug: p.brand.slug,
    },
    primaryImage: p.primaryImage,
    hoverImage: p.hoverImage,
    defaultVariantId: p.defaultVariantId,
  };
}

function getSampleOrders(): PreviewOrderRecord[] {
  const now = Date.now();
  return [
    {
      id: 1,
      orderNumber: 'BT-2026-1042',
      email: 'customer@brotech.in',
      customerName: 'Aarav Mohanty',
      customerPhone: '9437012345',
      shippingAddress: {
        fullName: 'Aarav Mohanty',
        phone: '9437012345',
        line1: 'Plot 42, Sahid Nagar Main Road',
        line2: 'Near Esplanade One',
        city: 'Bhubaneswar',
        state: 'Odisha',
        postalCode: '751007',
        country: 'India',
      },
      status: 'delivered',
      paymentMode: 'deferred_offline',
      paymentStatus: 'pending_integration',
      paymentIntentRef: 'DEF-BT-2026-1042',
      subtotalInr: 49999,
      discountInr: 4500,
      shippingInr: 0,
      taxInr: 8999,
      totalInr: 45499,
      couponCode: 'NEON15',
      trackingNumber: 'BTX-OD-884120',
      carrier: 'BRO TECH Express Odisha',
      notes: 'Sample seeded order',
      createdAt: new Date(now - 6 * 86400_000).toISOString(),
      updatedAt: new Date(now - 4 * 86400_000).toISOString(),
      items: [
        {
          id: 1,
          productId: 1,
          productName: PRODUCTS[0].name,
          variantName: 'Obsidian Standard Kit',
          sku: PRODUCTS[0].sku,
          unitPriceInr: 49999,
          quantity: 1,
          totalPriceInr: 49999,
          imageUrl: PRODUCTS[0].primaryImage,
        },
      ],
    },
    {
      id: 2,
      orderNumber: 'BT-2026-1089',
      email: 'customer@brotech.in',
      customerName: 'Aarav Mohanty',
      customerPhone: '9437012345',
      shippingAddress: {
        fullName: 'Aarav Mohanty',
        phone: '9437012345',
        line1: 'OT Road, Cinema Bazar',
        city: 'Balasore',
        state: 'Odisha',
        postalCode: '756001',
        country: 'India',
      },
      status: 'shipped',
      paymentMode: 'deferred_offline',
      paymentStatus: 'pending_integration',
      paymentIntentRef: 'DEF-BT-2026-1089',
      subtotalInr: 15498,
      discountInr: 500,
      shippingInr: 0,
      taxInr: 2790,
      totalInr: 14998,
      couponCode: 'BROTECH500',
      trackingNumber: 'BTX-IN-993011',
      carrier: 'BRO TECH Express Pan-India',
      notes: 'Sample active shipment',
      createdAt: new Date(now - 2 * 86400_000).toISOString(),
      updatedAt: new Date(now - 1 * 86400_000).toISOString(),
      items: [
        {
          id: 2,
          productId: 7,
          productName: PRODUCTS[6].name,
          variantName: 'Standard Stabilizer Kit',
          sku: PRODUCTS[6].sku,
          unitPriceInr: 12999,
          quantity: 1,
          totalPriceInr: 12999,
          imageUrl: PRODUCTS[6].primaryImage,
        },
        {
          id: 3,
          productId: 11,
          productName: PRODUCTS[10].name,
          variantName: 'Anodized Graphite + 5 Heads',
          sku: PRODUCTS[10].sku,
          unitPriceInr: 2499,
          quantity: 1,
          totalPriceInr: 2499,
          imageUrl: PRODUCTS[10].primaryImage,
        },
      ],
    },
  ];
}

function encodeJsonCookie(val: unknown): string {
  return encodeURIComponent(JSON.stringify(val));
}

function decodeJsonCookie<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function setCookieHeader(
  name: string,
  value: string,
  secure: boolean,
  maxAge = 60 * 60 * 24 * 14,
): string {
  const parts = [`${name}=${value}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAge}`];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

async function signPayload(payloadB64: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret || 'brotech-preview-fallback-hmac-key'),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

function toUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromUtf8Base64(b64: string): string {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

async function createAuthCookieToken(user: AuthUser, secret: string): Promise<string> {
  const payload = toUtf8Base64(JSON.stringify(user));
  const sig = await signPayload(payload, secret);
  return `${payload}.${sig}`;
}

async function verifyAuthCookieToken(
  token: string | undefined,
  secret: string,
): Promise<AuthUser | null> {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.', 2);
  if (!payload || !sig) return null;
  const expected = await signPayload(payload, secret);
  if (!constantTimeEqualStrings(sig, expected)) return null;
  try {
    return JSON.parse(fromUtf8Base64(payload)) as AuthUser;
  } catch {
    return null;
  }
}

function computePreviewCartTotals(entries: PreviewCartEntry[], couponCodeInput?: string) {
  const items = entries
    .map((entry) => {
      const prod = PRODUCTS.find((p) => p.id === entry.productId);
      if (!prod) return null;
      const variant = entry.variantId
        ? prod.variants.find((v) => v.id === entry.variantId) || prod.variants[0]
        : prod.variants[0];
      const retailUnit = Math.max(1, prod.priceInr + (variant?.priceDeltaInr ?? 0));
      const wholesaleApplied =
        Boolean(prod.wholesalePriceInr) && entry.quantity >= prod.wholesaleMinQty;
      const unitPriceInr =
        wholesaleApplied && prod.wholesalePriceInr
          ? Math.max(1, prod.wholesalePriceInr + (variant?.priceDeltaInr ?? 0))
          : retailUnit;
      const availableStock = variant?.stockAvailable ?? prod.stockAvailable;
      return {
        id: entry.id,
        productId: prod.id,
        variantId: variant?.id ?? null,
        slug: prod.slug,
        sku: variant?.sku ?? prod.sku,
        name: prod.name,
        variantName: variant?.name ?? null,
        imageUrl: prod.primaryImage,
        quantity: entry.quantity,
        unitPriceInr,
        retailUnitPriceInr: retailUnit,
        wholesaleApplied,
        wholesaleMinQty: prod.wholesaleMinQty,
        lineTotalInr: unitPriceInr * entry.quantity,
        availableStock,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const subtotalInr = items.reduce((s, it) => s + it.lineTotalInr, 0);
  const itemCount = items.reduce((s, it) => s + it.quantity, 0);
  const freeThreshold = STORE_INFO.freeShippingThresholdInr;

  let discountInr = 0;
  let appliedCoupon: {
    code: string;
    description: string;
    discountType: 'percent' | 'fixed';
    discountValue: number;
  } | null = null;
  let couponError: string | null = null;

  const cleanCode = couponCodeInput?.trim().toUpperCase();
  if (cleanCode && subtotalInr > 0) {
    const cpn = SEED_COUPONS.find((c) => c.code === cleanCode);
    if (!cpn) {
      couponError = 'Coupon code is invalid.';
    } else if (subtotalInr < cpn.minOrderInr) {
      couponError = `Minimum order of ₹${cpn.minOrderInr.toLocaleString('en-IN')} required for ${cpn.code}.`;
    } else {
      let disc =
        cpn.discountType === 'percent'
          ? Math.round((subtotalInr * cpn.discountValue) / 100)
          : cpn.discountValue;
      if (cpn.maxDiscountInr) disc = Math.min(disc, cpn.maxDiscountInr);
      discountInr = Math.min(subtotalInr, Math.max(0, disc));
      appliedCoupon = {
        code: cpn.code,
        description: cpn.description,
        discountType: cpn.discountType,
        discountValue: cpn.discountValue,
      };
    }
  }

  const net = Math.max(0, subtotalInr - discountInr);
  const shippingInr = items.length === 0 || net >= freeThreshold ? 0 : STORE_INFO.standardShippingInr;
  const amountToFreeShippingInr = Math.max(0, freeThreshold - net);
  const taxInr = Math.round(net - net / 1.18);
  const totalInr = net + shippingInr;

  return {
    items,
    itemCount,
    subtotalInr,
    discountInr,
    shippingInr,
    freeShippingThresholdInr: freeThreshold,
    amountToFreeShippingInr,
    taxInr,
    totalInr,
    appliedCoupon,
    couponError,
  };
}

export function createPreviewApiApp() {
  const app = new Hono<{ Bindings: AppBindings }>().basePath('/api');

  app.get('/health', (c) =>
    c.json({
      status: 'ok',
      service: 'BRO TECH — DARK NEON ELITE',
      runtime: 'cloudflare-pages',
      databaseMode: 'preview_fallback',
      neonConnected: false,
      paymentMode: 'deferred_offline',
      timestamp: new Date().toISOString(),
    }),
  );

  // Catalog
  app.get('/catalog/home', (c) => {
    const countByCat = new Map<number, number>();
    for (const p of PRODUCTS) {
      countByCat.set(p.category.id, (countByCat.get(p.category.id) || 0) + 1);
    }
    const cards = PRODUCTS.map(toProductCard);
    return c.json({
      previewMode: true,
      settings: SEED_SETTINGS,
      categories: CATEGORIES.map((cat) => ({
        ...cat,
        productCount: countByCat.get(cat.id) || 0,
      })),
      brands: BRANDS,
      campaigns: SEED_CAMPAIGNS.map((camp, i) => ({
        id: i + 1,
        ...camp,
        endsAt: camp.bannerType === 'mid_banner' ? new Date(Date.now() + 96 * 3600_000).toISOString() : null,
      })),
      featured: cards.filter((p) => p.isFeatured).slice(0, 8),
      bestsellers: cards.filter((p) => p.isBestseller).slice(0, 8),
      newArrivals: cards.filter((p) => p.isNewArrival).slice(0, 8),
      limitedOffers: cards.filter((p) => p.isLimitedOffer).slice(0, 6),
      liveCounts: {
        totalProducts: cards.length,
        totalCategories: CATEGORIES.length,
        totalBrands: BRANDS.length,
      },
    });
  });

  app.get('/catalog/products', (c) => {
    const q = (c.req.query('q') || '').trim().toLowerCase();
    const categorySlug = (c.req.query('category') || '').trim().toLowerCase();
    const brandSlug = (c.req.query('brand') || '').trim().toLowerCase();
    const minPrice = Number.parseInt(c.req.query('minPrice') || '0', 10) || 0;
    const maxPrice = Number.parseInt(c.req.query('maxPrice') || '0', 10) || 0;
    const inStockOnly = c.req.query('inStock') === 'true';
    const offer = c.req.query('offer') || '';
    const sort = c.req.query('sort') || 'featured';
    const page = Math.max(1, Number.parseInt(c.req.query('page') || '1', 10) || 1);
    const limit = Math.min(48, Math.max(1, Number.parseInt(c.req.query('limit') || '12', 10) || 12));

    let cards = PRODUCTS.map(toProductCard);
    const maxCatalogPrice = cards.reduce((m, p) => Math.max(m, p.priceInr), 150000);

    if (q) {
      cards = cards.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.category.name.toLowerCase().includes(q) ||
          p.brand.name.toLowerCase().includes(q),
      );
    }
    if (categorySlug && categorySlug !== 'all') {
      cards = cards.filter((p) => p.category.slug === categorySlug);
    }
    if (brandSlug && brandSlug !== 'all') {
      cards = cards.filter((p) => p.brand.slug === brandSlug);
    }
    if (minPrice > 0) cards = cards.filter((p) => p.priceInr >= minPrice);
    if (maxPrice > 0) cards = cards.filter((p) => p.priceInr <= maxPrice);
    if (inStockOnly) cards = cards.filter((p) => p.stockAvailable > 0);
    if (offer === 'limited') {
      cards = cards.filter((p) => p.isLimitedOffer || (p.compareAtPriceInr ?? 0) > p.priceInr);
    } else if (offer === 'new') {
      cards = cards.filter((p) => p.isNewArrival);
    } else if (offer === 'bestseller') {
      cards = cards.filter((p) => p.isBestseller);
    }

    cards.sort((a, b) => {
      switch (sort) {
        case 'price_asc':
          return a.priceInr - b.priceInr;
        case 'price_desc':
          return b.priceInr - a.priceInr;
        case 'rating':
          return b.ratingAvg - a.ratingAvg;
        case 'newest':
          return Number(b.isNewArrival) - Number(a.isNewArrival) || b.id - a.id;
        case 'bestseller':
          return Number(b.isBestseller) - Number(a.isBestseller) || b.id - a.id;
        default:
          return Number(b.isFeatured) - Number(a.isFeatured) || b.id - a.id;
      }
    });

    const total = cards.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const items = cards.slice((safePage - 1) * limit, safePage * limit);

    return c.json({
      items,
      total,
      page: safePage,
      limit,
      totalPages,
      facets: { categories: CATEGORIES, brands: BRANDS, maxPrice: maxCatalogPrice },
    });
  });

  app.get('/catalog/suggestions', (c) => {
    const q = (c.req.query('q') || '').trim().toLowerCase();
    if (!q) return c.json({ products: [], categories: [] });
    return c.json({
      categories: CATEGORIES.filter((cat) => cat.name.toLowerCase().includes(q)).slice(0, 4),
      products: PRODUCTS.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q),
      )
        .slice(0, 6)
        .map(toProductCard),
    });
  });

  app.post('/catalog/compare', async (c) => {
    const body = (await c.req.json().catch(() => null)) as { slugs?: string[] } | null;
    const slugs = Array.isArray(body?.slugs) ? body.slugs.slice(0, 4) : [];
    const matched = PRODUCTS.filter((p) => slugs.includes(p.slug));
    return c.json({
      items: matched.map((p) => ({
        ...toProductCard(p),
        highlights: p.highlights,
        specs: p.specs,
      })),
    });
  });

  app.get('/catalog/products/:slug', (c) => {
    const slug = c.req.param('slug');
    const prod = PRODUCTS.find((p) => p.slug === slug);
    if (!prod) return c.json({ error: 'Product not found' }, 404);

    const related = PRODUCTS.filter(
      (r) => r.id !== prod.id && (r.category.id === prod.category.id || r.isFeatured),
    )
      .slice(0, 4)
      .map(toProductCard);

    return c.json({
      product: {
        ...prod,
        offerEndsAt: getPreviewOfferEndsAt(prod.isLimitedOffer),
      },
      reviews: [
        {
          id: prod.id * 10 + 1,
          authorName: 'Aarav M. (Sample Review)',
          rating: 5,
          title: 'Flagship build quality and rapid Odisha delivery',
          comment:
            'Demonstrative catalog review: Packaging was rock-solid, calibration worked out of the box, and the hardware finish feels flagship.',
          isVerifiedPurchase: true,
          createdAt: new Date(Date.now() - 86400_000 * 4).toISOString(),
        },
      ],
      related,
    });
  });

  app.post('/catalog/products/:slug/reviews', async (c) => {
    const cookies = parseCookieHeader(c.req.header('Cookie'));
    const user = await verifyAuthCookieToken(cookies[PREVIEW_AUTH_COOKIE], c.env.SESSION_SECRET || '');
    if (!user) return c.json({ error: 'Please sign in to submit a review.' }, 401);

    const body = await c.req.json().catch(() => null);
    const parsed = reviewCreateSchema.safeParse(body);
    if (!parsed.success) return c.json({ error: 'Invalid review' }, 400);

    return c.json(
      {
        review: {
          id: Date.now(),
          authorName: user.name,
          rating: parsed.data.rating,
          title: sanitizePlainText(parsed.data.title, 120),
          comment: sanitizePlainText(parsed.data.comment, 1000),
          isVerifiedPurchase: true,
          createdAt: new Date().toISOString(),
        },
        ratingAvg: 4.9,
        reviewCount: 3,
      },
      201,
    );
  });

  app.post('/catalog/newsletter', async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = newsletterSchema.safeParse(body);
    if (!parsed.success) return c.json({ error: 'Please provide a valid email address.' }, 400);
    return c.json(
      {
        subscribed: true,
        alreadySubscribed: false,
        message: 'Welcome to BRO TECH Insider Drops. Watch your inbox for launch codes.',
      },
      201,
    );
  });

  // Cart (Cookie-persisted across Cloudflare edge requests)
  app.get('/cart', (c) => {
    const cookies = parseCookieHeader(c.req.header('Cookie'));
    const entries = decodeJsonCookie<PreviewCartEntry[]>(cookies[PREVIEW_CART_COOKIE], []);
    return c.json(computePreviewCartTotals(entries, c.req.query('coupon')));
  });

  app.post('/cart/items', async (c) => {
    const body = (await c.req.json().catch(() => null)) as {
      productId?: number;
      variantId?: number | null;
      quantity?: number;
    } | null;
    const prod = PRODUCTS.find((p) => p.id === Number(body?.productId));
    if (!prod) return c.json({ error: 'Product unavailable' }, 404);

    const cookies = parseCookieHeader(c.req.header('Cookie'));
    const entries = decodeJsonCookie<PreviewCartEntry[]>(cookies[PREVIEW_CART_COOKIE], []);
    const qty = Math.max(1, Math.min(99, Number(body?.quantity || 1)));
    const variantId = body?.variantId ?? prod.defaultVariantId;

    const existing = entries.find(
      (e) => e.productId === prod.id && (e.variantId ?? null) === (variantId ?? null),
    );
    if (existing) {
      existing.quantity = Math.min(prod.stockAvailable, existing.quantity + qty);
    } else {
      entries.push({
        id: Date.now() + Math.floor(Math.random() * 1000),
        productId: prod.id,
        variantId,
        quantity: Math.min(prod.stockAvailable, qty),
      });
    }

    c.header(
      'Set-Cookie',
      setCookieHeader(PREVIEW_CART_COOKIE, encodeJsonCookie(entries), isHttpsRequest(c.req.raw)),
    );
    return c.json(computePreviewCartTotals(entries), 201);
  });

  app.patch('/cart/items/:itemId', async (c) => {
    const itemId = Number(c.req.param('itemId'));
    const body = (await c.req.json().catch(() => null)) as { quantity?: number } | null;
    const qty = Math.max(0, Math.min(99, Number(body?.quantity ?? 1)));

    const cookies = parseCookieHeader(c.req.header('Cookie'));
    let entries = decodeJsonCookie<PreviewCartEntry[]>(cookies[PREVIEW_CART_COOKIE], []);
    if (qty === 0) {
      entries = entries.filter((e) => e.id !== itemId);
    } else {
      entries = entries.map((e) => (e.id === itemId ? { ...e, quantity: qty } : e));
    }

    c.header(
      'Set-Cookie',
      setCookieHeader(PREVIEW_CART_COOKIE, encodeJsonCookie(entries), isHttpsRequest(c.req.raw)),
    );
    return c.json(computePreviewCartTotals(entries));
  });

  app.delete('/cart/items/:itemId', (c) => {
    const itemId = Number(c.req.param('itemId'));
    const cookies = parseCookieHeader(c.req.header('Cookie'));
    const entries = decodeJsonCookie<PreviewCartEntry[]>(cookies[PREVIEW_CART_COOKIE], []).filter(
      (e) => e.id !== itemId,
    );
    c.header(
      'Set-Cookie',
      setCookieHeader(PREVIEW_CART_COOKIE, encodeJsonCookie(entries), isHttpsRequest(c.req.raw)),
    );
    return c.json(computePreviewCartTotals(entries));
  });

  app.delete('/cart', (c) => {
    c.header(
      'Set-Cookie',
      setCookieHeader(PREVIEW_CART_COOKIE, encodeJsonCookie([]), isHttpsRequest(c.req.raw), 0),
    );
    return c.json(computePreviewCartTotals([]));
  });

  // Checkout & Tracking
  app.post('/checkout/preview', async (c) => {
    const cookies = parseCookieHeader(c.req.header('Cookie'));
    const entries = decodeJsonCookie<PreviewCartEntry[]>(cookies[PREVIEW_CART_COOKIE], []);
    const body = (await c.req.json().catch(() => ({}))) as { couponCode?: string };
    return c.json({
      ...computePreviewCartTotals(entries, body.couponCode),
      paymentMode: 'deferred_offline',
      paymentNotice:
        'Payment gateway integration is deferred. No payment credentials are collected during checkout.',
    });
  });

  app.post('/checkout/orders', async (c) => {
    const cookies = parseCookieHeader(c.req.header('Cookie'));
    const entries = decodeJsonCookie<PreviewCartEntry[]>(cookies[PREVIEW_CART_COOKIE], []);
    if (entries.length === 0) return c.json({ error: 'Your cart is empty.' }, 400);

    const parsed = createOrderSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message || 'Please complete all delivery fields.' },
        400,
      );
    }

    const totals = computePreviewCartTotals(entries, parsed.data.couponCode);
    if (parsed.data.couponCode?.trim() && totals.couponError) {
      return c.json({ error: totals.couponError }, 400);
    }

    const orderNumber = `BT-${new Date().getUTCFullYear()}-${generateRandomToken(3).toUpperCase()}`;
    const paymentPrep = await getActivePaymentAdapter().prepareOrder({
      orderNumber,
      amountInr: totals.totalInr,
      customerEmail: parsed.data.email,
      customerName: parsed.data.customerName,
    });

    const newOrder: PreviewOrderRecord = {
      id: Date.now(),
      orderNumber,
      email: parsed.data.email,
      customerName: sanitizePlainText(parsed.data.customerName, 100),
      customerPhone: sanitizePlainText(parsed.data.customerPhone, 20),
      shippingAddress: {
        fullName: sanitizePlainText(parsed.data.shippingAddress.fullName, 100),
        phone: sanitizePlainText(parsed.data.shippingAddress.phone, 20),
        line1: sanitizePlainText(parsed.data.shippingAddress.line1, 200),
        line2: parsed.data.shippingAddress.line2
          ? sanitizePlainText(parsed.data.shippingAddress.line2, 200)
          : undefined,
        city: sanitizePlainText(parsed.data.shippingAddress.city, 80),
        state: sanitizePlainText(parsed.data.shippingAddress.state, 80),
        postalCode: sanitizePlainText(parsed.data.shippingAddress.postalCode, 12),
        country: sanitizePlainText(parsed.data.shippingAddress.country, 60),
      },
      status: 'confirmed',
      paymentMode: paymentPrep.paymentMode,
      paymentStatus: paymentPrep.paymentStatus,
      paymentIntentRef: paymentPrep.paymentIntentRef,
      subtotalInr: totals.subtotalInr,
      discountInr: totals.discountInr,
      shippingInr: totals.shippingInr,
      taxInr: totals.taxInr,
      totalInr: totals.totalInr,
      couponCode: totals.appliedCoupon?.code ?? null,
      trackingNumber: `BTX-${orderNumber.slice(3)}`,
      carrier: 'BRO TECH Express Pan-India',
      notes: parsed.data.notes ? sanitizePlainText(parsed.data.notes, 500) : null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      items: totals.items.map((it, idx) => ({
        id: idx + 1,
        productId: it.productId,
        productName: it.name,
        variantName: it.variantName,
        sku: it.sku,
        unitPriceInr: it.unitPriceInr,
        quantity: it.quantity,
        totalPriceInr: it.lineTotalInr,
        imageUrl: it.imageUrl,
      })),
    };

    const existingOrders = decodeJsonCookie<PreviewOrderRecord[]>(cookies[PREVIEW_ORDERS_COOKIE], []);
    const nextOrders = [newOrder, ...existingOrders].slice(0, 5);
    const secure = isHttpsRequest(c.req.raw);

    c.header('Set-Cookie', setCookieHeader(PREVIEW_CART_COOKIE, encodeJsonCookie([]), secure, 0), {
      append: true,
    });
    c.header(
      'Set-Cookie',
      setCookieHeader(PREVIEW_ORDERS_COOKIE, encodeJsonCookie(nextOrders), secure),
      { append: true },
    );

    return c.json(
      {
        order: newOrder,
        paymentInstructions: paymentPrep.clientInstructions,
      },
      201,
    );
  });

  app.get('/checkout/track', async (c) => {
    const orderNumber = (c.req.query('orderNumber') || '').trim().toUpperCase();
    const contact = (c.req.query('contact') || '').trim().toLowerCase();
    const cookies = parseCookieHeader(c.req.header('Cookie'));
    const cookieOrders = decodeJsonCookie<PreviewOrderRecord[]>(cookies[PREVIEW_ORDERS_COOKIE], []);
    const allOrders = [...cookieOrders, ...getSampleOrders()];

    const ord = allOrders.find((o) => o.orderNumber === orderNumber);
    if (!ord) return c.json({ error: 'Order not found.' }, 404);

    const user = await verifyAuthCookieToken(cookies[PREVIEW_AUTH_COOKIE], c.env.SESSION_SECRET || '');
    const isOwner = user && (user.role === 'admin' || user.email === ord.email);
    const matchesEmail = contact && ord.email.toLowerCase() === contact;
    const matchesPhone =
      contact && ord.customerPhone.replace(/\D/g, '').endsWith(contact.replace(/\D/g, '').slice(-4));

    if (!isOwner && !matchesEmail && !matchesPhone) {
      return c.json(
        { error: 'Verify with order email or phone number to view full tracking details.' },
        403,
      );
    }

    return c.json({ order: ord });
  });

  // Auth (HMAC-signed preview session cookie)
  app.post('/auth/login', async (c) => {
    const parsed = loginSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'Valid email and password are required.' }, 400);

    let authUser: AuthUser | null = null;
    if (
      parsed.data.email === 'admin@brotech.in' &&
      constantTimeEqualStrings(parsed.data.password, 'BroTechAdmin!2026')
    ) {
      authUser = {
        id: 1,
        email: 'admin@brotech.in',
        name: 'BRO TECH Operations Desk',
        phone: '8847806091',
        role: 'admin',
        loyaltyTier: 'Executive Admin',
        preferredMode: 'wholesale',
      };
    } else if (
      parsed.data.email === 'customer@brotech.in' &&
      constantTimeEqualStrings(parsed.data.password, 'BroTechUser!2026')
    ) {
      authUser = {
        id: 2,
        email: 'customer@brotech.in',
        name: 'Aarav Mohanty',
        phone: '9437012345',
        role: 'customer',
        loyaltyTier: 'Neon Elite Member',
        preferredMode: 'retail',
      };
    }

    if (!authUser) {
      return c.json({ error: 'Invalid email or password.' }, 401);
    }

    const token = await createAuthCookieToken(authUser, c.env.SESSION_SECRET || '');
    c.header(
      'Set-Cookie',
      setCookieHeader(PREVIEW_AUTH_COOKIE, encodeURIComponent(token), isHttpsRequest(c.req.raw)),
    );
    return c.json({ user: authUser });
  });

  app.post('/auth/register', async (c) => {
    const parsed = registerSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message || 'Invalid registration' }, 400);
    }
    const authUser: AuthUser = {
      id: Date.now(),
      email: parsed.data.email,
      name: sanitizePlainText(parsed.data.name, 80),
      phone: parsed.data.phone ? sanitizePlainText(parsed.data.phone, 20) : null,
      role: 'customer',
      loyaltyTier: 'Neon Insider',
      preferredMode: 'retail',
    };
    const token = await createAuthCookieToken(authUser, c.env.SESSION_SECRET || '');
    c.header(
      'Set-Cookie',
      setCookieHeader(PREVIEW_AUTH_COOKIE, encodeURIComponent(token), isHttpsRequest(c.req.raw)),
    );
    return c.json({ user: authUser }, 201);
  });

  app.post('/auth/logout', (c) => {
    c.header('Set-Cookie', setCookieHeader(PREVIEW_AUTH_COOKIE, '', isHttpsRequest(c.req.raw), 0));
    return c.json({ success: true });
  });

  app.get('/auth/me', async (c) => {
    const cookies = parseCookieHeader(c.req.header('Cookie'));
    const user = await verifyAuthCookieToken(cookies[PREVIEW_AUTH_COOKIE], c.env.SESSION_SECRET || '');
    const cartEntries = decodeJsonCookie<PreviewCartEntry[]>(cookies[PREVIEW_CART_COOKIE], []);
    const wl = user ? decodeJsonCookie<number[]>(cookies[PREVIEW_WL_COOKIE], []) : [];
    const cartCount = cartEntries.reduce((s, e) => s + e.quantity, 0);
    return c.json({ user, wishlistProductIds: wl, cartCount });
  });

  // Account
  app.get('/account/profile', async (c) => {
    const cookies = parseCookieHeader(c.req.header('Cookie'));
    const user = await verifyAuthCookieToken(cookies[PREVIEW_AUTH_COOKIE], c.env.SESSION_SECRET || '');
    if (!user) return c.json({ error: 'Please sign in.' }, 401);
    return c.json({ user, profile: { preferredMode: user.preferredMode, companyName: 'BRO TECH Member' } });
  });

  app.get('/account/addresses', async (c) => {
    const cookies = parseCookieHeader(c.req.header('Cookie'));
    const user = await verifyAuthCookieToken(cookies[PREVIEW_AUTH_COOKIE], c.env.SESSION_SECRET || '');
    if (!user) return c.json({ error: 'Please sign in.' }, 401);
    return c.json({
      addresses: [
        {
          id: 1,
          label: 'Studio HQ',
          fullName: user.name,
          phone: user.phone || '9437012345',
          line1: 'Plot 42, Sahid Nagar Main Road',
          line2: 'Near Esplanade One',
          city: 'Bhubaneswar',
          state: 'Odisha',
          postalCode: '751007',
          country: 'India',
          isDefault: true,
        },
      ],
    });
  });

  app.get('/account/wishlist', async (c) => {
    const cookies = parseCookieHeader(c.req.header('Cookie'));
    const user = await verifyAuthCookieToken(cookies[PREVIEW_AUTH_COOKIE], c.env.SESSION_SECRET || '');
    if (!user) return c.json({ error: 'Please sign in.' }, 401);
    const wlIds = decodeJsonCookie<number[]>(cookies[PREVIEW_WL_COOKIE], []);
    const items = PRODUCTS.filter((p) => wlIds.includes(p.id)).map((p) => ({
      wishlistId: p.id,
      productId: p.id,
      slug: p.slug,
      name: p.name,
      subtitle: p.subtitle,
      priceInr: p.priceInr,
      compareAtPriceInr: p.compareAtPriceInr,
      primaryImage: p.primaryImage,
    }));
    return c.json({ items });
  });

  app.post('/account/wishlist/toggle', async (c) => {
    const cookies = parseCookieHeader(c.req.header('Cookie'));
    const user = await verifyAuthCookieToken(cookies[PREVIEW_AUTH_COOKIE], c.env.SESSION_SECRET || '');
    if (!user) return c.json({ error: 'Please sign in.' }, 401);
    const body = (await c.req.json().catch(() => null)) as { productId?: number } | null;
    const pid = Number(body?.productId);
    const current = decodeJsonCookie<number[]>(cookies[PREVIEW_WL_COOKIE], []);
    const exists = current.includes(pid);
    const next = exists ? current.filter((x) => x !== pid) : [...current, pid];
    c.header(
      'Set-Cookie',
      setCookieHeader(PREVIEW_WL_COOKIE, encodeJsonCookie(next), isHttpsRequest(c.req.raw)),
    );
    return c.json({ wishlisted: !exists, wishlistProductIds: next });
  });

  app.get('/account/orders', async (c) => {
    const cookies = parseCookieHeader(c.req.header('Cookie'));
    const user = await verifyAuthCookieToken(cookies[PREVIEW_AUTH_COOKIE], c.env.SESSION_SECRET || '');
    if (!user) return c.json({ error: 'Please sign in.' }, 401);
    const cookieOrders = decodeJsonCookie<PreviewOrderRecord[]>(cookies[PREVIEW_ORDERS_COOKIE], []);
    return c.json({ orders: [...cookieOrders, ...getSampleOrders()] });
  });

  app.get('/account/orders/:orderNumber', async (c) => {
    const cookies = parseCookieHeader(c.req.header('Cookie'));
    const user = await verifyAuthCookieToken(cookies[PREVIEW_AUTH_COOKIE], c.env.SESSION_SECRET || '');
    if (!user) return c.json({ error: 'Please sign in.' }, 401);
    const num = c.req.param('orderNumber').toUpperCase();
    const cookieOrders = decodeJsonCookie<PreviewOrderRecord[]>(cookies[PREVIEW_ORDERS_COOKIE], []);
    const found = [...cookieOrders, ...getSampleOrders()].find((o) => o.orderNumber === num);
    if (!found) return c.json({ error: 'Order not found' }, 404);
    return c.json({ order: found });
  });

  // Admin Console (Strict RBAC still enforced even in preview mode)
  app.use('/admin/*', async (c, next) => {
    const cookies = parseCookieHeader(c.req.header('Cookie'));
    const user = await verifyAuthCookieToken(cookies[PREVIEW_AUTH_COOKIE], c.env.SESSION_SECRET || '');
    if (!user) return c.json({ error: 'Authentication required' }, 401);
    if (user.role !== 'admin') return c.json({ error: 'Forbidden: Administrator access required' }, 403);
    await next();
  });

  app.get('/admin/overview', (c) => {
    const cookies = parseCookieHeader(c.req.header('Cookie'));
    const cookieOrders = decodeJsonCookie<PreviewOrderRecord[]>(cookies[PREVIEW_ORDERS_COOKIE], []);
    const allOrders = [...cookieOrders, ...getSampleOrders()];
    const totalRevenueInr = allOrders.reduce((s, o) => s + o.totalInr, 0);
    const lowStockAlerts = PRODUCTS.filter((p) => p.stockAvailable <= 5).map((p) => ({
      inventoryId: p.id,
      productId: p.id,
      productName: p.name,
      sku: p.sku,
      quantityAvailable: p.stockAvailable,
      lowStockThreshold: 5,
      warehouseLocation: 'Jaleswar Flagship Hub, Odisha',
    }));

    const salesTrends = Array.from({ length: 10 }, (_, idx) => {
      const d = new Date(Date.now() - (9 - idx) * 86400_000).toISOString().slice(0, 10);
      const rev = idx === 3 ? 45499 : idx === 7 ? 14998 : idx === 9 ? cookieOrders.reduce((s, o) => s + o.totalInr, 0) : 0;
      return { date: d, revenueInr: rev, orders: rev > 0 ? 1 : 0 };
    });

    return c.json({
      previewMode: true,
      metrics: {
        totalRevenueInr,
        totalOrders: allOrders.length,
        activeOrders: allOrders.filter((o) => o.status !== 'delivered').length,
        averageOrderValueInr: Math.round(totalRevenueInr / Math.max(1, allOrders.length)),
        totalCustomers: 1,
        totalProducts: PRODUCTS.length,
        lowStockCount: lowStockAlerts.length,
        newsletterCount: 1,
      },
      salesTrends,
      statusBreakdown: { delivered: 1, shipped: 1, confirmed: cookieOrders.length },
      bestsellers: [
        { productId: 1, name: PRODUCTS[0].name, sku: PRODUCTS[0].sku, unitsSold: 1, revenueInr: 49999 },
        { productId: 7, name: PRODUCTS[6].name, sku: PRODUCTS[6].sku, unitsSold: 1, revenueInr: 12999 },
        { productId: 11, name: PRODUCTS[10].name, sku: PRODUCTS[10].sku, unitsSold: 1, revenueInr: 2499 },
      ],
      categoryPerformance: [
        { category: 'Drones', revenueInr: 49999, units: 1 },
        { category: 'Gimbals', revenueInr: 12999, units: 1 },
        { category: 'Massagers', revenueInr: 2499, units: 1 },
      ],
      lowStockAlerts,
      recentOrders: allOrders.slice(0, 6),
      recentActivities: [
        {
          id: 1,
          action: 'CATALOG_PREVIEW_ACTIVE',
          entityType: 'system',
          entityId: 'preview',
          summary: 'Running in Cloudflare Edge preview catalog mode (connect DATABASE_URL to enable Neon persistence).',
          createdAt: new Date().toISOString(),
        },
      ],
    });
  });

  app.get('/admin/products', (c) =>
    c.json({ products: PRODUCTS, categories: CATEGORIES, brands: BRANDS }),
  );
  app.get('/admin/orders', (c) => {
    const cookies = parseCookieHeader(c.req.header('Cookie'));
    const cookieOrders = decodeJsonCookie<PreviewOrderRecord[]>(cookies[PREVIEW_ORDERS_COOKIE], []);
    return c.json({ orders: [...cookieOrders, ...getSampleOrders()] });
  });
  app.get('/admin/coupons', (c) =>
    c.json({ coupons: SEED_COUPONS.map((cp, i) => ({ id: i + 1, ...cp })) }),
  );
  app.get('/admin/campaigns', (c) =>
    c.json({ campaigns: SEED_CAMPAIGNS.map((cm, i) => ({ id: i + 1, ...cm })) }),
  );
  app.get('/admin/customers', (c) =>
    c.json({
      customers: [
        {
          id: 1,
          email: 'admin@brotech.in',
          name: 'BRO TECH Operations Desk',
          phone: '8847806091',
          role: 'admin',
          isActive: true,
          loyaltyTier: 'Executive Admin',
          preferredMode: 'wholesale',
          orderCount: 0,
          totalSpentInr: 0,
          createdAt: new Date().toISOString(),
        },
        {
          id: 2,
          email: 'customer@brotech.in',
          name: 'Aarav Mohanty',
          phone: '9437012345',
          role: 'customer',
          isActive: true,
          loyaltyTier: 'Neon Elite Member',
          preferredMode: 'retail',
          orderCount: 2,
          totalSpentInr: 60497,
          createdAt: new Date().toISOString(),
        },
      ],
    }),
  );
  app.get('/admin/logs', (c) =>
    c.json({
      logs: [
        {
          id: 1,
          action: 'CATALOG_PREVIEW_ACTIVE',
          entityType: 'system',
          entityId: 'preview',
          summary:
            'Cloudflare Pages serving built-in catalog preview. Bind Neon DATABASE_URL secret to enable persistent writes.',
          createdAt: new Date().toISOString(),
        },
      ],
    }),
  );
  app.get('/admin/settings', (c) => c.json({ settings: SEED_SETTINGS }));

  app.all('/admin/*', (c) =>
    c.json(
      {
        error:
          'Read/Preview mode active because Neon DATABASE_URL is not connected yet. Add DATABASE_URL in Cloudflare Pages Settings to persist admin edits.',
      },
      501,
    ),
  );

  return app;
}
