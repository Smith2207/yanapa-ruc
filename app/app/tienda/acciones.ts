'use server';

/* La tienda pública del negocio: su enlace, qué cuenta de sí mismo y qué productos salen.
 *
 * El slug es la única cosa del sistema que es única entre TODAS las empresas, porque la
 * URL es una sola: /tienda/<slug>. Comprobarlo cruza empresas a propósito, y por eso se
 * responde siempre lo mismo —«ya está tomado»— sin decir de quién: saber qué nombres
 * están cogidos no puede convertirse en una lista de quién hay en la plataforma.
 */
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { exigirContexto } from '@/lib/empresa';
import { SinPermiso, exigir } from '@/lib/permisos';
import { prisma } from '@/lib/prisma';
import { tiendas } from '@/lib/marca';

/* Nombres que no se dan, porque son o pueden ser rutas de la propia app dentro de
 * /tienda, o porque prometen algo que la tienda no es. */
const RESERVADOS = new Set(['admin', 'api', 'app', 'tienda', 'nuevo', 'nueva', 'crear', 'ayuda', 'soporte', 'kallpa', 'sunat']);

const Esquema = z.object({
  slug: z.string().trim().toLowerCase().min(3, 'el enlace es muy corto').max(32, 'el enlace es muy largo'),
  publicada: z.boolean().default(false),
  descripcion: z.string().trim().max(300).default(''),
  whatsapp: z.string().trim().max(15).default(''),
  politicas: z.string().trim().max(1000).default('')
});

export type Entrada = z.input<typeof Esquema>;
export type Resultado = { ok: true; avisos: string[] } | { ok: false; error: string };

export async function guardarTienda(datos: Entrada): Promise<Resultado> {
  const leido = Esquema.safeParse(datos);
  if (!leido.success) return { ok: false, error: leido.error.issues[0]?.message ?? 'Hay algo mal en los datos' };
  const v = leido.data;

  if (!tiendas.patron.test(v.slug)) {
    return { ok: false, error: 'El enlace solo admite minúsculas, números y guiones, y no puede empezar ni terminar en guion.' };
  }
  if (RESERVADOS.has(v.slug)) return { ok: false, error: 'Ese enlace está reservado. Elige otro.' };

  /* El número se guarda a secas, de 9 cifras. El +51 lo pone la tienda al armar el
   * enlace de WhatsApp: si se guardara con prefijo, bastaría pegarlo con espacios o
   * con el +51 delante para que el enlace saliera roto y nadie supiera por qué. */
  const wsp = v.whatsapp.replace(/\D/g, '').replace(/^51(?=9\d{8}$)/, '');
  if (wsp && !/^9\d{8}$/.test(wsp)) {
    return { ok: false, error: 'El WhatsApp son 9 números y empieza por 9. Déjalo vacío si no quieres poner ninguno.' };
  }

  const avisos: string[] = [];

  try {
    const ctx = await exigirContexto();
    exigir(ctx, 'configurar');

    /* Quién tiene el slug se mira dentro de la transacción y con la escritura al lado:
     * comprobarlo antes y escribir después deja un hueco en el que otra empresa guarda
     * el mismo nombre, y la base lo rechazaría con un error que no dice nada. */
    const r = await prisma.$transaction(async (tx) => {
      const dueño = await tx.tienda.findUnique({ where: { slug: v.slug }, select: { empresaId: true } });
      if (dueño && dueño.empresaId !== ctx.empresa.id) return 'tomado' as const;

      await tx.tienda.upsert({
        where: { empresaId: ctx.empresa.id },
        create: {
          empresaId: ctx.empresa.id,
          slug: v.slug, publicada: v.publicada,
          descripcion: v.descripcion, whatsapp: wsp, politicas: v.politicas
        },
        update: { slug: v.slug, publicada: v.publicada, descripcion: v.descripcion, whatsapp: wsp, politicas: v.politicas }
      });
      return 'listo' as const;
    });

    if (r === 'tomado') return { ok: false, error: 'Ese enlace ya está tomado. Prueba con otro.' };

    if (v.publicada) {
      const cuantos = await prisma.producto.count({
        where: { empresaId: ctx.empresa.id, borradoEl: null, activo: true, enTienda: true, precio: { gt: 0 } }
      });
      /* Publicar una tienda sin nada que enseñar no es un error, pero sí algo que quien
       * la publica querría saber antes de repartir el enlace. */
      if (cuantos === 0) avisos.push('Tu tienda está publicada, pero todavía no has marcado ningún producto para que salga en ella.');
    }

    for (const ruta of ['/app/tienda', '/app', tiendas.enlace(v.slug)]) revalidatePath(ruta);
    return { ok: true, avisos };
  } catch (e) {
    if (e instanceof SinPermiso) return { ok: false, error: 'Tu rol no permite configurar la tienda' };
    console.error('guardar tienda:', e);
    return { ok: false, error: 'No se pudo guardar. No se cambió nada; vuelve a intentarlo.' };
  }
}

/* Marca o desmarca un producto para que salga en la tienda.
 *
 * El `where` lleva la empresa además del id: sin eso, mandar el id de un producto ajeno
 * lo cambiaría, porque el id solo no dice de quién es. */
export async function mostrarEnTienda(productoId: string, enTienda: boolean): Promise<Resultado> {
  let id: bigint;
  try {
    id = BigInt(productoId);
  } catch {
    return { ok: false, error: 'Ese producto no existe.' };
  }

  try {
    const ctx = await exigirContexto();
    exigir(ctx, 'configurar');

    const { count } = await prisma.producto.updateMany({
      where: { id, empresaId: ctx.empresa.id, borradoEl: null },
      data: { enTienda }
    });
    if (count === 0) return { ok: false, error: 'Ese producto no existe.' };

    const t = await prisma.tienda.findUnique({ where: { empresaId: ctx.empresa.id }, select: { slug: true } });
    for (const ruta of ['/app/tienda', ...(t ? [tiendas.enlace(t.slug)] : [])]) revalidatePath(ruta);
    return { ok: true, avisos: [] };
  } catch (e) {
    if (e instanceof SinPermiso) return { ok: false, error: 'Tu rol no permite configurar la tienda' };
    console.error('mostrar en tienda:', e);
    return { ok: false, error: 'No se pudo guardar. No se cambió nada; vuelve a intentarlo.' };
  }
}
