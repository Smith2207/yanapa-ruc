/* Cómo se nombra cada cosa en pantalla. En un solo sitio, para que la misma venta
 * no se llame «nota credito» en el resumen y «Nota de crédito» en la lista. */

export const COMPROBANTE: Record<string, string> = {
  NINGUNO: 'Sin comprobante', BOLETA: 'Boleta', FACTURA: 'Factura',
  NOTA_CREDITO: 'Nota de crédito', NOTA_DEBITO: 'Nota de débito'
};

export const PAGO: Record<string, string> = {
  EFECTIVO: 'Efectivo', YAPE: 'Yape', PLIN: 'Plin', TRANSFERENCIA: 'Transferencia',
  TARJETA: 'Tarjeta', FIADO: 'Fiado', OTRO: 'Otro'
};

export const ROL: Record<string, string> = {
  PROPIETARIO: 'propietario', ADMIN: 'administrador', VENDEDOR: 'vendedor',
  ALMACEN: 'almacén', CONTADOR: 'contador', SOLO_LECTURA: 'solo lectura'
};

/** El nombre de un valor que viene de la base; si no está en la tabla, el crudo. */
export const nombrar = (tabla: Record<string, string>, clave: string): string => tabla[clave] ?? clave;

/* La unidad en plural, pero SOLO para las palabras que pone el propio sistema.
 *
 * `unidad` es el valor por defecto del esquema, así que «22 unidad» aparecería a cada
 * rato. Las demás las escribe la persona (kg, L, saco, docena, «paquetes de 6») y ahí
 * no se adivina: pluralizar castellano a ciegas produce cosas como «2 kgs». Si no
 * está en esta lista corta, se respeta lo que escribió.
 */
const PLURAL: Record<string, string> = {
  unidad: 'unidades',
  caja: 'cajas',
  paquete: 'paquetes',
  bolsa: 'bolsas',
  botella: 'botellas',
  docena: 'docenas',
  saco: 'sacos'
};

export function unidades(n: number, unidad: string): string {
  const u = (unidad ?? '').trim();
  if (n === 1 || !u) return u;
  return PLURAL[u.toLowerCase()] ?? u;
}
