/* Quién eres, en qué empresa estás y qué puedes hacer ahí.
 *
 * Esta mitad necesita sesión, cookies y base. La lógica pura —qué puede cada rol y el
 * filtro por empresa— vive en `lib/permisos.ts`, que se prueba sin levantar la app.
 *
 * Tres preguntas distintas, que no hay que confundir:
 *   · ¿quién es?             → la sesión    (lib/servidor.js)
 *   · ¿está en esta empresa? → la membresía, y con qué rol
 *   · ¿su plan abre esto?    → el plan      (lib/planesServidor.ts)
 * Un rol de sobra no abre un módulo que el plan no incluye, y al revés tampoco.
 */
import 'server-only';
import { cookies } from 'next/headers';
import { EstadoMembresia, Rol } from './generado/prisma/enums.ts';
import { prisma } from './prisma.ts';
import { plan as planDe, type PlanVivo } from './planesServidor.ts';
import { SinPermiso, type Accion, type Ambito } from './permisos.ts';
import { cuentaActual } from './servidor.js';

export { Rol, SinPermiso };
export { ACCIONES, PERMISOS, deEmpresa, enEmpresa, exigir, exigirModulo, exigirRol, puedeHacer } from './permisos.ts';
export type { Accion, Ambito } from './permisos.ts';

const GALLETA_EMPRESA = 'kallpa_empresa';

export type Usuario = { id: bigint; correo: string };
export type EmpresaBreve = { id: bigint; slug: string; nombre: string; rol: Rol };

/** Un `Ambito` con todo lo demás que las pantallas suelen necesitar. */
export type Contexto = Ambito & {
  usuario: Usuario;
  empresa: { id: bigint; slug: string; nombre: string };
  rol: Rol;
  plan: PlanVivo;
};

export async function usuarioActual(): Promise<Usuario | null> {
  const c = (await cuentaActual()) as { id: number | bigint; correo: string } | null;
  return c ? { id: BigInt(c.id), correo: c.correo } : null;
}

/** Las empresas de esta persona, la más antigua primero. Solo membresías activas. */
export async function empresasDe(usuarioId: bigint): Promise<EmpresaBreve[]> {
  const filas = await prisma.membresia.findMany({
    where: { usuarioId, estado: EstadoMembresia.ACTIVA, empresa: { borradoEl: null } },
    orderBy: { invitadaEl: 'asc' },
    select: { rol: true, empresa: { select: { id: true, slug: true, nombre: true } } }
  });
  return filas.map((f) => ({ id: f.empresa.id, slug: f.empresa.slug, nombre: f.empresa.nombre, rol: f.rol }));
}

/** Deja anotada la empresa en la que se está trabajando. Solo si de verdad es suya. */
export async function elegirEmpresa(usuarioId: bigint, empresaId: bigint): Promise<boolean> {
  const suya = await prisma.membresia.findFirst({
    where: { usuarioId, empresaId, estado: EstadoMembresia.ACTIVA },
    select: { id: true }
  });
  if (!suya) return false;
  (await cookies()).set(GALLETA_EMPRESA, String(empresaId), {
    httpOnly: true, sameSite: 'strict', path: '/', maxAge: 180 * 86400
  });
  return true;
}

/* En qué empresa se está trabajando. Si la galleta trae una que no es suya, se ignora
 * en silencio y se usa la primera: una galleta manipulada no abre nada ajeno. */
async function cual(usuarioId: bigint, pedida?: bigint): Promise<EmpresaBreve | null> {
  const mias = await empresasDe(usuarioId);
  if (!mias.length) return null;
  if (pedida !== undefined) return mias.find((e) => e.id === pedida) ?? null;
  const anotada = (await cookies()).get(GALLETA_EMPRESA)?.value;
  if (anotada && /^\d+$/.test(anotada)) {
    const e = mias.find((x) => x.id === BigInt(anotada));
    if (e) return e;
  }
  return mias[0]!;
}

/** El contexto completo, o null si no hay sesión o no está en ninguna empresa. */
export async function contexto(empresaId?: bigint): Promise<Contexto | null> {
  const usuario = await usuarioActual();
  if (!usuario) return null;
  const empresa = await cual(usuario.id, empresaId);
  if (!empresa) return null;
  const suscripcion = await prisma.suscripcion.findUnique({
    where: { empresaId: empresa.id },
    select: { planId: true }
  });
  return {
    usuario,
    empresa: { id: empresa.id, slug: empresa.slug, nombre: empresa.nombre },
    rol: empresa.rol,
    plan: await planDe(suscripcion?.planId ?? 'radar')
  };
}

/** Igual que `contexto`, pero falla en vez de devolver null. Es lo que usan las rutas. */
export async function exigirContexto(empresaId?: bigint): Promise<Contexto> {
  const usuario = await usuarioActual();
  if (!usuario) throw new SinPermiso('sesion');
  const ctx = await contexto(empresaId);
  if (!ctx) throw new SinPermiso('empresa', 'no pertenece a esa empresa');
  return ctx;
}

/** Convierte un `SinPermiso` en respuesta. Cualquier otro error vuelve a subir. */
export function comoRespuesta(e: unknown): Response {
  if (e instanceof SinPermiso) {
    return Response.json({ ok: false, error: e.motivo }, { status: e.status, headers: { 'Cache-Control': 'no-store' } });
  }
  throw e;
}
