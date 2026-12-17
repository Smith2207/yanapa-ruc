/* Yanapa RUC · lo que aprende de cada negocio. Todo sale de las anotaciones de esa persona y se calcula en su dispositivo:
 * si las borra, también lo olvida. No usa servicios externos. Se prueba en Node.
 *  1. clasificar: reconoce en qué se gastó por las palabras del detalle (Bayes ingenuo). Cada compra anotada es un ejemplo.
 *  2. raro: avisa si un monto se sale de lo de siempre (mediana y desviación, en escala logarítmica).
 *  3. pronostico: cuánto vendería este mes (suavizado exponencial que se ajusta con el error de los meses pasados).
 *  4. frase: convierte «compré lana por 350 con factura» en una anotación. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YanapaAprende = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Con esto empieza, antes de ver nada del negocio
  const INICIO = {
    mercaderia: 'mercaderia lana tela hilo insumo producto abarrotes arroz azucar aceite gaseosa papa fruta verdura carne harina alpaca ropa mayorista envase material',
    local: 'alquiler luz agua internet local puesto electricidad limpieza telefono arriendo tienda mantenimiento',
    personal: 'sueldo ayudante trabajador empleado jornal salario personal gratificacion planilla essalud',
    transporte: 'flete pasaje gasolina combustible envio taxi peaje camion movilidad encomienda combi grifo',
    otros: 'contador publicidad impresora celular reparacion licencia multa banco comision utiles'
  };
  const CLASES = Object.keys(INICIO);
  const PESO = 3; // una anotación propia pesa más que una palabra de inicio
  const VACIAS = ' de del la las el los un una unos unas para por con sin al en mi mis que y a se lo le su sus hoy ayer pago pague compre compra gasto soles sol ';

  const llano = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  function palabras(s) {
    const l = (llano(s).match(/[a-z]{3,}/g) || []).filter(function (p) { return VACIAS.indexOf(' ' + p + ' ') < 0; })
      .map(function (p) { return p.length > 4 ? p.replace(/([aeiou])s$/, '$1') : p; });
    return l.filter(function (p, i) { return l.indexOf(p) === i; });
  }
  const todas = function (cuentas) { return Object.keys(cuentas || {}).sort().reduce(function (a, k) { return a.concat(cuentas[k]); }, []); };

  // ejemplos: [{ nota, gasto }]
  function entrenar(ejemplos) {
    const m = { n: {}, total: {}, docs: {}, vistas: {}, propias: {} };
    const sumar = function (p, c, peso) { m.n[p] = m.n[p] || {}; m.n[p][c] = (m.n[p][c] || 0) + peso; m.total[c] += peso; m.vistas[p] = true; };
    CLASES.forEach(function (c) { m.total[c] = 0; m.docs[c] = 1; INICIO[c].split(' ').forEach(function (p) { palabras(p).forEach(function (q) { sumar(q, c, 1); }); }); });
    let usados = 0;
    ejemplos.forEach(function (e) {
      const l = CLASES.indexOf(e.gasto) < 0 ? [] : palabras(e.nota);
      if (!l.length) return;
      usados++;
      m.docs[e.gasto] += 0.5;
      l.forEach(function (p) { sumar(p, e.gasto, PESO); m.propias[p] = m.propias[p] || {}; m.propias[p][e.gasto] = true; });
    });
    m.usados = usados;
    return m;
  }

  // null si no conoce ninguna palabra. propia: lo sabe por una anotación de la persona
  function adivinar(m, nota) {
    const l = palabras(nota).filter(function (p) { return m.vistas[p]; });
    if (!l.length) return null;
    const V = Object.keys(m.vistas).length, D = CLASES.reduce(function (a, c) { return a + m.docs[c]; }, 0), A = 0.1;
    const p = function (w, c) { return ((m.n[w][c] || 0) + A) / (m.total[c] + A * V); };
    const logs = CLASES.map(function (c) { return l.reduce(function (a, w) { return a + Math.log(p(w, c)); }, Math.log(m.docs[c] / D)); });
    const max = Math.max.apply(null, logs), e = logs.map(function (x) { return Math.exp(x - max); }), s = e.reduce(function (a, b) { return a + b; }, 0);
    const lista = CLASES.map(function (c, i) { return { gasto: c, p: e[i] / s }; }).sort(function (a, b) { return b.p - a.p; });
    const g = lista[0].gasto;
    const clave = l.slice().sort(function (a, b) { return (m.n[b][g] || 0) / m.total[g] - (m.n[a][g] || 0) / m.total[g]; })[0];
    return { gasto: g, p: lista[0].p, seguro: lista[0].p >= 0.6, palabra: clave, propia: !!(m.propias[clave] || {})[g], lista: lista };
  }

  const clasificar = function (cuentas, nota) {
    return adivinar(entrenar(todas(cuentas).filter(function (e) { return e.tipo === 'compra'; })), nota);
  };

  // El comprobante de la última vez con ese mismo cliente o proveedor
  function costumbre(cuentas, tipo, nota) {
    const b = palabras(nota).join(' ');
    if (!b) return null;
    const l = todas(cuentas).filter(function (e) { return e.tipo === tipo && !e.resta && palabras(e.nota).join(' ') === b; });
    return l.length ? l[l.length - 1].comprobante : null;
  }

  const mediana = function (l) { const s = l.slice().sort(function (a, b) { return a - b; }), i = s.length >> 1; return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };

  // { usual } si el monto es mucho mayor que los de siempre; null si es normal o hay menos de 3 para comparar.
  // Con pocas anotaciones aún no sabe cuánto varían: solo avisa si es más de 20 veces lo usual
  function raro(cuentas, tipo, monto, sinId) {
    const l = todas(cuentas).filter(function (e) { return e.tipo === tipo && !e.resta && e.monto > 0 && e.id !== sinId; }).map(function (e) { return Math.log(e.monto); });
    if (l.length < 3 || !(monto > 0)) return null;
    const c = mediana(l), usual = Math.round(Math.exp(c));
    if (l.length < 6) return Math.log(monto) - c > Math.log(20) ? { usual: usual } : null;
    const d = Math.max(0.4, 1.4826 * mediana(l.map(function (x) { return Math.abs(x - c); })));
    return (Math.log(monto) - c) / d > 3.5 ? { usual: usual } : null;
  }

  /* ventas: meses cerrados y seguidos, del más antiguo al más nuevo. Necesita 3.
   * Prueba varias memorias (alfa) y se queda con la que menos se habría equivocado en esos meses. */
  function pronostico(ventas) {
    if (ventas.length < 3 || ventas.some(function (v) { return !(v > 0); })) return null;
    let mejor = null;
    for (let i = 1; i <= 10; i++) {
      const a = i / 10;
      let s = ventas[0], err = 0;
      for (let j = 1; j < ventas.length; j++) { err += Math.abs(ventas[j] - s) / ventas[j]; s = a * ventas[j] + (1 - a) * s; }
      err /= ventas.length - 1;
      if (!mejor || err < mejor.error - 1e-9) mejor = { valor: Math.round(s), error: err, alfa: a, meses: ventas.length };
    }
    return mejor;
  }

  /* ---------- Una frase como la diría la persona ---------- */

  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
  const SEMANA = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
  const restar = function (iso, d) { return new Date(Date.parse(iso + 'T00:00:00Z') - d * 864e5).toISOString().slice(0, 10); };

  function aNumero(t) {
    t = t.replace(/[.,]$/, '').trim();
    if (/^\d{1,3}([  ,]\d{3})+(\.\d{1,2})?$/.test(t)) t = t.replace(/[  ,]/g, '');
    else if (/^\d{1,3}([  .]\d{3})+(,\d{1,2})?$/.test(t)) t = t.replace(/[  .]/g, '').replace(',', '.');
    else t = t.replace(',', '.');
    const n = Number(t);
    return n > 0 ? n : null;
  }

  // Devuelve solo lo que entendió: { tipo, monto, comprobante, debe, fecha, nota }
  function frase(texto, hoy) {
    let t = ' ' + String(texto || '').replace(/\s+/g, ' ').trim() + ' ';
    const r = {};
    // Busca sin tildes y quita lo encontrado del texto original, que mide lo mismo letra por letra
    const plano = function () { return Array.from(t).map(function (c) { return llano(c) || ' '; }).join('').slice(0, t.length); };
    const sacar = function (re) { const m = re.exec(plano()); if (m) t = t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length); return m; };
    t = t.normalize('NFC');
    let m;
    if (sacar(/ (anteayer|antes de ayer|antier)(?=[ ,.])/)) r.fecha = restar(hoy, 2);
    else if (sacar(/ ayer(?=[ ,.])/)) r.fecha = restar(hoy, 1);
    else if (sacar(/ hoy(?=[ ,.])/)) r.fecha = hoy;
    else if ((m = sacar(/ (?:el )?(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|sep?tiembre|octubre|noviembre|diciembre)(?=[ ,.])/)) || (m = sacar(/ (?:el )?(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?(?=[ ,.])/))) {
      const mm = /^\d/.test(m[2]) ? Number(m[2]) : MESES.indexOf(m[2].replace('septiembre', 'setiembre')) + 1;
      let a = Number(hoy.slice(0, 4));
      const iso = function () { const d = new Date(Date.UTC(a, mm - 1, Number(m[1]))); return d.getUTCMonth() === mm - 1 && mm > 0 ? d.toISOString().slice(0, 10) : null; };
      let f = iso();
      if (f && f > hoy) { a--; f = iso(); }
      if (f) r.fecha = f;
    } else if ((m = sacar(/ (?:el )?(lunes|martes|miercoles|jueves|viernes|sabado|domingo)(?: pasado)?(?=[ ,.])/))) {
      const d = (new Date(hoy + 'T00:00:00Z').getUTCDay() - SEMANA.indexOf(m[1]) + 7) % 7 || 7;
      r.fecha = restar(hoy, d);
    }

    // El monto: primero lo que dice «S/» o «soles»; luego lo que sigue a «por» o «a»; si no, el último número
    const N = '(\\d[\\d.,]*(?: \\d{3})*(?:[.,]\\d{1,2})?)(?=[ ,.])';
    m = sacar(new RegExp(' (?:(?:por|a|en|de) )?s/\\.? ?' + N)) || sacar(new RegExp(' (?:(?:por|a|en|de) )?' + N + ' (?:nuevos )?soles(?=[ ,.])')) || sacar(new RegExp(' (?:por|a|en|de) ' + N));
    if (!m) { const l = plano().match(new RegExp(' ' + N, 'g')); if (l) m = sacar(new RegExp(' ' + l[l.length - 1].trim().replace(/[.*+?^${}()|[\]\\/]/g, '\\$&') + '(?=[ ,.][^\\d]*$)')); if (m) m[1] = m[0].trim(); }
    if (m) { const n = aNumero(m[1]); if (n) r.monto = n; }

    if (sacar(/ sin (?:comprobante|factura|boleta|recibo)(?=[ ,.])/)) r.comprobante = 'ninguno';
    else if (sacar(/ (?:con |y )?(?:una )?factura(?=[ ,.])/)) r.comprobante = 'factura';
    else if (sacar(/ (?:con |y )?(?:una )?boleta(?=[ ,.])/)) r.comprobante = 'boleta';
    else if (sacar(/ (?:con |y )?(?:un )?ticket(?=[ ,.])/)) r.comprobante = 'ticket';

    if (sacar(/ (?:y |que )?(?:todavia |aun )?(?:me (?:lo |la )?deben?|no me (?:paga|pago|pagaron|pagan))(?=[ ,.])/)) { r.debe = true; r.tipo = 'venta'; }
    else if (sacar(/ (?:y |que )?(?:todavia |aun )?(?:(?:lo |le |la |les )?debo|no (?:lo |la )?(?:pague|he pagado))(?=[ ,.])/)) { r.debe = true; r.tipo = 'compra'; }
    if ((m = sacar(/ (?:vendi|vendimos|venta|ventas|cobre|me pagaron|me pago)(?=[ ,.])/))) r.tipo = r.tipo || 'venta';
    else if ((m = sacar(/ (?:compre|compramos|compra|pague|pagamos|pago|gaste|gasto)(?=[ ,.])/))) r.tipo = r.tipo || 'compra';
    if (/ (al )?fiado(?=[ ,.])/.test(plano())) { sacar(/ (?:al )?fiado(?=[ ,.])/); r.debe = true; }

    let nota = t.replace(/[,.;:]+(?= |$)/g, ' ').replace(/\s+/g, ' ').trim();
    const SOBRA = /^(?:de|del|la|el|los|las|a|al|en|por|para|con|y|que|un|una|le|lo|me) | (?:de|del|la|el|a|al|en|por|para|con|y|que|un|una)$/i;
    if (/^(?:y|a|al|de|en|por|con|que)$/i.test(nota)) nota = '';
    while (SOBRA.test(nota)) nota = nota.replace(SOBRA, '').trim();
    if (nota) r.nota = (nota[0].toUpperCase() + nota.slice(1)).slice(0, 40);
    if (!r.tipo && nota && adivinar(entrenar([]), nota)) r.tipo = 'compra';
    return r;
  }

  return { CLASES: CLASES, entrenar: entrenar, adivinar: adivinar, clasificar: clasificar, costumbre: costumbre, raro: raro, pronostico: pronostico, frase: frase };
});
