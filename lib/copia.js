/* Yanapa RUC · qué se guarda en el dispositivo y qué se acepta al abrir una copia
 *
 * Lo guardado y la copia de seguridad pasan por limpiar(): una lista cerrada de datos del negocio,
 * cada uno con su forma revisada. Lo que no está en la lista se descarta, así nunca se guardan
 * preguntas ni contraseñas, y un archivo dañado o ajeno no puede meter nada raro.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YanapaCopia = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const APP = 'yanapa-ruc';
  const MAX_MESES = 13;          // un año y el mes en curso
  const MAX_ENTRADAS = 500;      // anotaciones por mes
  const MAX_PRODUCTOS = 300, MAX_ITEMS = 30;
  const MAX_TEXTO = 4000000;     // 4 MB: una copia normal pesa unos pocos KB
  const MAX_MONTO = 1e9;

  const REGIMENES = ['NRUS', 'RER', 'RMT', 'RG'];
  const REGIMENES_PAGO = ['RER', 'RMT'];
  const RUBROS = ['bodega', 'artesania', 'ropa', 'comida', 'servicios', 'transporte', 'campo', 'otro'];
  const VENDE = ['productos', 'servicios', 'ambos']; // con qué trabaja: decide qué módulos se arman
  const CANALES = ['local', 'mercado', 'redes', 'domicilio'];
  const COMPROBANTES = ['boleta', 'ticket', 'factura', 'ninguno'];
  const GASTOS = ['mercaderia', 'local', 'personal', 'transporte', 'otros']; // en qué se fue una compra
  const HECHOS = {
    tipo_persona: ['natural', 'juridica'],
    pide_factura: ['si', 'no'],
    ventas_mes: 'numero', compras_mes: 'numero', activos_fijos: 'numero', trabajadores: 'numero'
  };

  const esObjeto = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const esMonto = (x) => typeof x === 'number' && isFinite(x) && x >= 0 && x <= MAX_MONTO;
  const esMes = (x) => typeof x === 'string' && /^20\d\d-(0[1-9]|1[0-2])$/.test(x);
  const esFecha = (x) => typeof x === 'string' && /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(x);

  function hechos(x) {
    if (!esObjeto(x)) return null;
    const salida = {};
    Object.keys(HECHOS).forEach(function (k) {
      if (!Object.prototype.hasOwnProperty.call(x, k)) return;
      const regla = HECHOS[k], v = x[k];
      if (v === null || (regla === 'numero' ? esMonto(v) : regla.indexOf(v) >= 0)) salida[k] = v; // null = "no sé"
    });
    return salida.tipo_persona ? salida : null;
  }

  const esId = (x) => typeof x === 'number' && isFinite(x) && x > 0;
  const palabra = (x, max) => (typeof x === 'string' ? x.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max) : '');
  const numeros = (x, re) => (typeof x === 'string' && re.test(x) ? x : '');

  // Lo que va escrito en sus boletas y facturas
  function empresa(x) {
    const e = esObjeto(x) ? x : {};
    return { nombre: palabra(e.nombre, 80), ruc: numeros(e.ruc, /^\d{11}$/), rubro: RUBROS.indexOf(e.rubro) >= 0 ? e.rubro : '', vende: VENDE.indexOf(e.vende) >= 0 ? e.vende : '', canales: Array.isArray(e.canales) ? e.canales.filter(function (c) { return CANALES.indexOf(c) >= 0; }).slice(0, 4) : [], ciudad: palabra(e.ciudad, 40), direccion: palabra(e.direccion, 100) };
  }

  // stock null: un servicio, o algo que no cuenta
  function productos(x) {
    return (Array.isArray(x) ? x : []).slice(0, MAX_PRODUCTOS).map(function (p) {
      const nombre = esObjeto(p) ? palabra(p.nombre, 60) : '';
      if (!nombre || !esId(p.id) || !esMonto(p.precio)) return null;
      return { id: p.id, nombre: nombre, precio: p.precio, costo: esMonto(p.costo) ? p.costo : null, stock: typeof p.stock === 'number' && isFinite(p.stock) && Math.abs(p.stock) <= MAX_MONTO ? p.stock : null, minimo: esMonto(p.minimo) ? p.minimo : 0 };
    }).filter(Boolean);
  }

  // Gastos que se anotan solos cada mes
  function fijos(x) {
    return (Array.isArray(x) ? x : []).slice(0, 30).map(function (f) {
      const nota = esObjeto(f) ? palabra(f.nota, 40) : '';
      if (!nota || !esId(f.id) || !esMonto(f.monto) || !(f.monto > 0) || !Number.isInteger(f.dia) || f.dia < 1 || f.dia > 31 || !esMes(f.desde)) return null;
      return Object.assign({ id: f.id, nota: nota, monto: f.monto, comprobante: COMPROBANTES.indexOf(f.comprobante) >= 0 ? f.comprobante : 'ninguno', dia: f.dia, desde: f.desde }, GASTOS.indexOf(f.gasto) >= 0 ? { gasto: f.gasto } : {});
    }).filter(Boolean);
  }

  // Boletas y facturas hechas aquí
  function docs(x) {
    if (!Array.isArray(x)) return null;
    const lista = x.slice(0, MAX_ENTRADAS).map(function (d) {
      if (!esObjeto(d) || !esId(d.id) || (d.tipo !== 'boleta' && d.tipo !== 'factura') || !Number.isInteger(d.numero) || d.numero < 1 || !esFecha(d.fecha) || !/^[BF]\d{3}$/.test(d.serie) || !Array.isArray(d.items)) return null;
      const items = d.items.slice(0, MAX_ITEMS).map(function (i) {
        const nombre = esObjeto(i) ? palabra(i.nombre, 60) : '';
        return nombre && esMonto(i.cant) && esMonto(i.precio) ? Object.assign({ nombre: nombre, cant: i.cant, precio: i.precio }, esId(i.producto) ? { producto: i.producto } : {}) : null;
      }).filter(Boolean);
      if (!items.length || ![d.total, d.base, d.igv, d.tasa].every(esMonto)) return null;
      const c = esObjeto(d.cliente) ? d.cliente : {};
      return Object.assign({ id: d.id, tipo: d.tipo, serie: d.serie, numero: d.numero, fecha: d.fecha, cliente: { nombre: palabra(c.nombre, 80), doc: numeros(c.doc, /^(\d{8}|\d{11})$/) }, items: items, total: d.total, base: d.base, igv: d.igv, tasa: d.tasa, prueba: true }, d.anulado === true ? { anulado: true } : {});
    }).filter(Boolean);
    return lista.length ? lista : null;
  }

  // Mapa mes → dato: revisa la clave y el valor, y se queda con los meses más recientes
  function porMes(x, revisar) {
    const salida = {};
    if (!esObjeto(x)) return salida;
    Object.keys(x).filter(esMes).sort().reverse().slice(0, MAX_MESES).forEach(function (mes) {
      const v = revisar(x[mes]);
      if (v !== null) salida[mes] = v;
    });
    return salida;
  }

  function entradas(x) {
    if (!Array.isArray(x)) return null;
    const lista = x.slice(0, MAX_ENTRADAS).map(function (e, i) {
      if (!esObjeto(e) || !esMonto(e.monto) || (e.tipo !== 'venta' && e.tipo !== 'compra')) return null;
      return Object.assign({
        id: typeof e.id === 'number' && isFinite(e.id) ? e.id : i + 1,
        tipo: e.tipo,
        comprobante: COMPROBANTES.indexOf(e.comprobante) >= 0 ? e.comprobante : 'ninguno',
        monto: e.monto,
        nota: typeof e.nota === 'string' ? e.nota.slice(0, 40) : '',
        fecha: esFecha(e.fecha) ? e.fecha : ''
      }, e.resta === true ? { resta: true } : {}, // nota de crédito
      e.debe === true ? { debe: true } : {}, // aún no se cobró (venta) o no se pagó (compra)
      e.debe !== true && esFecha(e.cobro) ? { cobro: e.cobro } : {}, // se cobró o se pagó después, ese día
      e.tipo === 'compra' && GASTOS.indexOf(e.gasto) >= 0 ? { gasto: e.gasto } : {},
      e.tipo === 'venta' && e.doc === true ? { doc: true } : {}, // salió de una boleta o factura de aquí
      e.tipo === 'compra' && esId(e.fijo) ? { fijo: e.fijo } : {}, // la anotó sola un gasto fijo
      e.tipo === 'compra' && e.efectivo === true ? { efectivo: true } : {},
      e.tipo === 'compra' && /^\d{11}$/.test(String(e.ruc || '')) ? { ruc: String(e.ruc) } : {}, // RUC del proveedor, para el registro de compras
      e.tipo === 'compra' && e.num ? { num: String(e.num).trim().slice(0, 20) } : {}, // serie y número de la factura
      e.tipo === 'compra' && e.prov ? { prov: palabra(e.prov, 40) } : {}, // quién le vendió // pagada en efectivo: cuenta para la bancarización
      e.tipo === 'compra' && esId(e.producto) && e.cant > 0 && esMonto(e.cant) ? { producto: e.producto, cant: e.cant } : {}); // sumó a los productos
    }).filter(Boolean);
    return lista.length ? lista : null;
  }

  function totales(x) {
    if (!esObjeto(x)) return null;
    const v = esMonto(x.ventas) ? x.ventas : null, c = esMonto(x.compras) ? x.compras : null;
    return v === null && c === null ? null : { ventas: v, compras: c };
  }

  function estado(x) {
    if (!esObjeto(x) || x.declarado !== true) return null;
    return { declarado: true, fecha: esFecha(x.fecha) ? x.fecha : '', total: esMonto(x.total) ? x.total : null };
  }

  function hechas(x) {
    if (!Array.isArray(x)) return null;
    const lista = x.filter(function (t) { return typeof t === 'string' && /^[a-z0-9ñ-]{1,60}$/.test(t); }).slice(0, 20);
    return lista.length ? lista : null;
  }

  // Los datos del negocio que se pueden guardar, o null si no hay un negocio válido
  function limpiar(x) {
    if (!esObjeto(x)) return null;
    const h = hechos(x.hechos);
    if (!h) return null;
    return {
      hechos: h,
      digito: Number.isInteger(x.digito) && x.digito >= 0 && x.digito <= 9 ? x.digito : null,
      regimen: REGIMENES.indexOf(x.regimen) >= 0 ? x.regimen : null, // si ya sabe en cuál está; si no, sale de sus respuestas
      regPago: REGIMENES_PAGO.indexOf(x.regPago) >= 0 ? x.regPago : 'RER',
      reducido: x.reducido === true,
      desde: esMes(x.desde) ? x.desde : null,
      cuentas: porMes(x.cuentas, entradas),
      totales: porMes(x.totales, totales),
      estados: porMes(x.estados, estado),
      saldos: porMes(x.saldos, function (v) { return esMonto(v) ? v : null; }),
      caja: esMonto(x.caja) ? x.caja : null, // lo que había en caja el día que empezó
      tareas: porMes(x.tareas, hechas),
      empresa: empresa(x.empresa),
      productos: productos(x.productos),
      fijos: fijos(x.fijos),
      docs: porMes(x.docs, docs)
    };
  }

  function crear(perfil, hoy) {
    return JSON.stringify(Object.assign({ app: APP, version: 1, fecha: hoy }, limpiar(perfil)), null, 1);
  }

  // Lo mismo, para guardarlo en la cuenta: si alguien escribió un DNI o un RUC en una nota, no sale del dispositivo.
  // El número de un comprobante (F001-12345678) lleva guion: ese se queda
  function paraCuenta(x) {
    const d = limpiar(x);
    if (d) Object.keys(d.cuentas).forEach(function (m) { d.cuentas[m].forEach(function (e) { e.nota = e.nota.replace(/(^|[^\w-])(?:\d{11}|\d{8})(?![\w-])/g, '$1').trim(); }); });
    return d;
  }

  // Un número corto que cambia si cambia algún dato: sirve para saber si hay algo por guardar
  function huella(x) {
    const d = limpiar(x);
    if (!d) return 0;
    const t = JSON.stringify(d);
    let a = 5381, b = 52711;
    for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; a |= 0; b |= 0; }
    return (a >>> 0) * 2097152 + (b >>> 11) + 1;
  }

  const NO_ES = 'Ese archivo no es una copia de KALLPA, o está dañado. Busca el que empieza con «kallpa-copia», o «yanapa-copia» si la bajaste hace tiempo.';
  function abrir(texto) {
    if (typeof texto !== 'string' || texto.length > MAX_TEXTO) return { ok: false, error: NO_ES };
    let x;
    try { x = JSON.parse(texto); } catch { return { ok: false, error: NO_ES }; }
    const datos = esObjeto(x) && x.app === APP ? limpiar(x) : null;
    return datos ? { ok: true, datos: datos, fecha: esFecha(x.fecha) ? x.fecha : null } : { ok: false, error: NO_ES };
  }

  return { RUBROS: RUBROS, VENDE: VENDE, CANALES: CANALES, limpiar: limpiar, paraCuenta: paraCuenta, huella: huella, crear: crear, abrir: abrir, MAX_TEXTO: MAX_TEXTO, MAX_MESES: MAX_MESES };
});
