// Aplica las migraciones de db/migraciones en orden, una sola vez cada una.
// Usa la conexión directa (DATABASE_URL_UNPOOLED), como recomienda Neon para migraciones.
// Uso: node --env-file=.env.local tools/migrar.mjs
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) { console.error('Falta DATABASE_URL_UNPOOLED en el entorno'); process.exit(1); }

const dir = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'db', 'migraciones');
const cliente = new pg.Client({ connectionString: url });
await cliente.connect();
try {
  await cliente.query('CREATE TABLE IF NOT EXISTS migraciones (nombre text PRIMARY KEY, aplicada timestamptz NOT NULL DEFAULT now())');
  const hechas = new Set((await cliente.query('SELECT nombre FROM migraciones')).rows.map((r) => r.nombre));
  const archivos = (await readdir(dir)).filter((f) => f.endsWith('.sql') && !f.startsWith('._')).sort();
  for (const f of archivos) {
    if (hechas.has(f)) { console.log('ya aplicada:', f); continue; }
    const sql = await readFile(path.join(dir, f), 'utf8');
    await cliente.query('BEGIN');
    await cliente.query(sql);
    await cliente.query('INSERT INTO migraciones (nombre) VALUES ($1)', [f]);
    await cliente.query('COMMIT');
    console.log('aplicada:', f);
  }
} catch (e) {
  await cliente.query('ROLLBACK').catch(() => {});
  console.error('Error en la migración:', e.message);
  process.exitCode = 1;
} finally {
  await cliente.end();
}
