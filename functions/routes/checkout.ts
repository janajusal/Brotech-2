import { Hono } from 'hono';
import { and, eq, gte, or, isNull, sql } from 'drizzle-orm';
import {
  addresses,
  cartItems,
  coupons,
  inventory,
  orderItems,
  orders,
} from '../../shared/db/schema';
import { checkoutPreviewSchema, createOrderSchema, sanitizePlainText } from '../../shared/validators';
import {
  getClientIp,
  GUEST_CART_COOKIE_NAME,
  parseCookieHeader,
  type AppVariables,
} from '../lib/auth';
import { generateRandomToken } from '../lib/crypto';
import type { AppBindings } from '../lib/env';
import { getActivePaymentAdapter } from '../lib/payments';
import { hydrateCartTotals, resolveOrCreateCart } from '../lib/pricing';
import { checkRateLimit } from '../lib/rate-limit';

export const checkoutRoutes = new Hono<{ Bindings: AppBindings; Variables: AppVariables }>();

function generateOrderNumber(): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const suffix = generateRandomToken(3).toUpperCase();
  return `BT-${year}-${suffix}`;
}

checkoutRoutes.post('/preview', async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const cookies = parseCookieHeader(c.req.header('Cookie'));
  const guestToken = cookies[GUEST_CART_COOKIE_NAME] || null;

  if (!user && !guestToken) {
    return c.json({ error: 'Your cart is empty.' }, 400);
  }

  const body = await c.req.json().catch(() => ({}));
  const parsed = checkoutPreviewSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid preview request' }, 400);
  }

  const cart = await resolveOrCreateCart(db, user?.id ?? null, guestToken);
  const totals = await hydrateCartTotals(db, cart.id, parsed.data.couponCode);

  return c.json({
    ...totals,
    paymentMode: 'deferred_offline',
    paymentNotice:
      'Payment gateway integration is scheduled for a future release. No payment credentials are collected during checkout.',
  });
});

checkoutRoutes.post('/orders', async (c) => {
  const ip = getClientIp(c.req.raw);
  const rl = checkRateLimit(`checkout:create:${ip}`, 10, 10 * 60 * 1000);
  if (!rl.allowed) {
    c.header('Retry-After', String(rl.retryAfterSeconds));
    return c.json({ error: 'Too many checkout submissions. Please wait a moment.' }, 429);
  }

  const db = c.get('db');
  const user = c.get('user');
  const cookies = parseCookieHeader(c.req.header('Cookie'));
  const guestToken = cookies[GUEST_CART_COOKIE_NAME] || null;

  if (!user && !guestToken) {
    return c.json({ error: 'Your cart is empty.' }, 400);
  }

  const body = await c.req.json().catch(() => null);
  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: parsed.error.issues[0]?.message || 'Please complete all delivery fields.' },
      400,
    );
  }

  const cart = await resolveOrCreateCart(db, user?.id ?? null, guestToken);
  const totals = await hydrateCartTotals(db, cart.id, parsed.data.couponCode);

  if (totals.items.length === 0) {
    return c.json({ error: 'Your cart has no active items to order.' }, 400);
  }
  if (parsed.data.couponCode?.trim() && totals.couponError) {
    return c.json({ error: totals.couponError }, 400);
  }

  // Atomically reserve inventory per line item with rollback compensation on contention
  const decremented: Array<{ inventoryId: number; qty: number }> = [];

  for (const item of totals.items) {
    const invCond = item.variantId
      ? and(eq(inventory.productId, item.productId), eq(inventory.variantId, item.variantId))
      : eq(inventory.productId, item.productId);
    const [invRow] = await db.select().from(inventory).where(invCond).limit(1);

    if (!invRow) {
      for (const comp of decremented) {
        await db
          .update(inventory)
          .set({
            quantityAvailable: sql`${inventory.quantityAvailable} + ${comp.qty}`,
            quantityReserved: sql`GREATEST(0, ${inventory.quantityReserved} - ${comp.qty})`,
          })
          .where(eq(inventory.id, comp.inventoryId));
      }
      return c.json({ error: `${item.name} is temporarily out of stock.` }, 409);
    }

    const updatedInv = await db
      .update(inventory)
      .set({
        quantityAvailable: sql`${inventory.quantityAvailable} - ${item.quantity}`,
        quantityReserved: sql`${inventory.quantityReserved} + ${item.quantity}`,
        updatedAt: new Date(),
      })
      .where(and(eq(inventory.id, invRow.id), gte(inventory.quantityAvailable, item.quantity)))
      .returning({ id: inventory.id });

    if (updatedInv.length === 0) {
      for (const comp of decremented) {
        await db
          .update(inventory)
          .set({
            quantityAvailable: sql`${inventory.quantityAvailable} + ${comp.qty}`,
            quantityReserved: sql`GREATEST(0, ${inventory.quantityReserved} - ${comp.qty})`,
          })
          .where(eq(inventory.id, comp.inventoryId));
      }
      return c.json(
        { error: `Insufficient stock for ${item.name}. Please adjust cart quantity.` },
        409,
      );
    }

    decremented.push({ inventoryId: invRow.id, qty: item.quantity });
  }

  // Atomically increment coupon redemption if applied
  if (totals.appliedCoupon) {
    const updatedCoupon = await db
      .update(coupons)
      .set({ usedCount: sql`${coupons.usedCount} + 1` })
      .where(
        and(
          eq(coupons.code, totals.appliedCoupon.code),
          or(isNull(coupons.usageLimit), sql`${coupons.usedCount} < ${coupons.usageLimit}`),
        ),
      )
      .returning({ id: coupons.id });

    if (updatedCoupon.length === 0) {
      for (const comp of decremented) {
        await db
          .update(inventory)
          .set({
            quantityAvailable: sql`${inventory.quantityAvailable} + ${comp.qty}`,
            quantityReserved: sql`GREATEST(0, ${inventory.quantityReserved} - ${comp.qty})`,
          })
          .where(eq(inventory.id, comp.inventoryId));
      }
      return c.json({ error: 'Applied coupon limit was just reached. Please remove coupon and retry.' }, 409);
    }
  }

  const orderNumber = generateOrderNumber();
  const paymentAdapter = getActivePaymentAdapter();
  const paymentPrep = await paymentAdapter.prepareOrder({
    orderNumber,
    amountInr: totals.totalInr,
    customerEmail: parsed.data.email,
    customerName: parsed.data.customerName,
  });

  const cleanAddr = {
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
  };

  const [createdOrder] = await db
    .insert(orders)
    .values({
      orderNumber,
      userId: user?.id ?? null,
      email: parsed.data.email,
      customerName: sanitizePlainText(parsed.data.customerName, 100),
      customerPhone: sanitizePlainText(parsed.data.customerPhone, 20),
      shippingAddress: cleanAddr,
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
      notes: parsed.data.notes ? sanitizePlainText(parsed.data.notes, 500) : null,
      trackingNumber: `BTX-${orderNumber.slice(3)}`,
      carrier: 'BRO TECH Express Pan-India',
    })
    .returning();

  const createdItems = await db
    .insert(orderItems)
    .values(
      totals.items.map((item) => ({
        orderId: createdOrder.id,
        productId: item.productId,
        variantId: item.variantId,
        productName: item.name,
        variantName: item.variantName,
        sku: item.sku,
        unitPriceInr: item.unitPriceInr,
        quantity: item.quantity,
        totalPriceInr: item.lineTotalInr,
        imageUrl: item.imageUrl,
      })),
    )
    .returning();

  // Clear cart after successful order creation
  await db.delete(cartItems).where(eq(cartItems.cartId, cart.id));

  // Optionally save shipping address for logged-in user
  if (user && parsed.data.saveAddress) {
    await db.insert(addresses).values({
      userId: user.id,
      label: 'Checkout Saved',
      ...cleanAddr,
      line2: cleanAddr.line2 || null,
      isDefault: false,
    });
  }

  return c.json(
    {
      order: {
        ...createdOrder,
        items: createdItems,
      },
      paymentInstructions: paymentPrep.clientInstructions,
    },
    201,
  );
});

checkoutRoutes.get('/track', async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const orderNumber = (c.req.query('orderNumber') || '').trim().toUpperCase();
  const contact = (c.req.query('contact') || '').trim().toLowerCase();

  if (!orderNumber) {
    return c.json({ error: 'Order number is required.' }, 400);
  }

  const [ord] = await db
    .select()
    .from(orders)
    .where(eq(orders.orderNumber, orderNumber))
    .limit(1);

  if (!ord) {
    return c.json({ error: 'Order not found.' }, 404);
  }

  const isOwner = user && (user.role === 'admin' || ord.userId === user.id);
  const matchesEmail = contact && ord.email.toLowerCase() === contact;
  const matchesPhone =
    contact && ord.customerPhone.replace(/\D/g, '').endsWith(contact.replace(/\D/g, '').slice(-4));

  if (!isOwner && !matchesEmail && !matchesPhone) {
    return c.json(
      { error: 'Verify with order email or phone number to view full tracking details.' },
      403,
    );
  }

  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, ord.id));

  return c.json({
    order: {
      orderNumber: ord.orderNumber,
      status: ord.status,
      paymentMode: ord.paymentMode,
      paymentStatus: ord.paymentStatus,
      carrier: ord.carrier,
      trackingNumber: ord.trackingNumber,
      subtotalInr: ord.subtotalInr,
      discountInr: ord.discountInr,
      shippingInr: ord.shippingInr,
      taxInr: ord.taxInr,
      totalInr: ord.totalInr,
      couponCode: ord.couponCode,
      shippingAddress: ord.shippingAddress,
      createdAt: ord.createdAt,
      updatedAt: ord.updatedAt,
      items,
    },
  });
});
