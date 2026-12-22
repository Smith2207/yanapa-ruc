/* Qué puede hacer cada rol, y el filtro por empresa. Lógica pura.
 *
 * Vive aparte de `lib/empresa.ts` a propósito: aquí no se toca la base, ni las
 * cookies, ni nada de Next. Así se prueba sin levantar la app, que es justo lo que
 * hace `tests/aislamiento.ts`. La parte que sí necesita sesión y base está allá.
 */
import { Rol } from './generado/prisma/enums.ts';

export { Rol };

/** Las acciones del sistema. Son verbos, no pantallas: una pantalla puede pedir varias. */
export type Accion =
  | 'leer'
  | 'vender'
  | 'comprar'
  | 'inventario'
  | 'productos'
  | 'clientes'
  | 'proveedores'
  | 'finanzas'
  | 'impuestos'
  | 'configurar'
  | 'usuarios'
  | 'suscripcion'
  | 'eliminarEmpresa';

export const ACCIONES: Accion[] = ['leer', 'vender', 'comprar', 'inventario', 'productos', 'clientes', 'proveedores', 'finanzas', 'impuestos', 'configurar', 'usuarios', 'suscripcion', 'eliminarEmpresa'];

/* Se enumera lo permitido, nunca lo prohibido: así una acción nueva nace cerrada
 * para todos y hay que abrirla a conciencia, en vez de colarse por omisión. */
export const PERMISOS: Record<Rol, Accion[]> = {
  [Rol.PROPIETARIO]: ACCIONES,
  // Administra el día a día, pero no toca el dinero de la suscripción ni borra la empresa
  [Rol.ADMIN]: ACCIONES.filter((a) => a !== 'suscripcion' && a !== 'eliminarEmpresa'),
  [Rol.VENDEDOR]: ['leer', 'vender', 'clientes', 'productos'],
  [Rol.ALMACEN]: ['leer', 'inventario', 'comprar', 'productos', 'proveedores'],
  // El contador mira todo lo financiero y lo tributario, pero no registra ventas
  [Rol.CONTADOR]: ['leer', 'finanzas', 'impuestos'],
  [Rol.SOLO_LECTURA]: ['leer']
};

export function puedeHacer(rol: Rol, accion: Accion): boolean {
  return PERMISOS[rol].includes(accion);
}

/** El error que las rutas convierten en respuesta. */
export class SinPermiso extends Error {
  readonly motivo: 'sesion' | 'empresa' | 'rol' | 'plan';
  readonly status: number;
  constructor(motivo: SinPermiso['motivo'], detalle = '') {
    super(detalle || motivo);
    this.name = 'SinPermiso';
    this.motivo = motivo;
    // Sin sesión es 401 («identifícate»); lo demás es 403 («identificado, pero no»)
    this.status = motivo === 'sesion' ? 401 : 403;
  }
}

/** Lo mínimo que hace falta para decidir: con quién y dónde. */
export type Ambito = { empresa: { id: bigint }; rol: Rol; plan: { id: string; modulos: string[] } };

export function exigirRol(ambito: Ambito, accion: Accion): void {
  if (!puedeHacer(ambito.rol, accion)) throw new SinPermiso('rol', `${ambito.rol} no puede ${accion}`);
}

export function exigirModulo(ambito: Ambito, modulo: string): void {
  if (!ambito.plan.modulos.includes(modulo)) throw new SinPermiso('plan', `el plan ${ambito.plan.id} no abre ${modulo}`);
}

/** Las dos puertas a la vez, que es lo normal antes de tocar nada. */
export function exigir(ambito: Ambito, accion: Accion, modulo?: string): void {
  exigirRol(ambito, accion);
  if (modulo) exigirModulo(ambito, modulo);
}

/* La ÚNICA forma de armar el `where` de una consulta de negocio.
 *
 * `empresaId` va al final a propósito: aunque quien llame pase uno en `extra`, este
 * lo pisa. Así una consulta no puede apuntar a otra empresa ni por descuido ni porque
 * llegue un `empresaId` en el cuerpo de una petición. */
export function enEmpresa<T extends Record<string, unknown>>(ambito: Ambito, extra?: T): T & { empresaId: bigint } {
  return { ...(extra ?? ({} as T)), empresaId: ambito.empresa.id };
}

/** Lo mismo, para crear: la fila nace con su empresa puesta. */
export function deEmpresa<T extends Record<string, unknown>>(ambito: Ambito, datos: T): T & { empresaId: bigint } {
  return { ...datos, empresaId: ambito.empresa.id };
}
