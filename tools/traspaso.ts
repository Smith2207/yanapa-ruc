/* Traspaso: de `cuentas.negocio` (jsonb) a las tablas de empresa.
 *
 *   Ensayo (no escribe nada):  npm run traspaso
 *   De verdad:                 npm run traspaso -- --aplicar
 *
 * La lógica vive en `lib/traspaso.ts`, que se prueba con datos inventados en
 * `tests/traspaso.ts`. Esto es solo el recorrido: una cuenta, una transacción.
 * Si una falla, las demás siguen. `cuentas` no se toca en ningún momento.
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../lib/generado/prisma/client.ts';
import { traspasarCuenta, type Resumen } from '../lib/traspaso.ts';

const APLICAR = process.argv.includes('--aplicar');
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) { console.error('Falta DATABASE_URL_UNPOOLED'); process.exit(1); }

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

console.log(APLICAR ? '— TRASPASO DE VERDAD —\n' : '— ENSAYO: no se escribe nada (añade -- --aplicar) —\n');

const cuentas = await prisma.usuario.findMany({
  select: { id: true, correo: true, nombre: true, plan: true, slug: true, tienda: true, negocio: true },
  orderBy: { id: 'asc' }
});
console.log(`cuentas a revisar: ${cuentas.length}\n`);

const total: Record<string, number> = { empresas: 0, productos: 0, ventas: 0, compras: 0, gastos: 0, proveedores: 0, porCobrar: 0, porPagar: 0, pagos: 0 };
let saltadas = 0, fallidas = 0;

for (const c of cuentas) {
  try {
    /* En ensayo se hace TODO el trabajo dentro de una transacción y al final se deshace:
     * así el ensayo no adivina, ejecuta de verdad y dice exactamente qué saldría. */
    const r = await prisma.$transaction(async (tx) => {
      const salida = await traspasarCuenta(tx, c);
      if (!APLICAR) throw { ensayo: true, salida };
      return salida;
    }).catch((e: any) => { if (e?.ensayo) return e.salida as Resumen | null; throw e; });

    if (!r) { console.log(`· cuenta ${c.id} (${c.correo}): sin nombre de negocio todavía, se salta`); saltadas++; continue; }

    total['empresas'] = (total['empresas'] ?? 0) + (r.creada ? 1 : 0);
    for (const k of ['productos', 'ventas', 'compras', 'gastos', 'proveedores', 'porCobrar', 'porPagar', 'pagos'] as const) {
      total[k] = (total[k] ?? 0) + r[k];
    }
    const detalle = `${r.productos} productos · ${r.ventas} ventas · ${r.compras} compras · ${r.gastos} gastos · ${r.proveedores} proveedores`;
    console.log(`· cuenta ${c.id} (${c.correo}): ${r.creada ? 'creada' : 'completada'} · ${detalle}`);
  } catch (err) {
    fallidas++;
    console.error(`· cuenta ${c.id} (${c.correo}): FALLÓ → ${(err as Error).message}`);
  }
}

console.log('\n' + Object.entries(total).map(([k, v]) => `${k}: ${v}`).join(' · '));
console.log(`saltadas: ${saltadas} · fallidas: ${fallidas}`);
console.log('`cuentas` no se tocó: el jsonb sigue igual y la app sigue leyéndolo.');
await prisma.$disconnect();
if (fallidas) process.exitCode = 1;
