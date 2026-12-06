import { Hono } from 'hono';
import { and, desc, eq, sql } from 'drizzle-orm';
import {
  addresses,
  customerProfiles,
  inventory,
  orderItems,
  orders,
  productImages,
  products,
  users,
  wishlists,
} from '../../shared/db/schema';
import { addressSchema, sanitizePlainText } from '../../shared/validators';
import type { AppVariables } from '../lib/auth';
import type { AppBindings } from '../lib/env';
import { z } from 'zod';

export const accountRoutes = new Hono<{ Bindings: AppBindings; Variables: AppVariables }>();

accountRoutes.use('*', async (c, next) => {
  const user = c.get('user');
  if (!user) {
    return c.json({ error: 'Please sign in to access your account.' }, 401);
  }
  await next();
});

const profilePatchSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().min(8).max(20).optional().or(z.literal('')),
  preferredMode: z.enum(['retail', 'wholesale']).optional(),
  companyName: z.string().trim().max(120).optional().or(z.literal('')),
  gstin: z.string().trim().max(24).optional().or(z.literal('')),
  newsletterOptIn: z.boolean().optional(),
});

accountRoutes.get('/profile', async (c) => {
  const user = c.get('user')!;
  const db = c.get('db');
  const [profile] = await db
    .select()
    .from(customerProfiles)
    .where(eq(customerProfiles.userId, user.id))
    .limit(1);

  return c.json({ user, profile: profile || null });
});

accountRoutes.patch('/profile', async (c) => {
  const user = c.get('user')!;
  const db = c.get('db');
  const body = await c.req.json().catch(() => null);
  const parsed = profilePatchSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || 'Invalid profile update' }, 400);
  }

  if (parsed.data.name || parsed.data.phone !== undefined) {
    await db
      .update(users)
      .set({
        ...(parsed.data.name ? { name: sanitizePlainText(parsed.data.name, 80) } : {}),
        ...(parsed.data.phone !== undefined
          ? { phone: parsed.data.phone ? sanitizePlainText(parsed.data.phone, 20) : null }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));
  }

  const [existing] = await db
    .select()
    .from(customerProfiles)
    .where(eq(customerProfiles.userId, user.id))
    .limit(1);

  const profilePayload = {
    preferredMode: parsed.data.preferredMode ?? existing?.preferredMode ?? 'retail',
    companyName:
      parsed.data.companyName !== undefined
        ? sanitizePlainText(parsed.data.companyName, 120) || null
        : existing?.companyName ?? null,
    gstin:
      parsed.data.gstin !== undefined
        ? sanitizePlainText(parsed.data.gstin, 24).toUpperCase() || null
        : existing?.gstin ?? null,
    newsletterOptIn: parsed.data.newsletterOptIn ?? existing?.newsletterOptIn ?? true,
    updatedAt: new Date(),
  };

  if (existing) {
    await db
      .update(customerProfiles)
      .set(profilePayload)
      .where(eq(customerProfiles.userId, user.id));
  } else {
    await db.insert(customerProfiles).values({
      userId: user.id,
      ...profilePayload,
    });
  }

  const [updatedUser] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
  const [updatedProfile] = await db
    .select()
    .from(customerProfiles)
    .where(eq(customerProfiles.userId, user.id))
    .limit(1);

  return c.json({
    user: {
      id: updatedUser.id,
      email: updatedUser.email,
      name: updatedUser.name,
      phone: updatedUser.phone,
      role: updatedUser.role,
      loyaltyTier: updatedProfile?.loyaltyTier || 'Neon Insider',
      preferredMode: updatedProfile?.preferredMode || 'retail',
    },
    profile: updatedProfile,
  });
});

accountRoutes.get('/addresses', async (c) => {
  const user = c.get('user')!;
  const db = c.get('db');
  const rows = await db
    .select()
    .from(addresses)
    .where(eq(addresses.userId, user.id))
    .orderBy(desc(addresses.isDefault), desc(addresses.id));
  return c.json({ addresses: rows });
});

accountRoutes.post('/addresses', async (c) => {
  const user = c.get('user')!;
  const db = c.get('db');
  const body = await c.req.json().catch(() => null);
  const parsed = addressSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || 'Invalid address' }, 400);
  }

  if (parsed.data.isDefault) {
    await db.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, user.id));
  }

  const [created] = await db
    .insert(addresses)
    .values({
      userId: user.id,
      label: sanitizePlainText(parsed.data.label, 40),
      fullName: sanitizePlainText(parsed.data.fullName, 100),
      phone: sanitizePlainText(parsed.data.phone, 20),
      line1: sanitizePlainText(parsed.data.line1, 200),
      line2: parsed.data.line2 ? sanitizePlainText(parsed.data.line2, 200) : null,
      city: sanitizePlainText(parsed.data.city, 80),
      state: sanitizePlainText(parsed.data.state, 80),
      postalCode: sanitizePlainText(parsed.data.postalCode, 12),
      country: sanitizePlainText(parsed.data.country, 60),
      isDefault: parsed.data.isDefault,
    })
    .returning();

  return c.json({ address: created }, 201);
});

accountRoutes.delete('/addresses/:id', async (c) => {
  const user = c.get('user')!;
  const db = c.get('db');
  const id = Number.parseInt(c.req.param('id'), 10);
  if (!Number.isFinite(id)) return c.json({ error: 'Invalid address ID' }, 400);

  await db
    .delete(addresses)
    .where(and(eq(addresses.id, id), eq(addresses.userId, user.id)));
  return c.json({ success: true });
});

accountRoutes.get('/wishlist', async (c) => {
  const user = c.get('user')!;
  const db = c.get('db');
  const rows = await db
    .select({
      wishlistId: wishlists.id,
      productId: products.id,
      slug: products.slug,
      name: products.name,
      subtitle: products.subtitle,
      priceInr: products.priceInr,
      compareAtPriceInr: products.compareAtPriceInr,
      createdAt: wishlists.createdAt,
    })
    .from(wishlists)
    .innerJoin(products, eq(wishlists.productId, products.id))
    .where(eq(wishlists.userId, user.id))
    .orderBy(desc(wishlists.createdAt));

  const enriched = await Promise.all(
    rows.map(async (r) => {
      const [img] = await db
        .select()
        .from(productImages)
        .where(eq(productImages.productId, r.productId))
        .limit(1);
      return {
        ...r,
        primaryImage: img?.url || '/images/products/smartwatch-gadget.jpg',
      };
    }),
  );

  return c.json({ items: enriched });
});

accountRoutes.post('/wishlist/toggle', async (c) => {
  const user = c.get('user')!;
  const db = c.get('db');
  const body = (await c.req.json().catch(() => null)) as { productId?: number } | null;
  const productId = Number(body?.productId);
  if (!Number.isFinite(productId) || productId <= 0) {
    return c.json({ error: 'Valid productId is required' }, 400);
  }

  const [existing] = await db
    .select()
    .from(wishlists)
    .where(and(eq(wishlists.userId, user.id), eq(wishlists.productId, productId)))
    .limit(1);

  let wishlisted = false;
  if (existing) {
    await db.delete(wishlists).where(eq(wishlists.id, existing.id));
  } else {
    const [prod] = await db.select().from(products).where(eq(products.id, productId)).limit(1);
    if (!prod) return c.json({ error: 'Product not found' }, 404);
    await db.insert(wishlists).values({ userId: user.id, productId });
    wishlisted = true;
  }

  const all = await db
    .select({ productId: wishlists.productId })
    .from(wishlists)
    .where(eq(wishlists.userId, user.id));

  return c.json({
    wishlisted,
    wishlistProductIds: all.map((w) => w.productId),
  });
});

accountRoutes.get('/orders', async (c) => {
  const user = c.get('user')!;
  const db = c.get('db');
  const userOrders = await db
    .select()
    .from(orders)
    .where(eq(orders.userId, user.id))
    .orderBy(desc(orders.createdAt));

  const enriched = await Promise.all(
    userOrders.map(async (ord) => {
      const items = await db.select().from(orderItems).where(eq(orderItems.orderId, ord.id));
      return { ...ord, items };
    }),
  );

  return c.json({ orders: enriched });
});

accountRoutes.get('/orders/:orderNumber', async (c) => {
  const user = c.get('user')!;
  const db = c.get('db');
  const orderNumber = c.req.param('orderNumber').trim().toUpperCase();
  const [ord] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.orderNumber, orderNumber), eq(orders.userId, user.id)))
    .limit(1);

  if (!ord) {
    return c.json({ error: 'Order not found' }, 404);
  }

  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, ord.id));
  return c.json({ order: { ...ord, items } });
});

accountRoutes.post('/orders/:orderNumber/cancel', async (c) => {
  const user = c.get('user')!;
  const db = c.get('db');
  const orderNumber = c.req.param('orderNumber').trim().toUpperCase();
  const [ord] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.orderNumber, orderNumber), eq(orders.userId, user.id)))
    .limit(1);

  if (!ord) {
    return c.json({ error: 'Order not found' }, 404);
  }

  if (ord.status !== 'pending_confirmation' && ord.status !== 'confirmed') {
    return c.json(
      { error: `Cannot cancel order in "${ord.status}" status. Please contact BRO TECH support.` },
      409,
    );
  }

  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, ord.id));
  for (const item of items) {
    if (item.productId) {
      const invCond = item.variantId
        ? and(eq(inventory.productId, item.productId), eq(inventory.variantId, item.variantId))
        : eq(inventory.productId, item.productId);
      const [invRow] = await db.select().from(inventory).where(invCond).limit(1);
      if (invRow) {
        await db
          .update(inventory)
          .set({
            quantityAvailable: sql`${inventory.quantityAvailable} + ${item.quantity}`,
            quantityReserved: sql`GREATEST(0, ${inventory.quantityReserved} - ${item.quantity})`,
            updatedAt: new Date(),
          })
          .where(eq(inventory.id, invRow.id));
      }
    }
  }

  const [updated] = await db
    .update(orders)
    .set({ status: 'cancelled', updatedAt: new Date() })
    .where(eq(orders.id, ord.id))
    .returning();

  return c.json({ order: { ...updated, items } });
});
