/* Una base de verdad, en memoria y desechable, para las pruebas que la necesitan.
 *
 * Es pglite con las MISMAS migraciones que Neon, servida por socket para que Prisma se
 * conecte como se conectaría en producción. No toca Neon ni ~/.yanapa-local.
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../lib/generado/prisma/client.ts';

export const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function levantarBase(puerto: number): Promise<{ prisma: PrismaClient; cerrar: () => Promise<void> }> {
  const base = await PGlite.create();
  const dir = path.join(RAIZ, 'db/migraciones');
  /* Las tablas que se quedaron sin crear porque su migración se saltó. Hace falta
   * guardarlas: una migración posterior que toque una de ellas falla con «no existe»,
   * y eso no es un error suyo, es la consecuencia de haber saltado la anterior. Sin
   * esto, añadir una columna a `fragmentos_sunat` rompía TODAS las pruebas con base.
   * Se mira qué tabla nombra el error, no se tragan los fallos a ciegas. */
  const sinCrear = new Set<string>();
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql') && !x.startsWith('._')).sort()) {
    const sql = readFileSync(path.join(dir, f), 'utf8');
    try {
      await base.exec(sql);
    } catch (e) {
      const msg = (e as Error).message;
      // pglite no trae pgvector; lo que dependa de él se salta, igual que en `npm run local`
      if (/extension "\w+" is not available/.test(msg)) {
        for (const m of sql.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?"?(\w+)"?/gi)) sinCrear.add(m[1]!.toLowerCase());
        continue;
      }
      // Y lo que toca una tabla que aquella migración no llegó a crear, también
      const falta = /relation "(\w+)" does not exist/.exec(msg);
      if (falta && sinCrear.has(falta[1]!.toLowerCase())) continue;
      throw new Error(`migración ${f}: ${msg}`);
    }
  }
  const servidor = new PGLiteSocketServer({ db: base, port: puerto, host: '127.0.0.1', maxConnections: 10 });
  await servidor.start();
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://postgres@127.0.0.1:${puerto}/postgres` }) });
  return {
    prisma,
    cerrar: async () => { await prisma.$disconnect(); await servidor.stop(); await base.close(); }
  };
}

/* ---------- un arnés de pruebas mínimo, con la misma voz que tests/run-tests.js ---------- */
export const marcador = { pasaron: 0, fallaron: 0 };

export async function prueba(nombre: string, fn: () => void | Promise<void>): Promise<void> {
  try { await fn(); marcador.pasaron++; console.log('  ✔ ' + nombre); }
  catch (e) { marcador.fallaron++; console.log('  ✘ ' + nombre + '\n      ' + (e as Error).message); }
}

const sinBigInt = (x: unknown): string => JSON.stringify(x, (_k, v) => (typeof v === 'bigint' ? String(v) : v));

export function igual(real: unknown, esperado: unknown, msg?: string): void {
  if (sinBigInt(real) !== sinBigInt(esperado)) {
    throw new Error((msg ?? 'distinto') + ': esperado ' + sinBigInt(esperado) + ', real ' + sinBigInt(real));
  }
}

export function cierto(cond: unknown, msg: string): void { if (!cond) throw new Error(msg); }

export function cerrarCon(titulo: string): never {
  console.log('\n' + marcador.pasaron + ' pasaron, ' + marcador.fallaron + ' fallaron' + (titulo ? ' · ' + titulo : '') + '\n');
  process.exit(marcador.fallaron ? 1 : 0);
}
