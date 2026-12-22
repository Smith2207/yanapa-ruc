/* Lo tributario: se suman filas y las tasas las pone el motor, no esta pantalla.
 *
 * Las pruebas NO repiten ninguna tasa ni ningún tope. Comprueban que lo que sale a
 * pantalla sea exactamente lo que el motor calcula con esos mismos totales: si una
 * tasa cambia en data/reglas.json, estas pruebas siguen valiendo. Una prueba que
 * repitiera el 18 % sería una segunda copia de la ley, y la copia envejece sola.
 *
 * Uso: node --conditions=react-server tests/impuestos.ts
 */
import { Rol } from '../lib/generado/prisma/enums.ts';
import type { Ambito } from '../lib/permisos.ts';
import { cerrarCon, cierto, igual, levantarBase, prueba } from './baseDePrueba.ts';

const PUERTO = 54337;
const { prisma, cerrar } = await levantarBase(PUERTO);
// `lib/prisma.ts` lee esto al cargarse: hay que ponerlo ANTES de importar el módulo
process.env['DATABASE_URL'] = `postgresql://postgres@127.0.0.1:${PUERTO}/postgres`;
const { digitoDeRuc, totalesDelMes, tributario, AVISO } = await import('../lib/impuestosServidor.ts');

const bodega = await prisma.empresa.create({
  data: { slug: 'bodega', nombre: 'Bodega', tipoDocumento: 'RUC', documento: '20100070970', regimen: 'RER' }, select: { id: true }
});
const otra = await prisma.empresa.create({
  data: { slug: 'otra', nombre: 'Otra', tipoDocumento: 'RUC', documento: '20100070970', regimen: 'RG' }, select: { id: true }
});
const sinDatos = await prisma.empresa.create({
  data: { slug: 'nueva', nombre: 'Recién', tipoDocumento: 'SIN_DOCUMENTO', documento: '' }, select: { id: true }
});

const ambito = (id: bigint): Ambito => ({ empresa: { id }, rol: Rol.PROPIETARIO, plan: { id: 'impulso', modulos: ['impuestos'] } });
const A = ambito(bodega.id);

const vender = (empresaId: bigint, fecha: string, total: string, comprobante: 'BOLETA' | 'FACTURA' | 'NOTA_CREDITO' = 'BOLETA', estado: 'EMITIDA' | 'ANULADA' = 'EMITIDA') =>
  prisma.venta.create({ data: { empresaId, serie: 'A', numero: `A-${Math.random()}`, fecha: new Date(`${fecha}T00:00:00Z`), total, subtotal: total, comprobante, estado, metodoPago: 'EFECTIVO' } });

const comprar = (empresaId: bigint, fecha: string, total: string, comprobante: 'BOLETA' | 'FACTURA', estado: 'RECIBIDA' | 'ANULADA' = 'RECIBIDA') =>
  prisma.compra.create({ data: { empresaId, numero: `C-${Math.random()}`, fecha: new Date(`${fecha}T00:00:00Z`), total, subtotal: total, comprobante, estado, metodoPago: 'EFECTIVO' } });

console.log('\nImpuestos\n');

await prueba('El aviso sale de las reglas, no de la pantalla', async () => {
  const { readFileSync } = await import('node:fs');
  const { RAIZ } = await import('./baseDePrueba.ts');
  const reglas = JSON.parse(readFileSync(`${RAIZ}/data/reglas.json`, 'utf8'));
  igual(AVISO, reglas.aviso, 'el mismo texto que data/reglas.json');
  cierto(AVISO.length > 0, 'y no está vacío');
});

await prueba('El RUC se comprueba de verdad, con su dígito verificador', async () => {
  igual(digitoDeRuc('20100070970'), 0, 'un RUC válido da su último dígito');
  igual(digitoDeRuc('20123456787'), null, 'uno con el verificador mal no da fechas de nadie');
  igual(digitoDeRuc('2010007097'), null, 'diez números tampoco');
  igual(digitoDeRuc(''), null, 'ni el vacío');
});

await prueba('Los totales del mes suman lo anotado y separan la factura', async () => {
  await vender(bodega.id, '2026-06-03', '1000.00');
  await vender(bodega.id, '2026-06-20', '500.00', 'FACTURA');
  await comprar(bodega.id, '2026-06-05', '300.00', 'FACTURA');
  await comprar(bodega.id, '2026-06-06', '120.00', 'BOLETA');

  const t = await totalesDelMes(A, '2026-06');
  igual([t.ventas, t.compras, t.comprasConFactura, t.comprasSinFactura], [1500, 420, 300, 120], 'solo la factura da crédito fiscal');
  cierto(t.hayDatos, 'y el mes cuenta como anotado');
});

await prueba('Lo anulado no suma y la nota de crédito resta', async () => {
  await vender(bodega.id, '2026-06-21', '900.00', 'BOLETA', 'ANULADA');
  await comprar(bodega.id, '2026-06-21', '700.00', 'FACTURA', 'ANULADA');
  const conAnuladas = await totalesDelMes(A, '2026-06');
  igual([conAnuladas.ventas, conAnuladas.compras], [1500, 420], 'una venta anulada no es una venta');

  await vender(bodega.id, '2026-06-25', '200.00', 'NOTA_CREDITO');
  const conNota = await totalesDelMes(A, '2026-06');
  igual(conNota.ventas, 1300, 'la nota de crédito deshace parte de lo vendido');
});

await prueba('Las ventas de otra empresa no entran en estos totales', async () => {
  await vender(otra.id, '2026-06-10', '9999.00', 'FACTURA');
  await comprar(otra.id, '2026-06-10', '8888.00', 'FACTURA');
  const t = await totalesDelMes(A, '2026-06');
  igual([t.ventas, t.comprasConFactura], [1300, 300], 'ni un sol de la empresa de al lado');
});

await prueba('Un mes sin nada anotado se dice vacío, no se rellena', async () => {
  const t = await totalesDelMes(A, '2026-09');
  igual([t.ventas, t.compras, t.hayDatos], [0, 0, false], 'cero y declarado vacío');
});

await prueba('La cifra en pantalla es la que calcula el motor, no otra', async () => {
  const r = await tributario(A, '2026-06', '2026-07-10');
  cierto(r.estimacion !== null, 'hay estimación');
  const e = r.estimacion!;

  // La autoridad es el motor: se le pregunta aparte con los mismos totales
  const Y = (await import('../lib/engine.js')).default;
  const { readFileSync } = await import('node:fs');
  const { RAIZ } = await import('./baseDePrueba.ts');
  const motor = Y.crearMotor(JSON.parse(readFileSync(`${RAIZ}/data/reglas.json`, 'utf8')));
  const suyo = motor.liquidar('RER', {
    ventas: e.totales.ventas, comprasConFactura: e.totales.comprasConFactura,
    saldoAnterior: e.saldoAnterior, tasaIgv: motor.tasaIgv(false, '2026-06')
  });

  igual(e.liquidacion.total, suyo.total, 'el mismo total, al céntimo');
  igual(e.liquidacion.igvPagar, suyo.igvPagar, 'el mismo IGV');
  cierto(e.liquidacion.lineas.length > 0, 'y viene con su desglose, no una cifra sola');
  cierto(e.liquidacion.notas.length > 0, 'y con lo que la cifra no incluye');
});

await prueba('El saldo a favor del IGV se arrastra al mes siguiente', async () => {
  const vacia = await prisma.empresa.create({
    data: { slug: 'arrastre', nombre: 'Arrastre', tipoDocumento: 'RUC', documento: '20100070970', regimen: 'RER' }, select: { id: true }
  });
  const B = ambito(vacia.id);
  // Marzo: compra mucho más de lo que vende, así que le queda saldo a favor
  await vender(vacia.id, '2026-03-05', '1000.00');
  await comprar(vacia.id, '2026-03-05', '5000.00', 'FACTURA');
  await vender(vacia.id, '2026-04-05', '2000.00');

  const marzo = await tributario(B, '2026-03', '2026-05-10');
  const abril = await tributario(B, '2026-04', '2026-05-10');
  cierto((marzo.estimacion!.liquidacion.saldoFavor ?? 0) > 0, 'en marzo le queda saldo a favor');
  igual(abril.estimacion!.saldoAnterior, marzo.estimacion!.liquidacion.saldoFavor, 'y en abril lo trae puesto');
});

await prueba('Un mes sin datos corta el arrastre, no lo inventa', async () => {
  const vacia = await prisma.empresa.create({
    data: { slug: 'corte', nombre: 'Corte', tipoDocumento: 'RUC', documento: '20100070970', regimen: 'RER' }, select: { id: true }
  });
  const B = ambito(vacia.id);
  await vender(vacia.id, '2026-01-05', '100.00');
  await comprar(vacia.id, '2026-01-05', '4000.00', 'FACTURA');
  // Febrero sin nada anotado: no se sabe qué pasó, así que no se supone
  await vender(vacia.id, '2026-03-05', '500.00');

  const marzo = await tributario(B, '2026-03', '2026-04-10');
  igual(marzo.estimacion!.saldoAnterior, 0, 'el silencio de febrero no se rellena con el saldo de enero');
});

await prueba('Sin régimen no se estima nada, y se dice qué falta', async () => {
  const r = await tributario(ambito(sinDatos.id), '2026-06', '2026-07-10');
  igual(r.estimacion, null, 'no se inventa un régimen');
  igual(r.fechas, null, 'ni unas fechas');
  igual([...r.falta].sort(), ['regimen', 'ruc'], 'y se nombra lo que falta, los dos');
});

await prueba('Con RUC válido salen las fechas de SUNAT que le tocan', async () => {
  const r = await tributario(A, '2026-06', '2026-07-10');
  cierto(r.fechas !== null, 'hay fechas');
  igual(r.fechas!.digito, 0, 'por el último dígito de su RUC');
  cierto(r.fechas!.proximos.length > 0, 'y al menos un vencimiento por delante');
  cierto(/^\d{4}-\d{2}-\d{2}$/.test(r.fechas!.proximos[0]!.fecha), 'con fecha de verdad: ' + r.fechas!.proximos[0]!.fecha);
});

await prueba('Al Nuevo RUS se le da su cuota, no un IGV', async () => {
  const rus = await prisma.empresa.create({
    data: { slug: 'rus', nombre: 'Puesto', tipoDocumento: 'RUC', documento: '10100070972', regimen: 'NRUS' }, select: { id: true }
  });
  const C = ambito(rus.id);
  await vender(rus.id, '2026-06-02', '3000.00');
  const r = await tributario(C, '2026-06', '2026-07-10');
  const e = r.estimacion!;
  cierto(e.liquidacion.categoria !== undefined, 'tiene categoría, que es como funciona el NRUS');
  igual(e.liquidacion.igvPagar, undefined, 'y no se le calcula IGV, porque no lo declara');
  igual(e.saldoAnterior, 0, 'ni arrastra saldo a favor');
});

await cerrar();
cerrarCon('impuestos');
