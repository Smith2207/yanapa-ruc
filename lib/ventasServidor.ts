/* Registrar una venta. De verdad: toca la venta, sus líneas, el kárdex y la deuda.
 *
 * Está aquí y no dentro de la Server Action para poder probarlo contra una base real
 * sin levantar Next. La acción solo valida lo que llega y llama a esto.
 *
 * Tres decisiones, con su motivo:
 *
 *  1. El stock PUEDE quedar negativo y la venta se registra igual. La venta ya ocurrió
 *     en el mostrador; si el sistema la rechaza, el sistema miente sobre lo que pasó.
 *     Lo que se hace es avisar: un stock negativo significa que el conteo está mal, y
 *     eso hay que verlo, no esconderlo.
 *  2. El IGV no se calcula aquí. Depende del régimen y de si el negocio es afecto, y
 *     eso lo sabe el motor de reglas. Poner un IGV a ojo sería inventarse una cifra
 *     tributaria. Hasta que haya comprobante electrónico, `total` es lo que se cobró.
 *  3. El número es interno y correlativo, con serie «A». No es la serie de una boleta
 *     ni de una factura: esas las da SUNAT y todavía no se emiten desde aquí.
 */
import type { PrismaClient } from './generado/prisma/client.ts';
import { deEmpresa, enEmpresa, type Ambito } from './permisos.ts';
import { comoCantidad, comoSoles, soles } from './dinero.ts';

export type Tx = Omit<PrismaClient, '$transaction' | '$connect' | '$disconnect' | '$extends' | '$on'>;

export const SERIE = 'A';

export type LineaNueva = { productoId?: bigint | null; descripcion?: string; cantidad: number; precioUnitario: number };

export type VentaNueva = {
  fecha: string;
  comprobante: 'NINGUNO' | 'BOLETA' | 'FACTURA';
  metodoPago: 'EFECTIVO' | 'YAPE' | 'PLIN' | 'TRANSFERENCIA' | 'TARJETA' | 'FIADO' | 'OTRO';
  cliente?: string;
  notas?: string;
  lineas: LineaNueva[];
};

export type Aviso = { producto: string; queda: number };

export type Registrada = { id: bigint; numero: string; total: number; avisos: Aviso[] };

export class VentaInvalida extends Error {
  /* Escrita a mano y no con propiedad de parámetro: Node quita los tipos pero no
   * transforma nada, y `constructor(public motivo)` no le vale. Las pruebas corren
   * con Node a secas, así que esto tiene que ser TypeScript que Node entienda. */
  readonly motivo: string;
  constructor(motivo: string, mensaje: string) {
    super(mensaje);
    this.name = 'VentaInvalida';
    this.motivo = motivo;
  }
}

/** El almacén donde se descuenta. Si el negocio no tiene ninguno, se le crea el suyo. */
async function almacenDe(tx: Tx, a: Ambito): Promise<bigint> {
  const hay = await tx.almacen.findFirst({ where: enEmpresa(a, { borradoEl: null }), orderBy: [{ principal: 'desc' }, { id: 'asc' }], select: { id: true } });
  if (hay) return hay.id;
  const nuevo = await tx.almacen.create({ data: deEmpresa(a, { nombre: 'Principal', principal: true }), select: { id: true } });
  return nuevo.id;
}

/** El cliente, por nombre. No se duplica a quien ya está. */
async function clienteDe(tx: Tx, a: Ambito, nombre: string): Promise<bigint | null> {
  const limpio = nombre.trim().slice(0, 200);
  if (!limpio) return null;
  const hay = await tx.cliente.findFirst({ where: enEmpresa(a, { nombre: limpio, borradoEl: null }), select: { id: true } });
  if (hay) return hay.id;
  const nuevo = await tx.cliente.create({ data: deEmpresa(a, { nombre: limpio }), select: { id: true } });
  return nuevo.id;
}

/** El siguiente correlativo de la serie interna. */
async function siguienteNumero(tx: Tx, a: Ambito): Promise<string> {
  const ultima = await tx.venta.findFirst({
    where: enEmpresa(a, { serie: SERIE }), orderBy: { id: 'desc' }, select: { numero: true }
  });
  return String((Number(ultima?.numero ?? 0) || 0) + 1);
}

export async function registrarVenta(tx: Tx, a: Ambito, datos: VentaNueva, usuarioId?: bigint): Promise<Registrada> {
  if (!datos.lineas.length) throw new VentaInvalida('vacia', 'Una venta necesita al menos una línea');

  /* Los productos se buscan DENTRO de la empresa. Si alguien manda el id de un producto
   * de otro negocio, aquí no aparece y la venta se rechaza. */
  const pedidos = datos.lineas.map((l) => l.productoId).filter((x): x is bigint => typeof x === 'bigint');
  const productos = pedidos.length
    ? await tx.producto.findMany({ where: enEmpresa(a, { id: { in: pedidos }, borradoEl: null }), select: { id: true, nombre: true, costo: true } })
    : [];
  const porId = new Map(productos.map((p) => [p.id, p]));
  for (const id of pedidos) if (!porId.has(id)) throw new VentaInvalida('producto', 'Un producto de esta venta no existe en este negocio');

  const lineas = datos.lineas.map((l) => {
    if (!(l.cantidad > 0)) throw new VentaInvalida('cantidad', 'Cada línea necesita una cantidad mayor que cero');
    if (!(l.precioUnitario >= 0)) throw new VentaInvalida('precio', 'El precio no puede ser negativo');
    const p = l.productoId ? porId.get(l.productoId) : undefined;
    const descripcion = (l.descripcion ?? '').trim() || p?.nombre || 'Venta';
    if (!p && !descripcion) throw new VentaInvalida('detalle', 'Una línea sin producto necesita una descripción');
    return { ...l, producto: p, descripcion: descripcion.slice(0, 200), total: soles(l.cantidad * l.precioUnitario) };
  });

  const total = soles(lineas.reduce((s, l) => s + l.total, 0));
  const fiada = datos.metodoPago === 'FIADO';

  const venta = await tx.venta.create({
    data: deEmpresa(a, {
      numero: await siguienteNumero(tx, a),
      serie: SERIE,
      fecha: new Date(`${datos.fecha}T00:00:00Z`),
      // Sin desglose: `total` es lo que se cobró. El IGV llega con el comprobante electrónico
      subtotal: comoSoles(total), igv: '0.00', total: comoSoles(total),
      comprobante: datos.comprobante,
      metodoPago: datos.metodoPago,
      notas: (datos.notas ?? '').trim().slice(0, 200),
      clienteId: datos.cliente ? await clienteDe(tx, a, datos.cliente) : null,
      usuarioId: usuarioId ?? null,
      items: {
        create: lineas.map((l) => ({
          productoId: l.producto?.id ?? null,
          descripcion: l.descripcion,
          cantidad: comoCantidad(l.cantidad),
          precioUnitario: comoSoles(l.precioUnitario),
          // El costo del producto HOY, guardado en la línea: así el margen de esta venta
          // queda fijado con el costo que de verdad tenía cuando se vendió
          costoUnitario: comoSoles(Number(l.producto?.costo ?? 0)),
          total: comoSoles(l.total)
        }))
      }
    }),
    select: { id: true, numero: true }
  });

  /* ---------- el kárdex ---------- */
  const avisos: Aviso[] = [];
  const conProducto = lineas.filter((l) => l.producto);
  if (conProducto.length) {
    const almacenId = await almacenDe(tx, a);
    for (const l of conProducto) {
      const previos = await tx.movimientoInventario.groupBy({
        by: ['tipo'], where: enEmpresa(a, { productoId: l.producto!.id }), _sum: { cantidad: true }
      });
      const antes = previos.reduce((s, m) => s + (m.tipo === 'SALIDA' ? -1 : 1) * Number(m._sum.cantidad ?? 0), 0);
      const queda = antes - l.cantidad;
      await tx.movimientoInventario.create({
        data: deEmpresa(a, {
          productoId: l.producto!.id, almacenId, tipo: 'SALIDA' as const,
          cantidad: comoCantidad(l.cantidad),
          costoUnitario: comoSoles(Number(l.producto!.costo)),
          saldo: comoCantidad(queda),
          motivo: `Venta ${SERIE}-${venta.numero}`,
          referenciaTipo: 'venta', referenciaId: venta.id, usuarioId: usuarioId ?? null
        })
      });
      // La venta se registra igual; lo negativo se avisa, porque significa mal conteo
      if (queda < 0) avisos.push({ producto: l.producto!.nombre, queda });
    }
  }

  if (fiada) {
    await tx.cuentaPorCobrar.create({
      data: deEmpresa(a, { ventaId: venta.id, monto: comoSoles(total), saldo: comoSoles(total), estado: 'PENDIENTE' as const })
    });
  }

  return { id: venta.id, numero: venta.numero, total, avisos };
}
