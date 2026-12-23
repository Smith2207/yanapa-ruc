/* Los números del panel: que cuadren, que digan lo que no pueden calcular, y que
 * los de una empresa no se mezclen jamás con los de otra.
 *
 * Se corre con la misma condición con la que Next carga un Server Component, porque
 * `lib/consultas.ts` está marcado como de servidor a propósito:
 *     node --conditions=react-server tests/panel.ts
 */
import { Rol } from '../lib/generado/prisma/enums.ts';
import { MENU, cerradoPorPlan, menuDe } from '../lib/navegacion.ts';
import type { Ambito } from '../lib/permisos.ts';
import { RAIZ, cerrarCon, cierto, igual, levantarBase, prueba } from './baseDePrueba.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const PUERTO = 54332;
const { prisma, cerrar } = await levantarBase(PUERTO);
// `lib/prisma.ts` lee esto al cargarse: hay que ponerlo ANTES de importar las consultas
process.env['DATABASE_URL'] = `postgresql://postgres@127.0.0.1:${PUERTO}/postgres`;
const C = await import('../lib/consultas.ts');

const MES = '2026-06';
const ambitoDe = (id: bigint, rol: Rol, modulos: string[], plan = 'impulso'): Ambito => ({ empresa: { id }, rol, plan: { id: plan, modulos } });

/* ---------- dos negocios, con números bien distintos ---------- */
const bodega = await prisma.empresa.create({ data: { slug: 'bodega', nombre: 'Bodega', tipoDocumento: 'SIN_DOCUMENTO', documento: '' }, select: { id: true } });
const ferre = await prisma.empresa.create({ data: { slug: 'ferre', nombre: 'Ferretería', tipoDocumento: 'SIN_DOCUMENTO', documento: '' }, select: { id: true } });
const A = ambitoDe(bodega.id, Rol.PROPIETARIO, ['orientacion', 'ventas', 'productos', 'compras', 'finanzas']);
const B = ambitoDe(ferre.id, Rol.PROPIETARIO, ['orientacion', 'ventas', 'productos']);

const dia = (d: string) => new Date(`${d}T00:00:00Z`);

const arroz = await prisma.producto.create({
  data: { empresaId: bodega.id, sku: 'A1', nombre: 'Arroz', costo: '10.00', precio: '25.00', stockMinimo: '5.000' }, select: { id: true }
});
const aceite = await prisma.producto.create({
  data: { empresaId: bodega.id, sku: 'A2', nombre: 'Aceite', costo: '0.00', precio: '9.00', stockMinimo: '2.000' }, select: { id: true }
});
const almacen = await prisma.almacen.create({ data: { empresaId: bodega.id, nombre: 'Principal', principal: true }, select: { id: true } });
// Arroz: entran 20, salen 17 → quedan 3, por debajo del mínimo de 5
await prisma.movimientoInventario.createMany({
  data: [
    { empresaId: bodega.id, productoId: arroz.id, almacenId: almacen.id, tipo: 'ENTRADA', cantidad: '20.000', saldo: '20.000' },
    { empresaId: bodega.id, productoId: arroz.id, almacenId: almacen.id, tipo: 'SALIDA', cantidad: '17.000', saldo: '3.000' },
    { empresaId: bodega.id, productoId: aceite.id, almacenId: almacen.id, tipo: 'ENTRADA', cantidad: '40.000', saldo: '40.000' }
  ]
});

await prisma.venta.create({
  data: {
    empresaId: bodega.id, numero: '1', serie: '', fecha: dia('2026-06-01'), subtotal: '100.00', igv: '0.00', total: '100.00',
    comprobante: 'BOLETA', metodoPago: 'EFECTIVO'
  }
});
// Esta sí trae costo: es la única sobre la que se puede estimar margen
await prisma.venta.create({
  data: {
    empresaId: bodega.id, numero: '2', serie: '', fecha: dia('2026-06-02'), subtotal: '50.00', igv: '0.00', total: '50.00',
    comprobante: 'FACTURA', metodoPago: 'TRANSFERENCIA',
    items: { create: [{ productoId: arroz.id, descripcion: 'Arroz x2', cantidad: '2.000', precioUnitario: '25.00', costoUnitario: '10.00', total: '50.00' }] }
  }
});
await prisma.venta.create({
  data: {
    empresaId: bodega.id, numero: '3', serie: '', fecha: dia('2026-06-03'), subtotal: '20.00', igv: '0.00', total: '20.00',
    comprobante: 'NOTA_CREDITO', metodoPago: 'EFECTIVO'
  }
});
const fiada = await prisma.venta.create({
  data: {
    empresaId: bodega.id, numero: '4', serie: '', fecha: dia('2026-06-04'), subtotal: '25.00', igv: '0.00', total: '25.00',
    comprobante: 'NINGUNO', metodoPago: 'FIADO'
  }, select: { id: true }
});
await prisma.cuentaPorCobrar.create({ data: { empresaId: bodega.id, ventaId: fiada.id, monto: '25.00', saldo: '25.00', estado: 'PENDIENTE' } });
await prisma.compra.create({ data: { empresaId: bodega.id, numero: 'C1', fecha: dia('2026-06-05'), subtotal: '40.00', igv: '0.00', total: '40.00', comprobante: 'FACTURA' } });
await prisma.gasto.create({ data: { empresaId: bodega.id, categoria: 'luz', descripcion: 'Recibo', monto: '30.00', fecha: dia('2026-06-06') } });
// Una anulada no cuenta: está registrada, pero no pasó
await prisma.compra.create({ data: { empresaId: bodega.id, numero: 'C2', fecha: dia('2026-06-07'), subtotal: '999.00', igv: '0.00', total: '999.00', comprobante: 'FACTURA', estado: 'ANULADA' } });

// La ferretería: números que no deben aparecer nunca del lado de la bodega
await prisma.venta.create({ data: { empresaId: ferre.id, numero: '1', serie: '', fecha: dia('2026-06-01'), subtotal: '7777.00', igv: '0.00', total: '7777.00', comprobante: 'BOLETA', metodoPago: 'EFECTIVO' } });
await prisma.producto.create({ data: { empresaId: ferre.id, sku: 'F1', nombre: 'Martillo', costo: '12.00', precio: '30.00', stockMinimo: '1.000' } });

console.log('\nLos números del panel\n');

await prueba('Las ventas del mes salen netas: la nota de crédito ya está descontada', async () => {
  const r = await C.resumenDelMes(A, MES);
  // 100 + 50 + 25 = 175 de ventas, menos 20 de nota de crédito
  igual([r.ventas, r.notasCredito, r.ventasNetas], [175, 20, 155], 'ventas, notas, netas');
});

await prueba('Una compra anulada no suma, aunque esté registrada', async () => {
  const r = await C.resumenDelMes(A, MES);
  igual([r.compras, r.gastos], [40, 30], 'los 999 de la compra anulada no entran');
  igual(r.resultado, 155 - 40 - 30, 'lo que quedó: ventas netas menos compras y gastos');
});

await prueba('El día se cuenta aparte del mes', async () => {
  igual(await C.ventasDelDia(A, '2026-06-01'), { total: 100, cuantas: 1 });
  igual(await C.ventasDelDia(A, '2026-06-03'), { total: 0, cuantas: 0 }, 'ese día solo hubo una nota de crédito');
});

await prueba('El margen solo se calcula donde hay costo, y dice cuánta venta cubre', async () => {
  const m = await C.margenDelMes(A, MES);
  // (25 - 10) × 2 = 30, sobre 50 de venta de las 175 brutas
  igual([m.margen, m.ventaCubierta, m.lineasConCosto, m.lineasTotales], [30, 50, 1, 1]);
  igual(m.lineasConCostoDeHoy, 0, 'esa línea guardó su propio costo');
  cierto(m.ventaCubierta < 155, 'no se presenta como si cubriera todo el mes');
});

await prueba('Sin costos anotados no se inventa un margen: se devuelve vacío', async () => {
  const m = await C.margenDelMes(B, MES);
  igual([m.margen, m.lineasConCosto], [0, 0], 'la ferretería no tiene líneas con costo');
});

await prueba('El stock se suma del kárdex: la salida resta', async () => {
  const cat = await C.catalogo(A);
  igual(cat.map((p) => [p.nombre, p.stock, p.bajo]), [['Aceite', 40, false], ['Arroz', 3, true]], 'arroz bajo mínimo, aceite no');
});

await prueba('Sin mínimo puesto no se avisa: avisar de todo es no avisar de nada', async () => {
  await prisma.producto.create({ data: { empresaId: bodega.id, sku: 'A3', nombre: 'Fideos', costo: '2.00', precio: '4.00', stockMinimo: '0.000' } });
  const cat = await C.catalogo(A);
  const fideos = cat.find((p) => p.nombre === 'Fideos')!;
  igual([fideos.stock, fideos.bajo], [0, false], 'stock 0 sin mínimo no es alarma');
});

await prueba('Las deudas se suman solo mientras siguen abiertas', async () => {
  igual(await C.deudas(A), { porCobrar: 25, porPagar: 0, clientesDeben: 1 });
  await prisma.cuentaPorCobrar.updateMany({ where: { empresaId: bodega.id }, data: { estado: 'PAGADA', saldo: '0.00' } });
  igual(await C.deudas(A), { porCobrar: 0, porPagar: 0, clientesDeben: 0 }, 'cobrada deja de aparecer');
});

await prueba('Ningún número de una empresa aparece en el panel de la otra', async () => {
  const b = await C.resumenDelMes(B, MES);
  igual([b.ventasNetas, b.compras, b.gastos], [7777, 0, 0], 'la ferretería ve lo suyo y nada más');
  const a = await C.resumenDelMes(A, MES);
  cierto(a.ventas !== b.ventas && a.ventasNetas === 155, 'y la bodega sigue con los suyos');

  const catB = await C.catalogo(B);
  igual(catB.map((p) => p.nombre), ['Martillo'], 'ni los productos');
  const vB = await C.ventas(B, {});
  igual([vB.total, vB.filas[0]!.total], [1, 7777], 'ni la lista de ventas');
});

await prueba('La búsqueda de ventas tampoco se sale de la empresa', async () => {
  // La ferretería busca el número «1», que las dos empresas tienen
  const r = await C.ventas(B, { busca: '1' });
  igual([r.total, r.filas[0]!.total], [1, 7777], 'solo la suya');
});

await prueba('Si la venta no guardó su costo se usa el de hoy, y queda contado', async () => {
  // Como las ventas que vienen del cuaderno viejo: línea sin costo, producto con costo
  const v = await prisma.venta.create({
    data: {
      empresaId: ferre.id, numero: '9', serie: '', fecha: dia('2026-06-09'), subtotal: '60.00', igv: '0.00', total: '60.00',
      comprobante: 'BOLETA', metodoPago: 'EFECTIVO'
    }, select: { id: true }
  });
  const martillo = await prisma.producto.findFirstOrThrow({ where: { empresaId: ferre.id }, select: { id: true } });
  await prisma.ventaItem.create({
    data: { ventaId: v.id, productoId: martillo.id, descripcion: 'Martillo x2', cantidad: '2.000', precioUnitario: '30.00', costoUnitario: '0.00', total: '60.00' }
  });
  const m = await C.margenDelMes(B, MES);
  // (30 - 12) × 2 = 36, con el costo actual del martillo
  igual([m.margen, m.lineasConCosto, m.lineasConCostoDeHoy], [36, 1, 1], 'se calcula y se declara que es con el costo de hoy');
});

/* ---------- el menú, que es lógica pura ---------- */
await prueba('El menú solo muestra lo que el plan abre y el rol permite', async () => {
  const vendedor = ambitoDe(bodega.id, Rol.VENDEDOR, ['orientacion', 'ventas', 'productos', 'finanzas', 'compras']);
  const titulos = menuDe(vendedor).map((e) => e.titulo);
  // Finanzas y Compras las abre el plan, pero un vendedor no las toca
  igual(titulos, ['Resumen', 'Ventas', 'Productos', 'Consultas'], 'lo que ve un vendedor');
});

await prueba('Al plan gratis se le dice qué le falta, y no se le ofrece lo que ya tiene', async () => {
  const radar = ambitoDe(bodega.id, Rol.PROPIETARIO, ['orientacion', 'productos', 'ventas', 'tienda'], 'radar');
  /* Mi tienda entra también en el plan gratis: los cuatro planes incluyen el módulo
   * «tienda», y la tienda pública es justo el gancho para que un negocio empiece. No
   * sale para un vendedor ni para quien solo lee, porque pide permiso de configurar. */
  igual(menuDe(radar).map((e) => e.titulo), ['Resumen', 'Ventas', 'Productos', 'Consultas', 'Mi tienda'], 'lo que Radar Free abre hoy');
  const falta = cerradoPorPlan(radar).map((e) => e.titulo);
  igual(falta, ['Compras', 'Clientes', 'Inventario', 'Finanzas', 'Impuestos', 'Inteligencia'], 'lo que le abriría un plan mayor');
  cierto(!falta.includes('Ventas') && !falta.includes('Productos'), 'no se le ofrece lo que ya tiene');
  // Y nada de lo ofrecido puede ser una pantalla que aún no exista
  cierto(cerradoPorPlan(radar).every((e) => e.listo), 'solo se ofrece lo que está construido');
});

await prueba('A un rol recortado sí se le cierran pantallas que existen', async () => {
  const contador = ambitoDe(bodega.id, Rol.CONTADOR, ['orientacion', 'productos', 'ventas']);
  // El contador mira lo financiero y lo tributario, pero Ventas y Productos piden «leer»,
  // que sí tiene: lo que no podría es registrar. Ver la lista está bien.
  igual(menuDe(contador).map((e) => e.titulo), ['Resumen', 'Ventas', 'Productos', 'Consultas'], 'puede leer las tres');
  const soloLectura = ambitoDe(bodega.id, Rol.SOLO_LECTURA, ['orientacion', 'productos', 'ventas', 'tienda']);
  igual(menuDe(soloLectura).map((e) => e.titulo), ['Resumen', 'Ventas', 'Productos', 'Consultas'], 'y quien solo mira, también');
});

await prueba('Ninguna entrada del menú apunta a una pantalla que no existe', async () => {
  const { existsSync } = await import('node:fs');
  const { RAIZ } = await import('./baseDePrueba.ts');
  const faltan = MENU.filter((e) => e.listo).filter((e) => !existsSync(`${RAIZ}/app${e.href}/page.tsx`));
  igual(faltan.map((e) => e.href), [], 'marcadas como listas pero sin page.tsx');
});

await cerrar();
/* ---------- el respaldo del apagón ----------
 * Si Neon no contesta, se sirven los módulos escritos en el código. Esa lista y la
 * semilla de la migración tienen que decir lo mismo: cuando se separaron, un plan de
 * pago perdía finanzas, clientes e inventario cada vez que la base tardaba. */
await prueba('El respaldo de planes dice lo mismo que la semilla de la base', async () => {
  // Dinámico: planesServidor abre Prisma al importarse, y hasta aquí no hay base
  const { deRespaldo } = await import('../lib/planesServidor.ts');
  const sql = readFileSync(join(RAIZ, 'db/migraciones/007_kallpa_multiempresa.sql'), 'utf8');
  const enLaSemilla = new Map<string, string[]>();
  for (const m of sql.matchAll(/\('(radar|arranque|impulso|comando)',[\s\S]*?ARRAY\[([^\]]+)\]/g)) {
    enLaSemilla.set(m[1]!, [...m[2]!.matchAll(/'([^']+)'/g)].map((x) => x[1]!).sort());
  }
  cierto(enLaSemilla.size === 4, 'se leyeron los cuatro planes de la migración');

  for (const plan of deRespaldo()) {
    igual(
      [...plan.modulos].sort(),
      enLaSemilla.get(plan.id) ?? ['(no está en la semilla)'],
      `${plan.id}: el respaldo y la semilla coinciden`
    );
  }
});

cerrarCon('panel');
