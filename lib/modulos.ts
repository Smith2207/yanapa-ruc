/* Cómo se llama cada módulo cuando se le enseña a una persona, y si ya está abierto.
 *
 * El nombre técnico («cobrar», «orientacion») no se le enseña a nadie. Y `listo` dice
 * la verdad incompleta a propósito: hay módulos que un plan incluye y que todavía no
 * tienen pantalla. Enseñarlos como si estuvieran sería vender humo; esconderlos sería
 * mentir sobre lo que el plan dice incluir. Se enseñan, marcados.
 *
 * Cuando un módulo se construye, se cambia su `listo` aquí y la página de planes se
 * entera sola. Una prueba comprueba que todo módulo que aparece en la tabla `planes`
 * tenga su nombre en este archivo, para que ninguno salga como un código suelto.
 */
export type Modulo = {
  /** Cómo se le llama a la persona. */
  nombre: string;
  /** Una línea de qué es, cuando el nombre no basta. */
  detalle?: string;
  /** ¿Ya se puede abrir hoy? */
  listo: boolean;
};

export const MODULOS: Record<string, Modulo> = {
  orientacion: { nombre: 'Qué te toca ante SUNAT', detalle: 'Régimen, fechas y límite, con su norma', listo: true },
  ventas: { nombre: 'Ventas', detalle: 'Al contado, por Yape o fiado', listo: true },
  productos: { nombre: 'Productos y precios', listo: true },
  compras: { nombre: 'Compras y gastos', listo: true },
  clientes: { nombre: 'Clientes', listo: true },
  cobrar: { nombre: 'Cobrar lo fiado', listo: true },
  inventario: { nombre: 'Inventario y kárdex', listo: true },
  finanzas: { nombre: 'Finanzas', detalle: 'Lo que entra, lo que sale y lo que queda', listo: true },
  impuestos: { nombre: 'Tu declaración del mes', detalle: 'Preparada, no presentada', listo: true },
  tienda: { nombre: 'Tienda en línea', detalle: 'Una página pública con tus productos', listo: true },
  libros: { nombre: 'Registros de ventas y compras', detalle: 'Borradores para tu contador', listo: true },
  reportes: { nombre: 'Reportes', listo: true },
  proveedores: { nombre: 'Proveedores', listo: true },
  pagar: { nombre: 'Pagar a proveedores', listo: true },
  usuarios: { nombre: 'Varias personas con su rol', listo: true },
  almacenes: { nombre: 'Varios almacenes', listo: false },
  inteligencia: { nombre: 'Inteligencia del negocio', detalle: 'Qué reponer, qué te deja más, cómo va el mes', listo: true },
  cotizador: { nombre: 'Cotizaciones', listo: false },
  despachos: { nombre: 'Despachos', listo: false },
  pedidos: { nombre: 'Pedidos desde la tienda', listo: false },
  contador: { nombre: 'Acceso para tu contador', listo: false },
  dominio: { nombre: 'Tu propio dominio para la tienda', listo: false }
};

/** El nombre de un módulo. Si no está en la tabla, se devuelve su clave tal cual. */
export function nombreModulo(clave: string): string {
  return MODULOS[clave]?.nombre ?? clave;
}

/** Los módulos de un plan, con nombre, ordenados: primero lo que ya se puede abrir. */
export function modulosDe(claves: readonly string[]): (Modulo & { clave: string })[] {
  return claves
    .map((clave) => ({ clave, ...(MODULOS[clave] ?? { nombre: clave, listo: false }) }))
    .sort((a, b) => Number(b.listo) - Number(a.listo));
}
