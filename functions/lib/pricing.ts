import { and, eq, isNull } from 'drizzle-orm';
import {
  cartItems,
  carts,
  coupons,
  inventory,
  productImages,
  products,
  productVariants,
  siteSettings,
} from '../../shared/db/schema';
import { STORE_INFO } from '../../shared/constants/store';
import type { AppDb } from './db';

export interface HydratedCartItem {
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

export interface CartTotals {
  items: HydratedCartItem[];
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

export async function getStoreShippingConfig(db: AppDb): Promise<{
  freeThreshold: number;
  standardShipping: number;
}> {
  const row = await db
    .select()
    .from(siteSettings)
    .where(eq(siteSettings.key, 'store_config'))
    .limit(1);
  const val = row[0]?.value as Record<string, unknown> | undefined;
  return {
    freeThreshold:
      typeof val?.freeShippingThresholdInr === 'number'
        ? val.freeShippingThresholdInr
        : STORE_INFO.freeShippingThresholdInr,
    standardShipping:
      typeof val?.standardShippingInr === 'number'
        ? val.standardShippingInr
        : STORE_INFO.standardShippingInr,
  };
}

export async function resolveOrCreateCart(
  db: AppDb,
  userId: number | null,
  guestToken: string | null,
): Promise<{ id: number; userId: number | null; guestToken: string | null }> {
  if (userId) {
    const existing = await db.select().from(carts).where(eq(carts.userId, userId)).limit(1);
    if (existing[0]) return existing[0];
    const [created] = await db.insert(carts).values({ userId }).returning();
    return created;
  }

  if (guestToken) {
    const existing = await db.select().from(carts).where(eq(carts.guestToken, guestToken)).limit(1);
    if (existing[0]) return existing[0];
    const inserted = await db
      .insert(carts)
      .values({ guestToken })
      .onConflictDoNothing()
      .returning();
    if (inserted[0]) return inserted[0];
    const retry = await db.select().from(carts).where(eq(carts.guestToken, guestToken)).limit(1);
    if (retry[0]) return retry[0];
  }

  throw new Error('Cannot resolve cart without user or guest token');
}

export async function mergeGuestCartIntoUserCart(
  db: AppDb,
  guestToken: string | undefined,
  userId: number,
): Promise<void> {
  if (!guestToken) return;
  const [guestCart] = await db
    .select()
    .from(carts)
    .where(eq(carts.guestToken, guestToken))
    .limit(1);
  if (!guestCart) return;

  const userCart = await resolveOrCreateCart(db, userId, null);
  const guestLines = await db.select().from(cartItems).where(eq(cartItems.cartId, guestCart.id));

  for (const line of guestLines) {
    const cond = line.variantId
      ? and(
          eq(cartItems.cartId, userCart.id),
          eq(cartItems.productId, line.productId),
          eq(cartItems.variantId, line.variantId),
        )
      : and(
          eq(cartItems.cartId, userCart.id),
          eq(cartItems.productId, line.productId),
          isNull(cartItems.variantId),
        );
    const [existingLine] = await db.select().from(cartItems).where(cond).limit(1);
    if (existingLine) {
      await db
        .update(cartItems)
        .set({ quantity: Math.min(99, existingLine.quantity + line.quantity) })
        .where(eq(cartItems.id, existingLine.id));
    } else {
      await db.insert(cartItems).values({
        cartId: userCart.id,
        productId: line.productId,
        variantId: line.variantId,
        quantity: line.quantity,
      });
    }
  }

  await db.delete(carts).where(eq(carts.id, guestCart.id));
}

export async function hydrateCartTotals(
  db: AppDb,
  cartId: number,
  couponCodeInput?: string,
): Promise<CartTotals> {
  const lines = await db.select().from(cartItems).where(eq(cartItems.cartId, cartId));
  const shippingCfg = await getStoreShippingConfig(db);

  const hydrated: HydratedCartItem[] = [];

  for (const line of lines) {
    const [prod] = await db.select().from(products).where(eq(products.id, line.productId)).limit(1);
    if (!prod || prod.status !== 'active') continue;

    let variant = null;
    if (line.variantId) {
      const [v] = await db
        .select()
        .from(productVariants)
        .where(eq(productVariants.id, line.variantId))
        .limit(1);
      variant = v || null;
    }

    const invCond = variant
      ? and(eq(inventory.productId, prod.id), eq(inventory.variantId, variant.id))
      : eq(inventory.productId, prod.id);
    const invRows = await db.select().from(inventory).where(invCond);
    const availableStock = invRows.reduce((acc, r) => acc + Math.max(0, r.quantityAvailable), 0);

    const imgs = await db
      .select()
      .from(productImages)
      .where(eq(productImages.productId, prod.id));
    const primaryImg = imgs.find((i) => i.isPrimary) || imgs[0];

    const retailUnit = Math.max(1, prod.priceInr + (variant?.priceDeltaInr ?? 0));
    const wholesaleEligible =
      Boolean(prod.wholesalePriceInr) && line.quantity >= prod.wholesaleMinQty;
    const unitPriceInr =
      wholesaleEligible && prod.wholesalePriceInr
        ? Math.max(1, prod.wholesalePriceInr + (variant?.priceDeltaInr ?? 0))
        : retailUnit;

    hydrated.push({
      id: line.id,
      productId: prod.id,
      variantId: variant?.id ?? null,
      slug: prod.slug,
      sku: variant?.sku ?? prod.sku,
      name: prod.name,
      variantName: variant?.name ?? null,
      imageUrl: primaryImg?.url || '/images/products/smartwatch-gadget.jpg',
      quantity: line.quantity,
      unitPriceInr,
      retailUnitPriceInr: retailUnit,
      wholesaleApplied: wholesaleEligible,
      wholesaleMinQty: prod.wholesaleMinQty,
      lineTotalInr: unitPriceInr * line.quantity,
      availableStock,
    });
  }

  const subtotalInr = hydrated.reduce((sum, item) => sum + item.lineTotalInr, 0);
  const itemCount = hydrated.reduce((sum, item) => sum + item.quantity, 0);

  let discountInr = 0;
  let appliedCoupon: CartTotals['appliedCoupon'] = null;
  let couponError: string | null = null;

  const cleanCode = couponCodeInput?.trim().toUpperCase();
  if (cleanCode && subtotalInr > 0) {
    const [coupon] = await db
      .select()
      .from(coupons)
      .where(eq(coupons.code, cleanCode))
      .limit(1);

    const now = new Date();
    if (!coupon || !coupon.isActive) {
      couponError = 'Coupon code is invalid or inactive.';
    } else if (coupon.startsAt && coupon.startsAt > now) {
      couponError = 'This promotion has not started yet.';
    } else if (coupon.expiresAt && coupon.expiresAt < now) {
      couponError = 'This coupon code has expired.';
    } else if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
      couponError = 'Coupon redemption limit reached.';
    } else if (subtotalInr < coupon.minOrderInr) {
      couponError = `Minimum order of ₹${coupon.minOrderInr.toLocaleString('en-IN')} required for ${coupon.code}.`;
    } else {
      let computed =
        coupon.discountType === 'percent'
          ? Math.round((subtotalInr * coupon.discountValue) / 100)
          : coupon.discountValue;
      if (coupon.maxDiscountInr) {
        computed = Math.min(computed, coupon.maxDiscountInr);
      }
      discountInr = Math.min(subtotalInr, Math.max(0, computed));
      appliedCoupon = {
        code: coupon.code,
        description: coupon.description,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
      };
    }
  }

  const netMerchandise = Math.max(0, subtotalInr - discountInr);
  const shippingInr =
    hydrated.length === 0 || netMerchandise >= shippingCfg.freeThreshold
      ? 0
      : shippingCfg.standardShipping;
  const amountToFreeShippingInr = Math.max(0, shippingCfg.freeThreshold - netMerchandise);
  // Display inclusive 18% GST breakdown component inside net merchandise
  const taxInr = Math.round(netMerchandise - netMerchandise / 1.18);
  const totalInr = netMerchandise + shippingInr;

  return {
    items: hydrated,
    itemCount,
    subtotalInr,
    discountInr,
    shippingInr,
    freeShippingThresholdInr: shippingCfg.freeThreshold,
    amountToFreeShippingInr,
    taxInr,
    totalInr,
    appliedCoupon,
    couponError,
  };
}
