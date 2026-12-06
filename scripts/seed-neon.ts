import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from '../shared/db/schema';
import { seedDatabase } from '../shared/db/seed-data';
import { hashPassword } from '../functions/lib/crypto';

async function main() {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    console.error('Missing DATABASE_URL environment variable.');
    process.exit(1);
  }

  const sql = neon(databaseUrl);
  const db = drizzle(sql, { schema });

  const result = await seedDatabase(db, {
    hashPassword: (pwd) => hashPassword(pwd),
    adminEmail: process.env.SEED_ADMIN_EMAIL || 'admin@brotech.in',
    adminPassword: process.env.SEED_ADMIN_PASSWORD || 'BroTechAdmin!2026',
  });

  if (result.seeded) {
    console.log('Seeded Neon PostgreSQL database for BRO TECH Dark Neon Elite.');
  } else {
    console.log('Database already contains catalog records; skipping seed.');
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
