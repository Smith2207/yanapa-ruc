/* Los planes, leídos de la base.
 *
 * `lib/planes.js` sigue existiendo y sigue siendo lo que usa el navegador: no puede
 * consultar Postgres. Aquí manda la tabla `planes`, que el panel administrativo edita
 * sin desplegar nada. Si la base no contesta, se cae a los valores de `lib/planes.js`
 * para que una caída de la base no cierre módulos que la persona sí paga.
 *
 * Regla de oro, igual que en la versión JS: bajar de plan NO borra nada. Aquí solo se
 * responde «puede» o «no puede»; ninguna función de este archivo borra una fila.
 */
import 'server-only';
import JsPlanes from './planes.js';
import { prisma } from './prisma.ts';

export type Modulo = string;

export type PlanVivo = {
  id: string;
  nombre: string;
  descripcion: string;
  precioMensual: number;
  moneda: string;
  nivel: number;
  modulos: Modulo[];
  limites: Limites;
  activo: boolean;
  orden: number;
};

/** `null` en un tope significa «sin límite», no «cero». */
export type Limites = {
  usuarios: number | null;
  productos: number | null;
  almacenes: number | null;
  consultasIaMes: number | null;
  operacionesMes: number | null;
};

const TOPES_VACIOS: Limites = {
  usuarios: null,
  productos: null,
  almacenes: null,
  consultasIaMes: null,
  operacionesMes: null
};

/* La caché vive en el proceso. Vercel reusa procesos entre peticiones, así que un
 * cambio de precio tarda a lo sumo este rato en verse. Editar un plan la limpia. */
const VIGENCIA = 60_000;
let cache: { planes: PlanVivo[]; cuando: number } | null = null;

function numero(x: unknown): number | null {
  if (x === null || x === undefined) return null;
  const n = Number(x);
  return Number.isFinite(n) ? n : null;
}

function limitesDe(x: unknown): Limites {
  const d = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  return {
    usuarios: numero(d['usuarios']),
    productos: numero(d['productos']),
    almacenes: numero(d['almacenes']),
    consultasIaMes: numero(d['consultasIaMes']),
    operacionesMes: numero(d['operacionesMes'])
  };
}

/** Lo que sabe el navegador, por si la base no contesta. Sin topes: no se inventan. */
function deRespaldo(): PlanVivo[] {
  return JsPlanes.PLANES.map((p, i) => ({
    id: p.id,
    nombre: p.nombre,
    descripcion: p.para ?? '',
    precioMensual: typeof p.precio === 'number' ? p.precio : 0,
    moneda: 'PEN',
    nivel: p.nivel,
    modulos: p.incluye.slice(),
    limites: TOPES_VACIOS,
    activo: true,
    orden: i
  }));
}

export async function planes(): Promise<PlanVivo[]> {
  if (cache && Date.now() - cache.cuando < VIGENCIA) return cache.planes;
  try {
    const filas = await prisma.plan.findMany({ orderBy: { orden: 'asc' } });
    if (!filas.length) throw new Error('la tabla «planes» está vacía');
    const vivos: PlanVivo[] = filas.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      descripcion: p.descripcion,
      precioMensual: Number(p.precioMensual),
      moneda: p.moneda,
      nivel: p.nivel,
      modulos: p.modulos,
      limites: limitesDe(p.limites),
      activo: p.activo,
      orden: p.orden
    }));
    cache = { planes: vivos, cuando: Date.now() };
    return vivos;
  } catch (e) {
    // Que la base falle no puede cerrarle módulos a quien los paga
    console.error('planes: se usa el respaldo del código ·', (e as Error).message);
    return deRespaldo();
  }
}

/** Vacía la caché. La llama el panel cuando alguien edita un plan. */
export function olvidarPlanes(): void {
  cache = null;
}

export async function plan(id: string | null | undefined): Promise<PlanVivo> {
  const lista = await planes();
  return lista.find((p) => p.id === id) ?? lista[0]!;
}

/** La única pregunta que hacen las pantallas: ¿este plan abre este módulo? */
export async function puede(idPlan: string | null | undefined, modulo: Modulo): Promise<boolean> {
  return (await plan(idPlan)).modulos.includes(modulo);
}

/** El tope de un plan. `null` es sin límite. */
export async function tope(idPlan: string | null | undefined, cual: keyof Limites): Promise<number | null> {
  return (await plan(idPlan)).limites[cual];
}

/** ¿Cuántos más entran? `null` es sin límite. Nunca devuelve un número negativo. */
export async function margen(idPlan: string | null | undefined, cual: keyof Limites, usados: number): Promise<number | null> {
  const t = await tope(idPlan, cual);
  return t === null ? null : Math.max(0, t - usados);
}

/* Qué se abre y qué se cierra al cambiar de plan. Nunca devuelve nada que borrar:
 * los datos de un módulo cerrado siguen guardados y vuelven a verse al subir. */
export async function cambio(desde: string, hacia: string): Promise<{ abre: Modulo[]; cierra: Modulo[]; borra: never[] }> {
  const a = (await plan(desde)).modulos;
  const b = (await plan(hacia)).modulos;
  return {
    abre: b.filter((m) => !a.includes(m)),
    cierra: a.filter((m) => !b.includes(m)),
    borra: []
  };
}
