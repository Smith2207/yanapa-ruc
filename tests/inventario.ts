/* Corregir el stock contando: el kárdex crece, no se edita.
 *
 * Uso: node tests/inventario.ts
 */
import { Rol } from '../lib/generado/prisma/enums.ts';
import type { Ambito } from '../lib/permisos.ts';
import { AjusteInvalido, ajustarStock, stockDe } from '../lib/inventarioServidor.ts';
import { cerrarCon, cierto, igual, levantarBase, prueba } from './baseDePrueba.ts';

const { prisma, cerrar } = await levantarBase(54336);

const bodega = await prisma.empresa.create({ data: { slug: 'bodega', nombre: 'Bodega', tipoDocumento: 'SIN_DOCUMENTO', documento: '' }, select: { id: true } });
const otra = await prisma.empresa.create({ data: { slug: 'otra', nombre: 'Otra', tipoDocumento: 'SIN_DOCUMENTO', documento: '' }, select: { id: true } });
const A: Ambito = { empresa: { id: bodega.id }, rol: Rol.PROPIETARIO, plan: { id: 'impulso', modulos: ['inventario', 'productos'] } };

const arroz = await prisma.producto.create({ data: { empresaId: bodega.id, sku: 'A1', nombre: 'Arroz', costo: '18.50', precio: '22.90' }, select: { id: true } });
const virgen = await prisma.producto.create({ data: { empresaId: bodega.id, sku: 'A2', nombre: 'Quinua', costo: '0.00', precio: '12.00' }, select: { id: true } });
const ajeno = await prisma.producto.create({ data: { empresaId: otra.id, sku: 'X1', nombre: 'Ajeno', costo: '5.00', precio: '9.00' }, select: { id: true } });
const almacen = await prisma.almacen.create({ data: { empresaId: bodega.id, nombre: 'Principal', principal: true }, select: { id: true } });
await prisma.movimientoInventario.create({ data: { empresaId: bodega.id, productoId: arroz.id, almacenId: almacen.id, tipo: 'ENTRADA', cantidad: '40.000', saldo: '40.000' } });

const ajustar = (d: Parameters<typeof ajustarStock>[2]) => prisma.$transaction((tx) => ajustarStock(tx, A, d));
const stock = (id: bigint) => prisma.$transaction((tx) => stockDe(tx, A, id));

console.log('\nCorregir el stock\n');

await prueba('Contar de menos anota una salida, no borra la entrada', async () => {
  const antes = await prisma.movimientoInventario.count({ where: { empresaId: bodega.id } });
  const r = await ajustar({ productoId: arroz.id, contado: 37, motivo: 'se malograron tres' });
  igual([r.antes, r.ahora, r.diferencia, r.tipo], [40, 37, -3, 'SALIDA'], 'faltaban tres');
  igual(await prisma.movimientoInventario.count({ where: { empresaId: bodega.id } }), antes + 1, 'se añadió una fila, no se cambió ninguna');
  const m = await prisma.movimientoInventario.findUniqueOrThrow({ where: { id: r.movimientoId } });
  igual(
    [m.cantidad.toFixed(3), m.saldo.toFixed(3), m.referenciaTipo, m.motivo],
    ['3.000', '37.000', 'ajuste', 'se malograron tres'],
    'la cantidad es positiva y el signo lo pone el tipo'
  );
});

await prueba('La entrada original sigue intacta después de corregir', async () => {
  const primera = await prisma.movimientoInventario.findFirstOrThrow({ where: { empresaId: bodega.id }, orderBy: { id: 'asc' } });
  igual([primera.tipo, primera.cantidad.toFixed(3)], ['ENTRADA', '40.000'], 'el kárdex no se reescribe');
});

await prueba('Contar de más anota una entrada', async () => {
  const r = await ajustar({ productoId: arroz.id, contado: 41 });
  igual([r.antes, r.diferencia, r.tipo], [37, 4, 'ENTRADA'], 'aparecieron cuatro');
  igual(await stock(arroz.id), 41, 'y el stock que se lee coincide con lo contado');
});

await prueba('Sin motivo escrito se guarda uno honesto', async () => {
  const r = await ajustar({ productoId: arroz.id, contado: 42 });
  const m = await prisma.movimientoInventario.findUniqueOrThrow({ where: { id: r.movimientoId } });
  igual(m.motivo, 'Conteo físico', 'no se deja en blanco');
});

await prueba('Contar lo mismo que ya figuraba no escribe nada', async () => {
  const antes = await prisma.movimientoInventario.count({ where: { empresaId: bodega.id } });
  let e: unknown = null;
  try { await ajustar({ productoId: arroz.id, contado: 42 }); } catch (x) { e = x; }
  cierto(e instanceof AjusteInvalido && e.motivo === 'igual', 'se rechaza y se explica: ' + (e as Error)?.message);
  igual(await prisma.movimientoInventario.count({ where: { empresaId: bodega.id } }), antes, 'el kárdex no crece por nada');
});

await prueba('Un producto sin movimientos parte de cero', async () => {
  igual(await stock(virgen.id), 0, 'cero, no nulo');
  const r = await ajustar({ productoId: virgen.id, contado: 6 });
  igual([r.antes, r.diferencia, r.tipo], [0, 6, 'ENTRADA'], 'y se puede inventariar igual');
});

await prueba('Contar en negativo se rechaza', async () => {
  let e: unknown = null;
  try { await ajustar({ productoId: arroz.id, contado: -1 }); } catch (x) { e = x; }
  cierto(e instanceof AjusteInvalido && e.motivo === 'contado', 'no existe media docena negativa de sacos');
});

await prueba('El producto de otra empresa no se puede ajustar', async () => {
  let e: unknown = null;
  try { await ajustar({ productoId: ajeno.id, contado: 99 }); } catch (x) { e = x; }
  cierto(e instanceof AjusteInvalido && e.motivo === 'producto', 'se rechaza como inexistente');
  igual(await prisma.movimientoInventario.count({ where: { empresaId: otra.id } }), 0, 'y no se le tocó el kárdex a nadie');
});

await prueba('El ajuste guarda quién lo hizo', async () => {
  const u = await prisma.usuario.create({ data: { correo: 'conteo@kallpa.test', nombre: 'Quien contó' }, select: { id: true } });
  const r = await prisma.$transaction((tx) => ajustarStock(tx, A, { productoId: arroz.id, contado: 50 }, u.id));
  const m = await prisma.movimientoInventario.findUniqueOrThrow({ where: { id: r.movimientoId } });
  igual(m.usuarioId, u.id, 'un conteo sin autor no se puede preguntar a nadie');
});

await prueba('Los decimales de una balanza no se pierden', async () => {
  const r = await ajustar({ productoId: virgen.id, contado: 6.125 });
  igual([r.antes, r.ahora, r.diferencia], [6, 6.125, 0.125], 'tres decimales, como la columna');
  igual(await stock(virgen.id), 6.125, 'y se leen de vuelta igual');
});

await cerrar();
cerrarCon('inventario');
