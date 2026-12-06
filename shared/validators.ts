import { z } from 'zod';

export function sanitizePlainText(input: string, maxLength = 500): string {
  return input
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(150).transform((v) => v.toLowerCase()),
  phone: z.string().trim().min(8).max(20).optional().or(z.literal('')),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must include a letter')
    .regex(/[0-9]/, 'Password must include a number'),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(150).transform((v) => v.toLowerCase()),
  password: z.string().min(1).max(128),
});

export const addressSchema = z.object({
  label: z.string().trim().min(1).max(40).default('Home'),
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(8).max(20),
  line1: z.string().trim().min(4).max(200),
  line2: z.string().trim().max(200).optional().or(z.literal('')),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().regex(/^[0-9A-Za-z\-\s]{4,12}$/, 'Invalid postal code'),
  country: z.string().trim().min(2).max(60).default('India'),
  isDefault: z.boolean().optional().default(false),
});

export const cartMutateSchema = z.object({
  productId: z.number().int().positive(),
  variantId: z.number().int().positive().nullable().optional(),
  quantity: z.number().int().min(1).max(99).default(1),
});

export const cartQtyUpdateSchema = z.object({
  quantity: z.number().int().min(0).max(99),
});

export const checkoutPreviewSchema = z.object({
  couponCode: z.string().trim().max(40).optional().or(z.literal('')),
  state: z.string().trim().max(80).optional(),
});

export const createOrderSchema = z.object({
  email: z.string().trim().email().max(150).transform((v) => v.toLowerCase()),
  customerName: z.string().trim().min(2).max(100),
  customerPhone: z.string().trim().min(8).max(20),
  shippingAddress: addressSchema.omit({ label: true, isDefault: true }),
  couponCode: z.string().trim().max(40).optional().or(z.literal('')),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
  saveAddress: z.boolean().optional().default(false),
});

export const reviewCreateSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(2).max(120),
  comment: z.string().trim().min(5).max(1000),
});

export const newsletterSchema = z.object({
  email: z.string().trim().email().max(150).transform((v) => v.toLowerCase()),
  source: z.string().trim().max(50).optional().default('footer'),
});

export const adminProductInputSchema = z.object({
  sku: z.string().trim().min(2).max(60),
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().min(2).max(160).optional(),
  subtitle: z.string().trim().min(2).max(220),
  description: z.string().trim().min(10).max(4000),
  highlights: z.array(z.string().trim().min(1).max(160)).default([]),
  specs: z
    .array(
      z.object({
        group: z.string().trim().min(1).max(60),
        label: z.string().trim().min(1).max(80),
        value: z.string().trim().min(1).max(160),
      }),
    )
    .default([]),
  categoryId: z.number().int().positive(),
  brandId: z.number().int().positive(),
  priceInr: z.number().int().positive(),
  compareAtPriceInr: z.number().int().positive().nullable().optional(),
  wholesaleMinQty: z.number().int().min(2).max(500).default(5),
  wholesalePriceInr: z.number().int().positive().nullable().optional(),
  stockQuantity: z.number().int().min(0).max(100000).default(10),
  lowStockThreshold: z.number().int().min(0).max(1000).default(5),
  isFeatured: z.boolean().default(false),
  isBestseller: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  isLimitedOffer: z.boolean().default(false),
  status: z.enum(['active', 'draft', 'archived']).default('active'),
  images: z
    .array(
      z.object({
        url: z.string().trim().min(1).max(2000),
        altText: z.string().trim().min(1).max(180),
        isPrimary: z.boolean().default(false),
      }),
    )
    .min(1),
  variants: z
    .array(
      z.object({
        sku: z.string().trim().min(2).max(60),
        name: z.string().trim().min(1).max(100),
        priceDeltaInr: z.number().int().min(-50000).max(500000).default(0),
        colorHex: z.string().trim().max(20).optional().nullable(),
        isDefault: z.boolean().default(false),
        stockQuantity: z.number().int().min(0).max(100000).optional(),
      }),
    )
    .default([]),
});

export const adminOrderUpdateSchema = z.object({
  status: z.enum([
    'pending_confirmation',
    'confirmed',
    'processing',
    'shipped',
    'out_for_delivery',
    'delivered',
    'cancelled',
  ]),
  trackingNumber: z.string().trim().max(80).optional().nullable(),
  carrier: z.string().trim().max(120).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const adminCouponSchema = z.object({
  code: z.string().trim().min(3).max(30).transform((v) => v.toUpperCase()),
  description: z.string().trim().min(3).max(200),
  discountType: z.enum(['percent', 'fixed']),
  discountValue: z.number().int().positive(),
  minOrderInr: z.number().int().min(0).default(0),
  maxDiscountInr: z.number().int().positive().nullable().optional(),
  usageLimit: z.number().int().positive().nullable().optional(),
  isActive: z.boolean().default(true),
  expiresAt: z.string().datetime().nullable().optional(),
});

export const adminCampaignSchema = z.object({
  title: z.string().trim().min(2).max(140),
  slug: z.string().trim().min(2).max(140).optional(),
  subtitle: z.string().trim().min(2).max(240),
  badgeText: z.string().trim().min(1).max(60),
  ctaLabel: z.string().trim().min(1).max(50).default('Shop Now'),
  ctaHref: z.string().trim().min(1).max(200).default('/catalog'),
  imageUrl: z.string().trim().max(2000).nullable().optional(),
  bannerType: z.enum(['announcement', 'hero_promo', 'mid_banner', 'flash_deal']).default('mid_banner'),
  discountPercent: z.number().int().min(1).max(95).nullable().optional(),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(100).default(0),
});
