import { count } from 'drizzle-orm';
import type { NeonHttpDatabase } from 'drizzle-orm/neon-http';
import type { PgliteDatabase } from 'drizzle-orm/pglite';
import * as schema from './schema';
import {
  addresses,
  adminActivityLogs,
  brands,
  categories,
  coupons,
  customerProfiles,
  inventory,
  orderItems,
  orders,
  productImages,
  products,
  productVariants,
  promotionalCampaigns,
  reviews,
  siteSettings,
  users,
} from './schema';
import {
  SEED_BRANDS,
  SEED_CAMPAIGNS,
  SEED_CATEGORIES,
  SEED_COUPONS,
  SEED_PRODUCTS,
  SEED_SETTINGS,
} from './catalog-seed-items';

export type AnyPgDb = NeonHttpDatabase<typeof schema> | PgliteDatabase<typeof schema>;

export interface SeedOptions {
  hashPassword: (password: string) => Promise<string>;
  adminEmail?: string;
  adminPassword?: string;
  customerPassword?: string;
}

export async function seedDatabase(db: AnyPgDb, opts: SeedOptions): Promise<{ seeded: boolean }> {
  const existing = await db.select({ value: count() }).from(categories);
  if (Number(existing[0]?.value ?? 0) > 0) {
    return { seeded: false };
  }

  const adminPassHash = await opts.hashPassword(opts.adminPassword || 'BroTechAdmin!2026');
  const customerPassHash = await opts.hashPassword(opts.customerPassword || 'BroTechUser!2026');

  const [adminUser, demoCustomer] = await db
    .insert(users)
    .values([
      {
        email: (opts.adminEmail || 'admin@brotech.in').toLowerCase(),
        passwordHash: adminPassHash,
        name: 'BRO TECH Operations Desk',
        phone: '8847806091',
        role: 'admin',
        isActive: true,
      },
      {
        email: 'customer@brotech.in',
        passwordHash: customerPassHash,
        name: 'Aarav Mohanty',
        phone: '9437012345',
        role: 'customer',
        isActive: true,
      },
    ])
    .returning();

  await db.insert(customerProfiles).values([
    {
      userId: adminUser.id,
      loyaltyTier: 'Executive Admin',
      preferredMode: 'wholesale',
      companyName: 'BRO TECH Jaleswar Flagship',
      newsletterOptIn: true,
    },
    {
      userId: demoCustomer.id,
      loyaltyTier: 'Neon Elite Member',
      preferredMode: 'retail',
      companyName: 'Mohanty Aerial Studio',
      newsletterOptIn: true,
    },
  ]);

  await db.insert(addresses).values([
    {
      userId: demoCustomer.id,
      label: 'Studio HQ',
      fullName: 'Aarav Mohanty',
      phone: '9437012345',
      line1: 'Plot 42, Sahid Nagar Main Road',
      line2: 'Near Esplanade One',
      city: 'Bhubaneswar',
      state: 'Odisha',
      postalCode: '751007',
      country: 'India',
      isDefault: true,
    },
    {
      userId: demoCustomer.id,
      label: 'Balasore Branch',
      fullName: 'Aarav Mohanty',
      phone: '9437012345',
      line1: 'OT Road, Cinema Bazar',
      line2: 'Opp. Town Hall',
      city: 'Balasore',
      state: 'Odisha',
      postalCode: '756001',
      country: 'India',
      isDefault: false,
    },
  ]);

  const insertedCategories = await db
    .insert(categories)
    .values(SEED_CATEGORIES.map((c) => ({ ...c })))
    .returning();
  const catBySlug = Object.fromEntries(insertedCategories.map((c) => [c.slug, c]));

  const insertedBrands = await db
    .insert(brands)
    .values(SEED_BRANDS.map((b) => ({ ...b })))
    .returning();
  const brandBySlug = Object.fromEntries(insertedBrands.map((b) => [b.slug, b]));

  const createdProductIds: Record<
    string,
    { id: number; priceInr: number; sku: string; name: string; imageUrl: string }
  > = {};

  for (const item of SEED_PRODUCTS) {
    const [prod] = await db
      .insert(products)
      .values({
        sku: item.sku,
        name: item.name,
        slug: item.slug,
        subtitle: item.subtitle,
        description: item.description,
        highlights: item.highlights,
        specs: item.specs,
        categoryId: catBySlug[item.categorySlug].id,
        brandId: brandBySlug[item.brandSlug].id,
        priceInr: item.priceInr,
        compareAtPriceInr: item.compareAtPriceInr,
        wholesaleMinQty: item.wholesaleMinQty,
        wholesalePriceInr: item.wholesalePriceInr,
        isFeatured: item.isFeatured,
        isBestseller: item.isBestseller,
        isNewArrival: item.isNewArrival,
        isLimitedOffer: item.isLimitedOffer,
        offerEndsAt: item.isLimitedOffer ? new Date(Date.now() + 1000 * 60 * 60 * 72) : null,
        ratingAvg: 4.8,
        reviewCount: 2,
        status: 'active',
      })
      .returning();

    createdProductIds[item.slug] = {
      id: prod.id,
      priceInr: prod.priceInr,
      sku: prod.sku,
      name: prod.name,
      imageUrl: item.images[0].url,
    };

    await db.insert(productImages).values(
      item.images.map((img, idx) => ({
        productId: prod.id,
        url: img.url,
        altText: img.altText,
        sortOrder: idx,
        isPrimary: img.isPrimary,
      })),
    );

    const insertedVariants = await db
      .insert(productVariants)
      .values(
        item.variants.map((v) => ({
          productId: prod.id,
          sku: v.sku,
          name: v.name,
          attributes: { edition: v.name },
          priceDeltaInr: v.priceDeltaInr,
          colorHex: v.colorHex,
          isDefault: v.isDefault,
        })),
      )
      .returning();

    for (let idx = 0; idx < insertedVariants.length; idx++) {
      const variant = insertedVariants[idx];
      const vSeed = item.variants[idx];
      await db.insert(inventory).values({
        productId: prod.id,
        variantId: variant.id,
        quantityAvailable: vSeed.stock,
        quantityReserved: 0,
        lowStockThreshold: 5,
        warehouseLocation: 'Jaleswar Flagship Hub, Odisha',
      });
    }

    await db.insert(reviews).values([
      {
        productId: prod.id,
        userId: demoCustomer.id,
        authorName: 'Aarav M. (Sample Review)',
        rating: 5,
        title: 'Flagship build quality and rapid Odisha delivery',
        comment:
          'Demonstrative catalog review: Packaging was rock-solid, calibration worked out of the box, and the dark titanium finish feels genuinely flagship.',
        isVerifiedPurchase: true,
      },
      {
        productId: prod.id,
        authorName: 'Subham Panda (Sample Review)',
        rating: 5,
        title: 'Unbeatable retail & wholesale value',
        comment:
          'Demonstrative catalog review: Compared across Bhubaneswar & Kolkata dealers — BRO TECH Jaleswar offered genuine sealed hardware and responsive technical support.',
        isVerifiedPurchase: true,
      },
    ]);
  }

  await db.insert(coupons).values(SEED_COUPONS.map((c) => ({ ...c })));

  await db.insert(promotionalCampaigns).values(
    SEED_CAMPAIGNS.map((camp) => ({
      ...camp,
      endsAt: camp.bannerType === 'mid_banner' ? new Date(Date.now() + 1000 * 60 * 60 * 96) : null,
    })),
  );

  const apex = createdProductIds['apexair-x1-carbon-cinedrone-8k'];
  const gimbal = createdProductIds['zhiyun-axis-3-pro-carbon-gimbal'];
  const massager = createdProductIds['pulsecore-pro-brushless-deep-tissue-massager'];

  const [sampleOrder1, sampleOrder2] = await db
    .insert(orders)
    .values([
      {
        orderNumber: 'BT-2026-1042',
        userId: demoCustomer.id,
        email: demoCustomer.email,
        customerName: demoCustomer.name,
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
        subtotalInr: apex.priceInr,
        discountInr: 4500,
        shippingInr: 0,
        taxInr: Math.round(apex.priceInr * 0.18),
        totalInr: apex.priceInr - 4500,
        couponCode: 'NEON15',
        trackingNumber: 'BTX-OD-884120',
        carrier: 'BRO TECH Express Odisha',
        notes: 'Sample seeded order for demonstration and analytics',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 6),
      },
      {
        orderNumber: 'BT-2026-1089',
        userId: demoCustomer.id,
        email: demoCustomer.email,
        customerName: demoCustomer.name,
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
        subtotalInr: gimbal.priceInr + massager.priceInr,
        discountInr: 500,
        shippingInr: 0,
        taxInr: Math.round((gimbal.priceInr + massager.priceInr) * 0.18),
        totalInr: gimbal.priceInr + massager.priceInr - 500,
        couponCode: 'BROTECH500',
        trackingNumber: 'BTX-IN-993011',
        carrier: 'BRO TECH Express Pan-India',
        notes: 'Sample active shipment for order tracker demo',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2),
      },
    ])
    .returning();

  await db.insert(orderItems).values([
    {
      orderId: sampleOrder1.id,
      productId: apex.id,
      productName: apex.name,
      variantName: 'Obsidian Standard Kit',
      sku: apex.sku,
      unitPriceInr: apex.priceInr,
      quantity: 1,
      totalPriceInr: apex.priceInr,
      imageUrl: apex.imageUrl,
    },
    {
      orderId: sampleOrder2.id,
      productId: gimbal.id,
      productName: gimbal.name,
      variantName: 'Standard Stabilizer Kit',
      sku: gimbal.sku,
      unitPriceInr: gimbal.priceInr,
      quantity: 1,
      totalPriceInr: gimbal.priceInr,
      imageUrl: gimbal.imageUrl,
    },
    {
      orderId: sampleOrder2.id,
      productId: massager.id,
      productName: massager.name,
      variantName: 'Anodized Graphite + 5 Heads',
      sku: massager.sku,
      unitPriceInr: massager.priceInr,
      quantity: 1,
      totalPriceInr: massager.priceInr,
      imageUrl: massager.imageUrl,
    },
  ]);

  await db.insert(siteSettings).values([
    { key: 'announcement_bar', value: SEED_SETTINGS.announcement_bar, updatedBy: adminUser.id },
    { key: 'hero_config', value: SEED_SETTINGS.hero_config, updatedBy: adminUser.id },
    { key: 'store_config', value: SEED_SETTINGS.store_config, updatedBy: adminUser.id },
  ]);

  await db.insert(adminActivityLogs).values([
    {
      adminUserId: adminUser.id,
      action: 'CATALOG_BOOTSTRAP',
      entityType: 'system',
      entityId: 'seed-v1',
      summary:
        'Initialized BRO TECH Dark Neon Elite PostgreSQL catalog with 8 categories, 6 brands, and 12 products.',
      metadata: { categoryCount: 8, productCount: 12 },
      ipAddress: '127.0.0.1',
    },
  ]);

  return { seeded: true };
}
