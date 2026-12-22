/* Prisma 7 · configuración.
 *
 * Las URLs de conexión ya no van en schema.prisma. Aquí se leen de `.env.local`
 * (la convención de Next) sin depender de dotenv.
 *
 * Migraciones e introspección usan la conexión DIRECTA (sin pooler), como pide Neon.
 * El cliente de la app usa la agrupada; eso se arma en `lib/prisma.ts`.
 *
 * `tables.external` es la red de seguridad del traspaso: son las tablas que ya están
 * en producción y que la app maneja con `pg` crudo. Prisma las conoce y las consulta,
 * pero NUNCA genera migraciones que las alteren o las borren.
 */
import { readFileSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

function deEnvLocal(clave: string): string | undefined {
  if (process.env[clave]) return process.env[clave];
  for (const archivo of ['.env.local', '.env']) {
    try {
      const linea = readFileSync(new URL(archivo, import.meta.url), 'utf8')
        .split('\n')
        .find((l) => l.trimStart().startsWith(`${clave}=`));
      if (linea) return linea.slice(linea.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '');
    } catch {
      // el archivo puede no existir: en Vercel las variables vienen del entorno
    }
  }
  return undefined;
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migraciones' },
  experimental: { externalTables: true },
  datasource: {
    // Neon: las migraciones van por la conexión directa, no por el pooler
    url: deEnvLocal('DATABASE_URL_UNPOOLED') ?? deEnvLocal('DATABASE_URL') ?? ''
  },
  tables: {
    external: [
      'public.cuentas',
      'public.sesiones',
      'public.codigos',
      'public.enlaces',
      'public.avisos',
      'public.enviados',
      'public.limites',
      'public.opiniones',
      'public.dominios',
      'public.entregas_contador',
      // la bitácora del runner propio (tools/migrar.mjs)
      'public.migraciones'
    ]
  }
});
