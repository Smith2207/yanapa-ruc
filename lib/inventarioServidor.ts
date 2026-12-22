/* El inventario: el saldo de cada producto y el ajuste por conteo.
 *
 * El kárdex no se edita ni se borra, sólo se le añade. Por eso «corregir el stock»
 * no toca ninguna fila vieja: escribe un movimiento nuevo con la diferencia, y la
 * historia queda entera. Si alguien contó mal ayer, se ve que contó mal ayer.
 *
 * Sobre el signo: la cantidad SIEMPRE es positiva y el signo lo pone el tipo. Un
 * ajuste que baja el stock se guarda como SALIDA, no como AJUSTE negativo, para no
 * romper esa regla en todo el resto del sistema. Para poder distinguirlo igualmente
 * de una venta o una compra, el movimiento lleva referenciaTipo = 'ajuste': queda en
 * una columna, que se puede filtrar, y no perdido dentro de un texto libre.
 */
import type { PrismaClient } from './generado/prisma/client.ts';
import { deEmpresa, enEmpresa, type Ambito } from './permisos.ts';
import { cantidad as redondear, comoCantidad } from './dinero.ts';

export type Tx = Omit<PrismaClient, '$transaction' | '$connect' | '$disconnect' | '$extends' | '$on'>;

export class AjusteInvalido extends Error {
  readonly motivo: string;
  constructor(motivo: string, mensaje: string) {
    super(mensaje);
    this.name = 'AjusteInvalido';
    this.motivo = motivo;
  }
}

/** El almacén donde se mueve todo. Si el negocio no tiene ninguno, se le crea el suyo. */
export async function almacenDe(tx: Tx, a: Ambito): Promise<bigint> {
  const hay = await tx.almacen.findFirst({
    where: enEmpresa(a, { borradoEl: null }), orderBy: [{ principal: 'desc' }, { id: 'asc' }], select: { id: true }
  });
  if (hay) return hay.id;
  const nuevo = await tx.almacen.create({ data: deEmpresa(a, { nombre: 'Principal', principal: true }), select: { id: true } });
  return nuevo.id;
}

/** Lo que hay hoy de un producto, sumando su kárdex. No hay columna «stock» que mentir. */
export async function stockDe(tx: Tx, a: Ambito, productoId: bigint): Promise<number> {
  const movs = await tx.movimientoInventario.groupBy({
    by: ['tipo'], where: enEmpresa(a, { productoId }), _sum: { cantidad: true }
  });
  return redondear(movs.reduce((s, m) => s + (m.tipo === 'SALIDA' ? -1 : 1) * Number(m._sum.cantidad ?? 0), 0));
}

export type AjusteHecho = {
  antes: number; ahora: number; diferencia: number;
  tipo: 'ENTRADA' | 'SALIDA'; movimientoId: bigint;
};

/* Se pide lo CONTADO, no la diferencia: quien hace inventario cuenta sacos, no resta.
 * Pedirle la resta es pedirle que se equivoque. */
export async function ajustarStock(
  tx: Tx, a: Ambito,
  datos: { productoId: bigint; contado: number; motivo?: string },
  usuarioId?: bigint
): Promise<AjusteHecho> {
  const contado = redondear(datos.contado);
  if (!Number.isFinite(contado) || contado < 0) {
    throw new AjusteInvalido('contado', 'Lo contado no puede ser un número negativo');
  }

  const producto = await tx.producto.findFirst({
    where: enEmpresa(a, { id: datos.productoId, borradoEl: null }), select: { id: true, nombre: true, costo: true }
  });
  if (!producto) throw new AjusteInvalido('producto', 'Ese producto no existe en este negocio');

  const antes = await stockDe(tx, a, producto.id);
  const diferencia = redondear(contado - antes);
  if (diferencia === 0) throw new AjusteInvalido('igual', 'Lo que contaste es justo lo que ya figuraba: no hay nada que corregir');

  const tipo = diferencia > 0 ? 'ENTRADA' : 'SALIDA';
  const mov = await tx.movimientoInventario.create({
    data: {
      empresaId: a.empresa.id,
      productoId: producto.id,
      almacenId: await almacenDe(tx, a),
      tipo,
      cantidad: comoCantidad(Math.abs(diferencia)),
      costoUnitario: producto.costo,
      saldo: comoCantidad(contado),
      motivo: (datos.motivo ?? '').trim().slice(0, 200) || 'Conteo físico',
      referenciaTipo: 'ajuste',
      ...(usuarioId === undefined ? {} : { usuarioId })
    },
    select: { id: true }
  });

  return { antes, ahora: contado, diferencia, tipo, movimientoId: mov.id };
}
