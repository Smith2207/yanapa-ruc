/* Yanapa RUC · lee comprobantes electrónicos (XML UBL 2.1 de SUNAT, sueltos o dentro de un .zip)
 *
 * Todo pasa en el dispositivo: los archivos no se envían. De cada uno se toma solo la serie y el número, la fecha,
 * el total y el IGV. El RUC, los nombres y los productos no se leen.
 * Lo que no calza con la cuenta de Yanapa (dólares, exonerados, otra tasa) no se suma: se dice cuál fue y por qué.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YanapaComprobantes = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MAX_XML = 2000000, MAX_ZIP = 20000000, MAX_ARCHIVOS = 300, MAX_MES = 500;

  /* XML → { nombre, hijos, texto }, sin prefijos (cbc:, cac:). No resuelve entidades propias ni direcciones externas. */
  function arbol(xml) {
    const re = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<(\/?)([\w.-]+:)?([\w.-]+)((?:"[^"]*"|'[^']*'|[^'">])*)>|([^<]+)/g;
    const raiz = { nombre: '', hijos: [], texto: '' }, pila = [raiz];
    let m;
    while ((m = re.exec(xml))) {
      const aqui = pila[pila.length - 1];
      if (m[4]) {
        if (m[2]) { if (pila.length < 2 || aqui.nombre !== m[4]) return null; pila.pop(); } else {
          const n = { nombre: m[4], hijos: [], texto: '' };
          aqui.hijos.push(n);
          if (!/\/$/.test(m[5])) pila.push(n);
          if (pila.length > 60) return null;
        }
      } else if (m[1] || m[6]) aqui.texto += m[1] || m[6];
    }
    return pila.length === 1 ? raiz.hijos[0] || null : null;
  }
  const hijos = function (n, nombre) { return n ? n.hijos.filter(function (h) { return h.nombre === nombre; }) : []; };
  const dato = function (n, ruta) {
    const x = ruta.split('/').reduce(function (a, p) { return hijos(a, p)[0]; }, n);
    return x ? x.texto.trim() : '';
  };
  const monto = function (t) { return /^\d{1,12}(\.\d{1,10})?$/.test(t) ? Math.round(Number(t) * 100) / 100 : null; };

  // Un XML → { tipo, numero, fecha, moneda, total, igv }, { aparte: true } si es solo la constancia de SUNAT, o null
  function leerXML(xml) {
    if (typeof xml !== 'string' || xml.length > MAX_XML || /<!DOCTYPE|<!ENTITY/i.test(xml)) return null;
    const r = arbol(xml.replace(/^﻿/, ''));
    if (!r) return null;
    if (r.nombre === 'ApplicationResponse') return { aparte: true };
    const numero = dato(r, 'ID').toUpperCase(), fecha = dato(r, 'IssueDate');
    const tipo = r.nombre === 'Invoice' ? { '01': 'factura', '03': 'boleta' }[dato(r, 'InvoiceTypeCode')]
      : r.nombre === 'CreditNote' || r.nombre === 'DebitNote' ? (numero[0] === 'B' || /^EB/.test(numero) ? 'boleta' : 'factura') : null;
    const total = monto(dato(r, (r.nombre === 'DebitNote' ? 'RequestedMonetaryTotal' : 'LegalMonetaryTotal') + '/PayableAmount'));
    if (!tipo || total === null || !/^[A-Z0-9]{4}-\d{1,8}$/.test(numero) || !/^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(fecha)) return null;
    let igv = 0;
    hijos(r, 'TaxTotal').forEach(function (t) {
      hijos(t, 'TaxSubtotal').forEach(function (s) { if (dato(s, 'TaxCategory/TaxScheme/ID') === '1000') igv += monto(dato(s, 'TaxAmount')) || 0; });
    });
    return { tipo: tipo, numero: numero, fecha: fecha, moneda: dato(r, 'DocumentCurrencyCode'), total: total, igv: Math.round(igv * 100) / 100, resta: r.nombre === 'CreditNote' };
  }

  function aTexto(bytes) {
    const cabeza = new TextDecoder('latin1').decode(bytes.subarray(0, 120)), c = (cabeza.match(/encoding=["']([\w-]+)["']/i) || [])[1] || 'utf-8';
    try { return new TextDecoder(c).decode(bytes); } catch (e) { return new TextDecoder().decode(bytes); }
  }

  // Descomprime con un tope: un .zip tramposo no puede llenar la memoria
  async function inflar(bytes) {
    const lector = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), partes = [];
    let n = 0;
    for (;;) {
      const r = await lector.read();
      if (r.done) break;
      n += r.value.length;
      if (n > MAX_XML) { lector.cancel().catch(function () {}); throw new Error('grande'); }
      partes.push(r.value);
    }
    const todo = new Uint8Array(n);
    let i = 0;
    partes.forEach(function (p) { todo.set(p, i); i += p.length; });
    return todo;
  }

  async function abrirZip(bytes) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), salida = [];
    let fin = bytes.length - 22;
    while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin--;
    if (fin < 0) throw new Error('zip');
    let p = v.getUint32(fin + 16, true);
    const cuantos = v.getUint16(fin + 10, true);
    for (let i = 0; i < cuantos && salida.length < MAX_ARCHIVOS; i++) {
      if (v.getUint32(p, true) !== 0x02014b50) throw new Error('zip');
      const metodo = v.getUint16(p + 10, true), largo = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), en = v.getUint32(p + 42, true);
      const nombre = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nl));
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
      if (!/\.xml$/i.test(nombre) || /(^|\/)(\._|__MACOSX)/.test(nombre)) continue;
      const ini = en + 30 + v.getUint16(en + 26, true) + v.getUint16(en + 28, true), datos = bytes.subarray(ini, ini + largo);
      try { salida.push({ nombre: nombre, bytes: metodo === 0 ? datos : metodo === 8 ? await inflar(datos) : null }); } catch (e) { salida.push({ nombre: nombre, bytes: null }); }
    }
    return salida;
  }

  // Archivos del navegador ({ name, size, arrayBuffer() }) → [{ nombre, doc }]. doc: null si no se pudo leer
  async function leerArchivos(archivos) {
    const salida = [];
    for (const f of Array.from(archivos).slice(0, MAX_ARCHIVOS)) {
      let dentro = [{ nombre: f.name, bytes: null }];
      try {
        if (f.size <= MAX_ZIP) {
          const b = new Uint8Array(await f.arrayBuffer());
          dentro = b[0] === 0x50 && b[1] === 0x4b ? await abrirZip(b) : [{ nombre: f.name, bytes: b }];
          if (!dentro.length) dentro = [{ nombre: f.name, bytes: null }];
        }
      } catch (e) { /* queda como no leído */ }
      dentro.forEach(function (x) { if (salida.length < MAX_ARCHIVOS) salida.push({ nombre: x.nombre.split('/').pop(), doc: x.bytes && leerXML(aTexto(x.bytes)) }); });
    }
    return salida;
  }

  /* Decide qué se anota. opc: { tipo: 'venta'|'compra', nrus, tasa(mes), igv, hoy, cuentas, totales }
   * → { nuevas: [{ mes, entrada }], meses: [mes], repetidos, omitidos: [{ nombre, motivo }], reemplaza: [mes] } */
  function preparar(leidos, opc) {
    const r = { nuevas: [], meses: [], repetidos: 0, omitidos: [], reemplaza: [] }, vistos = {}, porMes = {};
    const desde = Number(opc.hoy.slice(0, 4)) - 1 + opc.hoy.slice(4, 7); // lo mismo que guarda la copia: un año y el mes en curso
    const clave = function (tipo, nota, fecha, m, resta) { return [tipo, nota, fecha, m, resta ? 1 : 0].join('|'); };
    Object.keys(opc.cuentas || {}).forEach(function (mes) {
      porMes[mes] = opc.cuentas[mes].length;
      opc.cuentas[mes].forEach(function (e) { vistos[clave(e.tipo, e.nota, e.fecha, e.monto, e.resta)] = true; });
    });
    leidos.forEach(function (x, i) {
      const d = x.doc, no = function (motivo) { r.omitidos.push({ nombre: d && d.numero ? d.numero : x.nombre, motivo: motivo }); };
      if (!d) return no('no es una factura, boleta o nota electrónica que pueda leer');
      if (d.aparte) return; // la constancia de SUNAT que viene junto al comprobante
      if (d.moneda !== 'PEN') return no('no está en soles');
      if (d.total === 0) return no('su total es cero');
      if (d.fecha > opc.hoy) return no('su fecha todavía no llega');
      const mes = d.fecha.slice(0, 7);
      if (mes < desde) return no('es de hace más de un año');
      if (!opc.nrus && (opc.tipo === 'venta' || d.tipo === 'factura')) {
        const tasa = opc.tipo === 'venta' ? opc.tasa(mes) : opc.igv;
        if (Math.abs(d.igv - d.total * tasa / (100 + tasa)) > 1) return no('su IGV no es el ' + String(tasa).replace('.', ',') + ' % del total');
      }
      const k = clave(opc.tipo, d.numero, d.fecha, d.total, d.resta);
      if (vistos[k]) { r.repetidos++; return; }
      if ((porMes[mes] || 0) >= MAX_MES) return no('ese mes ya tiene ' + MAX_MES + ' anotaciones');
      vistos[k] = true;
      porMes[mes] = (porMes[mes] || 0) + 1;
      const entrada = { id: Date.now() + i / 1000, tipo: opc.tipo, comprobante: d.tipo, monto: d.total, nota: d.numero, fecha: d.fecha };
      if (d.resta) entrada.resta = true;
      r.nuevas.push({ mes: mes, entrada: entrada });
      if (r.meses.indexOf(mes) < 0) r.meses.push(mes);
    });
    r.meses.sort();
    r.reemplaza = r.meses.filter(function (m) { return (opc.totales || {})[m] && !((opc.cuentas || {})[m] || []).length; });
    return r;
  }

  return { leerXML: leerXML, leerArchivos: leerArchivos, preparar: preparar };
});
