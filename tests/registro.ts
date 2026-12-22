/* Registrar una venta de verdad: la venta, sus líneas, el kárdex y la deuda.
 *
 * Uso: node tests/registro.ts
 */
import { Rol } from '../lib/generado/prisma/enums.ts';
import type { Ambito } from '../lib/permisos.ts';
import { VentaInvalida, registrarVenta } from '../lib/ventasServidor.ts';
import { cerrarCon, cierto, igual, levantarBase, prueba } from './baseDePrueba.ts';

const { prisma, cerrar } = await levantarBase(54333);

const bodega = await prisma.empresa.create({ data: { slug: 'bodega', nombre: 'Bodega', tipoDocumento: 'SIN_DOCUMENTO', documento: '' }, select: { id: true } });
const otra = await prisma.empresa.create({ data: { slug: 'otra', nombre: 'Otra', tipoDocumento: 'SIN_DOCUMENTO', documento: '' }, select: { id: true } });
const A: Ambito = { empresa: { id: bodega.id }, rol: Rol.PROPIETARIO, plan: { id: 'impulso', modulos: ['ventas', 'productos'] } };

const arroz = await prisma.producto.create({ data: { empresaId: bodega.id, sku: 'A1', nombre: 'Arroz', costo: '18.50', precio: '22.90', stockMinimo: '5.000' }, select: { id: true } });
const ajeno = await prisma.producto.create({ data: { empresaId: otra.id, sku: 'X1', nombre: 'Martillo ajeno', costo: '12.00', precio: '30.00' }, select: { id: true } });
const almacen = await prisma.almacen.create({ data: { empresaId: bodega.id, nombre: 'Principal', principal: true }, select: { id: true } });
await prisma.movimientoInventario.create({ data: { empresaId: bodega.id, productoId: arroz.id, almacenId: almacen.id, tipo: 'ENTRADA', cantidad: '10.000', saldo: '10.000' } });

const hacer = (datos: Parameters<typeof registrarVenta>[2]) => prisma.$transaction((tx) => registrarVenta(tx, A, datos));
const base = { fecha: '2026-06-10', comprobante: 'BOLETA' as const, metodoPago: 'EFECTIVO' as const };

console.log('\nRegistrar una venta\n');

await prueba('La venta se guarda con su total, su línea y el costo del producto de hoy', async () => {
  const r = await hacer({ ...base, lineas: [{ productoId: arroz.id, cantidad: 2, precioUnitario: 22.9 }] });
  igual([r.numero, r.total, r.avisos.length], ['1', 45.8, 0]);
  const v = await prisma.venta.findUniqueOrThrow({ where: { id: r.id }, include: { items: true } });
  igual([v.serie, v.total.toFixed(2), v.comprobante], ['A', '45.80', 'BOLETA']);
  // El costo queda fijado en la línea: el margen de esta venta no cambiará si mañana sube el costo
  igual([v.items[0]!.costoUnitario.toFixed(2), v.items[0]!.descripcion], ['18.50', 'Arroz'], 'la línea toma nombre y costo del producto');
});

await prueba('El kárdex baja, con su saldo y de qué venta viene', async () => {
  const m = await prisma.movimientoInventario.findFirstOrThrow({ where: { empresaId: bodega.id, tipo: 'SALIDA' }, orderBy: { id: 'desc' } });
  igual([m.cantidad.toFixed(3), m.saldo.toFixed(3), m.referenciaTipo], ['2.000', '8.000', 'venta'], '10 menos 2 son 8');
  cierto(/A-1/.test(m.motivo), 'el motivo dice de qué venta salió: ' + m.motivo);
});

await prueba('El número es correlativo dentro de la empresa', async () => {
  const r = await hacer({ ...base, lineas: [{ descripcion: 'Arreglo de una silla', cantidad: 1, precioUnitario: 15 }] });
  igual(r.numero, '2', 'la segunda venta es la 2');
  const v = await prisma.venta.findUniqueOrThrow({ where: { id: r.id }, include: { items: true } });
  igual([v.items[0]!.productoId, v.items[0]!.descripcion], [null, 'Arreglo de una silla'], 'una línea puede no tener producto');
});

await prueba('Lo fiado crea la deuda, y el cliente se anota una sola vez', async () => {
  const uno = await hacer({ ...base, metodoPago: 'FIADO', cliente: 'Doña Luisa', lineas: [{ productoId: arroz.id, cantidad: 1, precioUnitario: 22.9 }] });
  const dos = await hacer({ ...base, metodoPago: 'FIADO', cliente: '  Doña Luisa ', lineas: [{ descripcion: 'Gaseosa', cantidad: 1, precioUnitario: 5 }] });

  const clientes = await prisma.cliente.findMany({ where: { empresaId: bodega.id } });
  igual(clientes.map((c) => c.nombre), ['Doña Luisa'], 'el mismo nombre no se duplica');

  const deudas = await prisma.cuentaPorCobrar.findMany({ where: { empresaId: bodega.id }, orderBy: { id: 'asc' } });
  igual(deudas.map((d) => d.saldo.toFixed(2)), ['22.90', '5.00'], 'una deuda por cada venta fiada');
  igual([deudas[0]!.ventaId, deudas[1]!.ventaId], [uno.id, dos.id], 'cada deuda apunta a su venta');

  /* Pasó de verdad: la venta guardaba el cliente y la deuda no, así que toda deuda al
   * fiado nacía sin dueño. Salía en el total de «te deben» pero no se le podía poner
   * cara ni cobrar a nadie, que es justo para lo que sirve apuntar un fiado. */
  igual(
    deudas.map((d) => d.clienteId),
    [clientes[0]!.id, clientes[0]!.id],
    'y cada deuda sabe de quién es, no solo de qué venta'
  );
});

await prueba('Un fiado sin nombre deja la deuda sin dueño, y no se inventa uno', async () => {
  const r = await hacer({ ...base, metodoPago: 'FIADO', lineas: [{ descripcion: 'Pan', cantidad: 2, precioUnitario: 0.5 }] });
  const d = await prisma.cuentaPorCobrar.findFirstOrThrow({ where: { empresaId: bodega.id, ventaId: r.id } });
  igual(d.clienteId, null, 'nulo es la verdad: no se sabe a quién se le fió');
  igual(d.saldo.toFixed(2), '1.00', 'pero la deuda se anota igual');
});

await prueba('Pagando al contado no queda deuda', async () => {
  const antes = await prisma.cuentaPorCobrar.count({ where: { empresaId: bodega.id } });
  await hacer({ ...base, metodoPago: 'YAPE', lineas: [{ productoId: arroz.id, cantidad: 1, precioUnitario: 22.9 }] });
  igual(await prisma.cuentaPorCobrar.count({ where: { empresaId: bodega.id } }), antes, 'nada nuevo por cobrar');
});

await prueba('Un producto de otra empresa no se puede vender, y no queda nada a medias', async () => {
  const ventasAntes = await prisma.venta.count({ where: { empresaId: bodega.id } });
  let motivo = '';
  try {
    await hacer({ ...base, lineas: [{ productoId: ajeno.id, cantidad: 1, precioUnitario: 30 }] });
  } catch (e) {
    cierto(e instanceof VentaInvalida, 'es un rechazo con motivo, no un error suelto');
    motivo = (e as VentaInvalida).motivo;
  }
  igual(motivo, 'producto', 'se rechaza por producto, no por otra cosa');
  igual(await prisma.venta.count({ where: { empresaId: bodega.id } }), ventasAntes, 'la transacción no dejó media venta');
});

await prueba('Vender más de lo que hay se registra igual, pero avisa', async () => {
  /* La venta ya ocurrió en el mostrador. Si el sistema la rechaza, el sistema miente.
   * Lo que se hace es avisar, porque un stock negativo es un conteo mal hecho. */
  const r = await hacer({ ...base, lineas: [{ productoId: arroz.id, cantidad: 100, precioUnitario: 22.9 }] });
  igual(r.avisos.map((a) => [a.producto, a.queda]), [['Arroz', -94]], '10 menos 2, 1, 1 y 100');
  const v = await prisma.venta.findUnique({ where: { id: r.id } });
  cierto(v !== null, 'y la venta quedó registrada igual');
});

await prueba('Una venta sin líneas, con cantidad cero o con precio negativo se rechaza', async () => {
  const motivos: string[] = [];
  for (const datos of [
    { ...base, lineas: [] },
    { ...base, lineas: [{ descripcion: 'Algo', cantidad: 0, precioUnitario: 5 }] },
    { ...base, lineas: [{ descripcion: 'Algo', cantidad: 1, precioUnitario: -5 }] }
  ]) {
    try { await hacer(datos); motivos.push('NO RECHAZÓ'); }
    catch (e) { motivos.push(e instanceof VentaInvalida ? e.motivo : 'otro error'); }
  }
  igual(motivos, ['vacia', 'cantidad', 'precio']);
});

await prueba('Si el negocio no tiene almacén, se le crea el suyo al vender', async () => {
  const sin = await prisma.empresa.create({ data: { slug: 'sin-almacen', nombre: 'Sin almacén', tipoDocumento: 'SIN_DOCUMENTO', documento: '' }, select: { id: true } });
  const p = await prisma.producto.create({ data: { empresaId: sin.id, sku: 'S1', nombre: 'Pan', costo: '0.20', precio: '0.50' }, select: { id: true } });
  const B: Ambito = { empresa: { id: sin.id }, rol: Rol.PROPIETARIO, plan: { id: 'impulso', modulos: ['ventas'] } };
  await prisma.$transaction((tx) => registrarVenta(tx, B, { ...base, lineas: [{ productoId: p.id, cantidad: 10, precioUnitario: 0.5 }] }));
  const a = await prisma.almacen.findMany({ where: { empresaId: sin.id } });
  igual([a.length, a[0]!.nombre, a[0]!.principal], [1, 'Principal', true]);
});

await prueba('Los correlativos de cada empresa son suyos y no se pisan', async () => {
  const C: Ambito = { empresa: { id: otra.id }, rol: Rol.PROPIETARIO, plan: { id: 'impulso', modulos: ['ventas'] } };
  const r = await prisma.$transaction((tx) => registrarVenta(tx, C, { ...base, lineas: [{ productoId: ajeno.id, cantidad: 1, precioUnitario: 30 }] }));
  igual(r.numero, '1', 'la otra empresa empieza por su propio 1');
  const mias = await prisma.venta.count({ where: { empresaId: bodega.id } });
  cierto(mias > 1, 'y la bodega conserva las suyas');
});

await prueba('Los céntimos cuadran: la suma de las líneas es el total guardado', async () => {
  // 3 × 3.33 = 9.99, no 9.990000000000002
  const r = await hacer({ ...base, lineas: [{ descripcion: 'A', cantidad: 3, precioUnitario: 3.33 }, { descripcion: 'B', cantidad: 0.5, precioUnitario: 7.01 }] });
  const v = await prisma.venta.findUniqueOrThrow({ where: { id: r.id }, include: { items: true } });
  const suma = v.items.reduce((s, i) => s + Number(i.total), 0);
  igual([v.total.toFixed(2), suma.toFixed(2)], ['13.50', '13.50'], '9.99 + 3.51');
});

await cerrar();
cerrarCon('registro');
