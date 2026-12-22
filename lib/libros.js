/* Yanapa RUC · los libros, para la persona y para su contador: cuánto ganó y el libro diario de cada mes.
 * Cuentas de dos cifras del Plan Contable General Empresarial. Es un borrador: lo revisa un contador.
 * Sin red ni pantalla, se prueba en Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YanapaLibros = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CUENTAS = { 10: 'Efectivo', 12: 'Clientes por cobrar', 40: 'IGV', 42: 'Proveedores por pagar', 60: 'Compras de mercadería', 62: 'Personal', 63: 'Servicios (local, transporte)', 65: 'Otros gastos', 70: 'Ventas' };
  const DE_GASTO = { mercaderia: 60, local: 63, transporte: 63, personal: 62, otros: 65 };
  const r2 = function (x) { return Math.round((x + Number.EPSILON) * 100) / 100; };

  // Sin el IGV que se declara aparte. En el Nuevo RUS no se separa, y sin factura no se recupera
  function neto(e, reg, tasa) {
    const conIgv = reg !== 'NRUS' && (e.tipo === 'venta' || e.comprobante === 'factura');
    const base = conIgv ? r2(e.monto / (1 + (e.tipo === 'venta' ? tasa.venta : tasa.compra) / 100)) : e.monto;
    return { base: base, igv: r2(e.monto - base) };
  }

  // Un asiento por anotación: [{ fecha, glosa, lineas: [{ cuenta, nombre, debe, haber }] }]. Siempre cuadra
  function diario(entradas, reg, tasa) {
    return entradas.slice().sort(function (a, b) { return (a.fecha || '').localeCompare(b.fecha || ''); }).map(function (e) {
      const n = neto(e, reg, tasa), l = [];
      const poner = function (c, debe, haber) { if (debe || haber) l.push(e.resta ? { cuenta: c, nombre: CUENTAS[c], debe: haber, haber: debe } : { cuenta: c, nombre: CUENTAS[c], debe: debe, haber: haber }); };
      if (e.tipo === 'venta') { poner(e.debe ? 12 : 10, e.monto, 0); poner(40, 0, n.igv); poner(70, 0, n.base); }
      else { poner(DE_GASTO[e.gasto] || 65, n.base, 0); poner(40, n.igv, 0); poner(e.debe ? 42 : 10, 0, e.monto); }
      return { fecha: e.fecha, glosa: e.nota || (e.tipo === 'venta' ? 'Venta' : 'Compra'), lineas: l };
    });
  }

  /* Cuánto ganó en el mes. renta: la de su declaración, o la cuota del Nuevo RUS.
   * Es aproximado: cuenta la mercadería cuando se compra, no cuando se vende. */
  function resultado(entradas, reg, tasa, renta) {
    const x = { ventas: 0, mercaderia: 0, gastos: 0, sinComprobante: 0 };
    entradas.forEach(function (e) {
      const b = neto(e, reg, tasa).base * (e.resta ? -1 : 1);
      if (e.tipo === 'venta') x.ventas += b; else if (e.gasto === 'mercaderia') x.mercaderia += b; else x.gastos += b;
      // Sin comprobante, el gasto no se deduce de la renta (Ley del Impuesto a la Renta, art. 44, inciso j)
      if (e.tipo === 'compra' && e.comprobante === 'ninguno') x.sinComprobante += b;
    });
    ['ventas', 'mercaderia', 'gastos', 'sinComprobante'].forEach(function (k) { x[k] = r2(x[k]); });
    x.renta = r2(renta || 0);
    x.ganancia = r2(x.ventas - x.mercaderia - x.gastos - x.renta);
    return x;
  }

  // Con lo anotado en un mes: { diario, ...resultado }, o null. n: el negocio (lib/negocio.js)
  function delMes(motor, n, mes) {
    const entradas = (n.cuentas || {})[mes] || [];
    if (!entradas.length) return null;
    const tasa = { venta: motor.tasaIgv(n.reducido, mes), compra: motor.constantes.igv }, m = motor.mesCompleto(n, mes), b = m && !m.borrador.excedido ? m.borrador : null;
    return Object.assign({ diario: diario(entradas, n.reg, tasa) }, resultado(entradas, n.reg, tasa, !b ? 0 : n.reg === 'NRUS' ? b.total : b.liquidacion.renta));
  }

  /* La caja: entra lo cobrado y sale lo pagado, el día en que pasó. Lo que todavía se debe no se mueve.
   * inicial: lo que había al empezar (o null). Devuelve { meses: [{ mes, entra, sale }], saldo, movimientos } */
  function caja(cuentas, inicial) {
    const mov = [];
    Object.keys(cuentas || {}).forEach(function (k) {
      cuentas[k].forEach(function (e) {
        if (e.debe) return;
        const dia = e.cobro || e.fecha || k + '-01', m = (e.tipo === 'venta') !== !!e.resta ? e.monto : -e.monto;
        mov.push({ dia: dia, monto: r2(m), nota: e.nota || (e.tipo === 'venta' ? 'Venta' : 'Compra'), tipo: e.tipo });
      });
    });
    mov.sort(function (a, b) { return a.dia.localeCompare(b.dia); });
    const meses = {};
    mov.forEach(function (x) { const k = x.dia.slice(0, 7), m = meses[k] = meses[k] || { mes: k, entra: 0, sale: 0 }; if (x.monto > 0) m.entra = r2(m.entra + x.monto); else m.sale = r2(m.sale - x.monto); });
    const neto = mov.reduce(function (s, x) { return s + x.monto; }, 0);
    return { meses: Object.keys(meses).sort().map(function (k) { return meses[k]; }), saldo: inicial == null ? null : r2(inicial + neto), neto: r2(neto), movimientos: mov };
  }

  // El año, mes por mes: ventas, compras y ganancia (si hay anotaciones). meses: claves AAAA-MM
  function anio(motor, n, meses) {
    return meses.map(function (k) {
      const r = delMes(motor, n, k), m = motor.mesCompleto(n, k);
      return { mes: k, ventas: m ? m.totales.ventas : null, compras: m ? m.totales.compras : null, ganancia: r ? r.ganancia : null };
    });
  }

  /* Qué libros te tocan: por régimen, y en el RMT y el Régimen General por tus ingresos del año en UIT.
   * d: datos.libros_obligatorios. Devuelve { libros: [...], tramo } */
  function obligatorios(d, reg, ingresosAnio, uit) {
    if (reg === 'NRUS') return { libros: d.NRUS, tramo: null };
    if (reg === 'RER') return { libros: d.RER, tramo: null };
    const u = (ingresosAnio || 0) / uit;
    const t = d.por_ingresos.find(function (x) { return x.hasta_uit == null || u <= x.hasta_uit; });
    return { libros: t.libros, tramo: t.hasta_uit };
  }

  /* Un registro de ventas o de compras, como lo pide SUNAT: una fila por comprobante, con su base y su IGV.
   * docs: los comprobantes emitidos aquí, para poner la serie, el número y el cliente. */
  function registro(entradas, tipo, reg, tasa, docs) {
    return (entradas || []).filter(function (e) { return e.tipo === tipo; })
      .slice().sort(function (a, b) { return (a.fecha || '').localeCompare(b.fecha || ''); })
      .map(function (e) {
        const n = neto(e, reg, tasa), d = (docs || []).find(function (x) { return x.id === e.id; }), s = e.resta ? -1 : 1;
        return {
          fecha: e.fecha,
          comprobante: e.resta ? 'Nota de crédito' : { boleta: 'Boleta', ticket: 'Ticket', factura: 'Factura', ninguno: 'Sin comprobante' }[e.comprobante] || e.comprobante,
          numero: d ? d.serie + '-' + d.numero : e.num || '',
          quien: (d && d.cliente && d.cliente.nombre) || e.nota || '',
          doc: (d && d.cliente && d.cliente.doc) || e.ruc || '',
          base: r2(n.base * s), igv: r2(n.igv * s), total: r2(e.monto * s)
        };
      });
  }

  // Suma de un registro, para el pie de la tabla
  function sumar(filas) {
    return filas.reduce(function (t, f) { return { base: r2(t.base + f.base), igv: r2(t.igv + f.igv), total: r2(t.total + f.total) }; }, { base: 0, igv: 0, total: 0 });
  }

  return { CUENTAS: CUENTAS, obligatorios: obligatorios, registro: registro, sumar: sumar, diario: diario, resultado: resultado, delMes: delMes, caja: caja, anio: anio };
});
