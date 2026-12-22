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

/* Los módulos de cada plan, por si la base no contesta.
 *
 * NO se sacan de `lib/planes.js`: su `incluye` es la lista que se le enseña a la
 * gente en la página de precios, redactada para leerse, y no coincide con los
 * módulos que abren pantallas. Usarla de respaldo le quitaba módulos a quien los
 * paga cada vez que Neon tardaba un segundo, que es justo lo que el respaldo tenía
 * que evitar. La prueba `planes de la tabla` compara esta tabla con la semilla de la
 * migración 007 y falla si se separan.
 *
 * La autoridad sigue siendo la tabla `planes`: esto solo aguanta el apagón. */
const MODULOS_DE_RESPALDO: Record<string, Modulo[]> = {
  radar: ['orientacion', 'productos', 'ventas', 'tienda'],
  arranque: ['orientacion', 'productos', 'ventas', 'tienda', 'compras', 'impuestos', 'libros', 'clientes', 'cobrar', 'finanzas', 'reportes'],
  impulso: ['orientacion', 'productos', 'ventas', 'tienda', 'compras', 'impuestos', 'libros', 'clientes', 'cobrar', 'finanzas', 'reportes', 'inventario', 'proveedores', 'pagar', 'cotizador', 'inteligencia'],
  comando: ['orientacion', 'productos', 'ventas', 'tienda', 'compras', 'impuestos', 'libros', 'clientes', 'cobrar', 'finanzas', 'reportes', 'inventario', 'proveedores', 'pagar', 'cotizador', 'inteligencia', 'almacenes', 'despachos', 'usuarios', 'contador', 'dominio', 'pedidos']
};

/** Lo que se sirve si la base no contesta. Sin topes: esos no se inventan. */
export function deRespaldo(): PlanVivo[] {
  return JsPlanes.PLANES.map((p, i) => ({
    id: p.id,
    nombre: p.nombre,
    descripcion: p.para ?? '',
    precioMensual: typeof p.precio === 'number' ? p.precio : 0,
    moneda: 'PEN',
    nivel: p.nivel,
    modulos: (MODULOS_DE_RESPALDO[p.id] ?? ['orientacion']).slice(),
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
