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
