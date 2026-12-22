'use server';

/* Registrar una compra de mercadería. Igual que en ventas: Zod primero, las dos
 * puertas después, y la base al final, dentro de una transacción. */
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { exigirContexto } from '@/lib/empresa';
import { SinPermiso, exigir } from '@/lib/permisos';
import { prisma } from '@/lib/prisma';
import { CompraInvalida, registrarCompra, type AvisoCompra } from '@/lib/comprasServidor';

const Esquema = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'la fecha no tiene el formato correcto'),
  numero: z.string().max(40).default(''),
  comprobante: z.enum(['NINGUNO', 'BOLETA', 'FACTURA']),
  metodoPago: z.enum(['EFECTIVO', 'YAPE', 'PLIN', 'TRANSFERENCIA', 'TARJETA', 'FIADO', 'OTRO']),
  proveedorNombre: z.string().max(200).default(''),
  proveedorRuc: z.string().max(11).default(''),
  notas: z.string().max(200).default(''),
  aCredito: z.boolean().default(false),
  lineas: z.array(z.object({
    productoId: z.string().regex(/^\d*$/, 'producto inválido'),
    descripcion: z.string().max(200).default(''),
    cantidad: z.number().positive('la cantidad tiene que ser mayor que cero').max(1_000_000),
    costoUnitario: z.number().min(0, 'el costo no puede ser negativo').max(1_000_000)
  })).min(1, 'añade al menos una línea').max(50)
});

export type Entrada = z.input<typeof Esquema>;
export type Resultado = { ok: true; total: number; avisos: AvisoCompra[] } | { ok: false; error: string };

export async function registrar(datos: Entrada): Promise<Resultado> {
  const leido = Esquema.safeParse(datos);
  if (!leido.success) return { ok: false, error: leido.error.issues[0]?.message ?? 'Hay algo mal en los datos de la compra' };
  const v = leido.data;

  try {
    const ctx = await exigirContexto();
    exigir(ctx, 'comprar', 'compras');
    const hecha = await prisma.$transaction((tx) =>
      registrarCompra(tx, ctx, {
        fecha: v.fecha, numero: v.numero, comprobante: v.comprobante, metodoPago: v.metodoPago,
        proveedor: { nombre: v.proveedorNombre, ruc: v.proveedorRuc },
        notas: v.notas, aCredito: v.aCredito,
        lineas: v.lineas.map((l) => ({
          productoId: l.productoId ? BigInt(l.productoId) : null,
          descripcion: l.descripcion, cantidad: l.cantidad, costoUnitario: l.costoUnitario
        }))
      }, ctx.usuario.id)
    );
    // El stock y el costo cambiaron: el catálogo y el resumen también
    for (const r of ['/app/compras', '/app', '/app/productos', '/app/finanzas']) revalidatePath(r);
    return { ok: true, total: hecha.total, avisos: hecha.avisos };
  } catch (e) {
    if (e instanceof SinPermiso) {
      return { ok: false, error: e.motivo === 'plan' ? 'Tu plan no abre el registro de compras' : 'Tu rol no permite registrar compras' };
    }
    if (e instanceof CompraInvalida) return { ok: false, error: e.message };
    console.error('registrar compra:', e);
    return { ok: false, error: 'No se pudo guardar la compra. No se registró nada; vuelve a intentarlo.' };
  }
}
