import { describe, expect, it, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import * as schema from '../shared/db/schema';
import { seedDatabase } from '../shared/db/seed-data';
import { hashPassword } from '../functions/lib/crypto';
import { createApiApp } from '../functions/api/[[route]]';
import type { AppDb } from '../functions/lib/db';
import type { AppBindings } from '../functions/lib/env';

const testEnv = {
  APP_NAME: 'BRO TECH',
  APP_ENV: 'test',
  FREE_SHIPPING_THRESHOLD_INR: '1999',
  STANDARD_SHIPPING_INR: '149',
  PAYMENT_MODE: 'deferred_offline',
  DATABASE_URL: 'postgresql://local:local@127.0.0.1/brotech',
  SESSION_SECRET: 'test-session-secret-0123456789abcdef',
} as unknown as AppBindings;

function extractCookies(res: Response): string {
  const setCookie = res.headers.get('set-cookie');
  if (!setCookie) return '';
  return setCookie
    .split(/,(?=[^;]+?=)/)
    .map((part) => part.split(';')[0].trim())
    .join('; ');
}

describe('BRO TECH Dark Neon Elite — Full PostgreSQL API & Security Suite', () => {
  let app: ReturnType<typeof createApiApp>;

  beforeAll(async () => {
    const pg = new PGlite();
    await pg.waitReady;
    const migrationSql = readFileSync(
      path.resolve(process.cwd(), 'drizzle/0000_fast_chronomancer.sql'),
      'utf8',
    );
    for (const stmt of migrationSql.split('--> statement-breakpoint')) {
      const clean = stmt.trim();
      if (clean) await pg.exec(clean);
    }

    const db = drizzle(pg, { schema });
    await seedDatabase(db, {
      hashPassword: (pwd) => hashPassword(pwd),
    });

    app = createApiApp({
      resolveDb: () => db as unknown as AppDb,
    });
  });

  it('passes health check and serves seeded homepage catalog', async () => {
    const health = await app.request('/api/health', {}, testEnv);
    expect(health.status).toBe(200);
    const healthJson = (await health.json()) as { status: string; paymentMode: string };
    expect(healthJson.status).toBe('ok');
    expect(healthJson.paymentMode).toBe('deferred_offline');

    const homeRes = await app.request('/api/catalog/home', {}, testEnv);
    expect(homeRes.status).toBe(200);
    const home = (await homeRes.json()) as {
      categories: unknown[];
      featured: unknown[];
      liveCounts: { totalProducts: number };
    };
    expect(home.categories.length).toBe(8);
    expect(home.liveCounts.totalProducts).toBe(12);
    expect(home.featured.length).toBeGreaterThan(0);
  });

  it('supports filtering, sorting, search suggestions, and product comparison', async () => {
    const filterRes = await app.request(
      '/api/catalog/products?category=drones&sort=price_asc',
      {},
      testEnv,
    );
    expect(filterRes.status).toBe(200);
    const filtered = (await filterRes.json()) as {
      items: Array<{ slug: string; priceInr: number }>;
    };
    expect(filtered.items.length).toBe(2);
    expect(filtered.items[0].priceInr).toBeLessThanOrEqual(filtered.items[1].priceInr);

    const suggestRes = await app.request('/api/catalog/suggestions?q=SolarGuard', {}, testEnv);
    const suggest = (await suggestRes.json()) as { products: Array<{ slug: string }> };
    expect(suggest.products.some((p) => p.slug === 'solarguard-4k-dual-lens-security-cam')).toBe(
      true,
    );

    const cmpRes = await app.request(
      '/api/catalog/compare',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slugs: ['apexair-x1-carbon-cinedrone-8k', 'aeropulse-mini-4k-pro-fpv'],
        }),
      },
      testEnv,
    );
    expect(cmpRes.status).toBe(200);
    const cmp = (await cmpRes.json()) as { items: unknown[] };
    expect(cmp.items.length).toBe(2);
  });

  it('supports persistent guest cart -> user registration merge -> deferred checkout -> order tracking', async () => {
    // 1. Guest adds item to cart
    const prodRes = await app.request(
      '/api/catalog/products/solarguard-4k-dual-lens-security-cam',
      {},
      testEnv,
    );
    const prodJson = (await prodRes.json()) as {
      product: { id: number; variants: Array<{ id: number }> };
    };

    const addCartRes = await app.request(
      '/api/cart/items',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: prodJson.product.id,
          variantId: prodJson.product.variants[0].id,
          quantity: 2,
        }),
      },
      testEnv,
    );
    expect(addCartRes.status).toBe(201);
    const guestCookie = extractCookies(addCartRes);
    expect(guestCookie).toContain('brotech_guest_cart=');

    // 2. Register new customer; guest cart merges seamlessly
    const regRes = await app.request(
      '/api/auth/register',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: guestCookie,
        },
        body: JSON.stringify({
          name: 'Priya Das',
          email: 'priya@example.com',
          phone: '9861098610',
          password: 'Password123',
        }),
      },
      testEnv,
    );
    expect(regRes.status).toBe(201);
    const sessionCookie = extractCookies(regRes);
    expect(sessionCookie).toContain('brotech_session=');

    const meCartRes = await app.request(
      '/api/cart',
      { headers: { Cookie: sessionCookie } },
      testEnv,
    );
    const meCart = (await meCartRes.json()) as { itemCount: number; subtotalInr: number };
    expect(meCart.itemCount).toBe(2);
    expect(meCart.subtotalInr).toBe(17998);

    // 3. Preview with NEON15 coupon
    const prevRes = await app.request(
      '/api/checkout/preview',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: sessionCookie },
        body: JSON.stringify({ couponCode: 'NEON15' }),
      },
      testEnv,
    );
    expect(prevRes.status).toBe(200);
    const prev = (await prevRes.json()) as {
      discountInr: number;
      shippingInr: number;
      totalInr: number;
      paymentMode: string;
    };
    expect(prev.paymentMode).toBe('deferred_offline');
    expect(prev.discountInr).toBe(Math.round(17998 * 0.15));
    expect(prev.shippingInr).toBe(0);

    // 4. Create deferred-payment order
    const orderRes = await app.request(
      '/api/checkout/orders',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: sessionCookie },
        body: JSON.stringify({
          email: 'priya@example.com',
          customerName: 'Priya Das',
          customerPhone: '9861098610',
          couponCode: 'NEON15',
          saveAddress: true,
          shippingAddress: {
            fullName: 'Priya Das',
            phone: '9861098610',
            line1: 'Station Bazar, Jaleswar',
            city: 'Balasore',
            state: 'Odisha',
            postalCode: '756032',
            country: 'India',
          },
        }),
      },
      testEnv,
    );
    expect(orderRes.status).toBe(201);
    const orderJson = (await orderRes.json()) as {
      order: { orderNumber: string; paymentMode: string; paymentStatus: string; status: string };
    };
    expect(orderJson.order.paymentMode).toBe('deferred_offline');
    expect(orderJson.order.paymentStatus).toBe('pending_integration');
    expect(orderJson.order.status).toBe('confirmed');

    // 5. Track order & verify cart cleared
    const trackRes = await app.request(
      `/api/checkout/track?orderNumber=${orderJson.order.orderNumber}&contact=8610`,
      {},
      testEnv,
    );
    expect(trackRes.status).toBe(200);

    const emptyCart = (await (
      await app.request('/api/cart', { headers: { Cookie: sessionCookie } }, testEnv)
    ).json()) as { itemCount: number };
    expect(emptyCart.itemCount).toBe(0);

    // 6. Customer cannot access admin routes (strict RBAC)
    const forbiddenAdmin = await app.request(
      '/api/admin/overview',
      { headers: { Cookie: sessionCookie } },
      testEnv,
    );
    expect(forbiddenAdmin.status).toBe(403);
  });

  it('enforces admin RBAC and supports full admin overview, product creation, order update & audit logs', async () => {
    const anonAdmin = await app.request('/api/admin/overview', {}, testEnv);
    expect(anonAdmin.status).toBe(401);

    const loginRes = await app.request(
      '/api/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'admin@brotech.in',
          password: 'BroTechAdmin!2026',
        }),
      },
      testEnv,
    );
    expect(loginRes.status).toBe(200);
    const adminCookie = extractCookies(loginRes);

    const overviewRes = await app.request(
      '/api/admin/overview',
      { headers: { Cookie: adminCookie } },
      testEnv,
    );
    expect(overviewRes.status).toBe(200);
    const overview = (await overviewRes.json()) as {
      metrics: { totalRevenueInr: number; lowStockCount: number };
      recentActivities: unknown[];
    };
    expect(overview.metrics.totalRevenueInr).toBeGreaterThan(0);
    expect(overview.metrics.lowStockCount).toBeGreaterThanOrEqual(2);

    // Create a new product as admin
    const prodsRes = await app.request(
      '/api/admin/products',
      { headers: { Cookie: adminCookie } },
      testEnv,
    );
    const prodsList = (await prodsRes.json()) as {
      categories: Array<{ id: number }>;
      brands: Array<{ id: number }>;
    };

    const createProd = await app.request(
      '/api/admin/products',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({
          sku: 'BT-TEST-99',
          name: 'NeonScope Telemetry Monocular',
          subtitle: '4K Thermal Night Optic',
          description: 'Precision monocular for nocturnal field exploration and aerial spotting.',
          highlights: ['Thermal IR + 4K optical fusion'],
          specs: [{ group: 'Optics', label: 'Sensor', value: '640x512 Thermal' }],
          categoryId: prodsList.categories[1].id,
          brandId: prodsList.brands[0].id,
          priceInr: 15999,
          compareAtPriceInr: 19999,
          stockQuantity: 10,
          isNewArrival: true,
          status: 'active',
          images: [{ url: '/images/products/cat-camera.svg', altText: 'NeonScope', isPrimary: true }],
          variants: [],
        }),
      },
      testEnv,
    );
    expect(createProd.status).toBe(201);

    const logsRes = await app.request(
      '/api/admin/logs',
      { headers: { Cookie: adminCookie } },
      testEnv,
    );
    const logs = (await logsRes.json()) as { logs: Array<{ action: string }> };
    expect(logs.logs.some((l) => l.action === 'PRODUCT_CREATED')).toBe(true);
  });
});

describe('BRO TECH Dark Neon Elite — Preview Fallback Mode (No DATABASE_URL)', () => {
  const previewApp = createApiApp();
  const previewEnv = {
    APP_NAME: 'BRO TECH',
    APP_ENV: 'production',
    FREE_SHIPPING_THRESHOLD_INR: '1999',
    STANDARD_SHIPPING_INR: '149',
    PAYMENT_MODE: 'deferred_offline',
    SESSION_SECRET: 'preview-secret-key-0123456789abcdef',
  } as unknown as AppBindings;

  it('serves home catalog, images, cart, deferred checkout, and admin console without DATABASE_URL', async () => {
    const health = await previewApp.request('/api/health', {}, previewEnv);
    expect(health.status).toBe(200);
    const hJson = (await health.json()) as { databaseMode: string; neonConnected: boolean };
    expect(hJson.databaseMode).toBe('preview_fallback');
    expect(hJson.neonConnected).toBe(false);

    const homeRes = await previewApp.request('/api/catalog/home', {}, previewEnv);
    expect(homeRes.status).toBe(200);
    const home = (await homeRes.json()) as {
      categories: unknown[];
      newArrivals: Array<{ primaryImage: string }>;
      liveCounts: { totalProducts: number };
    };
    expect(home.categories.length).toBe(8);
    expect(home.liveCounts.totalProducts).toBe(12);
    expect(home.newArrivals[0].primaryImage).toContain('/images/');

    const addCart = await previewApp.request(
      '/api/cart/items',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: 1, quantity: 1 }),
      },
      previewEnv,
    );
    expect(addCart.status).toBe(201);
    const cartCookie = extractCookies(addCart);

    const orderRes = await previewApp.request(
      '/api/checkout/orders',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cartCookie },
        body: JSON.stringify({
          email: 'preview@brotech.in',
          customerName: 'Preview Shopper',
          customerPhone: '9876543210',
          couponCode: 'NEON15',
          shippingAddress: {
            fullName: 'Preview Shopper',
            phone: '9876543210',
            line1: 'Station Bazar',
            city: 'Jaleswar',
            state: 'Odisha',
            postalCode: '756032',
            country: 'India',
          },
        }),
      },
      previewEnv,
    );
    expect(orderRes.status).toBe(201);

    const adminLogin = await previewApp.request(
      '/api/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@brotech.in', password: 'BroTechAdmin!2026' }),
      },
      previewEnv,
    );
    expect(adminLogin.status).toBe(200);
    const adminCookie = extractCookies(adminLogin);

    const adminOv = await previewApp.request(
      '/api/admin/overview',
      { headers: { Cookie: adminCookie } },
      previewEnv,
    );
    expect(adminOv.status).toBe(200);
  });
});
