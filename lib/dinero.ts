/* Cuentas con dinero y cantidades.
 *
 * Se redondea SIEMPRE al guardar, porque la base guarda dos decimales y lo que no se
 * redondea aquí lo redondea Postgres sin avisar, y entonces la suma de las líneas deja
 * de cuadrar con el total. Mejor que cuadre antes de salir de aquí.
 */

/** Dos decimales, redondeo normal. Para soles. */
export const soles = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

/** Tres decimales. Para cantidades: medio kilo, kilo y cuarto. */
export const cantidad = (n: number): number => Math.round((n + Number.EPSILON) * 1000) / 1000;

/** Lo que espera Prisma para un Decimal(12,2). */
export const comoSoles = (n: number): string => soles(n).toFixed(2);
export const comoCantidad = (n: number): string => cantidad(n).toFixed(3);
