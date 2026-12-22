/* Registrar compras y gastos: el kárdex sube, el costo se promedia y el gasto no
 * toca el inventario.
 *
 * Uso: node tests/compras.ts
 */
import { Rol } from '../lib/generado/prisma/enums.ts';
import type { Ambito } from '../lib/permisos.ts';
import { BANCARIZACION, FUENTE_BANCARIZACION } from '../lib/constantes.ts';
import { CompraInvalida, registrarCompra, registrarGasto } from '../lib/comprasServidor.ts';
import { cerrarCon, cierto, igual, levantarBase, prueba } from './baseDePrueba.ts';

const { prisma, cerrar } = await levantarBase(54334);

const bodega = await prisma.empresa.create({ data: { slug: 'bodega', nombre: 'Bodega', tipoDocumento: 'SIN_DOCUMENTO', documento: '' }, select: { id: true } });
const otra = await prisma.empresa.create({ data: { slug: 'otra', nombre: 'Otra', tipoDocumento: 'SIN_DOCUMENTO', documento: '' }, select: { id: true } });
const A: Ambito = { empresa: { id: bodega.id }, rol: Rol.PROPIETARIO, plan: { id: 'impulso', modulos: ['compras', 'productos'] } };

const arroz = await prisma.producto.create({ data: { empresaId: bodega.id, sku: 'A1', nombre: 'Arroz', costo: '18.50', precio: '22.90' }, select: { id: true } });
const nuevo = await prisma.producto.create({ data: { empresaId: bodega.id, sku: 'A2', nombre: 'Quinua', costo: '0.00', precio: '12.00' }, select: { id: true } });
const ajeno = await prisma.producto.create({ data: { empresaId: otra.id, sku: 'X1', nombre: 'Ajeno', costo: '5.00', precio: '9.00' }, select: { id: true } });
const almacen = await prisma.almacen.create({ data: { empresaId: bodega.id, nombre: 'Principal', principal: true }, select: { id: true } });
await prisma.movimientoInventario.create({ data: { empresaId: bodega.id, productoId: arroz.id, almacenId: almacen.id, tipo: 'ENTRADA', cantidad: '10.000', saldo: '10.000' } });

const comprar = (d: Parameters<typeof registrarCompra>[2]) => prisma.$transaction((tx) => registrarCompra(tx, A, d));
const gastar = (d: Parameters<typeof registrarGasto>[2]) => prisma.$transaction((tx) => registrarGasto(tx, A, d));
const base = { fecha: '2026-06-10', comprobante: 'BOLETA' as const, metodoPago: 'TRANSFERENCIA' as const };

console.log('\nRegistrar compras y gastos\n');

await prueba('El monto de bancarización sale de las reglas, no del código', async () => {
  const { readFileSync } = await import('node:fs');
  const { RAIZ } = await import('./baseDePrueba.ts');
  const reglas = JSON.parse(readFileSync(`${RAIZ}/data/reglas.json`, 'utf8'));
  igual(BANCARIZACION, reglas.constantes.bancarizacion, 'el código usa el mismo número que data/reglas.json');
  cierto(FUENTE_BANCARIZACION?.url?.includes('sunat'), 'y la cifra viene con su fuente: ' + FUENTE_BANCARIZACION?.url);
});

await prueba('La compra sube el stock y deja su rastro en el kárdex', async () => {
  const r = await comprar({ ...base, numero: 'B001-12', lineas: [{ productoId: arroz.id, cantidad: 10, costoUnitario: 20.5 }] });
  igual(r.total, 205, '10 × 20.50');
  const m = await prisma.movimientoInventario.findFirstOrThrow({ where: { empresaId: bodega.id, tipo: 'ENTRADA' }, orderBy: { id: 'desc' } });
  igual([m.cantidad.toFixed(3), m.saldo.toFixed(3), m.referenciaTipo], ['10.000', '20.000', 'compra'], '10 que había más 10 que entran');
  cierto(/B001-12/.test(m.motivo), 'el motivo dice de qué compra vino: ' + m.motivo);
});

await prueba('El costo se promedia, y el cambio se dice', async () => {
  // (10 × 18.50 + 10 × 20.50) / 20 = 19.50
  const p = await prisma.producto.findUniqueOrThrow({ where: { id: arroz.id } });
  igual(p.costo.toFixed(2), '19.50', 'promedio ponderado, no el último costo');
  const r = await comprar({ ...base, lineas: [{ productoId: arroz.id, cantidad: 20, costoUnitario: 19.5 }] });
  igual(r.avisos.filter((x) => x.tipo === 'costo'), [], 'si el promedio no cambia, no se avisa de nada');
});

await prueba('Un producto sin stock toma el costo de la compra, sin promediar con cero', async () => {
  const r = await comprar({ ...base, lineas: [{ productoId: nuevo.id, cantidad: 5, costoUnitario: 8.4 }] });
  const p = await prisma.producto.findUniqueOrThrow({ where: { id: nuevo.id } });
  igual(p.costo.toFixed(2), '8.40', 'manda el costo de la compra');
  igual(r.avisos.filter((x) => x.tipo === 'costo').map((x) => (x.tipo === 'costo' ? [x.producto, x.antes, x.ahora] : null)), [['Quinua', 0, 8.4]], 'y se dice que cambió');
});

await prueba('Lo que no se pagó queda por pagar', async () => {
  const r = await comprar({ ...base, aCredito: true, proveedor: { nombre: 'Distribuidora Puno', ruc: '20123456789' }, lineas: [{ descripcion: 'Bolsas', cantidad: 100, costoUnitario: 0.3 }] });
  const d = await prisma.cuentaPorPagar.findFirstOrThrow({ where: { empresaId: bodega.id, compraId: r.id } });
  igual([d.saldo.toFixed(2), d.estado], ['30.00', 'PENDIENTE']);
});

await prueba('El proveedor no se duplica: el mismo RUC es el mismo', async () => {
  await comprar({ ...base, proveedor: { nombre: 'Distribuidora Puno SAC', ruc: '20123456789' }, lineas: [{ descripcion: 'Cajas', cantidad: 2, costoUnitario: 5 }] });
  const p = await prisma.proveedor.findMany({ where: { empresaId: bodega.id } });
  igual(p.map((x) => x.documento), ['20123456789'], 'uno solo, aunque el nombre venga distinto');
});

await prueba('Un RUC que no tiene 11 dígitos se rechaza', async () => {
  let motivo = '';
  try { await comprar({ ...base, proveedor: { ruc: '123' }, lineas: [{ descripcion: 'Algo', cantidad: 1, costoUnitario: 1 }] }); }
  catch (e) { motivo = e instanceof CompraInvalida ? e.motivo : 'otro'; }
  igual(motivo, 'ruc');
});

await prueba('Factura en efectivo por encima del monto: avisa, con su fuente', async () => {
  const r = await comprar({ ...base, comprobante: 'FACTURA', metodoPago: 'EFECTIVO', numero: 'F001-9', lineas: [{ descripcion: 'Mercadería', cantidad: 1, costoUnitario: BANCARIZACION }] });
  const av = r.avisos.find((x) => x.tipo === 'bancarizacion');
  cierto(av !== undefined, 'avisa justo en el monto, no solo por encima');
  igual(av && av.tipo === 'bancarizacion' ? av.desde : null, BANCARIZACION);
});

await prueba('Pagada por banco, o con boleta, no hay nada que avisar', async () => {
  const banco = await comprar({ ...base, comprobante: 'FACTURA', metodoPago: 'TRANSFERENCIA', numero: 'F001-10', lineas: [{ descripcion: 'Mercadería', cantidad: 1, costoUnitario: 5000 }] });
  igual(banco.avisos.filter((x) => x.tipo === 'bancarizacion'), [], 'por banco no aplica');
  const boleta = await comprar({ ...base, comprobante: 'BOLETA', metodoPago: 'EFECTIVO', lineas: [{ descripcion: 'Mercadería', cantidad: 1, costoUnitario: 5000 }] });
  igual(boleta.avisos.filter((x) => x.tipo === 'bancarizacion'), [], 'una boleta no da crédito fiscal igual');
});

await prueba('Una factura sin número se avisa: así no sirve para el registro de compras', async () => {
  const r = await comprar({ ...base, comprobante: 'FACTURA', metodoPago: 'YAPE', lineas: [{ descripcion: 'Mercadería', cantidad: 1, costoUnitario: 10 }] });
  igual(r.avisos.map((x) => x.tipo), ['sinNumero']);
});

await prueba('Un producto de otra empresa no se puede comprar, y no queda nada a medias', async () => {
  const antes = await prisma.compra.count({ where: { empresaId: bodega.id } });
  let motivo = '';
  try { await comprar({ ...base, lineas: [{ productoId: ajeno.id, cantidad: 1, costoUnitario: 5 }] }); }
  catch (e) { motivo = e instanceof CompraInvalida ? e.motivo : 'otro'; }
  igual(motivo, 'producto');
  igual(await prisma.compra.count({ where: { empresaId: bodega.id } }), antes, 'la transacción no dejó media compra');
  const p = await prisma.producto.findUniqueOrThrow({ where: { id: ajeno.id } });
  igual(p.costo.toFixed(2), '5.00', 'y el costo del producto ajeno no se tocó');
});

await prueba('Un gasto se guarda y NO toca el inventario', async () => {
  const movsAntes = await prisma.movimientoInventario.count({ where: { empresaId: bodega.id } });
  const g = await gastar({ fecha: '2026-06-11', categoria: 'alquiler', descripcion: 'Alquiler del local', monto: 400, comprobante: 'NINGUNO', metodoPago: 'EFECTIVO', fijo: true });
  igual(g.monto, 400);
  const fila = await prisma.gasto.findUniqueOrThrow({ where: { id: g.id } });
  igual([fila.categoria, fila.fijo, fila.monto.toFixed(2)], ['alquiler', true, '400.00']);
  igual(await prisma.movimientoInventario.count({ where: { empresaId: bodega.id } }), movsAntes, 'el alquiler no es mercadería');
});

await prueba('Una categoría inventada o un monto de cero se rechazan', async () => {
  const motivos: string[] = [];
  for (const d of [
    { fecha: '2026-06-11', categoria: 'cervezas', monto: 50, comprobante: 'NINGUNO' as const, metodoPago: 'EFECTIVO' as const },
    { fecha: '2026-06-11', categoria: 'otros', monto: 0, comprobante: 'NINGUNO' as const, metodoPago: 'EFECTIVO' as const }
  ]) {
    try { await gastar(d); motivos.push('NO RECHAZÓ'); }
    catch (e) { motivos.push(e instanceof CompraInvalida ? e.motivo : 'otro'); }
  }
  igual(motivos, ['categoria', 'monto']);
});

await prueba('Nada de esto se le escapa a la otra empresa', async () => {
  const suyas = await prisma.compra.count({ where: { empresaId: otra.id } });
  const susGastos = await prisma.gasto.count({ where: { empresaId: otra.id } });
  const susMovs = await prisma.movimientoInventario.count({ where: { empresaId: otra.id } });
  igual([suyas, susGastos, susMovs], [0, 0, 0], 'la otra empresa sigue vacía');
});

await cerrar();
cerrarCon('compras');
