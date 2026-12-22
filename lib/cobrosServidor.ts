/* Cobrar lo fiado y pagar lo que se debe.
 *
 * Es la operación que cierra el círculo: una venta al fiado queda como deuda, y aquí
 * se registra la plata cuando por fin entra. Dos cuidados:
 *
 *  1. El pago NO se guarda suelto: en la misma transacción baja el saldo de la deuda y
 *     se recalcula su estado. Un pago registrado junto a una deuda que sigue entera es
 *     peor que no haber registrado nada.
 *  2. No se puede cobrar más de lo que se debe. No es un capricho: un saldo negativo
 *     se arrastraría a los totales de finanzas y nadie entendería de dónde salió.
 */
import type { PrismaClient } from './generado/prisma/client.ts';
import type { EstadoDeuda } from './generado/prisma/enums.ts';
import { enEmpresa, type Ambito } from './permisos.ts';
import { comoSoles, soles } from './dinero.ts';

export type Tx = Omit<PrismaClient, '$transaction' | '$connect' | '$disconnect' | '$extends' | '$on'>;
export type MetodoPago = 'EFECTIVO' | 'YAPE' | 'PLIN' | 'TRANSFERENCIA' | 'TARJETA' | 'FIADO' | 'OTRO';

export type CobroNuevo = { deudaId: bigint; monto: number; fecha: string; metodo: MetodoPago; notas?: string };
export type CobroHecho = { pagoId: bigint; saldo: number; estado: string; saldada: boolean };

export class CobroInvalido extends Error {
  readonly motivo: string;
  constructor(motivo: string, mensaje: string) {
    super(mensaje);
    this.name = 'CobroInvalido';
    this.motivo = motivo;
  }
}

/** Cobrar a un cliente. `cobrar` y `pagar` son lo mismo con el signo cambiado. */
export async function registrarCobro(tx: Tx, a: Ambito, datos: CobroNuevo, usuarioId?: bigint): Promise<CobroHecho> {
  return mover(tx, a, datos, 'COBRO');
}

/** Pagarle a un proveedor. */
export async function registrarPagoDeuda(tx: Tx, a: Ambito, datos: CobroNuevo, usuarioId?: bigint): Promise<CobroHecho> {
  return mover(tx, a, datos, 'PAGO');
}

async function mover(tx: Tx, a: Ambito, datos: CobroNuevo, tipo: 'COBRO' | 'PAGO'): Promise<CobroHecho> {
  const monto = soles(datos.monto);
  if (!(monto > 0)) throw new CobroInvalido('monto', 'El monto tiene que ser mayor que cero');

  /* La deuda se busca DENTRO de la empresa: el id de una deuda de otro negocio
   * sencillamente no aparece, y el cobro se rechaza. */
  const deuda = tipo === 'COBRO'
    ? await tx.cuentaPorCobrar.findFirst({ where: enEmpresa(a, { id: datos.deudaId }), select: { id: true, saldo: true, clienteId: true, estado: true } })
    : await tx.cuentaPorPagar.findFirst({ where: enEmpresa(a, { id: datos.deudaId }), select: { id: true, saldo: true, proveedorId: true, estado: true } });
  if (!deuda) throw new CobroInvalido('deuda', 'Esa deuda no existe en este negocio');
  if (deuda.estado === 'PAGADA') throw new CobroInvalido('saldada', 'Esa deuda ya estaba saldada');

  const saldoAntes = soles(Number(deuda.saldo));
  if (monto > saldoAntes) {
    throw new CobroInvalido('exceso', `No se puede registrar más de lo que queda pendiente, que son S/ ${saldoAntes.toFixed(2)}`);
  }

  const saldo = soles(saldoAntes - monto);
  const estado: EstadoDeuda = saldo === 0 ? 'PAGADA' : 'PARCIAL';

  const pago = await tx.pago.create({
    data: {
      empresaId: a.empresa.id,
      tipo,
      monto: comoSoles(monto),
      fecha: new Date(`${datos.fecha}T00:00:00Z`),
      metodo: datos.metodo,
      ...(tipo === 'COBRO'
        ? { clienteId: (deuda as { clienteId: bigint | null }).clienteId }
        : { proveedorId: (deuda as { proveedorId: bigint | null }).proveedorId }),
      referenciaTipo: tipo === 'COBRO' ? 'cuentaPorCobrar' : 'cuentaPorPagar',
      referenciaId: deuda.id,
      notas: (datos.notas ?? '').trim().slice(0, 200)
    },
    select: { id: true }
  });

  // En la misma transacción: si esto falla, el pago tampoco queda
  const datosDeuda = { saldo: comoSoles(saldo), estado };
  if (tipo === 'COBRO') await tx.cuentaPorCobrar.update({ where: { id: deuda.id }, data: datosDeuda });
  else await tx.cuentaPorPagar.update({ where: { id: deuda.id }, data: datosDeuda });

  return { pagoId: pago.id, saldo, estado, saldada: saldo === 0 };
}
