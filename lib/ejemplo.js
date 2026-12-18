/* Un negocio inventado para probar el sistema sin escribir nada. Las fechas siguen al día de hoy.
 * Los RUC y DNI son de relleno (solo ceros y su número final): no son de nadie. */
import Contable from './contable';
import Ventas from './ventas';

export function ejemplo(hoy, motor) {
  const este = hoy.slice(0, 7), m = (n) => Contable.moverMes(este, n), dia = Number(hoy.slice(8));
  let id = 1;
  const compra = (mes, d, monto, nota, gasto, comprobante = 'factura', x = {}) => ({ id: id++, tipo: 'compra', monto, nota, gasto, comprobante, fecha: mes + '-' + d, ...x });
  let p = {
    cuentas: {}, docs: {},
    productos: [
      { id: 101, nombre: 'Chompa de alpaca', precio: 160, costo: 95, stock: 60, minimo: 4 },
      { id: 102, nombre: 'Manta tejida', precio: 220, costo: 130, stock: 45, minimo: 3 },
      { id: 103, nombre: 'Gorro', precio: 35, costo: 16, stock: 66, minimo: 10 },
      { id: 104, nombre: 'Bordado a pedido', precio: 50, costo: null, stock: null, minimo: 0 }
    ]
  };
  const hotel = { nombre: 'Hotel Ejemplo SAC', doc: '20000000001' }, agencia = { nombre: 'Agencia Ejemplo SAC', doc: '20000000010' };
  const vender = (mes, d, tipo, cliente, items, debe, cobro) => {
    if (mes === este && Number(d) > dia) return;
    const r = Ventas.emitir(p, { borrador: { tipo, cliente, debe, items: items.map(([q, cant]) => { const y = p.productos.find((z) => z.id === q); return { producto: q, nombre: y.nombre, precio: y.precio, cant }; }) }, fecha: mes + '-' + d, tasa: motor.tasaIgv(false, mes), id: 1000 + id++ });
    p = { ...p, ...r.cambios };
    if (cobro) { const l = p.cuentas[mes]; l[l.length - 1] = { ...l[l.length - 1], cobro: mes + '-' + cobro }; } // se fió y se cobró después
  };
  vender(m(-1), '04', 'factura', hotel, [[102, 20], [103, 20]], false, '19');
  vender(m(-1), '12', 'boleta', { nombre: 'Ana', doc: '' }, [[101, 4]]);
  vender(m(-1), '18', 'factura', agencia, [[101, 32]], false, '28');
  vender(m(-1), '26', 'boleta', { nombre: 'Luis', doc: '' }, [[103, 14], [104, 3]]);
  vender(m(-1), '28', 'boleta', { nombre: 'Marta', doc: '' }, [[104, 6]]); // el mes suma S/ 11 800, como en la propuesta: paga S/ 1 050
  vender(este, '02', 'boleta', { nombre: 'Ana', doc: '' }, [[101, 2], [103, 6]]);
  vender(este, '06', 'factura', hotel, [[102, 8]], true);
  vender(este, '10', 'boleta', { nombre: 'Luis', doc: '' }, [[103, 22]]);
  vender(este, '14', 'factura', agencia, [[101, 9]]);
  const sumar = (mes, l) => { p.cuentas = { ...p.cuentas, [mes]: (p.cuentas[mes] || []).concat(l.filter((e) => e.fecha <= hoy)) }; };
  sumar(m(-1), [compra(m(-1), '03', 4720, 'Lana de alpaca', 'mercaderia'), compra(m(-1), '10', 1180, 'Hilos', 'mercaderia'), compra(m(-1), '29', 180, 'Flete a Juliaca', 'transporte', 'ninguno')]);
  sumar(este, [compra(este, '03', 1180, 'Lana de alpaca', 'mercaderia'), compra(este, '08', 120, 'Flete a Juliaca', 'transporte', 'ninguno')]);
  const totales = { [m(-7)]: { ventas: 6300, compras: 3300 }, [m(-6)]: { ventas: 6800, compras: 3500 }, [m(-5)]: { ventas: 7200, compras: 3900 }, [m(-4)]: { ventas: 8100, compras: 4300 }, [m(-3)]: { ventas: 8800, compras: 4200 }, [m(-2)]: { ventas: 9900, compras: 5000 } };
  const pagado = (mes) => [mes, { declarado: true, fecha: Contable.moverMes(mes, 1) + '-18', total: motor.mesCompleto({ reg: 'RER', cuentas: {}, totales, saldos: {}, reducido: false }, mes).borrador.total }];
  return {
    caja: 1500,
    // El alquiler no se escribe: lo anota solo el contador automático, el 12 de cada mes
    fijos: [{ id: 9000, nota: 'Alquiler del puesto', monto: 450, gasto: 'local', comprobante: 'ninguno', dia: 12, desde: m(-1) }],
    hechos: { tipo_persona: 'natural', ventas_mes: 8000, pide_factura: 'si', compras_mes: 4000, activos_fijos: 20000, trabajadores: 2 }, regimen: null, regPago: 'RER', digito: 6, reducido: false, desde: m(-1),
    empresa: { nombre: 'Tejidos Rosa', ruc: '10000000006', rubro: 'artesania', ciudad: 'Puno', direccion: '' },
    ...p, saldos: {}, tareas: {},
    totales, estados: Object.fromEntries(Object.keys(totales).map(pagado))
  };
}
