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
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql') && !x.startsWith('._')).sort()) {
    try {
      await base.exec(readFileSync(path.join(dir, f), 'utf8'));
    } catch (e) {
      // pglite no trae pgvector; lo que dependa de él se salta, igual que en `npm run local`
      if (!/extension "\w+" is not available/.test((e as Error).message)) throw new Error(`migración ${f}: ${(e as Error).message}`);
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
