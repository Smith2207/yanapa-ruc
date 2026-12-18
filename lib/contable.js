/* Yanapa RUC · la contabilidad del negocio: cuánto entró, cuánto salió, qué falta cobrar y qué conviene revisar.
 * Sale de lo que la persona anotó y de los mismos cálculos que su declaración (lib/engine.js). Sin red, se prueba en Node.
 * n: { reg, cuentas, totales, saldos, reducido } */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YanapaContable = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const GASTOS = { mercaderia: 'Mercadería', local: 'Local, luz y agua', personal: 'Personal', transporte: 'Transporte', otros: 'Otros gastos' };
  const r2 = function (x) { return Math.round(x * 100) / 100; };
  const signo = function (e) { return e.resta ? -e.monto : e.monto; };

  function moverMes(clave, n) {
    const x = Number(clave.slice(0, 4)) * 12 + Number(clave.slice(5)) - 1 + n;
    return Math.floor(x / 12) + '-' + String(x % 12 + 1).padStart(2, '0');
  }

  /* Un mes en pocos números, o null si no hay nada anotado.
   * queda: lo que sobra después de las compras y de lo que se paga a SUNAT. No es la ganancia contable: es caja aproximada. */
  function mes(motor, n, clave) {
    const entradas = (n.cuentas || {})[clave] || [];
    const m = motor.mesCompleto(n, clave);
    const escrito = (n.totales || {})[clave];
    if (!m && !entradas.length && !escrito) return null;
    const ventas = m ? m.totales.ventas : 0, compras = m ? m.totales.compras : (escrito && escrito.compras) || 0;
    const sunat = m && !m.borrador.excedido ? m.borrador.total : null;
    const suma = function (f) { return r2(Math.max(0, entradas.filter(f).reduce(function (a, e) { return a + signo(e); }, 0))); };
    const gastos = Object.keys(GASTOS).concat('').map(function (k) { return { id: k, nombre: GASTOS[k] || 'Sin clasificar', monto: suma(function (e) { return e.tipo === 'compra' && (e.gasto || '') === k; }) }; })
      .filter(function (g) { return g.monto > 0; }).sort(function (a, b) { return b.monto - a.monto; });
    return {
      clave: clave, ventas: ventas, compras: compras, sunat: sunat, queda: r2(ventas - compras - (sunat || 0)),
      anotaciones: entradas.length, gastos: gastos,
      sinFactura: suma(function (e) { return e.tipo === 'compra' && e.comprobante !== 'factura'; })
    };
  }

  // Los últimos meses, del más antiguo al más nuevo. Un mes sin anotar va con null: no se inventa un cero
  function serie(motor, n, hasta, cuantos) {
    const l = [];
    for (let i = cuantos - 1; i >= 0; i--) { const k = moverMes(hasta, -i); l.push({ clave: k, dato: mes(motor, n, k) }); }
    return l;
  }

  // Lo que falta cobrar y lo que falta pagar, de todos los meses
  function deudas(cuentas) {
    const l = [];
    Object.keys(cuentas || {}).sort().forEach(function (k) { cuentas[k].forEach(function (e) { if (e.debe) l.push(Object.assign({ mes: k }, e)); }); });
    const de = function (t) { return l.filter(function (e) { return e.tipo === t; }); };
    const sumar = function (x) { return r2(x.reduce(function (a, e) { return a + e.monto; }, 0)); };
    return { porCobrar: sumar(de('venta')), porPagar: sumar(de('compra')), nCobrar: de('venta').length, nPagar: de('compra').length };
  }

  /* Cómo va la declaración de un mes:
   * pagada · vencida (con o sin datos) · lista (calculada, falta presentarla) · falta (sin ventas anotadas) · curso (el mes no termina) */
  function estado(motor, n, clave, d) {
    const m = motor.mesCompleto(n, clave), b = m && !m.borrador.excedido ? m.borrador : null;
    const tipo = (d.estados || {})[clave] ? 'pagada' : (d.atrasos || []).some(function (a) { return a.clave === clave; }) ? 'vencida'
      : clave >= d.hoy.slice(0, 7) ? 'curso' : b ? 'lista' : 'falta';
    return { tipo: tipo, total: b ? b.total : null, excedido: !!m && !!m.borrador.excedido };
  }

  /* Lo que un contador miraría primero. Cada aviso sale de un dato anotado; si no hay datos, no opina.
   * d: { hoy, estados, atrasos, digito }. Devuelve [{ id, tono, texto, ir, accion }], lo más urgente primero. */
  function revisar(motor, n, d) {
    const l = [], este = d.hoy.slice(0, 7), pasado = moverMes(este, -1), K = motor.constantes;
    const a = mes(motor, n, este), p = mes(motor, n, pasado), S = function (x) { return 'S/ ' + Math.round(x).toString().replace(/\B(?=(\d{3})+$)/g, ' '); };
    const aviso = function (id, tono, texto, ir, accion) { l.push({ id: id, tono: tono, texto: texto, ir: ir, accion: accion }); };

    if (d.digito == null) aviso('digito', 'aviso', 'Falta tu RUC. Con él te digo tus fechas.', 'cuenta', 'Escribirlo');
    const ultimo = a || p;
    if (ultimo && motor.mesCompleto(n, ultimo.clave) && motor.mesCompleto(n, ultimo.clave).borrador.excedido) aviso('excedido', 'peligro', 'Pasaste el límite mensual del Nuevo RUS. Te toca cambiar de régimen.', 'regimen', 'Ver cuál me toca');
    const anio = motor.acumulado(n, este.slice(0, 4));
    if (anio.pct != null && anio.pct >= 80) aviso('limite', anio.pct >= 100 ? 'peligro' : 'aviso', (anio.pct >= 100 ? 'Pasaste' : 'Vas en el ' + Math.floor(anio.pct) + ' % de') + (anio.pct >= 100 ? ' el' : 'l') + ' límite del año de tu régimen.', 'riesgo', 'Ver el límite');
    if (n.reg !== 'NRUS') {
      const x = a && a.sinFactura > 0 ? a : p;
      if (x && x.anotaciones && x.sinFactura > 0 && x.compras > 0 && x.sinFactura / x.compras >= 0.2) {
        aviso('factura', 'aviso', S(x.sinFactura) + ' de tus compras no tienen factura. Con factura, hasta ' + S(x.sinFactura * K.igv / (100 + K.igv)) + ' bajarían tu IGV.', 'compras', 'Ver mis compras');
      }
    }
    // Bancarización: una factura de S/ 2 000 o más pagada en efectivo no da crédito fiscal
    const efectivo = ((n.cuentas || {})[este] || []).filter(function (e) { return e.tipo === 'compra' && e.comprobante === 'factura' && e.efectivo && e.monto >= K.bancarizacion; });
    if (efectivo.length) aviso('efectivo', 'aviso', 'Pagaste en efectivo ' + S(efectivo.reduce(function (x, e) { return x + e.monto; }, 0)) + ' con factura. Desde ' + S(K.bancarizacion) + ', su IGV solo baja tu impuesto si pagas por banco.', 'compras', 'Ver mis compras');
    const deben = deudas(n.cuentas);
    if (deben.porCobrar > 0) aviso('cobrar', 'info', (deben.nCobrar === 1 ? 'Un cliente te debe ' : 'Tienes ' + deben.nCobrar + ' ventas por cobrar: ') + S(deben.porCobrar) + '.', 'ventas:deben', 'Ver quién');
    if (deben.porPagar > 0) aviso('pagar', 'info', 'Debes ' + S(deben.porPagar) + ' de compras.', 'compras:debo', 'Ver');
    const pp = mes(motor, n, moverMes(este, -2));
    if (p && pp && pp.ventas > 0 && Math.abs(p.ventas / pp.ventas - 1) >= 0.2) {
      const c = Math.round((p.ventas / pp.ventas - 1) * 100);
      aviso('ventas', c < 0 ? 'aviso' : 'ok', 'El mes pasado vendiste ' + Math.abs(c) + ' % ' + (c < 0 ? 'menos' : 'más') + ' que el anterior.', null, null);
    }
    if (p && p.ventas > 0 && p.compras > p.ventas) aviso('perdida', 'aviso', 'El mes pasado compraste más de lo que vendiste.', null, null);
    if (!a && Number(d.hoy.slice(8)) >= 5) aviso('anotar', 'info', 'Este mes aún no anotas nada.', 'vender', 'Hacer una venta');
    const orden = { peligro: 0, aviso: 1, info: 2, ok: 3 };
    return l.map(function (x, i) { return [x, i]; }).sort(function (x, y) { return orden[x[0].tono] - orden[y[0].tono] || x[1] - y[1]; }).map(function (x) { return x[0]; });
  }

  /* En qué régimen está: el que la persona dijo o, si no lo sabe, el que sale de sus respuestas.
   * Devuelve { estado: 'completo', regimen, nombre, … }, igual que el sistema experto. */
  const NOMBRE_REG = { NRUS: 'Nuevo RUS', RER: 'RER', RMT: 'RMT', RG: 'Régimen General' };
  function regimenDe(motor, d) {
    if (!d || !d.hechos) return null;
    if (NOMBRE_REG[d.regimen]) {
      // Dicho por la persona: no hay reglas que explicar, pero sí sus comprobantes y, en el Nuevo RUS, la cuota
      const clave = d.regimen === 'RER' ? 'RER_RMT' : d.regimen, info = motor.datos.regimenes[clave];
      const v = d.hechos.ventas_mes != null ? d.hechos.ventas_mes : 1000;
      const c = clave === 'NRUS' ? motor.evaluar({ tipo_persona: 'natural', ventas_mes: Math.min(v, 8000), pide_factura: 'no', compras_mes: 0, activos_fijos: 0, trabajadores: 1 }) : {};
      return { estado: 'completo', regimen: clave, nombre: NOMBRE_REG[d.regimen], dicho: true, comprobantes: info.comprobantes, cuota: c.cuota, categoria: c.categoria, notas: [], fichas: [], explicacion: [{ id: 'dicho', hecho: 'dicho', texto: 'Es el que nos dijiste. Si crece tu negocio, revísalo.' }] };
    }
    const r = motor.evaluar(d.hechos);
    return r && r.estado === 'completo' ? r : null;
  }

  /* Gastos fijos: lo que se paga igual cada mes (alquiler, luz, sueldo) se anota solo, el día que toca.
   * fijos: [{ id, nota, monto, gasto, comprobante, dia, desde }]. Devuelve las anotaciones que faltan hasta hoy,
   * una por mes, sin repetir las que ya están (llevan fijo: id). Si el mes es corto, va el último día. */
  function fijosPendientes(fijos, cuentas, hoy) {
    const l = [], este = hoy.slice(0, 7);
    (fijos || []).forEach(function (f) {
      for (let k = f.desde, i = 0; k <= este && i < 24; k = moverMes(k, 1), i++) {
        const ultimo = new Date(Date.UTC(Number(k.slice(0, 4)), Number(k.slice(5)), 0)).getUTCDate();
        const fecha = k + '-' + String(Math.min(f.dia, ultimo)).padStart(2, '0');
        if (fecha > hoy || ((cuentas || {})[k] || []).some(function (e) { return e.fijo === f.id; })) continue;
        l.push({ mes: k, entrada: Object.assign({ id: f.id + (i + 1) / 1000, tipo: 'compra', comprobante: f.comprobante, monto: f.monto, nota: f.nota, fecha: fecha, fijo: f.id }, f.gasto ? { gasto: f.gasto } : {}) });
      }
    });
    return l;
  }

  // Para el aviso por correo: lo que guardó en su cuenta, con el monto ya calculado. null si no alcanza para saberlo
  function paraAviso(motor, guardado, clave) {
    const r = regimenDe(motor, guardado);
    if (!r) return null;
    if ((guardado.estados || {})[clave]) return { pagado: true };
    const reg = r.regimen === 'RER_RMT' ? guardado.regPago : r.regimen;
    const m = motor.mesCompleto({ reg: reg, cuentas: guardado.cuentas, totales: guardado.totales, saldos: guardado.saldos, reducido: guardado.reducido }, clave);
    return !m ? { falta: true } : m.borrador.excedido ? null : { total: m.borrador.total };
  }

  return { fijosPendientes: fijosPendientes, GASTOS: GASTOS, NOMBRE_REG: NOMBRE_REG, regimenDe: regimenDe, moverMes: moverMes, mes: mes, serie: serie, deudas: deudas, estado: estado, revisar: revisar, paraAviso: paraAviso };
});
