/* Registrar compras y gastos: la otra mitad del cuaderno.
 *
 * Aquí, y no dentro de la Server Action, para poder probarlo contra una base real.
 *
 * Decisiones, con su motivo:
 *
 *  1. Una compra de mercadería SUBE el stock y recalcula el costo del producto por
 *     promedio ponderado, que es como se valoriza un inventario. El costo nuevo se
 *     informa: que el costo de un producto cambie solo, sin decirlo, es de las cosas
 *     que hacen desconfiar de un sistema.
 *  2. Un gasto NO toca el inventario. Alquiler, luz y pasajes no son mercadería; si
 *     entraran al kárdex, el stock dejaría de significar nada.
 *  3. El aviso de bancarización usa el monto de `data/reglas.json`, con su fuente de
 *     SUNAT. No se escribe una cifra legal a mano en el código.
 */
import type { PrismaClient } from './generado/prisma/client.ts';
import { deEmpresa, enEmpresa, type Ambito } from './permisos.ts';
import { comoCantidad, comoSoles, soles } from './dinero.ts';
import { BANCARIZACION, FUENTE_BANCARIZACION } from './constantes.ts';

export type Tx = Omit<PrismaClient, '$transaction' | '$connect' | '$disconnect' | '$extends' | '$on'>;

export type Comprobante = 'NINGUNO' | 'BOLETA' | 'FACTURA';
export type MetodoPago = 'EFECTIVO' | 'YAPE' | 'PLIN' | 'TRANSFERENCIA' | 'TARJETA' | 'FIADO' | 'OTRO';

export type LineaCompra = { productoId?: bigint | null; descripcion?: string; cantidad: number; costoUnitario: number };

export type CompraNueva = {
  fecha: string;
  numero?: string;
  comprobante: Comprobante;
  metodoPago: MetodoPago;
  proveedor?: { nombre?: string; ruc?: string };
  notas?: string;
  /** Todavía no se ha pagado: queda por pagar. */
  aCredito?: boolean;
  lineas: LineaCompra[];
};

export type GastoNuevo = {
  fecha: string;
  categoria: string;
  descripcion?: string;
  monto: number;
  comprobante: Comprobante;
  metodoPago: MetodoPago;
  proveedor?: { nombre?: string; ruc?: string };
  /** Se repite todos los meses (alquiler, internet). */
  fijo?: boolean;
};

export type AvisoCompra =
  | { tipo: 'bancarizacion'; desde: number; fuente: string | null }
  | { tipo: 'costo'; producto: string; antes: number; ahora: number }
  | { tipo: 'sinNumero' };

export type CompraHecha = { id: bigint; total: number; avisos: AvisoCompra[] };
export type GastoHecho = { id: bigint; monto: number };

export class CompraInvalida extends Error {
  readonly motivo: string;
  constructor(motivo: string, mensaje: string) {
    super(mensaje);
    this.name = 'CompraInvalida';
    this.motivo = motivo;
  }
}

/** Categorías de gasto que el negocio puede usar. Lo que no está aquí no entra. */
export const CATEGORIAS = ['alquiler', 'servicios', 'personal', 'transporte', 'mantenimiento', 'publicidad', 'impuestos', 'financieros', 'otros'] as const;
export type Categoria = (typeof CATEGORIAS)[number];

async function proveedorDe(tx: Tx, a: Ambito, p?: { nombre?: string; ruc?: string }): Promise<bigint | null> {
  const ruc = (p?.ruc ?? '').replace(/\D/g, '').slice(0, 11);
  const nombre = (p?.nombre ?? '').trim().slice(0, 200);
  if (!ruc && !nombre) return null;
  if (ruc && !/^\d{11}$/.test(ruc)) throw new CompraInvalida('ruc', 'El RUC tiene que tener 11 dígitos');

  const hay = await tx.proveedor.findFirst({
    where: enEmpresa(a, { borradoEl: null, ...(ruc ? { documento: ruc } : { nombre }) }), select: { id: true }
  });
  if (hay) return hay.id;
  const nuevo = await tx.proveedor.create({
    data: deEmpresa(a, { nombre: nombre || ruc, tipoDocumento: ruc ? ('RUC' as const) : ('SIN_DOCUMENTO' as const), documento: ruc }),
    select: { id: true }
  });
  return nuevo.id;
}

async function almacenDe(tx: Tx, a: Ambito): Promise<bigint> {
  const hay = await tx.almacen.findFirst({ where: enEmpresa(a, { borradoEl: null }), orderBy: [{ principal: 'desc' }, { id: 'asc' }], select: { id: true } });
  if (hay) return hay.id;
  const nuevo = await tx.almacen.create({ data: deEmpresa(a, { nombre: 'Principal', principal: true }), select: { id: true } });
  return nuevo.id;
}

/** El saldo que hay ahora de un producto, sumado del kárdex. */
async function saldoDe(tx: Tx, a: Ambito, productoId: bigint): Promise<number> {
  const movs = await tx.movimientoInventario.groupBy({ by: ['tipo'], where: enEmpresa(a, { productoId }), _sum: { cantidad: true } });
  return movs.reduce((s, m) => s + (m.tipo === 'SALIDA' ? -1 : 1) * Number(m._sum.cantidad ?? 0), 0);
}

export async function registrarCompra(tx: Tx, a: Ambito, datos: CompraNueva, usuarioId?: bigint): Promise<CompraHecha> {
  if (!datos.lineas.length) throw new CompraInvalida('vacia', 'Una compra necesita al menos una línea');

  const pedidos = datos.lineas.map((l) => l.productoId).filter((x): x is bigint => typeof x === 'bigint');
  const productos = pedidos.length
    ? await tx.producto.findMany({ where: enEmpresa(a, { id: { in: pedidos }, borradoEl: null }), select: { id: true, nombre: true, costo: true } })
    : [];
  const porId = new Map(productos.map((p) => [p.id, p]));
  for (const id of pedidos) if (!porId.has(id)) throw new CompraInvalida('producto', 'Un producto de esta compra no existe en este negocio');

  const lineas = datos.lineas.map((l) => {
    if (!(l.cantidad > 0)) throw new CompraInvalida('cantidad', 'Cada línea necesita una cantidad mayor que cero');
    if (!(l.costoUnitario >= 0)) throw new CompraInvalida('costo', 'El costo no puede ser negativo');
    const p = l.productoId ? porId.get(l.productoId) : undefined;
    const descripcion = ((l.descripcion ?? '').trim() || p?.nombre || '').slice(0, 200);
    if (!descripcion) throw new CompraInvalida('detalle', 'Una línea sin producto necesita una descripción');
    return { ...l, producto: p, descripcion, total: soles(l.cantidad * l.costoUnitario) };
  });

  const total = soles(lineas.reduce((s, l) => s + l.total, 0));
  const numero = (datos.numero ?? '').trim().slice(0, 40);

  const compra = await tx.compra.create({
    data: deEmpresa(a, {
      numero,
      fecha: new Date(`${datos.fecha}T00:00:00Z`),
      // Igual que en las ventas: el desglose de IGV llega con el comprobante electrónico
      subtotal: comoSoles(total), igv: '0.00', total: comoSoles(total),
      comprobante: datos.comprobante,
      metodoPago: datos.metodoPago,
      estado: 'RECIBIDA' as const,
      notas: (datos.notas ?? '').trim().slice(0, 200),
      proveedorId: await proveedorDe(tx, a, datos.proveedor),
      usuarioId: usuarioId ?? null,
      items: {
        create: lineas.map((l) => ({
          productoId: l.producto?.id ?? null,
          descripcion: l.descripcion,
          cantidad: comoCantidad(l.cantidad),
          costoUnitario: comoSoles(l.costoUnitario),
          total: comoSoles(l.total)
        }))
      }
    }),
    select: { id: true }
  });

  const avisos: AvisoCompra[] = [];

  /* ---------- el kárdex, y el costo del producto ---------- */
  const conProducto = lineas.filter((l) => l.producto);
  if (conProducto.length) {
    const almacenId = await almacenDe(tx, a);
    for (const l of conProducto) {
      const p = l.producto!;
      const antes = await saldoDe(tx, a, p.id);
      const queda = antes + l.cantidad;
      await tx.movimientoInventario.create({
        data: deEmpresa(a, {
          productoId: p.id, almacenId, tipo: 'ENTRADA' as const,
          cantidad: comoCantidad(l.cantidad),
          costoUnitario: comoSoles(l.costoUnitario),
          saldo: comoCantidad(queda),
          motivo: numero ? `Compra ${numero}` : 'Compra',
          referenciaTipo: 'compra', referenciaId: compra.id, usuarioId: usuarioId ?? null
        })
      });

      /* Promedio ponderado: lo que ya había, al costo que tenía, más lo que entra, al
       * costo que costó. Si no había nada (o estaba en negativo), manda el costo nuevo. */
      const costoViejo = Number(p.costo);
      const nuevo = antes > 0
        ? soles((antes * costoViejo + l.cantidad * l.costoUnitario) / (antes + l.cantidad))
        : soles(l.costoUnitario);
      if (nuevo !== soles(costoViejo)) {
        await tx.producto.update({ where: { id: p.id }, data: { costo: comoSoles(nuevo) } });
        avisos.push({ tipo: 'costo', producto: p.nombre, antes: soles(costoViejo), ahora: nuevo });
      }
    }
  }

  if (datos.aCredito) {
    await tx.cuentaPorPagar.create({
      data: deEmpresa(a, { compraId: compra.id, monto: comoSoles(total), saldo: comoSoles(total), estado: 'PENDIENTE' as const })
    });
  }

  /* Una factura pagada en efectivo desde cierto monto no da derecho a usar su IGV.
   * El monto y la fuente salen de data/reglas.json, no de la memoria de nadie. */
  if (datos.comprobante === 'FACTURA' && datos.metodoPago === 'EFECTIVO' && total >= BANCARIZACION) {
    avisos.push({ tipo: 'bancarizacion', desde: BANCARIZACION, fuente: FUENTE_BANCARIZACION?.url ?? null });
  }
  // Una factura sin número no sirve para el registro de compras
  if (datos.comprobante === 'FACTURA' && !numero) avisos.push({ tipo: 'sinNumero' });

  return { id: compra.id, total, avisos };
}

export async function registrarGasto(tx: Tx, a: Ambito, datos: GastoNuevo, usuarioId?: bigint): Promise<GastoHecho> {
  if (!(datos.monto > 0)) throw new CompraInvalida('monto', 'El gasto tiene que ser mayor que cero');
  if (!(CATEGORIAS as readonly string[]).includes(datos.categoria)) throw new CompraInvalida('categoria', 'Esa categoría de gasto no existe');

  const gasto = await tx.gasto.create({
    data: deEmpresa(a, {
      categoria: datos.categoria,
      descripcion: ((datos.descripcion ?? '').trim() || datos.categoria).slice(0, 200),
      monto: comoSoles(datos.monto),
      fecha: new Date(`${datos.fecha}T00:00:00Z`),
      comprobante: datos.comprobante,
      metodoPago: datos.metodoPago,
      fijo: datos.fijo === true,
      proveedorId: await proveedorDe(tx, a, datos.proveedor),
      usuarioId: usuarioId ?? null
    }),
    select: { id: true }
  });
  // Un gasto no es mercadería: no toca el kárdex ni el costo de ningún producto
  return { id: gasto.id, monto: soles(datos.monto) };
}
