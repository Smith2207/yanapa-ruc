/* Los datos que alimentan la inteligencia del negocio.
 *
 * Aquí solo se traen filas y se suman. Todo el criterio —qué es dato, qué es estimación,
 * cuándo no hay bastante para decir nada— vive en `lib/inteligencia.ts`, que no toca la
 * base y por eso se puede probar entero con datos de mentira.
 *
 * Como el resto, toda consulta pasa por `enEmpresa(ambito)`: lo que ve un negocio sale
 * de sus propias filas y de ninguna otra.
 */
import 'server-only';
import type { EstadoDeuda } from './generado/prisma/enums.ts';
import { enEmpresa, type Ambito } from './permisos.ts';
import { prisma } from './prisma.ts';
import { rangoMes } from './formato.ts';
import {
  consejos, duracionDelStock, panorama, porProducto, proyectarMes, SUFICIENTE,
  type Duracion, type Hallazgo, type LineaVendida, type ProductoRentable, type RitmoProducto
} from './inteligencia.ts';

const num = (x: unknown): number => Number(x ?? 0);
const EMITIDA = { estado: 'EMITIDA' as const, comprobante: { not: 'NOTA_CREDITO' as const } };

export type Inteligencia = {
  panorama: Hallazgo[];
  consejos: Hallazgo[];
  rentables: ProductoRentable[];
  duraciones: Duracion[];
  /** Si no hay con qué decir nada todavía, por qué. */
  sinDatos: string | null;
};

/* Todo lo que la pantalla necesita, de una vez.
 *
 * `hoy` entra como parámetro en vez de leerse aquí: una pantalla que calcula «van 12 días
 * del mes» no se puede probar si el día lo saca del reloj. */
export async function inteligencia(a: Ambito, hoy: Date): Promise<Inteligencia> {
  const mes = hoy.toISOString().slice(0, 7);
  const { desde, hasta } = rangoMes(mes);
  const ventanaDesde = new Date(hoy);
  ventanaDesde.setDate(ventanaDesde.getDate() - SUFICIENTE.ventana);

  const [lineasMes, lineasVentana, productos, porCobrar, ventaDelMes] = await Promise.all([
    // Lo vendido este mes, con costo, para la ganancia por producto
    prisma.ventaItem.findMany({
      where: { productoId: { not: null }, venta: enEmpresa(a, { ...EMITIDA, fecha: { gte: desde, lte: hasta } }) },
      select: {
        productoId: true, cantidad: true, precioUnitario: true, costoUnitario: true, total: true,
        producto: { select: { nombre: true, costo: true } }
      }
    }),
    // Lo vendido en la ventana, para el ritmo. Se trae la fecha porque lo que decide si
    // hay ritmo no es cuánto se vendió, sino en cuántos días distintos.
    prisma.ventaItem.findMany({
      where: { productoId: { not: null }, venta: enEmpresa(a, { ...EMITIDA, fecha: { gte: ventanaDesde, lte: hasta } }) },
      select: { productoId: true, cantidad: true, venta: { select: { fecha: true } } }
    }),
    prisma.producto.findMany({
      where: enEmpresa(a, { borradoEl: null, activo: true }),
      select: { id: true, nombre: true, unidad: true, costo: true }
    }),
    prisma.cuentaPorCobrar.findMany({
      where: enEmpresa(a, { estado: { in: ['PENDIENTE', 'PARCIAL'] satisfies EstadoDeuda[] } }),
      select: { saldo: true, creada: true, cliente: { select: { nombre: true } } }
    }),
    prisma.venta.aggregate({ where: enEmpresa(a, { ...EMITIDA, fecha: { gte: desde, lte: hasta } }), _sum: { total: true } })
  ]);

  // El stock de cada producto, del kárdex, igual que en el catálogo
  const saldo = new Map<string, number>();
  if (productos.length) {
    const movs = await prisma.movimientoInventario.groupBy({
      by: ['productoId', 'tipo'],
      where: enEmpresa(a, { productoId: { in: productos.map((p) => p.id) } }),
      _sum: { cantidad: true }
    });
    for (const m of movs) {
      const k = String(m.productoId);
      saldo.set(k, (saldo.get(k) ?? 0) + (m.tipo === 'SALIDA' ? -1 : 1) * num(m._sum.cantidad));
    }
  }

  const vendidas: LineaVendida[] = lineasMes.map((l) => ({
    productoId: String(l.productoId),
    nombre: l.producto?.nombre ?? 'Sin nombre',
    cantidad: num(l.cantidad),
    precioUnitario: num(l.precioUnitario),
    costoUnitario: num(l.costoUnitario),
    costoDeHoy: num(l.producto?.costo),
    total: num(l.total)
  }));

  // Unidades y días distintos con venta, por producto
  const ritmo = new Map<string, { unidades: number; dias: Set<string> }>();
  for (const l of lineasVentana) {
    const k = String(l.productoId);
    let r = ritmo.get(k);
    if (!r) { r = { unidades: 0, dias: new Set() }; ritmo.set(k, r); }
    r.unidades += num(l.cantidad);
    if (l.venta?.fecha) r.dias.add(l.venta.fecha.toISOString().slice(0, 10));
  }

  const conStock: RitmoProducto[] = productos.map((p) => {
    const k = String(p.id);
    const r = ritmo.get(k);
    return {
      productoId: k, nombre: p.nombre, unidad: p.unidad,
      stock: saldo.get(k) ?? 0,
      vendidas: r?.unidades ?? 0,
      diasConVenta: r?.dias.size ?? 0
    };
  });

  const duraciones = conStock.map((r) => duracionDelStock(r));
  const rentables = porProducto(vendidas);
  const plataParada = productos.reduce((s, p) => s + (saldo.get(String(p.id)) ?? 0) * num(p.costo), 0);

  const deudas = porCobrar.map((d) => ({
    quien: d.cliente?.nombre ?? 'Sin nombre',
    saldo: num(d.saldo),
    dias: Math.max(0, Math.floor((hoy.getTime() - d.creada.getTime()) / 86_400_000))
  }));

  const diasDelMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();
  const proyeccion = proyectarMes(num(ventaDelMes._sum.total), hoy.getDate(), diasDelMes);

  const datos = { duraciones, rentables, deudas, plataParada, proyeccion };

  /* Un negocio recién abierto no tiene nada que analizar, y decírselo es más honesto que
   * enseñarle ceros con cara de informe. */
  const sinDatos = lineasVentana.length === 0 && lineasMes.length === 0 && productos.length === 0
    ? 'Todavía no has anotado productos ni ventas. En cuanto empieces a registrar, aquí aparecen tus números.'
    : lineasMes.length === 0 && lineasVentana.length === 0
      ? 'No hay ventas en los últimos ' + SUFICIENTE.ventana + ' días. Sin ventas no hay nada que calcular.'
      : null;

  return { panorama: panorama(datos), consejos: consejos(datos), rentables, duraciones, sinDatos };
}
