/* Cobrar lo fiado: el saldo baja, el pago queda y nadie cobra de más.
 *
 * Uso: node tests/cobros.ts
 */
import { Rol } from '../lib/generado/prisma/enums.ts';
import type { Ambito } from '../lib/permisos.ts';
import { CobroInvalido, registrarCobro, registrarPagoDeuda } from '../lib/cobrosServidor.ts';
import { cerrarCon, cierto, igual, levantarBase, prueba } from './baseDePrueba.ts';

const { prisma, cerrar } = await levantarBase(54335);

const bodega = await prisma.empresa.create({ data: { slug: 'bodega', nombre: 'Bodega', tipoDocumento: 'SIN_DOCUMENTO', documento: '' }, select: { id: true } });
const otra = await prisma.empresa.create({ data: { slug: 'otra', nombre: 'Otra', tipoDocumento: 'SIN_DOCUMENTO', documento: '' }, select: { id: true } });
const A: Ambito = { empresa: { id: bodega.id }, rol: Rol.PROPIETARIO, plan: { id: 'impulso', modulos: ['finanzas', 'cobrar'] } };

const elena = await prisma.cliente.create({ data: { empresaId: bodega.id, nombre: 'Señora Elena' }, select: { id: true } });
const prov = await prisma.proveedor.create({ data: { empresaId: bodega.id, nombre: 'Distribuidora Puno' }, select: { id: true } });

const deber = (monto: string) =>
  prisma.cuentaPorCobrar.create({ data: { empresaId: bodega.id, clienteId: elena.id, monto, saldo: monto, estado: 'PENDIENTE' }, select: { id: true } });

const cobrar = (d: Parameters<typeof registrarCobro>[2]) => prisma.$transaction((tx) => registrarCobro(tx, A, d));
const base = { fecha: '2026-12-22', metodo: 'EFECTIVO' as const };

console.log('\nCobrar lo fiado\n');

await prueba('Un cobro parcial baja el saldo y deja la deuda a medias', async () => {
  const d = await deber('100.00');
  const r = await cobrar({ ...base, deudaId: d.id, monto: 30 });
  igual([r.saldo, r.estado, r.saldada], [70, 'PARCIAL', false], 'quedan 70 y sigue abierta');
  const fila = await prisma.cuentaPorCobrar.findUniqueOrThrow({ where: { id: d.id } });
  igual([fila.saldo.toFixed(2), fila.estado], ['70.00', 'PARCIAL'], 'y así quedó en la base, no solo en la respuesta');
});

await prueba('Pagar el resto salda la deuda', async () => {
  const d = await deber('50.00');
  await cobrar({ ...base, deudaId: d.id, monto: 20 });
  const r = await cobrar({ ...base, deudaId: d.id, monto: 30 });
  igual([r.saldo, r.estado, r.saldada], [0, 'PAGADA', true], 'cero y saldada');
});

await prueba('El pago queda anotado y apunta a su deuda y a su cliente', async () => {
  const d = await deber('40.00');
  const r = await cobrar({ ...base, deudaId: d.id, monto: 40, metodo: 'YAPE', notas: 'me pagó en la puerta' });
  const p = await prisma.pago.findUniqueOrThrow({ where: { id: r.pagoId } });
  igual(
    [p.tipo, p.monto.toFixed(2), p.metodo, p.referenciaTipo, p.referenciaId, p.clienteId, p.notas],
    ['COBRO', '40.00', 'YAPE', 'cuentaPorCobrar', d.id, elena.id, 'me pagó en la puerta'],
    'el pago dice de quién, por qué y de cuál deuda'
  );
});

await prueba('No se puede cobrar más de lo que se debe', async () => {
  const d = await deber('25.00');
  let e: unknown = null;
  try { await cobrar({ ...base, deudaId: d.id, monto: 25.01 }); } catch (x) { e = x; }
  cierto(e instanceof CobroInvalido && e.motivo === 'exceso', 'se rechaza por exceso');
  cierto(/25\.00/.test((e as Error).message), 'y el aviso dice cuánto queda: ' + (e as Error).message);
  const fila = await prisma.cuentaPorCobrar.findUniqueOrThrow({ where: { id: d.id } });
  igual([fila.saldo.toFixed(2), fila.estado], ['25.00', 'PENDIENTE'], 'la deuda no se tocó');
});

await prueba('Un cobro rechazado no deja ningún pago suelto', async () => {
  const antes = await prisma.pago.count({ where: { empresaId: bodega.id } });
  const d = await deber('10.00');
  try { await cobrar({ ...base, deudaId: d.id, monto: 99 }); } catch { /* se espera */ }
  igual(await prisma.pago.count({ where: { empresaId: bodega.id } }), antes, 'ni uno más');
});

await prueba('Una deuda ya saldada no se vuelve a cobrar', async () => {
  const d = await deber('15.00');
  await cobrar({ ...base, deudaId: d.id, monto: 15 });
  let e: unknown = null;
  try { await cobrar({ ...base, deudaId: d.id, monto: 1 }); } catch (x) { e = x; }
  cierto(e instanceof CobroInvalido && e.motivo === 'saldada', 'se rechaza: ' + (e as Error)?.message);
});

await prueba('Cobrar cero o en negativo no es cobrar', async () => {
  const d = await deber('10.00');
  for (const monto of [0, -5]) {
    let e: unknown = null;
    try { await cobrar({ ...base, deudaId: d.id, monto }); } catch (x) { e = x; }
    cierto(e instanceof CobroInvalido && e.motivo === 'monto', `${monto} se rechaza`);
  }
});

await prueba('La deuda de otra empresa no existe para esta', async () => {
  const ajena = await prisma.cuentaPorCobrar.create({
    data: { empresaId: otra.id, monto: '500.00', saldo: '500.00', estado: 'PENDIENTE' }, select: { id: true }
  });
  let e: unknown = null;
  try { await cobrar({ ...base, deudaId: ajena.id, monto: 1 }); } catch (x) { e = x; }
  cierto(e instanceof CobroInvalido && e.motivo === 'deuda', 'se rechaza como inexistente, no como prohibida');
  const fila = await prisma.cuentaPorCobrar.findUniqueOrThrow({ where: { id: ajena.id } });
  igual(fila.saldo.toFixed(2), '500.00', 'y la deuda ajena sigue entera');
});

await prueba('Pagarle a un proveedor es lo mismo con el signo cambiado', async () => {
  const d = await prisma.cuentaPorPagar.create({
    data: { empresaId: bodega.id, proveedorId: prov.id, monto: '80.00', saldo: '80.00', estado: 'PENDIENTE' }, select: { id: true }
  });
  const r = await prisma.$transaction((tx) => registrarPagoDeuda(tx, A, { ...base, deudaId: d.id, monto: 80 }));
  cierto(r.saldada, 'queda saldada');
  const p = await prisma.pago.findUniqueOrThrow({ where: { id: r.pagoId } });
  igual([p.tipo, p.proveedorId, p.clienteId, p.referenciaTipo], ['PAGO', prov.id, null, 'cuentaPorPagar'], 'va contra el proveedor, no contra un cliente');
});

await prueba('Los céntimos no se pierden en el camino', async () => {
  const d = await deber('10.00');
  await cobrar({ ...base, deudaId: d.id, monto: 3.33 });
  await cobrar({ ...base, deudaId: d.id, monto: 3.33 });
  const r = await cobrar({ ...base, deudaId: d.id, monto: 3.34 });
  igual([r.saldo, r.saldada], [0, true], '3.33 + 3.33 + 3.34 cierra exacto');
});

await cerrar();
cerrarCon('cobros');
