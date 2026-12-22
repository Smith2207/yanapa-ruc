'use server';

/* Editar los planes sin desplegar nada.
 *
 * Se puede cambiar el precio, el nombre y la descripción, y abrir o cerrar un plan a
 * nuevas altas. NO se pueden cambiar los módulos desde aquí, a propósito: los módulos
 * son lo que decide qué ve cada negocio, y tocarlos con un clic le cerraría pantallas a
 * gente que está trabajando, sin que quede constancia de por qué. Eso se cambia en una
 * migración, que se revisa y queda escrita.
 *
 * La puerta es `exigirAdmin()`, no `exigirContexto()`: el administrador del sistema no
 * pertenece a ninguna empresa.
 */
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { CambioInvalido, NoEsAdmin, activarPlan, exigirAdmin, guardarPrecio } from '@/lib/adminServidor';

const Precio = z.object({
  id: z.string().min(1).max(40),
  nombre: z.string().min(1, 'el plan necesita un nombre').max(80),
  descripcion: z.string().max(300).default(''),
  precioMensual: z.number().min(0, 'el precio no puede ser negativo').max(9999)
});

const Activo = z.object({
  id: z.string().min(1).max(40),
  activo: z.boolean()
});

export type Resultado = { ok: true } | { ok: false; error: string };

/* Las dos acciones revalidan también `/planes`: es la página pública que enseña estos
 * precios, y si no se refresca alguien leería el precio viejo. */
const RUTAS = ['/admin/planes', '/planes', '/admin'];

export async function cambiarPrecio(datos: z.input<typeof Precio>): Promise<Resultado> {
  const leido = Precio.safeParse(datos);
  if (!leido.success) return { ok: false, error: leido.error.issues[0]?.message ?? 'Hay algo mal en los datos' };
  const v = leido.data;
  try {
    await exigirAdmin();
    await guardarPrecio(v.id, v.precioMensual, v.nombre, v.descripcion);
    for (const r of RUTAS) revalidatePath(r);
    return { ok: true };
  } catch (e) {
    if (e instanceof NoEsAdmin) return { ok: false, error: 'No se encontró eso.' };
    if (e instanceof CambioInvalido) return { ok: false, error: e.message };
    console.error('cambiar precio:', e);
    return { ok: false, error: 'No se pudo guardar. No se cambió nada; vuelve a intentarlo.' };
  }
}

export async function abrirOCerrar(datos: z.input<typeof Activo>): Promise<Resultado> {
  const leido = Activo.safeParse(datos);
  if (!leido.success) return { ok: false, error: leido.error.issues[0]?.message ?? 'Hay algo mal en los datos' };
  const v = leido.data;
  try {
    await exigirAdmin();
    await activarPlan(v.id, v.activo);
    for (const r of RUTAS) revalidatePath(r);
    return { ok: true };
  } catch (e) {
    if (e instanceof NoEsAdmin) return { ok: false, error: 'No se encontró eso.' };
    if (e instanceof CambioInvalido) return { ok: false, error: e.message };
    console.error('abrir o cerrar plan:', e);
    return { ok: false, error: 'No se pudo guardar. No se cambió nada; vuelve a intentarlo.' };
  }
}
