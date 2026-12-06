import { Hono } from 'hono';
import { asc, desc, eq, inArray } from 'drizzle-orm';
import {
  brands,
  categories,
  inventory,
  newsletterSubscribers,
  productImages,
  products,
  productVariants,
  promotionalCampaigns,
  reviews,
  siteSettings,
} from '../../shared/db/schema';
import { newsletterSchema, reviewCreateSchema, sanitizePlainText } from '../../shared/validators';
import { getClientIp, type AppVariables } from '../lib/auth';
import type { AppDb } from '../lib/db';
import type { AppBindings } from '../lib/env';
import { checkRateLimit } from '../lib/rate-limit';

export const catalogRoutes = new Hono<{ Bindings: AppBindings; Variables: AppVariables }>();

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

async function hydrateProductCards(
  db: AppDb,
  rows: Array<typeof products.$inferSelect>,
): Promise<ProductCardDto[]> {
  if (rows.length === 0) return [];
  const productIds = rows.map((p) => p.id);

  const [allCats, allBrands, allImgs, allVars, allInv] = await Promise.all([
    db.select().from(categories),
    db.select().from(brands),
    db.select().from(productImages).where(inArray(productImages.productId, productIds)),
    db.select().from(productVariants).where(inArray(productVariants.productId, productIds)),
    db.select().from(inventory).where(inArray(inventory.productId, productIds)),
  ]);

  const catMap = new Map(allCats.map((c) => [c.id, c]));
  const brandMap = new Map(allBrands.map((b) => [b.id, b]));

  return rows.map((p) => {
    const imgs = allImgs
      .filter((i) => i.productId === p.id)
      .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder);
    const vars = allVars.filter((v) => v.productId === p.id);
    const defaultVar = vars.find((v) => v.isDefault) || vars[0];
    const stockAvailable = allInv
      .filter((inv) => inv.productId === p.id)
      .reduce((sum, inv) => sum + Math.max(0, inv.quantityAvailable), 0);

    const cat = catMap.get(p.categoryId);
    const brand = brandMap.get(p.brandId);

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
      offerEndsAt: p.offerEndsAt ? p.offerEndsAt.toISOString() : null,
      ratingAvg: p.ratingAvg,
      reviewCount: p.reviewCount,
      stockAvailable,
      category: {
        id: cat?.id ?? 0,
        name: cat?.name ?? 'Tech',
        slug: cat?.slug ?? 'tech',
        accentColor: cat?.accentColor ?? '#9333ea',
      },
      brand: {
        id: brand?.id ?? 0,
        name: brand?.name ?? 'BRO TECH',
        slug: brand?.slug ?? 'brotech',
      },
      primaryImage: imgs[0]?.url || '/images/products/smartwatch-gadget.jpg',
      hoverImage: imgs[1]?.url || null,
      defaultVariantId: defaultVar?.id ?? null,
    };
  });
}

catalogRoutes.get('/home', async (c) => {
  const db = c.get('db');
  const [cats, allBrands, activeProducts, campaigns, settingsRows] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.sortOrder)),
    db.select().from(brands).where(eq(brands.isFeatured, true)),
    db.select().from(products).where(eq(products.status, 'active')).orderBy(desc(products.id)),
    db
      .select()
      .from(promotionalCampaigns)
      .where(eq(promotionalCampaigns.isActive, true))
      .orderBy(asc(promotionalCampaigns.sortOrder)),
    db.select().from(siteSettings),
  ]);

  const cards = await hydrateProductCards(db, activeProducts);
  const countByCat = new Map<number, number>();
  for (const card of cards) {
    countByCat.set(card.category.id, (countByCat.get(card.category.id) || 0) + 1);
  }

  const settingsMap = Object.fromEntries(settingsRows.map((s) => [s.key, s.value]));

  return c.json({
    settings: settingsMap,
    categories: cats.map((cat) => ({
      ...cat,
      productCount: countByCat.get(cat.id) || 0,
    })),
    brands: allBrands,
    campaigns,
    featured: cards.filter((p) => p.isFeatured).slice(0, 8),
    bestsellers: cards.filter((p) => p.isBestseller).slice(0, 8),
    newArrivals: cards.filter((p) => p.isNewArrival).slice(0, 8),
    limitedOffers: cards.filter((p) => p.isLimitedOffer).slice(0, 6),
    liveCounts: {
      totalProducts: cards.length,
      totalCategories: cats.length,
      totalBrands: allBrands.length,
    },
  });
});

catalogRoutes.get('/products', async (c) => {
  const db = c.get('db');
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

  const [allCats, allBrands, activeProducts] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.sortOrder)),
    db.select().from(brands).orderBy(asc(brands.name)),
    db.select().from(products).where(eq(products.status, 'active')),
  ]);

  let cards = await hydrateProductCards(db, activeProducts);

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
  if (minPrice > 0) {
    cards = cards.filter((p) => p.priceInr >= minPrice);
  }
  if (maxPrice > 0) {
    cards = cards.filter((p) => p.priceInr <= maxPrice);
  }
  if (inStockOnly) {
    cards = cards.filter((p) => p.stockAvailable > 0);
  }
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
        return b.ratingAvg - a.ratingAvg || b.reviewCount - a.reviewCount;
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
  const start = (safePage - 1) * limit;
  const items = cards.slice(start, start + limit);

  return c.json({
    items,
    total,
    page: safePage,
    limit,
    totalPages,
    facets: {
      categories: allCats,
      brands: allBrands,
      maxPrice: maxCatalogPrice,
    },
  });
});

catalogRoutes.get('/suggestions', async (c) => {
  const q = (c.req.query('q') || '').trim().toLowerCase();
  if (!q) {
    return c.json({ products: [], categories: [] });
  }
  const db = c.get('db');
  const [allCats, activeProducts] = await Promise.all([
    db.select().from(categories),
    db.select().from(products).where(eq(products.status, 'active')),
  ]);

  const matchingCats = allCats
    .filter((cat) => cat.name.toLowerCase().includes(q))
    .slice(0, 4);

  const matchingProds = activeProducts
    .filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q),
    )
    .slice(0, 6);

  const hydrated = await hydrateProductCards(db, matchingProds);

  return c.json({
    categories: matchingCats,
    products: hydrated,
  });
});

catalogRoutes.post('/compare', async (c) => {
  const body = await c.req.json().catch(() => null) as { slugs?: string[] } | null;
  const slugs = Array.isArray(body?.slugs) ? body.slugs.slice(0, 4) : [];
  if (slugs.length === 0) {
    return c.json({ items: [] });
  }
  const db = c.get('db');
  const matched = await db
    .select()
    .from(products)
    .where(inArray(products.slug, slugs));
  const cards = await hydrateProductCards(db, matched);

  return c.json({
    items: cards.map((card) => {
      const full = matched.find((m) => m.id === card.id)!;
      return {
        ...card,
        highlights: full.highlights,
        specs: full.specs,
      };
    }),
  });
});

catalogRoutes.get('/products/:slug', async (c) => {
  const slug = c.req.param('slug');
  const db = c.get('db');
  const [prod] = await db.select().from(products).where(eq(products.slug, slug)).limit(1);
  if (!prod || prod.status !== 'active') {
    return c.json({ error: 'Product not found' }, 404);
  }

  const [catRows, brandRows, imgs, vars, invRows, prodReviews, relatedRows] = await Promise.all([
    db.select().from(categories).where(eq(categories.id, prod.categoryId)).limit(1),
    db.select().from(brands).where(eq(brands.id, prod.brandId)).limit(1),
    db
      .select()
      .from(productImages)
      .where(eq(productImages.productId, prod.id))
      .orderBy(desc(productImages.isPrimary), asc(productImages.sortOrder)),
    db.select().from(productVariants).where(eq(productVariants.productId, prod.id)),
    db.select().from(inventory).where(eq(inventory.productId, prod.id)),
    db
      .select()
      .from(reviews)
      .where(eq(reviews.productId, prod.id))
      .orderBy(desc(reviews.createdAt)),
    db.select().from(products).where(eq(products.status, 'active')).limit(20),
  ]);

  const invByVariant = new Map<number | null, number>();
  for (const inv of invRows) {
    invByVariant.set(
      inv.variantId,
      (invByVariant.get(inv.variantId) || 0) + Math.max(0, inv.quantityAvailable),
    );
  }
  const totalStock = invRows.reduce((s, r) => s + Math.max(0, r.quantityAvailable), 0);

  const relatedCandidates = relatedRows.filter(
    (r) => r.id !== prod.id && (r.categoryId === prod.categoryId || r.isFeatured),
  );
  const related = await hydrateProductCards(db, relatedCandidates.slice(0, 4));

  return c.json({
    product: {
      ...prod,
      offerEndsAt: prod.offerEndsAt ? prod.offerEndsAt.toISOString() : null,
      category: catRows[0],
      brand: brandRows[0],
      images: imgs,
      variants: vars.map((v) => ({
        ...v,
        stockAvailable: invByVariant.get(v.id) ?? totalStock,
      })),
      stockAvailable: totalStock,
    },
    reviews: prodReviews,
    related,
  });
});

catalogRoutes.post('/products/:slug/reviews', async (c) => {
  const user = c.get('user');
  if (!user) {
    return c.json({ error: 'Please sign in to submit a product review.' }, 401);
  }

  const slug = c.req.param('slug');
  const body = await c.req.json().catch(() => null);
  const parsed = reviewCreateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || 'Invalid review' }, 400);
  }

  const db = c.get('db');
  const [prod] = await db.select().from(products).where(eq(products.slug, slug)).limit(1);
  if (!prod) {
    return c.json({ error: 'Product not found' }, 404);
  }

  const [created] = await db
    .insert(reviews)
    .values({
      productId: prod.id,
      userId: user.id,
      authorName: sanitizePlainText(user.name, 80),
      rating: parsed.data.rating,
      title: sanitizePlainText(parsed.data.title, 120),
      comment: sanitizePlainText(parsed.data.comment, 1000),
      isVerifiedPurchase: true,
    })
    .returning();

  const allRevs = await db.select().from(reviews).where(eq(reviews.productId, prod.id));
  const avg =
    allRevs.reduce((acc, r) => acc + r.rating, 0) / Math.max(1, allRevs.length);

  await db
    .update(products)
    .set({
      ratingAvg: Number(avg.toFixed(2)),
      reviewCount: allRevs.length,
      updatedAt: new Date(),
    })
    .where(eq(products.id, prod.id));

  return c.json({ review: created, ratingAvg: Number(avg.toFixed(2)), reviewCount: allRevs.length }, 201);
});

catalogRoutes.post('/newsletter', async (c) => {
  const ip = getClientIp(c.req.raw);
  const rl = checkRateLimit(`newsletter:${ip}`, 8, 10 * 60 * 1000);
  if (!rl.allowed) {
    return c.json({ error: 'Too many subscription attempts. Try again shortly.' }, 429);
  }

  const body = await c.req.json().catch(() => null);
  const parsed = newsletterSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Please provide a valid email address.' }, 400);
  }

  const db = c.get('db');
  const [existing] = await db
    .select()
    .from(newsletterSubscribers)
    .where(eq(newsletterSubscribers.email, parsed.data.email))
    .limit(1);

  if (existing) {
    return c.json({
      subscribed: true,
      alreadySubscribed: true,
      message: 'You are already on the BRO TECH Dark Neon launch list.',
    });
  }

  await db.insert(newsletterSubscribers).values({
    email: parsed.data.email,
    source: sanitizePlainText(parsed.data.source, 50),
  });

  return c.json(
    {
      subscribed: true,
      alreadySubscribed: false,
      message: 'Welcome to BRO TECH Insider Drops. Watch your inbox for launch codes.',
    },
    201,
  );
});
