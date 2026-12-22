/* El menú del panel. Lógica pura: qué módulos existen y cuáles ve cada quien.
 *
 * Una entrada se muestra solo si el PLAN abre su módulo y el ROL permite su acción.
 * Las dos condiciones, no una. Lo que no se ve tampoco se puede abrir: la propia
 * pantalla vuelve a exigir lo mismo en el servidor, porque esconder no es proteger.
 *
 * `listo: false` es una pantalla que todavía no existe. No se muestra: el documento
 * del producto prohíbe botones sin función, y un enlace a una ruta vacía es eso.
 */
import { puedeHacer, type Accion, type Ambito } from './permisos.ts';

export type Entrada = {
  href: string;
  titulo: string;
  /** El módulo del plan que hace falta. */
  modulo: string;
  /** La acción que el rol tiene que permitir. */
  accion: Accion;
  /** Nombre del icono de lucide-react. */
  icono: string;
  listo: boolean;
};

export const MENU: Entrada[] = [
  { href: '/app', titulo: 'Resumen', modulo: 'orientacion', accion: 'leer', icono: 'LayoutDashboard', listo: true },
  { href: '/app/ventas', titulo: 'Ventas', modulo: 'ventas', accion: 'leer', icono: 'Receipt', listo: true },
  { href: '/app/productos', titulo: 'Productos', modulo: 'productos', accion: 'leer', icono: 'Package', listo: true },
  { href: '/app/compras', titulo: 'Compras', modulo: 'compras', accion: 'comprar', icono: 'ShoppingCart', listo: true },
  { href: '/app/clientes', titulo: 'Clientes', modulo: 'clientes', accion: 'clientes', icono: 'Users', listo: true },
  { href: '/app/inventario', titulo: 'Inventario', modulo: 'inventario', accion: 'inventario', icono: 'Boxes', listo: true },
  { href: '/app/finanzas', titulo: 'Finanzas', modulo: 'finanzas', accion: 'finanzas', icono: 'Wallet', listo: true },
  { href: '/app/impuestos', titulo: 'Impuestos', modulo: 'impuestos', accion: 'impuestos', icono: 'FileText', listo: true },
  { href: '/app/inteligencia', titulo: 'Inteligencia', modulo: 'inteligencia', accion: 'finanzas', icono: 'TrendingUp', listo: true },
  { href: '/app/asistente', titulo: 'Consultas', modulo: 'orientacion', accion: 'leer', icono: 'MessageCircleQuestion', listo: true },
  { href: '/app/tienda', titulo: 'Mi tienda', modulo: 'tienda', accion: 'configurar', icono: 'Store', listo: false }
];

/** Lo que esta persona, con este plan, puede abrir hoy. */
export function menuDe(a: Ambito): Entrada[] {
  return MENU.filter((e) => e.listo && a.plan.modulos.includes(e.modulo) && puedeHacer(a.rol, e.accion));
}

/** Lo que su plan NO abre, para poder decírselo sin esconderlo. */
export function cerradoPorPlan(a: Ambito): Entrada[] {
  return MENU.filter((e) => e.listo && !a.plan.modulos.includes(e.modulo) && puedeHacer(a.rol, e.accion));
}
