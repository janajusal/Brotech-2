import { Hono } from 'hono';
import { and, asc, desc, eq, lte, ne } from 'drizzle-orm';
import {
  adminActivityLogs,
  brands,
  categories,
  coupons,
  customerProfiles,
  inventory,
  newsletterSubscribers,
  orderItems,
  orders,
  productImages,
  products,
  productVariants,
  promotionalCampaigns,
  siteSettings,
  users,
} from '../../shared/db/schema';
import {
  adminCampaignSchema,
  adminCouponSchema,
  adminOrderUpdateSchema,
  adminProductInputSchema,
  sanitizePlainText,
} from '../../shared/validators';
import { getClientIp, type AppVariables } from '../lib/auth';
import type { AppDb } from '../lib/db';
import type { AppBindings } from '../lib/env';
import { z } from 'zod';

export const adminRoutes = new Hono<{ Bindings: AppBindings; Variables: AppVariables }>();

// Strict server-side administrator RBAC gate
adminRoutes.use('*', async (c, next) => {
  const user = c.get('user');
  if (!user) {
    return c.json({ error: 'Authentication required' }, 401);
  }
  if (user.role !== 'admin') {
    return c.json({ error: 'Forbidden: Administrator access required' }, 403);
  }
  await next();
});

async function logAdminAction(
  db: AppDb,
  adminUserId: number,
  action: string,
  entityType: string,
  entityId: string,
  summary: string,
  request: Request,
  metadata: Record<string, unknown> = {},
) {
  await db.insert(adminActivityLogs).values({
    adminUserId,
    action,
    entityType,
    entityId,
    summary,
    metadata,
    ipAddress: getClientIp(request),
  });
}

function toSlug(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 140);
}

adminRoutes.get('/overview', async (c) => {
  const db = c.get('db');
  const [allOrders, allOrderItems, allProducts, allCats, allUsers, lowStockRows, recentLogs, subRows] =
    await Promise.all([
      db.select().from(orders).orderBy(desc(orders.createdAt)),
      db.select().from(orderItems),
      db.select().from(products),
      db.select().from(categories),
      db.select().from(users),
      db
        .select({
          inventoryId: inventory.id,
          productId: products.id,
          productName: products.name,
          sku: products.sku,
          quantityAvailable: inventory.quantityAvailable,
          lowStockThreshold: inventory.lowStockThreshold,
          warehouseLocation: inventory.warehouseLocation,
        })
        .from(inventory)
        .innerJoin(products, eq(inventory.productId, products.id))
        .where(lte(inventory.quantityAvailable, inventory.lowStockThreshold)),
      db
        .select()
        .from(adminActivityLogs)
        .orderBy(desc(adminActivityLogs.createdAt))
        .limit(15),
      db.select().from(newsletterSubscribers),
    ]);

  const nonCancelled = allOrders.filter((o) => o.status !== 'cancelled');
  const totalRevenueInr = nonCancelled.reduce((s, o) => s + o.totalInr, 0);
  const averageOrderValueInr =
    nonCancelled.length > 0 ? Math.round(totalRevenueInr / nonCancelled.length) : 0;

  // Group sales trends by date (last 10 days)
  const dailyMap = new Map<string, { date: string; revenueInr: number; orders: number }>();
  for (let i = 9; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400_000);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, { date: key, revenueInr: 0, orders: 0 });
  }
  for (const ord of nonCancelled) {
    const key = ord.createdAt.toISOString().slice(0, 10);
    const bucket = dailyMap.get(key);
    if (bucket) {
      bucket.revenueInr += ord.totalInr;
      bucket.orders += 1;
    }
  }

  // Bestselling products & Category revenue
  const prodStats = new Map<
    number,
    { productId: number; name: string; sku: string; unitsSold: number; revenueInr: number }
  >();
  const validOrderIds = new Set(nonCancelled.map((o) => o.id));
  const prodCatMap = new Map(allProducts.map((p) => [p.id, p.categoryId]));
  const catNameMap = new Map(allCats.map((cat) => [cat.id, cat.name]));
  const catPerfMap = new Map<string, { category: string; revenueInr: number; units: number }>();

  for (const line of allOrderItems) {
    if (!validOrderIds.has(line.orderId)) continue;
    if (line.productId) {
      const existing = prodStats.get(line.productId) || {
        productId: line.productId,
        name: line.productName,
        sku: line.sku,
        unitsSold: 0,
        revenueInr: 0,
      };
      existing.unitsSold += line.quantity;
      existing.revenueInr += line.totalPriceInr;
      prodStats.set(line.productId, existing);

      const catId = prodCatMap.get(line.productId);
      const catName = (catId && catNameMap.get(catId)) || 'Other';
      const cEntry = catPerfMap.get(catName) || { category: catName, revenueInr: 0, units: 0 };
      cEntry.revenueInr += line.totalPriceInr;
      cEntry.units += line.quantity;
      catPerfMap.set(catName, cEntry);
    }
  }

  const statusBreakdown = allOrders.reduce<Record<string, number>>((acc, o) => {
    acc[o.status] = (acc[o.status] || 0) + 1;
    return acc;
  }, {});

  return c.json({
    metrics: {
      totalRevenueInr,
      totalOrders: allOrders.length,
      activeOrders: nonCancelled.filter((o) => o.status !== 'delivered').length,
      averageOrderValueInr,
      totalCustomers: allUsers.filter((u) => u.role === 'customer').length,
      totalProducts: allProducts.length,
      lowStockCount: lowStockRows.length,
      newsletterCount: subRows.length,
    },
    salesTrends: Array.from(dailyMap.values()),
    statusBreakdown,
    bestsellers: Array.from(prodStats.values())
      .sort((a, b) => b.revenueInr - a.revenueInr)
      .slice(0, 6),
    categoryPerformance: Array.from(catPerfMap.values()).sort(
      (a, b) => b.revenueInr - a.revenueInr,
    ),
    lowStockAlerts: lowStockRows,
    recentOrders: allOrders.slice(0, 6),
    recentActivities: recentLogs,
  });
});

// Product Management
adminRoutes.get('/products', async (c) => {
  const db = c.get('db');
  const [prods, cats, brandList, imgs, vars, invs] = await Promise.all([
    db.select().from(products).orderBy(desc(products.id)),
    db.select().from(categories).orderBy(asc(categories.sortOrder)),
    db.select().from(brands).orderBy(asc(brands.name)),
    db.select().from(productImages),
    db.select().from(productVariants),
    db.select().from(inventory),
  ]);

  const catMap = new Map(cats.map((cat) => [cat.id, cat]));
  const brandMap = new Map(brandList.map((b) => [b.id, b]));

  return c.json({
    products: prods.map((p) => ({
      ...p,
      category: catMap.get(p.categoryId) || null,
      brand: brandMap.get(p.brandId) || null,
      images: imgs.filter((i) => i.productId === p.id),
      variants: vars.filter((v) => v.productId === p.id),
      stockAvailable: invs
        .filter((inv) => inv.productId === p.id)
        .reduce((s, r) => s + r.quantityAvailable, 0),
    })),
    categories: cats,
    brands: brandList,
  });
});

adminRoutes.post('/products', async (c) => {
  const admin = c.get('user')!;
  const db = c.get('db');
  const body = await c.req.json().catch(() => null);
  const parsed = adminProductInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || 'Invalid product payload' }, 400);
  }

  const d = parsed.data;
  const slug = d.slug ? toSlug(d.slug) : toSlug(d.name);

  const [dupSku] = await db.select().from(products).where(eq(products.sku, d.sku)).limit(1);
  if (dupSku) return c.json({ error: `SKU ${d.sku} already exists` }, 409);

  const [dupSlug] = await db.select().from(products).where(eq(products.slug, slug)).limit(1);
  const finalSlug = dupSlug ? `${slug}-${Date.now().toString().slice(-4)}` : slug;

  const [created] = await db
    .insert(products)
    .values({
      sku: sanitizePlainText(d.sku, 60),
      name: sanitizePlainText(d.name, 160),
      slug: finalSlug,
      subtitle: sanitizePlainText(d.subtitle, 220),
      description: sanitizePlainText(d.description, 4000),
      highlights: d.highlights.map((h) => sanitizePlainText(h, 160)),
      specs: d.specs,
      categoryId: d.categoryId,
      brandId: d.brandId,
      priceInr: d.priceInr,
      compareAtPriceInr: d.compareAtPriceInr ?? null,
      wholesaleMinQty: d.wholesaleMinQty,
      wholesalePriceInr: d.wholesalePriceInr ?? null,
      isFeatured: d.isFeatured,
      isBestseller: d.isBestseller,
      isNewArrival: d.isNewArrival,
      isLimitedOffer: d.isLimitedOffer,
      status: d.status,
    })
    .returning();

  await db.insert(productImages).values(
    d.images.map((img, idx) => ({
      productId: created.id,
      url: img.url,
      altText: sanitizePlainText(img.altText, 180),
      sortOrder: idx,
      isPrimary: idx === 0 ? true : img.isPrimary,
    })),
  );

  const variantsToInsert =
    d.variants.length > 0
      ? d.variants
      : [
          {
            sku: `${created.sku}-STD`,
            name: 'Standard Edition',
            priceDeltaInr: 0,
            colorHex: '#9333ea',
            isDefault: true,
            stockQuantity: d.stockQuantity,
          },
        ];

  const insertedVars = await db
    .insert(productVariants)
    .values(
      variantsToInsert.map((v, i) => ({
        productId: created.id,
        sku: sanitizePlainText(v.sku, 60),
        name: sanitizePlainText(v.name, 100),
        attributes: { edition: v.name },
        priceDeltaInr: v.priceDeltaInr,
        colorHex: v.colorHex ?? null,
        isDefault: i === 0 ? true : v.isDefault,
      })),
    )
    .returning();

  for (let i = 0; i < insertedVars.length; i++) {
    await db.insert(inventory).values({
      productId: created.id,
      variantId: insertedVars[i].id,
      quantityAvailable: variantsToInsert[i].stockQuantity ?? d.stockQuantity,
      lowStockThreshold: d.lowStockThreshold,
      warehouseLocation: 'Jaleswar Flagship Hub, Odisha',
    });
  }

  await logAdminAction(
    db,
    admin.id,
    'PRODUCT_CREATED',
    'product',
    String(created.id),
    `Created product ${created.name} (${created.sku})`,
    c.req.raw,
  );

  return c.json({ product: created }, 201);
});

adminRoutes.put('/products/:id', async (c) => {
  const admin = c.get('user')!;
  const db = c.get('db');
  const id = Number.parseInt(c.req.param('id'), 10);
  if (!Number.isFinite(id)) return c.json({ error: 'Invalid product ID' }, 400);

  const body = await c.req.json().catch(() => null);
  const parsed = adminProductInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || 'Invalid product update' }, 400);
  }

  const d = parsed.data;
  const [existing] = await db.select().from(products).where(eq(products.id, id)).limit(1);
  if (!existing) return c.json({ error: 'Product not found' }, 404);

  const [updated] = await db
    .update(products)
    .set({
      sku: sanitizePlainText(d.sku, 60),
      name: sanitizePlainText(d.name, 160),
      subtitle: sanitizePlainText(d.subtitle, 220),
      description: sanitizePlainText(d.description, 4000),
      highlights: d.highlights.map((h) => sanitizePlainText(h, 160)),
      specs: d.specs,
      categoryId: d.categoryId,
      brandId: d.brandId,
      priceInr: d.priceInr,
      compareAtPriceInr: d.compareAtPriceInr ?? null,
      wholesaleMinQty: d.wholesaleMinQty,
      wholesalePriceInr: d.wholesalePriceInr ?? null,
      isFeatured: d.isFeatured,
      isBestseller: d.isBestseller,
      isNewArrival: d.isNewArrival,
      isLimitedOffer: d.isLimitedOffer,
      status: d.status,
      updatedAt: new Date(),
    })
    .where(eq(products.id, id))
    .returning();

  // Replace images
  await db.delete(productImages).where(eq(productImages.productId, id));
  await db.insert(productImages).values(
    d.images.map((img, idx) => ({
      productId: id,
      url: img.url,
      altText: sanitizePlainText(img.altText, 180),
      sortOrder: idx,
      isPrimary: idx === 0 ? true : img.isPrimary,
    })),
  );

  // Update primary inventory level safely
  const [firstInv] = await db
    .select()
    .from(inventory)
    .where(eq(inventory.productId, id))
    .limit(1);
  if (firstInv) {
    await db
      .update(inventory)
      .set({
        quantityAvailable: d.stockQuantity,
        lowStockThreshold: d.lowStockThreshold,
        updatedAt: new Date(),
      })
      .where(eq(inventory.id, firstInv.id));
  } else {
    await db.insert(inventory).values({
      productId: id,
      quantityAvailable: d.stockQuantity,
      lowStockThreshold: d.lowStockThreshold,
    });
  }

  await logAdminAction(
    db,
    admin.id,
    'PRODUCT_UPDATED',
    'product',
    String(id),
    `Updated product ${updated.name} (Stock: ${d.stockQuantity}, Price: ₹${d.priceInr})`,
    c.req.raw,
  );

  return c.json({ product: updated });
});

adminRoutes.delete('/products/:id', async (c) => {
  const admin = c.get('user')!;
  const db = c.get('db');
  const id = Number.parseInt(c.req.param('id'), 10);
  if (!Number.isFinite(id)) return c.json({ error: 'Invalid product ID' }, 400);

  const [existing] = await db.select().from(products).where(eq(products.id, id)).limit(1);
  if (!existing) return c.json({ error: 'Product not found' }, 404);

  await db.delete(products).where(eq(products.id, id));
  await logAdminAction(
    db,
    admin.id,
    'PRODUCT_DELETED',
    'product',
    String(id),
    `Deleted product ${existing.name} (${existing.sku})`,
    c.req.raw,
  );
  return c.json({ success: true });
});

// Category & Brand management
adminRoutes.post('/categories', async (c) => {
  const admin = c.get('user')!;
  const db = c.get('db');
  const schemaCat = z.object({
    name: z.string().trim().min(2).max(60),
    description: z.string().trim().min(2).max(200),
    imageUrl: z.string().trim().min(1).max(2000),
    accentColor: z.string().trim().default('#9333ea'),
  });
  const parsed = schemaCat.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid category payload' }, 400);

  const slug = toSlug(parsed.data.name);
  const [created] = await db
    .insert(categories)
    .values({
      name: sanitizePlainText(parsed.data.name, 60),
      slug,
      description: sanitizePlainText(parsed.data.description, 200),
      imageUrl: parsed.data.imageUrl,
      accentColor: parsed.data.accentColor,
      sortOrder: 10,
      isFeatured: true,
    })
    .returning();

  await logAdminAction(
    db,
    admin.id,
    'CATEGORY_CREATED',
    'category',
    String(created.id),
    `Created category ${created.name}`,
    c.req.raw,
  );
  return c.json({ category: created }, 201);
});

adminRoutes.post('/brands', async (c) => {
  const admin = c.get('user')!;
  const db = c.get('db');
  const schemaBrand = z.object({
    name: z.string().trim().min(2).max(60),
    tagline: z.string().trim().min(2).max(160),
    country: z.string().trim().min(2).max(60).default('Global'),
  });
  const parsed = schemaBrand.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid brand payload' }, 400);

  const [created] = await db
    .insert(brands)
    .values({
      name: sanitizePlainText(parsed.data.name, 60),
      slug: toSlug(parsed.data.name),
      tagline: sanitizePlainText(parsed.data.tagline, 160),
      country: sanitizePlainText(parsed.data.country, 60),
      isFeatured: true,
    })
    .returning();

  await logAdminAction(
    db,
    admin.id,
    'BRAND_CREATED',
    'brand',
    String(created.id),
    `Created brand ${created.name}`,
    c.req.raw,
  );
  return c.json({ brand: created }, 201);
});

// Order Management
adminRoutes.get('/orders', async (c) => {
  const db = c.get('db');
  const allOrders = await db.select().from(orders).orderBy(desc(orders.createdAt));
  const enriched = await Promise.all(
    allOrders.map(async (ord) => {
      const items = await db.select().from(orderItems).where(eq(orderItems.orderId, ord.id));
      return { ...ord, items };
    }),
  );
  return c.json({ orders: enriched });
});

adminRoutes.patch('/orders/:id', async (c) => {
  const admin = c.get('user')!;
  const db = c.get('db');
  const id = Number.parseInt(c.req.param('id'), 10);
  if (!Number.isFinite(id)) return c.json({ error: 'Invalid order ID' }, 400);

  const parsed = adminOrderUpdateSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || 'Invalid order update' }, 400);
  }

  const [existing] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!existing) return c.json({ error: 'Order not found' }, 404);

  // Restore inventory if transitioning to cancelled
  if (parsed.data.status === 'cancelled' && existing.status !== 'cancelled') {
    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, id));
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
              quantityAvailable: invRow.quantityAvailable + item.quantity,
              quantityReserved: Math.max(0, invRow.quantityReserved - item.quantity),
              updatedAt: new Date(),
            })
            .where(eq(inventory.id, invRow.id));
        }
      }
    }
  }

  const [updated] = await db
    .update(orders)
    .set({
      status: parsed.data.status,
      trackingNumber:
        parsed.data.trackingNumber !== undefined
          ? sanitizePlainText(parsed.data.trackingNumber || '', 80) || null
          : existing.trackingNumber,
      carrier:
        parsed.data.carrier !== undefined
          ? sanitizePlainText(parsed.data.carrier || '', 120) || existing.carrier
          : existing.carrier,
      notes:
        parsed.data.notes !== undefined
          ? sanitizePlainText(parsed.data.notes || '', 500) || null
          : existing.notes,
      updatedAt: new Date(),
    })
    .where(eq(orders.id, id))
    .returning();

  await logAdminAction(
    db,
    admin.id,
    'ORDER_STATUS_UPDATED',
    'order',
    existing.orderNumber,
    `Updated ${existing.orderNumber} status: ${existing.status} -> ${updated.status}`,
    c.req.raw,
  );

  return c.json({ order: updated });
});

// Coupons Management
adminRoutes.get('/coupons', async (c) => {
  const db = c.get('db');
  const rows = await db.select().from(coupons).orderBy(desc(coupons.createdAt));
  return c.json({ coupons: rows });
});

adminRoutes.post('/coupons', async (c) => {
  const admin = c.get('user')!;
  const db = c.get('db');
  const parsed = adminCouponSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || 'Invalid coupon payload' }, 400);
  }

  const d = parsed.data;
  const [dup] = await db.select().from(coupons).where(eq(coupons.code, d.code)).limit(1);
  if (dup) return c.json({ error: `Coupon ${d.code} already exists` }, 409);

  const [created] = await db
    .insert(coupons)
    .values({
      code: d.code,
      description: sanitizePlainText(d.description, 200),
      discountType: d.discountType,
      discountValue: d.discountValue,
      minOrderInr: d.minOrderInr,
      maxDiscountInr: d.maxDiscountInr ?? null,
      usageLimit: d.usageLimit ?? null,
      expiresAt: d.expiresAt ? new Date(d.expiresAt) : null,
      isActive: d.isActive,
    })
    .returning();

  await logAdminAction(
    db,
    admin.id,
    'COUPON_CREATED',
    'coupon',
    created.code,
    `Created coupon ${created.code}`,
    c.req.raw,
  );

  return c.json({ coupon: created }, 201);
});

adminRoutes.patch('/coupons/:id', async (c) => {
  const admin = c.get('user')!;
  const db = c.get('db');
  const id = Number.parseInt(c.req.param('id'), 10);
  if (!Number.isFinite(id)) return c.json({ error: 'Invalid ID' }, 400);
  const body = (await c.req.json().catch(() => ({}))) as { isActive?: boolean };
  const [updated] = await db
    .update(coupons)
    .set({ isActive: Boolean(body.isActive) })
    .where(eq(coupons.id, id))
    .returning();
  if (!updated) return c.json({ error: 'Coupon not found' }, 404);
  await logAdminAction(
    db,
    admin.id,
    'COUPON_TOGGLED',
    'coupon',
    updated.code,
    `Set coupon ${updated.code} active=${updated.isActive}`,
    c.req.raw,
  );
  return c.json({ coupon: updated });
});

adminRoutes.delete('/coupons/:id', async (c) => {
  const admin = c.get('user')!;
  const db = c.get('db');
  const id = Number.parseInt(c.req.param('id'), 10);
  if (!Number.isFinite(id)) return c.json({ error: 'Invalid ID' }, 400);
  await db.delete(coupons).where(eq(coupons.id, id));
  await logAdminAction(db, admin.id, 'COUPON_DELETED', 'coupon', String(id), `Deleted coupon #${id}`, c.req.raw);
  return c.json({ success: true });
});

// Promotional Campaigns & Banners
adminRoutes.get('/campaigns', async (c) => {
  const db = c.get('db');
  const rows = await db
    .select()
    .from(promotionalCampaigns)
    .orderBy(asc(promotionalCampaigns.sortOrder), desc(promotionalCampaigns.id));
  return c.json({ campaigns: rows });
});

adminRoutes.post('/campaigns', async (c) => {
  const admin = c.get('user')!;
  const db = c.get('db');
  const parsed = adminCampaignSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || 'Invalid campaign payload' }, 400);
  }
  const d = parsed.data;
  const slug = d.slug ? toSlug(d.slug) : `${toSlug(d.title)}-${Date.now().toString().slice(-4)}`;
  const [created] = await db
    .insert(promotionalCampaigns)
    .values({
      title: sanitizePlainText(d.title, 140),
      slug,
      subtitle: sanitizePlainText(d.subtitle, 240),
      badgeText: sanitizePlainText(d.badgeText, 60),
      ctaLabel: sanitizePlainText(d.ctaLabel, 50),
      ctaHref: d.ctaHref,
      imageUrl: d.imageUrl || '/images/hero/hero-rc-cars.jpg',
      bannerType: d.bannerType,
      discountPercent: d.discountPercent ?? null,
      isActive: d.isActive,
      sortOrder: d.sortOrder,
    })
    .returning();

  await logAdminAction(
    db,
    admin.id,
    'CAMPAIGN_CREATED',
    'campaign',
    created.slug,
    `Created campaign ${created.title}`,
    c.req.raw,
  );
  return c.json({ campaign: created }, 201);
});

adminRoutes.patch('/campaigns/:id', async (c) => {
  const admin = c.get('user')!;
  const db = c.get('db');
  const id = Number.parseInt(c.req.param('id'), 10);
  if (!Number.isFinite(id)) return c.json({ error: 'Invalid ID' }, 400);
  const body = (await c.req.json().catch(() => ({}))) as { isActive?: boolean };
  const [updated] = await db
    .update(promotionalCampaigns)
    .set({ isActive: Boolean(body.isActive) })
    .where(eq(promotionalCampaigns.id, id))
    .returning();
  if (!updated) return c.json({ error: 'Campaign not found' }, 404);
  await logAdminAction(
    db,
    admin.id,
    'CAMPAIGN_TOGGLED',
    'campaign',
    updated.slug,
    `Set campaign "${updated.title}" active=${updated.isActive}`,
    c.req.raw,
  );
  return c.json({ campaign: updated });
});

adminRoutes.delete('/campaigns/:id', async (c) => {
  const admin = c.get('user')!;
  const db = c.get('db');
  const id = Number.parseInt(c.req.param('id'), 10);
  if (!Number.isFinite(id)) return c.json({ error: 'Invalid ID' }, 400);
  await db.delete(promotionalCampaigns).where(eq(promotionalCampaigns.id, id));
  await logAdminAction(
    db,
    admin.id,
    'CAMPAIGN_DELETED',
    'campaign',
    String(id),
    `Deleted campaign #${id}`,
    c.req.raw,
  );
  return c.json({ success: true });
});

// Customers Management
adminRoutes.get('/customers', async (c) => {
  const db = c.get('db');
  const [allUsers, profiles, allOrders] = await Promise.all([
    db.select().from(users).orderBy(desc(users.createdAt)),
    db.select().from(customerProfiles),
    db.select().from(orders),
  ]);

  const profMap = new Map(profiles.map((p) => [p.userId, p]));

  return c.json({
    customers: allUsers.map((u) => {
      const userOrders = allOrders.filter((o) => o.userId === u.id && o.status !== 'cancelled');
      const totalSpentInr = userOrders.reduce((s, o) => s + o.totalInr, 0);
      const prof = profMap.get(u.id);
      return {
        id: u.id,
        email: u.email,
        name: u.name,
        phone: u.phone,
        role: u.role,
        isActive: u.isActive,
        loyaltyTier: prof?.loyaltyTier || 'Neon Insider',
        preferredMode: prof?.preferredMode || 'retail',
        companyName: prof?.companyName || null,
        orderCount: userOrders.length,
        totalSpentInr,
        createdAt: u.createdAt,
      };
    }),
  });
});

adminRoutes.patch('/customers/:id', async (c) => {
  const admin = c.get('user')!;
  const db = c.get('db');
  const id = Number.parseInt(c.req.param('id'), 10);
  if (!Number.isFinite(id)) return c.json({ error: 'Invalid user ID' }, 400);
  if (id === admin.id) {
    return c.json({ error: 'Cannot deactivate your own administrator session.' }, 400);
  }
  const body = (await c.req.json().catch(() => ({}))) as { isActive?: boolean };
  const [updated] = await db
    .update(users)
    .set({ isActive: Boolean(body.isActive), updatedAt: new Date() })
    .where(and(eq(users.id, id), ne(users.id, admin.id)))
    .returning();
  if (!updated) return c.json({ error: 'User not found' }, 404);
  await logAdminAction(
    db,
    admin.id,
    'CUSTOMER_STATUS_UPDATED',
    'user',
    String(id),
    `Set account ${updated.email} active=${updated.isActive}`,
    c.req.raw,
  );
  return c.json({ success: true });
});

// Activity Logs & Website Configuration
adminRoutes.get('/logs', async (c) => {
  const db = c.get('db');
  const rows = await db
    .select()
    .from(adminActivityLogs)
    .orderBy(desc(adminActivityLogs.createdAt))
    .limit(60);
  return c.json({ logs: rows });
});

adminRoutes.get('/settings', async (c) => {
  const db = c.get('db');
  const rows = await db.select().from(siteSettings);
  return c.json({
    settings: Object.fromEntries(rows.map((r) => [r.key, r.value])),
  });
});

adminRoutes.put('/settings', async (c) => {
  const admin = c.get('user')!;
  const db = c.get('db');
  const body = (await c.req.json().catch(() => null)) as {
    key?: string;
    value?: Record<string, unknown>;
  } | null;

  if (!body?.key || !body.value || typeof body.value !== 'object') {
    return c.json({ error: 'Setting key and value object are required' }, 400);
  }

  const allowedKeys = new Set(['announcement_bar', 'hero_config', 'store_config']);
  if (!allowedKeys.has(body.key)) {
    return c.json({ error: 'Unsupported setting key' }, 400);
  }

  const [existing] = await db
    .select()
    .from(siteSettings)
    .where(eq(siteSettings.key, body.key))
    .limit(1);

  if (existing) {
    await db
      .update(siteSettings)
      .set({ value: body.value, updatedBy: admin.id, updatedAt: new Date() })
      .where(eq(siteSettings.key, body.key));
  } else {
    await db.insert(siteSettings).values({
      key: body.key,
      value: body.value,
      updatedBy: admin.id,
    });
  }

  await logAdminAction(
    db,
    admin.id,
    'SITE_SETTING_UPDATED',
    'site_setting',
    body.key,
    `Updated site configuration "${body.key}"`,
    c.req.raw,
  );

  return c.json({ success: true, key: body.key, value: body.value });
});
