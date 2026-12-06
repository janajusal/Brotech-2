import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import { customerProfiles, users, wishlists } from '../../shared/db/schema';
import { loginSchema, registerSchema, sanitizePlainText } from '../../shared/validators';
import {
  buildSessionCookie,
  createSessionForUser,
  getClientIp,
  GUEST_CART_COOKIE_NAME,
  isHttpsRequest,
  parseCookieHeader,
  revokeCurrentSession,
  type AppVariables,
} from '../lib/auth';
import { hashPassword, verifyPassword } from '../lib/crypto';
import type { AppBindings } from '../lib/env';
import { hydrateCartTotals, mergeGuestCartIntoUserCart, resolveOrCreateCart } from '../lib/pricing';
import { checkRateLimit } from '../lib/rate-limit';

export const authRoutes = new Hono<{ Bindings: AppBindings; Variables: AppVariables }>();

authRoutes.post('/register', async (c) => {
  const ip = getClientIp(c.req.raw);
  const rl = checkRateLimit(`auth:register:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    c.header('Retry-After', String(rl.retryAfterSeconds));
    return c.json({ error: 'Too many registration attempts. Please try again later.' }, 429);
  }

  const body = await c.req.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: parsed.error.issues[0]?.message || 'Invalid registration payload' },
      400,
    );
  }

  const db = c.get('db');
  const email = parsed.data.email;
  const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing) {
    return c.json({ error: 'An account with this email already exists.' }, 409);
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const [created] = await db
    .insert(users)
    .values({
      email,
      passwordHash,
      name: sanitizePlainText(parsed.data.name, 80),
      phone: parsed.data.phone ? sanitizePlainText(parsed.data.phone, 20) : null,
      role: 'customer',
      isActive: true,
    })
    .returning();

  await db.insert(customerProfiles).values({
    userId: created.id,
    loyaltyTier: 'Neon Insider',
    preferredMode: 'retail',
    newsletterOptIn: true,
  });

  const cookies = parseCookieHeader(c.req.header('Cookie'));
  await mergeGuestCartIntoUserCart(db, cookies[GUEST_CART_COOKIE_NAME], created.id);

  const session = await createSessionForUser(db, created.id, c.req.raw);
  c.header(
    'Set-Cookie',
    buildSessionCookie(session.rawToken, isHttpsRequest(c.req.raw), 60 * 60 * 24 * 14),
  );

  return c.json(
    {
      user: {
        id: created.id,
        email: created.email,
        name: created.name,
        phone: created.phone,
        role: created.role,
        loyaltyTier: 'Neon Insider',
        preferredMode: 'retail',
      },
    },
    201,
  );
});

authRoutes.post('/login', async (c) => {
  const ip = getClientIp(c.req.raw);
  const rl = checkRateLimit(`auth:login:${ip}`, 15, 15 * 60 * 1000);
  if (!rl.allowed) {
    c.header('Retry-After', String(rl.retryAfterSeconds));
    return c.json({ error: 'Too many login attempts. Please wait a few minutes.' }, 429);
  }

  const body = await c.req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Valid email and password are required.' }, 400);
  }

  const db = c.get('db');
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, parsed.data.email))
    .limit(1);

  if (!user || !user.isActive) {
    return c.json({ error: 'Invalid email or password.' }, 401);
  }

  const valid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!valid) {
    return c.json({ error: 'Invalid email or password.' }, 401);
  }

  const cookies = parseCookieHeader(c.req.header('Cookie'));
  await mergeGuestCartIntoUserCart(db, cookies[GUEST_CART_COOKIE_NAME], user.id);

  const [profile] = await db
    .select()
    .from(customerProfiles)
    .where(eq(customerProfiles.userId, user.id))
    .limit(1);

  const session = await createSessionForUser(db, user.id, c.req.raw);
  c.header(
    'Set-Cookie',
    buildSessionCookie(session.rawToken, isHttpsRequest(c.req.raw), 60 * 60 * 24 * 14),
  );

  return c.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      role: user.role,
      loyaltyTier: profile?.loyaltyTier || 'Neon Insider',
      preferredMode: profile?.preferredMode || 'retail',
    },
  });
});

authRoutes.post('/logout', async (c) => {
  const db = c.get('db');
  await revokeCurrentSession(db, c.req.raw);
  c.header('Set-Cookie', buildSessionCookie('', isHttpsRequest(c.req.raw), 0));
  return c.json({ success: true });
});

authRoutes.get('/me', async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const cookies = parseCookieHeader(c.req.header('Cookie'));
  const guestToken = cookies[GUEST_CART_COOKIE_NAME] || null;

  let cartCount = 0;
  if (user || guestToken) {
    const cart = await resolveOrCreateCart(db, user?.id ?? null, guestToken);
    const totals = await hydrateCartTotals(db, cart.id);
    cartCount = totals.itemCount;
  }

  if (!user) {
    return c.json({ user: null, wishlistProductIds: [], cartCount });
  }

  const wl = await db
    .select({ productId: wishlists.productId })
    .from(wishlists)
    .where(eq(wishlists.userId, user.id));

  return c.json({
    user,
    wishlistProductIds: wl.map((w) => w.productId),
    cartCount,
  });
});
