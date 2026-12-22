'use server';

/* Corregir el stock de un producto tras contarlo. No edita el kárdex: le añade un
 * movimiento con la diferencia, que es como se corrige un libro que no se borra. */
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { exigirContexto } from '@/lib/empresa';
import { SinPermiso, exigir } from '@/lib/permisos';
import { prisma } from '@/lib/prisma';
import { AjusteInvalido, ajustarStock } from '@/lib/inventarioServidor';

const Esquema = z.object({
  productoId: z.string().regex(/^\d{1,19}$/, 'el producto no es válido'),
  contado: z.number().min(0, 'lo contado no puede ser negativo').max(100_000_000),
  motivo: z.string().max(200).default('')
});

export type Entrada = z.input<typeof Esquema>;
export type Resultado =
  | { ok: true; antes: number; ahora: number; diferencia: number }
  | { ok: false; error: string };

export async function ajustar(datos: Entrada): Promise<Resultado> {
  const leido = Esquema.safeParse(datos);
  if (!leido.success) return { ok: false, error: leido.error.issues[0]?.message ?? 'Hay algo mal en los datos del ajuste' };
  const v = leido.data;

  try {
    const ctx = await exigirContexto();
    exigir(ctx, 'inventario', 'inventario');
    const hecho = await prisma.$transaction((tx) =>
      ajustarStock(tx, ctx, { productoId: BigInt(v.productoId), contado: v.contado, motivo: v.motivo }, ctx.usuario.id)
    );
    for (const r of ['/app/inventario', '/app/productos', '/app']) revalidatePath(r);
    return { ok: true, antes: hecho.antes, ahora: hecho.ahora, diferencia: hecho.diferencia };
  } catch (e) {
    if (e instanceof SinPermiso) {
      return { ok: false, error: e.motivo === 'plan' ? 'Tu plan no abre inventario' : 'Tu rol no permite corregir el stock' };
    }
    if (e instanceof AjusteInvalido) return { ok: false, error: e.message };
    console.error('ajustar stock:', e);
    return { ok: false, error: 'No se pudo guardar la corrección. No se registró nada; vuelve a intentarlo.' };
  }
}
