import { neon, neonConfig } from '@neondatabase/serverless';
import { drizzle, type NeonHttpDatabase } from 'drizzle-orm/neon-http';
import * as schema from '../../shared/db/schema';
import type { AppBindings } from './env';

export type AppDb = NeonHttpDatabase<typeof schema>;

export function createDb(env: AppBindings): AppDb {
  const url = env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error('DATABASE_URL is not configured in Cloudflare environment bindings.');
  }
  if (env.NEON_LOCAL_HTTP_ENDPOINT?.trim()) {
    neonConfig.fetchEndpoint = env.NEON_LOCAL_HTTP_ENDPOINT.trim();
  }
  const sql = neon(url);
  return drizzle(sql, { schema });
}
