'use server';

/* Mover un negocio de plan, desde el panel del sistema.
 *
 * La puerta aquí no es `exigirContexto()` —esa pregunta «¿qué empresa es la tuya?», y el
 * administrador no es de ninguna— sino `exigirAdmin()`, el correo de ADMIN_CORREO. La
 * comprobación se hace igual dos veces: aquí y dentro de `moverDePlan`.
 *
 * Nada de lo que hay aquí borra una fila. Bajar de plan cierra pantallas; el inventario,
 * las ventas y el historial siguen donde estaban y vuelven a verse al subir.
 */
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { CambioInvalido, NoEsAdmin, exigirAdmin, moverDePlan } from '@/lib/adminServidor';

const Esquema = z.object({
  empresaId: z.string().regex(/^\d{1,19}$/, 'la empresa no es válida'),
  plan: z.string().min(1).max(40),
  motivo: z.string().max(300).default('')
});

export type Entrada = z.input<typeof Esquema>;
export type Resultado =
  | { ok: true; cerrados: string[]; abiertos: string[] }
  | { ok: false; error: string };

export async function cambiarPlan(datos: Entrada): Promise<Resultado> {
  const leido = Esquema.safeParse(datos);
  if (!leido.success) return { ok: false, error: leido.error.issues[0]?.message ?? 'Hay algo mal en los datos' };
  const v = leido.data;

  try {
    await exigirAdmin();
    const hecho = await moverDePlan(v.empresaId, v.plan, v.motivo);
    for (const r of [`/admin/empresas/${v.empresaId}`, '/admin/empresas', '/admin']) revalidatePath(r);
    return { ok: true, cerrados: hecho.cerrados, abiertos: hecho.abiertos };
  } catch (e) {
    // Para quien no es administrador esta acción no existe, igual que la ruta
    if (e instanceof NoEsAdmin) return { ok: false, error: 'No se encontró eso.' };
    if (e instanceof CambioInvalido) return { ok: false, error: e.message };
    console.error('cambiar plan:', e);
    return { ok: false, error: 'No se pudo cambiar el plan. No se guardó nada; vuelve a intentarlo.' };
  }
}
