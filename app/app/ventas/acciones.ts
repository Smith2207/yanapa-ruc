'use server';

/* Lo que el panel puede ESCRIBIR. Nada de esto confía en lo que llega del navegador:
 * se valida con Zod, se comprueban las dos puertas (rol y plan) y recién entonces se
 * toca la base, dentro de una transacción. */
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { exigirContexto } from '@/lib/empresa';
import { SinPermiso } from '@/lib/permisos';
import { prisma } from '@/lib/prisma';
import { VentaInvalida, registrarVenta, type Aviso } from '@/lib/ventasServidor';

const Linea = z.object({
  // Llega como texto desde el navegador; aquí se convierte y se comprueba
  productoId: z.string().regex(/^\d*$/, 'producto inválido'),
  descripcion: z.string().max(200).default(''),
  cantidad: z.number().positive('la cantidad tiene que ser mayor que cero').max(1_000_000),
  precioUnitario: z.number().min(0, 'el precio no puede ser negativo').max(1_000_000)
});

const Esquema = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'la fecha no tiene el formato correcto'),
  comprobante: z.enum(['NINGUNO', 'BOLETA', 'FACTURA']),
  metodoPago: z.enum(['EFECTIVO', 'YAPE', 'PLIN', 'TRANSFERENCIA', 'TARJETA', 'FIADO', 'OTRO']),
  cliente: z.string().max(200).default(''),
  notas: z.string().max(200).default(''),
  lineas: z.array(Linea).min(1, 'añade al menos un producto o un detalle').max(50)
});

export type Entrada = z.input<typeof Esquema>;

export type Resultado =
  | { ok: true; numero: string; total: number; avisos: Aviso[] }
  | { ok: false; error: string };

export async function registrar(datos: Entrada): Promise<Resultado> {
  const leido = Esquema.safeParse(datos);
  if (!leido.success) {
    return { ok: false, error: leido.error.issues[0]?.message ?? 'Hay algo mal en los datos de la venta' };
  }
  const v = leido.data;

  try {
    const ctx = await exigirContexto();
    // Las dos puertas: el rol tiene que permitir vender y el plan abrir el módulo
    const { exigir } = await import('@/lib/permisos');
    exigir(ctx, 'vender', 'ventas');

    const hecha = await prisma.$transaction((tx) =>
      registrarVenta(tx, ctx, {
        fecha: v.fecha,
        comprobante: v.comprobante,
        metodoPago: v.metodoPago,
        cliente: v.cliente,
        notas: v.notas,
        lineas: v.lineas.map((l) => ({
          productoId: l.productoId ? BigInt(l.productoId) : null,
          descripcion: l.descripcion,
          cantidad: l.cantidad,
          precioUnitario: l.precioUnitario
        }))
      }, ctx.usuario.id)
    );

    // Lo que cambió: la lista, el resumen y el catálogo, porque el stock se movió
    revalidatePath('/app/ventas');
    revalidatePath('/app');
    revalidatePath('/app/productos');
    return { ok: true, numero: hecha.numero, total: hecha.total, avisos: hecha.avisos };
  } catch (e) {
    if (e instanceof SinPermiso) {
      return { ok: false, error: e.motivo === 'plan' ? 'Tu plan no abre el registro de ventas' : 'Tu rol no permite registrar ventas' };
    }
    if (e instanceof VentaInvalida) return { ok: false, error: e.message };
    // Un error del servidor no se esconde: se registra y se dice que no se guardó
    console.error('registrar venta:', e);
    return { ok: false, error: 'No se pudo guardar la venta. No se registró nada; vuelve a intentarlo.' };
  }
}
