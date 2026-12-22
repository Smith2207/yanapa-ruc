/* El cliente de Prisma, solo del lado del servidor.
 *
 * Convive con `lib/db.js` (pg crudo) a propósito: las pantallas que ya funcionan siguen
 * con `db()`, y lo nuevo nace aquí. No hay dos conexiones: ambas usan el mismo pooler
 * de Neon con la misma DATABASE_URL.
 *
 * En Vercel cada invocación puede reusar el proceso, así que el cliente se guarda en
 * globalThis para no abrir una conexión nueva en cada petición.
 */
import 'server-only';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generado/prisma/client.ts';

const almacen = globalThis as unknown as { prismaKallpa?: PrismaClient };

function crear(): PrismaClient {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Falta DATABASE_URL');
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: url, max: 5, idleTimeoutMillis: 10_000 }),
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error']
  });
}

export const prisma: PrismaClient = almacen.prismaKallpa ?? crear();

if (process.env.NODE_ENV !== 'production') almacen.prismaKallpa = prisma;
