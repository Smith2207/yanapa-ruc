// Conexión a Postgres en Neon, solo del lado del servidor.
// En Vercel se usa node-postgres con la conexión agrupada (pooler) y attachDatabasePool,
// como recomienda Neon para Vercel Fluid compute.
import 'server-only';
import { Pool } from 'pg';
import { attachDatabasePool } from '@vercel/functions';

let pool = null;

export function db() {
  if (pool) return pool;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Falta DATABASE_URL');
  pool = new Pool({ connectionString: url, max: 5, idleTimeoutMillis: 10000 });
  attachDatabasePool(pool);
  return pool;
}
