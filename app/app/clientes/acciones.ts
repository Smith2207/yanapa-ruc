'use server';

/* Registrar un cobro de lo fiado. Pasa por la puerta de finanzas: es plata que entra,
 * no una venta nueva. El id de la deuda llega como texto porque un BigInt no cruza
 * el puente al navegador; se convierte aquí y se busca siempre dentro de la empresa. */
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { exigirContexto } from '@/lib/empresa';
import { SinPermiso, exigir } from '@/lib/permisos';
import { prisma } from '@/lib/prisma';
import { CobroInvalido, registrarCobro } from '@/lib/cobrosServidor';

const Esquema = z.object({
  deudaId: z.string().regex(/^\d{1,19}$/, 'la deuda no es válida'),
  monto: z.number().positive('el cobro tiene que ser mayor que cero').max(10_000_000),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'la fecha no tiene el formato correcto'),
  metodo: z.enum(['EFECTIVO', 'YAPE', 'PLIN', 'TRANSFERENCIA', 'TARJETA', 'OTRO']),
  notas: z.string().max(200).default('')
});

export type Entrada = z.input<typeof Esquema>;
export type Resultado =
  | { ok: true; saldo: number; saldada: boolean }
  | { ok: false; error: string };

export async function cobrar(datos: Entrada): Promise<Resultado> {
  const leido = Esquema.safeParse(datos);
  if (!leido.success) return { ok: false, error: leido.error.issues[0]?.message ?? 'Hay algo mal en los datos del cobro' };
  const v = leido.data;

  try {
    const ctx = await exigirContexto();
    exigir(ctx, 'finanzas', 'finanzas');
    const hecho = await prisma.$transaction((tx) =>
      registrarCobro(tx, ctx, { deudaId: BigInt(v.deudaId), monto: v.monto, fecha: v.fecha, metodo: v.metodo, notas: v.notas })
    );
    for (const r of ['/app/clientes', '/app/finanzas', '/app']) revalidatePath(r);
    return { ok: true, saldo: hecho.saldo, saldada: hecho.saldada };
  } catch (e) {
    if (e instanceof SinPermiso) {
      return { ok: false, error: e.motivo === 'plan' ? 'Tu plan no abre finanzas' : 'Tu rol no permite registrar cobros' };
    }
    if (e instanceof CobroInvalido) return { ok: false, error: e.message };
    console.error('registrar cobro:', e);
    return { ok: false, error: 'No se pudo registrar el cobro. No se guardó nada; vuelve a intentarlo.' };
  }
}
