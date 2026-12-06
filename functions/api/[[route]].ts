import { Hono } from 'hono';
import { handle } from 'hono/cloudflare-pages';
import { sql } from 'drizzle-orm';
import { resolveSessionUser, validateSameOrigin, type AppVariables } from '../lib/auth';
import { createDb, type AppDb } from '../lib/db';
import type { AppBindings } from '../lib/env';
import { createPreviewApiApp } from '../lib/preview-mode';
import { accountRoutes } from '../routes/account';
import { adminRoutes } from '../routes/admin';
import { authRoutes } from '../routes/auth';
import { cartRoutes } from '../routes/cart';
import { catalogRoutes } from '../routes/catalog';
import { checkoutRoutes } from '../routes/checkout';

export interface AppFactoryOptions {
  resolveDb?: (env: AppBindings) => AppDb;
}

export function createApiApp(options: AppFactoryOptions = {}) {
  const app = new Hono<{ Bindings: AppBindings; Variables: AppVariables }>().basePath('/api');
  const previewApp = createPreviewApiApp();

  // Security headers + same-origin CSRF protection
  app.use('*', async (c, next) => {
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('X-Frame-Options', 'DENY');
    c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

    if (!validateSameOrigin(c.req.raw, c.env?.PUBLIC_SITE_URL)) {
      return c.json({ error: 'Cross-origin mutation rejected by security policy.' }, 403);
    }

    await next();
  });

  // When DATABASE_URL is not configured yet on Cloudflare Pages, route cleanly to built-in catalog preview
  app.use('*', async (c, next) => {
    if (!options.resolveDb && !c.env?.DATABASE_URL?.trim()) {
      return previewApp.fetch(c.req.raw, c.env);
    }
    await next();
  });

  // Database initialization & session resolution per request
  app.use('*', async (c, next) => {
    try {
      const db = options.resolveDb
        ? options.resolveDb(c.env || ({} as AppBindings))
        : createDb(c.env);
      c.set('db', db);
      const user = await resolveSessionUser(db, c.req.raw);
      c.set('user', user);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Database initialization error';
      console.error('API middleware error:', message);
      return c.json(
        {
          error: 'Service temporarily unavailable. Check DATABASE_URL configuration.',
          code: 'DB_UNAVAILABLE',
        },
        503,
      );
    }
    await next();
  });

  app.get('/health', async (c) => {
    const db = c.get('db');
    await db.execute(sql`SELECT 1`);
    return c.json({
      status: 'ok',
      service: 'BRO TECH — DARK NEON ELITE',
      runtime: 'cloudflare-pages',
      databaseMode: 'neon_postgres',
      neonConnected: true,
      paymentMode: 'deferred_offline',
      timestamp: new Date().toISOString(),
    });
  });

  app.route('/auth', authRoutes);
  app.route('/catalog', catalogRoutes);
  app.route('/cart', cartRoutes);
  app.route('/account', accountRoutes);
  app.route('/checkout', checkoutRoutes);
  app.route('/admin', adminRoutes);

  app.notFound((c) => c.json({ error: 'API endpoint not found' }, 404));

  app.onError((err, c) => {
    console.error('Unhandled API error:', err);
    return c.json({ error: 'Internal server error' }, 500);
  });

  return app;
}

const apiApp = createApiApp();

export const onRequest = handle(apiApp);
