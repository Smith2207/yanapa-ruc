'use server';

/* Los datos del negocio. No van detrás de un plan: saber tu propio RUC no es una
 * función de pago. Sí van detrás del rol, porque cambiar el régimen de la empresa
 * cambia lo que la pantalla de impuestos le dice a todo el mundo. */
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import Ventas from '@/lib/ventas.js';
import { exigirContexto } from '@/lib/empresa';
import { SinPermiso, exigir } from '@/lib/permisos';
import { prisma } from '@/lib/prisma';

const Esquema = z.object({
  nombre: z.string().trim().min(2, 'escribe el nombre del negocio').max(200),
  nombreComercial: z.string().trim().max(200).default(''),
  tipoDocumento: z.enum(['RUC', 'DNI', 'SIN_DOCUMENTO']),
  documento: z.string().trim().max(20).default(''),
  regimen: z.enum(['NRUS', 'RER', 'RMT', 'RG', '']).default(''),
  rubro: z.string().trim().max(120).default(''),
  direccion: z.string().trim().max(200).default(''),
  telefono: z.string().trim().max(30).default(''),
  correo: z.string().trim().max(120).default(''),
  igvReducido: z.boolean().default(false)
});

export type Entrada = z.input<typeof Esquema>;
export type Resultado = { ok: true; avisos: string[] } | { ok: false; error: string };

export async function guardar(datos: Entrada): Promise<Resultado> {
  const leido = Esquema.safeParse(datos);
  if (!leido.success) return { ok: false, error: leido.error.issues[0]?.message ?? 'Hay algo mal en los datos' };
  const v = leido.data;

  /* El documento se comprueba de verdad, con su dígito verificador. Guardar un RUC
   * mal tecleado haría que las fechas de SUNAT fueran las de otro contribuyente. */
  const doc = v.documento.replace(/\D/g, '');
  if (v.tipoDocumento === 'RUC' && !Ventas.rucValido(doc)) {
    return { ok: false, error: 'Ese RUC no es correcto. Revisa los 11 números.' };
  }
  if (v.tipoDocumento === 'DNI' && !Ventas.dniValido(doc)) {
    return { ok: false, error: 'Ese DNI no es correcto. Son 8 números.' };
  }
  if (v.correo && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.correo)) {
    return { ok: false, error: 'Ese correo no parece un correo.' };
  }

  const avisos: string[] = [];
  if (v.tipoDocumento !== 'RUC') avisos.push('Sin RUC no se pueden mostrar tus fechas de vencimiento de SUNAT.');
  if (!v.regimen) avisos.push('Sin régimen no se puede estimar lo que te toca pagar.');
  if (v.regimen === 'NRUS' && v.tipoDocumento === 'RUC' && doc.startsWith('20')) {
    avisos.push('El Nuevo RUS es para personas naturales. Tu RUC empieza por 20, que es de empresa: conviene que lo revises con tu contador.');
  }

  try {
    const ctx = await exigirContexto();
    exigir(ctx, 'configurar');

    /* En transacción porque `ajustes` es un lee-y-escribe: se lee el json entero, se
     * le cambia una llave y se vuelve a escribir. Sin transacción, dos personas
     * guardando a la vez se pisan lo que la otra acaba de poner. */
    await prisma.$transaction(async (tx) => {
      const empresa = await tx.empresa.findUniqueOrThrow({ where: { id: ctx.empresa.id }, select: { ajustes: true } });
      const ajustes = { ...((empresa.ajustes ?? {}) as Record<string, unknown>), igvReducido: v.igvReducido };

      await tx.empresa.update({
        where: { id: ctx.empresa.id },
        data: {
          nombre: v.nombre, nombreComercial: v.nombreComercial,
          tipoDocumento: v.tipoDocumento, documento: doc,
          regimen: v.regimen === '' ? null : v.regimen,
          rubro: v.rubro, direccion: v.direccion, telefono: v.telefono, correo: v.correo,
          ajustes
        }
      });
    });

    for (const r of ['/app/configuracion', '/app/impuestos', '/app']) revalidatePath(r);
    return { ok: true, avisos };
  } catch (e) {
    if (e instanceof SinPermiso) {
      return { ok: false, error: 'Tu rol no permite cambiar los datos del negocio' };
    }
    console.error('guardar configuración:', e);
    return { ok: false, error: 'No se pudo guardar. No se cambió nada; vuelve a intentarlo.' };
  }
}
