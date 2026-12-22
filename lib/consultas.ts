/* Los números del negocio, calculados en el servidor.
 *
 * Esto es lo que el documento del producto llama «indicadores calculados en backend».
 * Ningún modelo de lenguaje produce una cifra de aquí: salen de sumar filas. Lo que no
 * se puede sostener con filas, no se devuelve, y lo que es estimación lo dice.
 *
 * Toda consulta se acota con `enEmpresa(ambito)`. Las tablas de detalle (venta_items)
 * no llevan `empresaId`: se filtran por su padre, que sí lo lleva.
 *
 * Convenio del kárdex: `cantidad` siempre es positiva y el signo lo pone el `tipo`.
 * SALIDA resta; ENTRADA y AJUSTE suman.
 */
import 'server-only';
import type { EstadoDeuda } from './generado/prisma/enums.ts';
import { enEmpresa, type Ambito } from './permisos.ts';
import { prisma } from './prisma.ts';
import { rangoMes } from './formato.ts';

const num = (x: unknown): number => Number(x ?? 0);

export type ResumenMes = {
  mes: string;
  ventas: number;
  notasCredito: number;
  /** Ventas menos notas de crédito. Es el número que se muestra. */
  ventasNetas: number;
  compras: number;
  gastos: number;
  /** Ventas netas menos compras y gastos. Es resultado de caja, no utilidad contable. */
  resultado: number;
  operaciones: number;
};

export async function resumenDelMes(a: Ambito, mes: string): Promise<ResumenMes> {
  const { desde, hasta } = rangoMes(mes);
  const enRango = { fecha: { gte: desde, lte: hasta } };

  const [ventas, notas, compras, gastos] = await Promise.all([
    prisma.venta.aggregate({
      where: enEmpresa(a, { ...enRango, estado: 'EMITIDA' as const, comprobante: { not: 'NOTA_CREDITO' as const } }),
      _sum: { total: true }, _count: true
    }),
    prisma.venta.aggregate({
      where: enEmpresa(a, { ...enRango, comprobante: 'NOTA_CREDITO' as const }),
      _sum: { total: true }
    }),
    prisma.compra.aggregate({
      where: enEmpresa(a, { ...enRango, estado: { not: 'ANULADA' as const } }),
      _sum: { total: true }, _count: true
    }),
    prisma.gasto.aggregate({
      where: enEmpresa(a, { ...enRango, borradoEl: null }),
      _sum: { monto: true }, _count: true
    })
  ]);

  const v = num(ventas._sum.total), nc = num(notas._sum.total);
  const c = num(compras._sum.total), g = num(gastos._sum.monto);
  return {
    mes,
    ventas: v,
    notasCredito: nc,
    ventasNetas: v - nc,
    compras: c,
    gastos: g,
    resultado: v - nc - c - g,
    operaciones: ventas._count + compras._count + gastos._count
  };
}

export async function ventasDelDia(a: Ambito, dia: string): Promise<{ total: number; cuantas: number }> {
  const d = new Date(`${dia}T00:00:00Z`);
  const r = await prisma.venta.aggregate({
    where: enEmpresa(a, { fecha: d, estado: 'EMITIDA' as const, comprobante: { not: 'NOTA_CREDITO' as const } }),
    _sum: { total: true }, _count: true
  });
  return { total: num(r._sum.total), cuantas: r._count };
}

export type Margen = {
  margen: number;
  ventaCubierta: number;
  /** Líneas que entraron en el cálculo, de cuántas hay. Sin esto, el margen engaña. */
  lineasConCosto: number;
  lineasTotales: number;
  /** De esas, cuántas usaron el costo de HOY del producto porque la venta no guardó el suyo. */
  lineasConCostoDeHoy: number;
};

/* El margen solo se puede calcular donde hay un costo con el que calcularlo.
 *
 * Lo ideal es el costo que la venta guardó ese día. Las ventas que vienen del cuaderno
 * viejo no lo tienen, porque allí nunca se anotó: para esas se usa el costo actual del
 * producto, y se CUENTA cuántas fueron. Eso se calcula aquí y no se escribe en la fila:
 * guardar el precio de hoy como si fuera el de aquel día sería inventarse un dato.
 *
 * Se devuelve además cuánta venta queda cubierta, para que la pantalla pueda decir
 * «sobre el 40 % de tus ventas» en lugar de un número que parece de todo el negocio. */
export async function margenDelMes(a: Ambito, mes: string): Promise<Margen> {
  const { desde, hasta } = rangoMes(mes);
  const lineas = await prisma.ventaItem.findMany({
    where: { venta: enEmpresa(a, { fecha: { gte: desde, lte: hasta }, estado: 'EMITIDA' as const, comprobante: { not: 'NOTA_CREDITO' as const } }) },
    select: { cantidad: true, precioUnitario: true, costoUnitario: true, total: true, producto: { select: { costo: true } } }
  });
  let margen = 0, ventaCubierta = 0, conCosto = 0, deHoy = 0;
  for (const l of lineas) {
    const propio = num(l.costoUnitario);
    const costo = propio > 0 ? propio : num(l.producto?.costo);
    if (costo <= 0) continue;
    if (propio <= 0) deHoy++;
    conCosto++;
    ventaCubierta += num(l.total);
    margen += (num(l.precioUnitario) - costo) * num(l.cantidad);
  }
  return { margen, ventaCubierta, lineasConCosto: conCosto, lineasTotales: lineas.length, lineasConCostoDeHoy: deHoy };
}

export type ProductoConStock = {
  id: bigint; sku: string; nombre: string; unidad: string; precio: number; costo: number;
  stock: number; stockMinimo: number; bajo: boolean;
};

/** El catálogo con su stock, sacado del kárdex. Solo productos vivos. */
export async function catalogo(a: Ambito, limite = 200): Promise<ProductoConStock[]> {
  const productos = await prisma.producto.findMany({
    where: enEmpresa(a, { borradoEl: null, activo: true }),
    orderBy: { nombre: 'asc' },
    take: limite,
    select: { id: true, sku: true, nombre: true, precio: true, costo: true, stockMinimo: true, unidad: true }
  });
  if (!productos.length) return [];

  const movs = await prisma.movimientoInventario.groupBy({
    by: ['productoId', 'tipo'],
    where: enEmpresa(a, { productoId: { in: productos.map((p) => p.id) } }),
    _sum: { cantidad: true }
  });
  const saldo = new Map<bigint, number>();
  for (const m of movs) {
    const signo = m.tipo === 'SALIDA' ? -1 : 1;
    saldo.set(m.productoId, (saldo.get(m.productoId) ?? 0) + signo * num(m._sum.cantidad));
  }

  return productos.map((p) => {
    const stock = saldo.get(p.id) ?? 0;
    const minimo = num(p.stockMinimo);
    return {
      id: p.id, sku: p.sku, nombre: p.nombre, unidad: p.unidad,
      precio: num(p.precio), costo: num(p.costo),
      stock, stockMinimo: minimo,
      // Sin mínimo puesto no se avisa: avisar de todo es no avisar de nada
      bajo: minimo > 0 && stock <= minimo
    };
  });
}

export async function deudas(a: Ambito): Promise<{ porCobrar: number; porPagar: number; clientesDeben: number }> {
  const [cobrar, pagar] = await Promise.all([
    prisma.cuentaPorCobrar.aggregate({
      where: enEmpresa(a, { estado: { in: ['PENDIENTE', 'PARCIAL'] satisfies EstadoDeuda[] } }), _sum: { saldo: true }, _count: true
    }),
    prisma.cuentaPorPagar.aggregate({
      where: enEmpresa(a, { estado: { in: ['PENDIENTE', 'PARCIAL'] satisfies EstadoDeuda[] } }), _sum: { saldo: true }
    })
  ]);
  return { porCobrar: num(cobrar._sum.saldo), porPagar: num(pagar._sum.saldo), clientesDeben: cobrar._count };
}

export type VentaEnLista = {
  id: bigint; numero: string; fecha: Date; total: number;
  comprobante: string; metodoPago: string; cliente: string | null; notas: string;
};

export async function ventas(a: Ambito, { pagina = 1, porPagina = 25, busca = '' } = {}): Promise<{ filas: VentaEnLista[]; total: number }> {
  const donde = enEmpresa(a, busca
    ? { OR: [{ numero: { contains: busca, mode: 'insensitive' as const } }, { notas: { contains: busca, mode: 'insensitive' as const } }] }
    : {});
  const [filas, total] = await Promise.all([
    prisma.venta.findMany({
      where: donde,
      orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
      skip: (pagina - 1) * porPagina,
      take: porPagina,
      select: { id: true, numero: true, fecha: true, total: true, comprobante: true, metodoPago: true, notas: true, cliente: { select: { nombre: true } } }
    }),
    prisma.venta.count({ where: donde })
  ]);
  return {
    filas: filas.map((v) => ({
      id: v.id, numero: v.numero, fecha: v.fecha, total: num(v.total),
      comprobante: v.comprobante, metodoPago: v.metodoPago,
      cliente: v.cliente?.nombre ?? null, notas: v.notas
    })),
    total
  };
}

export type CompraEnLista = {
  id: bigint; numero: string; fecha: Date; total: number;
  comprobante: string; metodoPago: string; estado: string; proveedor: string | null; notas: string;
};

export async function compras(a: Ambito, { pagina = 1, porPagina = 25, busca = '' } = {}): Promise<{ filas: CompraEnLista[]; total: number }> {
  const donde = enEmpresa(a, busca
    ? { OR: [{ numero: { contains: busca, mode: 'insensitive' as const } }, { notas: { contains: busca, mode: 'insensitive' as const } }, { proveedor: { nombre: { contains: busca, mode: 'insensitive' as const } } }] }
    : {});
  const [filas, total] = await Promise.all([
    prisma.compra.findMany({
      where: donde,
      orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
      skip: (pagina - 1) * porPagina,
      take: porPagina,
      select: { id: true, numero: true, fecha: true, total: true, comprobante: true, metodoPago: true, estado: true, notas: true, proveedor: { select: { nombre: true } } }
    }),
    prisma.compra.count({ where: donde })
  ]);
  return {
    filas: filas.map((c) => ({
      id: c.id, numero: c.numero, fecha: c.fecha, total: num(c.total),
      comprobante: c.comprobante, metodoPago: c.metodoPago, estado: c.estado,
      proveedor: c.proveedor?.nombre ?? null, notas: c.notas
    })),
    total
  };
}

export type Deuda = { id: bigint; quien: string; monto: number; saldo: number; estado: string; desde: Date | null; vence: Date | null };
export type GastoEnLista = { id: bigint; categoria: string; descripcion: string; monto: number; fecha: Date; fijo: boolean };
export type MovimientoCaja = { id: bigint; tipo: string; monto: number; fecha: Date; referenciaTipo: string };

/* Todo lo de la pantalla de finanzas, en una sola ida a la base. */
export async function finanzas(a: Ambito, mes: string): Promise<{
  porCobrar: Deuda[]; porPagar: Deuda[]; gastos: GastoEnLista[]; caja: MovimientoCaja[]; gastoPorCategoria: { categoria: string; monto: number }[];
}> {
  const { desde, hasta } = rangoMes(mes);
  const abiertas = { estado: { in: ['PENDIENTE', 'PARCIAL'] satisfies EstadoDeuda[] } };

  const [cobrar, pagar, gastos, caja, porCategoria] = await Promise.all([
    prisma.cuentaPorCobrar.findMany({
      where: enEmpresa(a, abiertas), orderBy: { id: 'desc' }, take: 50,
      select: { id: true, monto: true, saldo: true, estado: true, vence: true, venta: { select: { fecha: true, notas: true, cliente: { select: { nombre: true } } } } }
    }),
    prisma.cuentaPorPagar.findMany({
      where: enEmpresa(a, abiertas), orderBy: { id: 'desc' }, take: 50,
      select: { id: true, monto: true, saldo: true, estado: true, vence: true, compra: { select: { fecha: true, numero: true, proveedor: { select: { nombre: true } } } } }
    }),
    prisma.gasto.findMany({
      where: enEmpresa(a, { borradoEl: null, fecha: { gte: desde, lte: hasta } }), orderBy: { fecha: 'desc' }, take: 100,
      select: { id: true, categoria: true, descripcion: true, monto: true, fecha: true, fijo: true }
    }),
    prisma.pago.findMany({
      where: enEmpresa(a, { fecha: { gte: desde, lte: hasta } }), orderBy: { fecha: 'desc' }, take: 50,
      select: { id: true, tipo: true, monto: true, fecha: true, referenciaTipo: true }
    }),
    prisma.gasto.groupBy({
      by: ['categoria'], where: enEmpresa(a, { borradoEl: null, fecha: { gte: desde, lte: hasta } }), _sum: { monto: true }
    })
  ]);

  return {
    porCobrar: cobrar.map((d) => ({
      id: d.id,
      // Si nadie anotó el cliente, se dice de qué venta viene, no se inventa un nombre
      quien: d.venta?.cliente?.nombre ?? (d.venta?.notas ? `Venta: ${d.venta.notas}` : 'Sin anotar a quién'),
      monto: num(d.monto), saldo: num(d.saldo), estado: d.estado, desde: d.venta?.fecha ?? null, vence: d.vence
    })),
    porPagar: pagar.map((d) => ({
      id: d.id,
      quien: d.compra?.proveedor?.nombre ?? (d.compra?.numero ? `Compra ${d.compra.numero}` : 'Sin anotar a quién'),
      monto: num(d.monto), saldo: num(d.saldo), estado: d.estado, desde: d.compra?.fecha ?? null, vence: d.vence
    })),
    gastos: gastos.map((g) => ({ id: g.id, categoria: g.categoria, descripcion: g.descripcion, monto: num(g.monto), fecha: g.fecha, fijo: g.fijo })),
    caja: caja.map((p) => ({ id: p.id, tipo: p.tipo, monto: num(p.monto), fecha: p.fecha, referenciaTipo: p.referenciaTipo })),
    gastoPorCategoria: porCategoria
      .map((g) => ({ categoria: g.categoria, monto: num(g._sum.monto) }))
      .sort((x, y) => y.monto - x.monto)
  };
}

export type ClienteEnLista = {
  id: bigint; nombre: string; documento: string; telefono: string;
  compras: number; gastado: number; debe: number; ultima: Date | null;
};

/* Los clientes con lo que llevan comprado y lo que deben. Se arma de sus ventas:
 * no hay un «total gastado» guardado que pueda quedarse desfasado. */
export async function clientes(a: Ambito, { busca = '' } = {}): Promise<ClienteEnLista[]> {
  const filas = await prisma.cliente.findMany({
    where: enEmpresa(a, {
      borradoEl: null,
      ...(busca ? { OR: [{ nombre: { contains: busca, mode: 'insensitive' as const } }, { documento: { contains: busca } }] } : {})
    }),
    orderBy: { nombre: 'asc' },
    take: 200,
    select: {
      id: true, nombre: true, documento: true, telefono: true,
      ventas: { select: { total: true, fecha: true, comprobante: true, estado: true } }
    }
  });
  if (!filas.length) return [];

  const deudas = await prisma.cuentaPorCobrar.groupBy({
    by: ['clienteId'],
    where: enEmpresa(a, { clienteId: { in: filas.map((c) => c.id) }, estado: { in: ['PENDIENTE', 'PARCIAL'] satisfies EstadoDeuda[] } }),
    _sum: { saldo: true }
  });
  const debe = new Map(deudas.map((d) => [d.clienteId, num(d._sum.saldo)]));

  return filas.map((c) => {
    const vivas = c.ventas.filter((v) => v.estado === 'EMITIDA' && v.comprobante !== 'NOTA_CREDITO');
    const notas = c.ventas.filter((v) => v.comprobante === 'NOTA_CREDITO');
    return {
      id: c.id, nombre: c.nombre, documento: c.documento, telefono: c.telefono,
      compras: vivas.length,
      gastado: vivas.reduce((s, v) => s + num(v.total), 0) - notas.reduce((s, v) => s + num(v.total), 0),
      debe: c.id === null ? 0 : (debe.get(c.id) ?? 0),
      ultima: vivas.reduce<Date | null>((x, v) => (x === null || v.fecha > x ? v.fecha : x), null)
    };
  });
}

/* Lo fiado que no sabe a quién se le fió. Existe porque el traspaso del jsonb no
 * pudo saberlo (ahí nunca se anotó) y porque un fiado se puede registrar sin nombre.
 * Se enseña para que las dos pantallas cuadren: sin esto, Finanzas dice un total y
 * Clientes otro menor, los dos ciertos, y nadie entiende la diferencia. */
export async function deudaSinDueno(a: Ambito): Promise<{ cuantas: number; total: number }> {
  const r = await prisma.cuentaPorCobrar.aggregate({
    where: enEmpresa(a, { clienteId: null, estado: { in: ['PENDIENTE', 'PARCIAL'] satisfies EstadoDeuda[] } }),
    _sum: { saldo: true }, _count: true
  });
  return { cuantas: r._count, total: num(r._sum.saldo) };
}

export type FichaCliente = {
  cliente: { id: bigint; nombre: string; documento: string; telefono: string; correo: string; direccion: string };
  ventas: VentaEnLista[];
  deudas: { id: bigint; monto: number; saldo: number; estado: string; desde: Date | null }[];
  gastado: number;
  debe: number;
};

/** Todo lo de un cliente. Devuelve null si no es de esta empresa: un id ajeno no abre nada. */
export async function fichaCliente(a: Ambito, id: bigint): Promise<FichaCliente | null> {
  const c = await prisma.cliente.findFirst({
    where: enEmpresa(a, { id, borradoEl: null }),
    select: { id: true, nombre: true, documento: true, telefono: true, correo: true, direccion: true }
  });
  if (!c) return null;

  const [ventas, deudas] = await Promise.all([
    prisma.venta.findMany({
      where: enEmpresa(a, { clienteId: id }), orderBy: [{ fecha: 'desc' }, { id: 'desc' }], take: 100,
      select: { id: true, numero: true, fecha: true, total: true, comprobante: true, metodoPago: true, notas: true }
    }),
    prisma.cuentaPorCobrar.findMany({
      where: enEmpresa(a, { clienteId: id }), orderBy: { id: 'desc' },
      select: { id: true, monto: true, saldo: true, estado: true, venta: { select: { fecha: true } } }
    })
  ]);

  const vivas = ventas.filter((v) => v.comprobante !== 'NOTA_CREDITO');
  const notas = ventas.filter((v) => v.comprobante === 'NOTA_CREDITO');
  return {
    cliente: c,
    ventas: ventas.map((v) => ({
      id: v.id, numero: v.numero, fecha: v.fecha, total: num(v.total),
      comprobante: v.comprobante, metodoPago: v.metodoPago, cliente: c.nombre, notas: v.notas
    })),
    deudas: deudas.map((d) => ({ id: d.id, monto: num(d.monto), saldo: num(d.saldo), estado: d.estado, desde: d.venta?.fecha ?? null })),
    gastado: vivas.reduce((s, v) => s + num(v.total), 0) - notas.reduce((s, v) => s + num(v.total), 0),
    debe: deudas.filter((d) => d.estado !== 'PAGADA' && d.estado !== 'INCOBRABLE').reduce((s, d) => s + num(d.saldo), 0)
  };
}

export type MovimientoEnLista = {
  id: bigint; cuando: Date; tipo: string; cantidad: number; saldo: number;
  motivo: string; producto: string; unidad: string; porAjuste: boolean; quien: string;
};

/* El kárdex, de lo más reciente a lo más viejo. Es un libro al que sólo se añade:
 * aquí sólo se lee. Si se filtra por producto, se acota también por empresa, para que
 * el id de un producto ajeno no devuelva nada. */
export async function kardex(
  a: Ambito, { pagina = 1, porPagina = 30, productoId = null as bigint | null } = {}
): Promise<{ filas: MovimientoEnLista[]; total: number }> {
  const donde = enEmpresa(a, productoId === null ? {} : { productoId });
  const [total, filas] = await Promise.all([
    prisma.movimientoInventario.count({ where: donde }),
    prisma.movimientoInventario.findMany({
      where: donde, orderBy: [{ cuando: 'desc' }, { id: 'desc' }],
      skip: (pagina - 1) * porPagina, take: porPagina,
      select: {
        id: true, cuando: true, tipo: true, cantidad: true, saldo: true, motivo: true, referenciaTipo: true,
        producto: { select: { nombre: true, unidad: true } },
        usuario: { select: { nombre: true } }
      }
    })
  ]);
  return {
    total,
    filas: filas.map((m) => ({
      id: m.id, cuando: m.cuando, tipo: m.tipo,
      cantidad: num(m.cantidad), saldo: num(m.saldo), motivo: m.motivo,
      producto: m.producto.nombre, unidad: m.producto.unidad,
      porAjuste: m.referenciaTipo === 'ajuste',
      quien: m.usuario?.nombre ?? ''
    }))
  };
}

/** ¿Hay algo registrado? Decide si la pantalla enseña datos o enseña a empezar. */
export async function hayMovimiento(a: Ambito): Promise<boolean> {
  const n = await prisma.venta.count({ where: enEmpresa(a), take: 1 });
  return n > 0;
}
