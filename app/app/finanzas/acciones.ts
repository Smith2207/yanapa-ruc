'use server';

/* Registrar un gasto. Un gasto no es mercadería, así que pasa por la puerta de
 * finanzas y no por la de compras: el contador puede anotarlo, el almacenero no. */
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { exigirContexto } from '@/lib/empresa';
import { SinPermiso, exigir } from '@/lib/permisos';
import { prisma } from '@/lib/prisma';
import { CATEGORIAS, CompraInvalida, registrarGasto } from '@/lib/comprasServidor';

const Esquema = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'la fecha no tiene el formato correcto'),
  categoria: z.enum(CATEGORIAS),
  descripcion: z.string().max(200).default(''),
  monto: z.number().positive('el gasto tiene que ser mayor que cero').max(10_000_000),
  comprobante: z.enum(['NINGUNO', 'BOLETA', 'FACTURA']),
  metodoPago: z.enum(['EFECTIVO', 'YAPE', 'PLIN', 'TRANSFERENCIA', 'TARJETA', 'FIADO', 'OTRO']),
  proveedorNombre: z.string().max(200).default(''),
  fijo: z.boolean().default(false)
});

export type Entrada = z.input<typeof Esquema>;
export type Resultado = { ok: true; monto: number } | { ok: false; error: string };

export async function registrar(datos: Entrada): Promise<Resultado> {
  const leido = Esquema.safeParse(datos);
  if (!leido.success) return { ok: false, error: leido.error.issues[0]?.message ?? 'Hay algo mal en los datos del gasto' };
  const v = leido.data;

  try {
    const ctx = await exigirContexto();
    exigir(ctx, 'finanzas', 'finanzas');
    const hecho = await prisma.$transaction((tx) =>
      registrarGasto(tx, ctx, {
        fecha: v.fecha, categoria: v.categoria, descripcion: v.descripcion, monto: v.monto,
        comprobante: v.comprobante, metodoPago: v.metodoPago,
        proveedor: { nombre: v.proveedorNombre }, fijo: v.fijo
      }, ctx.usuario.id)
    );
    for (const r of ['/app/finanzas', '/app']) revalidatePath(r);
    return { ok: true, monto: hecho.monto };
  } catch (e) {
    if (e instanceof SinPermiso) {
      return { ok: false, error: e.motivo === 'plan' ? 'Tu plan no abre finanzas' : 'Tu rol no permite registrar gastos' };
    }
    if (e instanceof CompraInvalida) return { ok: false, error: e.message };
    console.error('registrar gasto:', e);
    return { ok: false, error: 'No se pudo guardar el gasto. No se registró nada; vuelve a intentarlo.' };
  }
}
