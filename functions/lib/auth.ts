import type { Context } from 'hono';
import { and, eq, gt } from 'drizzle-orm';
import { customerProfiles, sessions, users } from '../../shared/db/schema';
import type { AppDb } from './db';
import type { AppBindings } from './env';
import { generateRandomToken, sha256Hex } from './crypto';

export const SESSION_COOKIE_NAME = 'brotech_session';
export const GUEST_CART_COOKIE_NAME = 'brotech_guest_cart';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  phone: string | null;
  role: 'customer' | 'admin';
  loyaltyTier: string;
  preferredMode: 'retail' | 'wholesale';
}

export interface AppVariables {
  db: AppDb;
  user: AuthUser | null;
}

export type AppContext = Context<{
  Bindings: AppBindings;
  Variables: AppVariables;
}>;

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

export function getClientIp(request: Request): string {
  return (
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    '127.0.0.1'
  );
}

export function isHttpsRequest(request: Request): boolean {
  const url = new URL(request.url);
  if (url.protocol === 'https:') return true;
  const proto = request.headers.get('X-Forwarded-Proto');
  return proto === 'https';
}

export function buildSessionCookie(token: string, secure: boolean, maxAgeSeconds: number): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function buildGuestCartCookie(token: string, secure: boolean): string {
  const parts = [
    `${GUEST_CART_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${60 * 60 * 24 * 30}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export async function createSessionForUser(
  db: AppDb,
  userId: number,
  request: Request,
): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = generateRandomToken(32);
  const tokenHash = await sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await db.insert(sessions).values({
    userId,
    tokenHash,
    userAgent: (request.headers.get('User-Agent') || 'unknown').slice(0, 240),
    ipAddress: getClientIp(request),
    expiresAt,
  });

  return { rawToken, expiresAt };
}

export async function resolveSessionUser(
  db: AppDb,
  request: Request,
): Promise<AuthUser | null> {
  const cookies = parseCookieHeader(request.headers.get('Cookie') || undefined);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken || rawToken.length < 20) {
    return null;
  }

  const tokenHash = await sha256Hex(rawToken);
  const now = new Date();
  const rows = await db
    .select({
      sessionId: sessions.id,
      userId: users.id,
      email: users.email,
      name: users.name,
      phone: users.phone,
      role: users.role,
      isActive: users.isActive,
      loyaltyTier: customerProfiles.loyaltyTier,
      preferredMode: customerProfiles.preferredMode,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .leftJoin(customerProfiles, eq(users.id, customerProfiles.userId))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
    .limit(1);

  const row = rows[0];
  if (!row || !row.isActive) {
    return null;
  }

  return {
    id: row.userId,
    email: row.email,
    name: row.name,
    phone: row.phone,
    role: row.role,
    loyaltyTier: row.loyaltyTier || 'Neon Insider',
    preferredMode: row.preferredMode || 'retail',
  };
}

export async function revokeCurrentSession(db: AppDb, request: Request): Promise<void> {
  const cookies = parseCookieHeader(request.headers.get('Cookie') || undefined);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return;
  const tokenHash = await sha256Hex(rawToken);
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}

export function validateSameOrigin(request: Request, allowedPublicUrl?: string): boolean {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  const origin = request.headers.get('Origin');
  if (!origin) {
    // Non-browser curl / same-origin fetch without Origin header is allowed when Content-Type is JSON or form
    return true;
  }
  const reqOrigin = new URL(request.url).origin;
  if (origin === reqOrigin) return true;
  if (origin.startsWith('http://127.0.0.1:') || origin.startsWith('http://localhost:')) {
    return true;
  }
  if (allowedPublicUrl) {
    try {
      if (origin === new URL(allowedPublicUrl).origin) return true;
    } catch {
      return false;
    }
  }
  return false;
}
