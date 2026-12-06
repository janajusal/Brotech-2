import { Hono } from 'hono';
import { and, eq, isNull } from 'drizzle-orm';
import { cartItems, inventory, products, productVariants } from '../../shared/db/schema';
import { cartMutateSchema, cartQtyUpdateSchema } from '../../shared/validators';
import {
  buildGuestCartCookie,
  GUEST_CART_COOKIE_NAME,
  isHttpsRequest,
  parseCookieHeader,
  type AppVariables,
} from '../lib/auth';
import { generateRandomToken } from '../lib/crypto';
import type { AppBindings } from '../lib/env';
import { hydrateCartTotals, resolveOrCreateCart } from '../lib/pricing';

export const cartRoutes = new Hono<{ Bindings: AppBindings; Variables: AppVariables }>();

async function getCallerCart(c: {
  get: <K extends keyof AppVariables>(key: K) => AppVariables[K];
  req: { header: (name: string) => string | undefined; raw: Request };
  header: (name: string, value: string) => void;
}) {
  const db = c.get('db');
  const user = c.get('user');
  const cookies = parseCookieHeader(c.req.header('Cookie'));
  let guestToken = cookies[GUEST_CART_COOKIE_NAME] || null;

  if (!user && !guestToken) {
    guestToken = generateRandomToken(24);
    c.header('Set-Cookie', buildGuestCartCookie(guestToken, isHttpsRequest(c.req.raw)));
  }

  return resolveOrCreateCart(db, user?.id ?? null, guestToken);
}

cartRoutes.get('/', async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const cookies = parseCookieHeader(c.req.header('Cookie'));
  const guestToken = cookies[GUEST_CART_COOKIE_NAME] || null;
  const coupon = c.req.query('coupon');

  if (!user && !guestToken) {
    return c.json({
      items: [],
      itemCount: 0,
      subtotalInr: 0,
      discountInr: 0,
      shippingInr: 0,
      freeShippingThresholdInr: 1999,
      amountToFreeShippingInr: 1999,
      taxInr: 0,
      totalInr: 0,
      appliedCoupon: null,
      couponError: null,
    });
  }

  const cart = await resolveOrCreateCart(db, user?.id ?? null, guestToken);
  const totals = await hydrateCartTotals(db, cart.id, coupon);
  return c.json({ cartId: cart.id, ...totals });
});

cartRoutes.post('/items', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = cartMutateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || 'Invalid cart item' }, 400);
  }

  const db = c.get('db');
  const [prod] = await db
    .select()
    .from(products)
    .where(eq(products.id, parsed.data.productId))
    .limit(1);

  if (!prod || prod.status !== 'active') {
    return c.json({ error: 'Product unavailable' }, 404);
  }

  let variantId = parsed.data.variantId ?? null;
  if (variantId) {
    const [variant] = await db
      .select()
      .from(productVariants)
      .where(and(eq(productVariants.id, variantId), eq(productVariants.productId, prod.id)))
      .limit(1);
    if (!variant) {
      return c.json({ error: 'Selected variant does not exist' }, 400);
    }
  } else {
    const vars = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.productId, prod.id));
    const def = vars.find((v) => v.isDefault) || vars[0];
    variantId = def?.id ?? null;
  }

  const invRows = await db
    .select()
    .from(inventory)
    .where(
      variantId
        ? and(eq(inventory.productId, prod.id), eq(inventory.variantId, variantId))
        : eq(inventory.productId, prod.id),
    );
  const stock = invRows.reduce((s, r) => s + Math.max(0, r.quantityAvailable), 0);
  if (stock <= 0) {
    return c.json({ error: 'This edition is currently out of stock.' }, 409);
  }

  const cart = await getCallerCart(c);
  const existingCond = variantId
    ? and(
        eq(cartItems.cartId, cart.id),
        eq(cartItems.productId, prod.id),
        eq(cartItems.variantId, variantId),
      )
    : and(
        eq(cartItems.cartId, cart.id),
        eq(cartItems.productId, prod.id),
        isNull(cartItems.variantId),
      );
  const [existing] = await db.select().from(cartItems).where(existingCond).limit(1);

  const nextQty = (existing?.quantity || 0) + parsed.data.quantity;
  if (nextQty > stock) {
    return c.json({ error: `Only ${stock} units available in stock.` }, 409);
  }

  if (existing) {
    await db.update(cartItems).set({ quantity: nextQty }).where(eq(cartItems.id, existing.id));
  } else {
    await db.insert(cartItems).values({
      cartId: cart.id,
      productId: prod.id,
      variantId,
      quantity: nextQty,
    });
  }

  const totals = await hydrateCartTotals(db, cart.id);
  return c.json({ cartId: cart.id, ...totals }, 201);
});

cartRoutes.patch('/items/:itemId', async (c) => {
  const itemId = Number.parseInt(c.req.param('itemId'), 10);
  if (!Number.isFinite(itemId)) {
    return c.json({ error: 'Invalid item ID' }, 400);
  }
  const body = await c.req.json().catch(() => null);
  const parsed = cartQtyUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid quantity' }, 400);
  }

  const db = c.get('db');
  const cart = await getCallerCart(c);
  const [existing] = await db
    .select()
    .from(cartItems)
    .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart.id)))
    .limit(1);

  if (!existing) {
    return c.json({ error: 'Cart item not found' }, 404);
  }

  if (parsed.data.quantity === 0) {
    await db.delete(cartItems).where(eq(cartItems.id, existing.id));
  } else {
    const invRows = await db
      .select()
      .from(inventory)
      .where(
        existing.variantId
          ? and(
              eq(inventory.productId, existing.productId),
              eq(inventory.variantId, existing.variantId),
            )
          : eq(inventory.productId, existing.productId),
      );
    const stock = invRows.reduce((s, r) => s + Math.max(0, r.quantityAvailable), 0);
    if (parsed.data.quantity > stock) {
      return c.json({ error: `Only ${stock} units available in stock.` }, 409);
    }
    await db
      .update(cartItems)
      .set({ quantity: parsed.data.quantity })
      .where(eq(cartItems.id, existing.id));
  }

  const totals = await hydrateCartTotals(db, cart.id);
  return c.json({ cartId: cart.id, ...totals });
});

cartRoutes.delete('/items/:itemId', async (c) => {
  const itemId = Number.parseInt(c.req.param('itemId'), 10);
  if (!Number.isFinite(itemId)) {
    return c.json({ error: 'Invalid item ID' }, 400);
  }
  const db = c.get('db');
  const cart = await getCallerCart(c);
  await db
    .delete(cartItems)
    .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart.id)));
  const totals = await hydrateCartTotals(db, cart.id);
  return c.json({ cartId: cart.id, ...totals });
});

cartRoutes.delete('/', async (c) => {
  const db = c.get('db');
  const cart = await getCallerCart(c);
  await db.delete(cartItems).where(eq(cartItems.cartId, cart.id));
  const totals = await hydrateCartTotals(db, cart.id);
  return c.json({ cartId: cart.id, ...totals });
});
