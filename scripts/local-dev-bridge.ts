import http from 'node:http';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import * as schema from '../shared/db/schema';
import { seedDatabase } from '../shared/db/seed-data';
import { hashPassword } from '../functions/lib/crypto';

function serializePgTextValue(val: unknown, dataTypeID?: number): string | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'boolean') return val ? 't' : 'f';
  if (val instanceof Date) return val.toISOString();
  if (Array.isArray(val)) {
    if (dataTypeID === 114 || dataTypeID === 3802) {
      return JSON.stringify(val);
    }
    return `{${val.map((v) => `"${String(v).replace(/"/g, '\\"')}"`).join(',')}}`;
  }
  if (typeof val === 'object') {
    return JSON.stringify(val);
  }
  return String(val);
}

const neonCompatibleSerializers = {
  16: (val: unknown) => {
    if (typeof val === 'boolean') return val ? 't' : 'f';
    if (typeof val === 'string') {
      const lower = val.trim().toLowerCase();
      if (lower === 'true' || lower === 't' || lower === '1') return 't';
      if (lower === 'false' || lower === 'f' || lower === '0') return 'f';
    }
    throw new Error(`Invalid input for boolean type: ${String(val)}`);
  },
};

async function main() {
  const port = Number(process.env.NEON_BRIDGE_PORT || 5433);
  const dataDir = process.env.PGLITE_DATA_DIR || 'memory://brotech';
  const pg = new PGlite(dataDir);
  await pg.waitReady;

  const migrationSql = readFileSync(
    path.resolve(process.cwd(), 'drizzle/0000_fast_chronomancer.sql'),
    'utf8',
  );
  const tableCheck = await pg.query<{ count: string }>(
    `SELECT count(*)::text as count FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'products'`,
  );
  if (Number(tableCheck.rows[0]?.count || '0') === 0) {
    const statements = migrationSql
      .split('--> statement-breakpoint')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const stmt of statements) {
      await pg.exec(stmt);
    }
  }

  const db = drizzle(pg, { schema });
  const seedRes = await seedDatabase(db, {
    hashPassword: (pwd) => hashPassword(pwd),
  });
  console.log(
    seedRes.seeded
      ? 'Local PGlite bridge migrated & seeded BRO TECH catalog.'
      : 'Local PGlite bridge connected to existing dataset.',
  );

  const server = http.createServer(async (req, res) => {
    if (req.method !== 'POST') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, service: 'brotech-local-neon-bridge' }));
      return;
    }

    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }

    try {
      const payload = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
        query?: string;
        params?: unknown[];
        queries?: Array<{ query: string; params?: unknown[] }>;
      };

      const runOne = async (q: string, params: unknown[] = []) => {
        const result = await pg.query(q, params, {
          rowMode: 'array',
          serializers: neonCompatibleSerializers,
        });
        const fields = (result.fields || []).map((f) => ({
          name: f.name,
          dataTypeID: f.dataTypeID,
        }));
        const rows = (result.rows as unknown[][]).map((row) =>
          row.map((cell, idx) => serializePgTextValue(cell, fields[idx]?.dataTypeID)),
        );
        return {
          command: 'SELECT',
          rowCount: result.affectedRows ?? rows.length,
          fields,
          rows,
        };
      };

      if (Array.isArray(payload.queries)) {
        const results = [];
        for (const q of payload.queries) {
          results.push(await runOne(q.query, q.params || []));
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ results }));
      } else if (payload.query) {
        const out = await runOne(payload.query, payload.params || []);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(out));
      } else {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ message: 'Invalid Neon SQL payload' }));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Query error';
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ message }));
    }
  });

  server.listen(port, '127.0.0.1', () => {
    console.log(`Neon HTTP local PGlite bridge listening on http://127.0.0.1:${port}/sql`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
