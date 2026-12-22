/* El traspaso del jsonb a las tablas, con un negocio inventado que trae los casos
 * que de verdad cuestan: fiado, cobro posterior, nota de crédito, gasto fijo,
 * mercadería con producto, y una factura en efectivo de las que miran la bancarización.
 *
 * Uso: node tests/traspaso.ts
 */
import { traspasarCuenta, type CuentaHeredada } from '../lib/traspaso.ts';
import { cerrarCon, cierto, igual, levantarBase, prueba } from './baseDePrueba.ts';

const { prisma, cerrar } = await levantarBase(54331);

const NEGOCIO = {
  regimen: 'RER',
  caja: 150,
  empresa: { nombre: 'Bodega Rosa', ruc: '10456789012', rubro: 'bodega', ciudad: 'Juliaca', direccion: 'Jr. Lima 123', vende: 'productos', canales: ['redes'] },
  fijos: [{ id: 1, nota: 'Alquiler', monto: 400, dia: 5, desde: '2026-10' }],
  productos: [
    { id: 1, nombre: 'Arroz 5 kg', precio: 22.9, costo: 18.5, stock: 12, minimo: 3 },
    { id: 2, nombre: 'Aceite 1 L', precio: 9.5, costo: 7, stock: 0, minimo: 2 },
    { id: 3, nombre: 'Servicio de reparto', precio: 5, costo: null, stock: null, minimo: 0 }
  ],
  cuentas: {
    '2026-11': [
      { id: 1, tipo: 'venta', comprobante: 'boleta', monto: 45.8, fecha: '2026-11-03', nota: 'Dos arroces', producto: 1, cant: 2 },
      { id: 2, tipo: 'venta', comprobante: 'ninguno', monto: 30, fecha: '2026-11-05', nota: 'Fiado a la vecina', debe: true },
      { id: 3, tipo: 'compra', comprobante: 'factura', monto: 2500, fecha: '2026-11-06', nota: 'Mercadería', efectivo: true, ruc: '20123456789', prov: 'Distribuidora Puno', num: 'F001-88' }
    ],
    '2026-12': [
      { id: 1, tipo: 'venta', comprobante: 'factura', monto: 120, fecha: '2026-12-02', nota: 'Pedido grande', cobro: '2026-12-10' },
      { id: 2, tipo: 'venta', comprobante: 'boleta', monto: 22.9, fecha: '2026-12-04', nota: 'Devolución', resta: true },
      { id: 3, tipo: 'compra', comprobante: 'ninguno', monto: 400, fecha: '2026-12-05', nota: 'Alquiler', gasto: 'alquiler', fijo: 1 },
      { id: 4, tipo: 'compra', comprobante: 'boleta', monto: 140, fecha: '2026-12-07', nota: 'Aceite x20', producto: 2, cant: 20, debe: true, ruc: '20123456789', prov: 'Distribuidora Puno' }
    ]
  }
};

const cuenta: CuentaHeredada = {
  id: 0n, correo: 'rosa@ejemplo.pe', nombre: 'Rosa', plan: 'radar',
  slug: 'bodega-rosa', tienda: { activa: true, saludo: 'Bienvenidos', whatsapp: '951234567' },
  negocio: NEGOCIO
};

// La cuenta heredada tiene que existir: `empresas.de_cuenta` apunta a ella
const usuario = await prisma.usuario.create({ data: { correo: cuenta.correo, nombre: 'Rosa' } });
cuenta.id = usuario.id;

console.log('\nTraspaso del jsonb a las tablas\n');

const r = await prisma.$transaction(async (tx) => traspasarCuenta(tx, cuenta));
cierto(r !== null, 'el traspaso devolvió un resumen');
const empresaId = r!.empresaId;
const suya = { empresaId };

await prueba('La empresa queda con su identidad, su régimen y su plan', async () => {
  const e = await prisma.empresa.findUniqueOrThrow({ where: { id: empresaId } });
  igual([e.nombre, e.documento, e.tipoDocumento, e.regimen, e.rubro, e.provincia], ['Bodega Rosa', '10456789012', 'RUC', 'RER', 'bodega', 'Juliaca']);
  const s = await prisma.suscripcion.findUniqueOrThrow({ where: { empresaId } });
  // Vende por redes: le calza Impulso, y nadie pierde lo que ya usaba
  igual(s.planId, 'impulso', 'el plan sale del régimen y de cómo vende');
  const m = await prisma.membresia.findFirstOrThrow({ where: { empresaId } });
  igual(m.rol, 'PROPIETARIO', 'quien trajo el negocio es su dueño');
});

await prueba('El catálogo pasa entero, y el stock entra como primer movimiento del kárdex', async () => {
  const p = await prisma.producto.findMany({ where: suya, orderBy: { sku: 'asc' } });
  igual(p.map((x) => x.nombre), ['Arroz 5 kg', 'Aceite 1 L', 'Servicio de reparto']);
  igual(p[0]!.costo.toFixed(2) + '/' + p[0]!.precio.toFixed(2), '18.50/22.90', 'costo y precio con dos decimales');

  const mov = await prisma.movimientoInventario.findMany({ where: suya });
  // Solo el arroz tenía stock distinto de cero; el aceite estaba en 0 y el servicio no cuenta
  igual(mov.length, 1, 'un solo saldo inicial');
  igual([mov[0]!.tipo, mov[0]!.cantidad.toFixed(3), mov[0]!.saldo.toFixed(3)], ['AJUSTE', '12.000', '12.000']);
});

await prueba('Las ventas pasan con su fecha, su comprobante y su producto', async () => {
  const v = await prisma.venta.findMany({ where: suya, orderBy: { numero: 'asc' }, include: { items: true } });
  igual(v.length, 4, 'cuatro ventas en dos meses');
  const nov = v.find((x) => x.numero === '2026-11-1')!;
  igual([nov.comprobante, nov.total.toFixed(2), nov.fecha.toISOString().slice(0, 10)], ['BOLETA', '45.80', '2026-11-03']);
  igual([nov.items.length, nov.items[0]!.cantidad.toFixed(3), nov.items[0]!.precioUnitario.toFixed(2)], [1, '2.000', '22.90'], 'el item sale del producto y la cantidad');
});

await prueba('Una nota de crédito se marca como tal; no se resta a mano ni se guarda en negativo', async () => {
  const nc = await prisma.venta.findFirstOrThrow({ where: { ...suya, comprobante: 'NOTA_CREDITO' } });
  igual([nc.total.toFixed(2), nc.numero], ['22.90', '2026-12-2'], 'queda positiva y marcada');
  const negativos = await prisma.venta.count({ where: { ...suya, total: { lt: 0 } } });
  igual(negativos, 0, 'ninguna venta en negativo');
});

await prueba('Lo fiado queda por cobrar; lo cobrado después deja el día en que entró la plata', async () => {
  const pc = await prisma.cuentaPorCobrar.findMany({ where: suya, include: { venta: true } });
  igual(pc.length, 1, 'una sola deuda');
  igual([pc[0]!.saldo.toFixed(2), pc[0]!.estado, pc[0]!.venta!.metodoPago], ['30.00', 'PENDIENTE', 'FIADO']);

  const cobros = await prisma.pago.findMany({ where: { ...suya, tipo: 'COBRO' } });
  igual(cobros.length, 1, 'un cobro posterior');
  igual([cobros[0]!.monto.toFixed(2), cobros[0]!.fecha.toISOString().slice(0, 10)], ['120.00', '2026-12-10'], 'el día del cobro, no el de la venta');
});

await prueba('Una compra con categoría es gasto; sin ella es mercadería', async () => {
  const g = await prisma.gasto.findMany({ where: suya });
  igual(g.length, 1, 'un gasto');
  igual([g[0]!.categoria, g[0]!.monto.toFixed(2), g[0]!.fijo], ['alquiler', '400.00', true], 'el alquiler es gasto fijo');

  const c = await prisma.compra.findMany({ where: suya, orderBy: { fecha: 'asc' }, include: { items: true } });
  igual(c.length, 2, 'dos compras de mercadería');
  igual(c[0]!.numero, 'F001-88', 'se respeta el número de la factura');
  igual(c[1]!.items[0]!.cantidad.toFixed(3), '20.000', 'la compra con producto trae su item');
});

await prueba('Una factura grande pagada en efectivo queda señalada para revisar bancarización', async () => {
  const f = await prisma.compra.findFirstOrThrow({ where: { ...suya, numero: 'F001-88' } });
  igual([f.comprobante, f.metodoPago, f.total.toFixed(2)], ['FACTURA', 'EFECTIVO', '2500.00']);
  cierto(/bancarizaci/i.test(f.notas), 'lo dice en la propia fila: ' + f.notas);
});

await prueba('Los proveedores salen de las compras, una sola vez por RUC', async () => {
  const p = await prisma.proveedor.findMany({ where: suya });
  igual(p.length, 1, 'el mismo RUC en dos compras es un solo proveedor');
  igual([p[0]!.nombre, p[0]!.documento], ['Distribuidora Puno', '20123456789']);
  const deuda = await prisma.cuentaPorPagar.findMany({ where: suya });
  igual([deuda.length, deuda[0]!.saldo.toFixed(2)], [1, '140.00'], 'lo que quedó debiendo');
});

await prueba('Volver a correrlo no duplica nada', async () => {
  const antes = await Promise.all([
    prisma.venta.count({ where: suya }), prisma.compra.count({ where: suya }),
    prisma.gasto.count({ where: suya }), prisma.producto.count({ where: suya }),
    prisma.proveedor.count({ where: suya }), prisma.empresa.count()
  ]);
  await prisma.$transaction(async (tx) => traspasarCuenta(tx, cuenta));
  const despues = await Promise.all([
    prisma.venta.count({ where: suya }), prisma.compra.count({ where: suya }),
    prisma.gasto.count({ where: suya }), prisma.producto.count({ where: suya }),
    prisma.proveedor.count({ where: suya }), prisma.empresa.count()
  ]);
  igual(despues, antes, 'segunda pasada: todo igual');
});

await prueba('El jsonb de la cuenta queda intacto: el traspaso no escribe en «cuentas»', async () => {
  const u = await prisma.usuario.findUniqueOrThrow({ where: { id: cuenta.id } });
  igual(u.negocio, null, 'esta cuenta de prueba nunca tuvo jsonb guardado, y sigue sin tenerlo');
  igual([u.plan, u.slug], ['radar', null], 'ni el plan ni el enlace de la cuenta se tocaron');
});

await cerrar();
cerrarCon('traspaso');
