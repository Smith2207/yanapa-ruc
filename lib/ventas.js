/* Yanapa RUC · vender: arma la boleta o la factura, la numera, la anota como venta y descuenta los productos.
 * Hoy todo comprobante es de PRUEBA: no se envía a SUNAT y no tiene valor. El envío real irá por una empresa autorizada.
 * Sin red ni pantalla, se prueba en Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YanapaVentas = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SERIES = { boleta: 'B001', factura: 'F001' };
  const NOMBRES = { boleta: 'Boleta de venta', factura: 'Factura' };
  const TOPE_SIN_DATOS = 700; // desde aquí la boleta lleva los datos del cliente (data/reglas.json, fuente boleta_datos)
  const MAX_ITEMS = 30, MAX_MES = 500;
  const r2 = function (x) { return Math.round((x + Number.EPSILON) * 100) / 100; };

  // El último número del RUC sale de los otros diez
  function rucValido(x) {
    if (!/^(10|15|16|17|20)\d{9}$/.test(x || '')) return false;
    const s = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce(function (a, p, i) { return a + p * Number(x[i]); }, 0);
    return (11 - s % 11) % 10 === Number(x[10]);
  }
  const dniValido = function (x) { return /^\d{8}$/.test(x || ''); };

  // items: [{ producto, nombre, cant, precio }], con el precio final. tasa: el IGV en %, o null en el Nuevo RUS
  function cuenta(items, tasa) {
    const total = r2(items.reduce(function (a, i) { return a + r2(i.cant * i.precio); }, 0));
    const base = tasa ? r2(total / (1 + tasa / 100)) : total;
    return { total: total, base: base, igv: r2(total - base) };
  }

  function siguiente(docs, tipo) {
    let n = 0;
    Object.keys(docs || {}).forEach(function (m) { docs[m].forEach(function (d) { if (d.tipo === tipo && d.numero > n) n = d.numero; }); });
    return { serie: SERIES[tipo], numero: n + 1 };
  }
  const codigo = function (d) { return d.serie + '-' + d.numero; };

  // Qué falta para emitir: { campo, texto } o null. b: { tipo, items, cliente: { nombre, doc }, debe }
  function revisar(b, empresa, nrus) {
    const falta = function (campo, texto) { return { campo: campo, texto: texto }; };
    const items = b.items || [], c = b.cliente || {};
    if (!SERIES[b.tipo]) return falta('tipo', 'Elige boleta o factura.');
    if (!items.length) return falta('items', 'Agrega lo que vendiste.');
    if (items.length > MAX_ITEMS) return falta('items', 'Son muchos productos para un solo comprobante.');
    if (items.some(function (i) { return !String(i.nombre || '').trim() || !(i.cant > 0) || !(i.precio > 0); })) return falta('items', 'A un producto le falta el nombre, la cantidad o el precio.');
    if (b.tipo === 'factura' && nrus) return falta('tipo', 'En el Nuevo RUS no puedes dar facturas.');
    if (!empresa || !rucValido(empresa.ruc) || !empresa.nombre) return falta('empresa', 'Falta el RUC y el nombre de tu negocio.');
    if (b.tipo === 'factura') {
      if (!rucValido(c.doc)) return falta('doc', 'Ese RUC no es correcto. Revisa los 11 números.');
      if (!String(c.nombre || '').trim()) return falta('nombre', 'Escribe el nombre o la empresa del cliente.');
    } else {
      if (c.doc && !dniValido(c.doc)) return falta('doc', 'El DNI tiene 8 números.');
      if (cuenta(items, null).total > TOPE_SIN_DATOS && (!dniValido(c.doc) || !String(c.nombre || '').trim())) return falta('doc', 'Pasa de S/ 700: la boleta lleva el nombre y el DNI del cliente.');
    }
    return null;
  }

  /* Emite y anota. p: { cuentas, docs, productos }. x: { borrador, fecha, tasa, id }
   * Devuelve lo que cambia en el negocio y el comprobante. */
  function emitir(p, x) {
    const b = x.borrador, mes = x.fecha.slice(0, 7), n = siguiente(p.docs, b.tipo), c = b.cliente || {};
    if (((p.cuentas || {})[mes] || []).length >= MAX_MES) return null;
    const items = b.items.map(function (i) { return Object.assign({ nombre: String(i.nombre).trim().slice(0, 60), cant: i.cant, precio: r2(i.precio) }, i.producto ? { producto: i.producto } : {}); });
    const k = cuenta(items, x.tasa), nombre = String(c.nombre || '').trim().slice(0, 80);
    const doc = { id: x.id, tipo: b.tipo, serie: n.serie, numero: n.numero, fecha: x.fecha, cliente: { nombre: nombre, doc: c.doc || '' }, items: items, total: k.total, base: k.base, igv: k.igv, tasa: x.tasa || 0, prueba: true };
    const entrada = Object.assign({ id: x.id, tipo: 'venta', comprobante: b.tipo, monto: k.total, nota: (nombre || items[0].nombre).slice(0, 40), fecha: x.fecha, doc: true }, b.debe ? { debe: true } : {});
    const cuentas = Object.assign({}, p.cuentas), docs = Object.assign({}, p.docs);
    cuentas[mes] = (cuentas[mes] || []).concat(entrada);
    docs[mes] = (docs[mes] || []).concat(doc);
    return { cambios: { cuentas: cuentas, docs: docs, productos: mover(p.productos, items, -1) }, doc: doc };
  }

  // Anula: el comprobante se queda con su número, pero ya no suma como venta y los productos vuelven
  function anular(p, id) {
    const mes = Object.keys(p.docs || {}).find(function (m) { return p.docs[m].some(function (d) { return d.id === id; }); });
    const doc = mes && p.docs[mes].find(function (d) { return d.id === id; });
    if (!doc || doc.anulado) return null;
    const docs = Object.assign({}, p.docs), cuentas = Object.assign({}, p.cuentas);
    docs[mes] = docs[mes].map(function (d) { return d.id === id ? Object.assign({}, d, { anulado: true }) : d; });
    const quedan = (cuentas[mes] || []).filter(function (e) { return e.id !== id; });
    if (quedan.length) cuentas[mes] = quedan; else delete cuentas[mes];
    return { docs: docs, cuentas: cuentas, productos: mover(p.productos, doc.items, 1) };
  }

  // Suma o resta existencias. Los servicios (stock null) no se cuentan
  /* A cuánto vender para ganar lo que quiere. costo: lo que le cuesta reponerlo (sin IGV si tiene factura).
   * margen: el porcentaje del precio que quiere que le quede, no lo que le suma al costo.
   * Devuelve { precio, conIgv, deja } o null si no alcanzan los datos. */
  function precioSugerido(costo, margen, igv) {
    if (!(costo > 0) || !(margen >= 0) || margen >= 95) return null;
    const precio = r2(costo / (1 - margen / 100));
    return { precio: precio, conIgv: r2(precio * (1 + (igv || 0) / 100)), deja: r2(precio - costo) };
  }

  /* Costo promedio ponderado: mezcla lo que ya tenía con lo que acaba de comprar.
   * Es lo que usa cualquier sistema de inventario para no mentirle a la ganancia. */
  function costoPromedio(q, cant, costoNuevo) {
    if (!(cant > 0) || !(costoNuevo >= 0)) return null;
    const tenia = q.stock != null && q.stock > 0 && q.costo != null ? q.stock : 0;
    if (!tenia) return r2(costoNuevo);
    return r2((tenia * q.costo + cant * costoNuevo) / (tenia + cant));
  }

  function mover(productos, items, signo) {
    return (productos || []).map(function (q) {
      if (q.stock == null) return q;
      const n = items.filter(function (i) { return i.producto === q.id; }).reduce(function (a, i) { return a + i.cant; }, 0);
      return n ? Object.assign({}, q, { stock: r2(q.stock + signo * n) }) : q;
    });
  }

  const todos = function (docs) { return Object.keys(docs || {}).sort().reduce(function (a, m) { return a.concat(docs[m]); }, []).filter(function (d) { return !d.anulado; }); };

  // Los clientes salen de los comprobantes: quien más compró, primero
  function clientes(docs, cuentas) {
    const deben = {};
    Object.keys(cuentas || {}).forEach(function (m) { cuentas[m].forEach(function (e) { if (e.doc && e.debe) deben[e.id] = e.monto; }); });
    const l = {};
    todos(docs).forEach(function (d) {
      if (!d.cliente.nombre) return;
      const k = d.cliente.doc || d.cliente.nombre.toLowerCase();
      const c = l[k] = l[k] || { nombre: d.cliente.nombre, doc: d.cliente.doc, total: 0, veces: 0, debe: 0, ultima: '' };
      c.nombre = d.cliente.nombre; c.total = r2(c.total + d.total); c.veces++; c.debe = r2(c.debe + (deben[d.id] || 0)); if (d.fecha > c.ultima) c.ultima = d.fecha;
    });
    return Object.keys(l).map(function (k) { return l[k]; }).sort(function (a, b) { return b.total - a.total; });
  }

  // Lo más vendido. mes: solo ese mes; sin él, todo
  function masVendidos(docs, mes, productos) {
    const l = {}, costo = {};
    (productos || []).forEach(function (q) { if (q.costo != null) costo[q.id] = q.costo; });
    todos(mes ? { x: (docs || {})[mes] || [] } : docs).forEach(function (d) {
      d.items.forEach(function (i) {
        const k = i.producto || i.nombre.toLowerCase(), x = l[k] = l[k] || { nombre: i.nombre, cant: 0, monto: 0, costo: 0, margen: null };
        x.cant = r2(x.cant + i.cant);
        x.monto = r2(x.monto + i.cant * i.precio);
        // Lo que deja: el precio menos lo que cuesta reponerlo. Sin costo escrito, no se inventa
        if (costo[i.producto] != null) { x.costo = r2(x.costo + i.cant * costo[i.producto]); x.margen = r2(x.monto - x.costo); }
      });
    });
    return Object.keys(l).map(function (k) { return l[k]; }).sort(function (a, b) { return b.monto - a.monto; });
  }

  /* Cuántos vende al día de un producto, en los últimos 30 días. Necesita ventas en dos días distintos:
   * con una sola no se sabe el ritmo. Devuelve null si no alcanza. */
  function ritmo(q, docs, hoy) {
    const desde = new Date(Date.parse(hoy + 'T00:00:00Z') - 29 * 864e5).toISOString().slice(0, 10);
    let n = 0, primero = hoy; const dias = {};
    todos(docs).forEach(function (d) { if (d.fecha < desde || d.fecha > hoy) return; d.items.forEach(function (i) { if (i.producto === q.id) { n += i.cant; dias[d.fecha] = true; if (d.fecha < primero) primero = d.fecha; } }); });
    return Object.keys(dias).length < 2 ? null : n / ((Date.parse(hoy) - Date.parse(primero)) / 864e5 + 1);
  }
  // Para cuántos días alcanza un producto, a ese ritmo
  function dura(q, docs, hoy) {
    const r = q.stock == null ? null : ritmo(q, docs, hoy);
    return r ? Math.max(0, Math.floor(q.stock / r)) : null;
  }

  // Lo que conviene reponer: se acabó, llegó al mínimo o no alcanza para una semana
  function reponer(productos, docs, hoy) {
    return (productos || []).filter(function (q) { return q.stock != null; }).map(function (q) { return { producto: q, dias: dura(q, docs, hoy) }; })
      .filter(function (x) { return x.producto.stock <= 0 || x.producto.stock <= (x.producto.minimo || 0) || (x.dias !== null && x.dias <= 7); })
      .sort(function (a, b) { return (a.producto.stock <= 0 ? -1 : a.dias == null ? 99 : a.dias) - (b.producto.stock <= 0 ? -1 : b.dias == null ? 99 : b.dias); });
  }

  /* Kárdex: cada entrada y salida de un producto, de la más nueva a la más vieja, con lo que quedaba después.
   * Sale de las boletas y facturas (salidas) y de las compras que sumaron a ese producto (entradas). */
  function kardex(q, docs, cuentas) {
    const l = [];
    todos(docs).forEach(function (d) { d.items.forEach(function (i) { if (i.producto === q.id) l.push({ fecha: d.fecha, cant: -i.cant, nota: codigo(d) + (d.cliente.nombre ? ' · ' + d.cliente.nombre : '') }); }); });
    Object.keys(cuentas || {}).forEach(function (k) { cuentas[k].forEach(function (e) { if (e.tipo === 'compra' && e.producto === q.id) l.push({ fecha: e.fecha, cant: e.cant, nota: e.nota || 'Compra' }); }); });
    l.sort(function (a, b) { return b.fecha.localeCompare(a.fecha); });
    let queda = q.stock;
    return l.map(function (m) { const x = Object.assign({}, m, { queda: queda == null ? null : r2(queda) }); if (queda != null) queda -= m.cant; return x; });
  }

  return { kardex: kardex, precioSugerido: precioSugerido, costoPromedio: costoPromedio, SERIES: SERIES, NOMBRES: NOMBRES, TOPE_SIN_DATOS: TOPE_SIN_DATOS, MAX_ITEMS: MAX_ITEMS, rucValido: rucValido, dniValido: dniValido, cuenta: cuenta, siguiente: siguiente, codigo: codigo, revisar: revisar, emitir: emitir, anular: anular, mover: mover, clientes: clientes, masVendidos: masVendidos, ritmo: ritmo, dura: dura, reponer: reponer };
});
