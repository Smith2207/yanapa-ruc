/* Yanapa RUC · todos tus ingresos: negocio, importaciones, recibos por honorarios, planilla y alquileres.
 * Es un sistema experto con encadenamiento hacia adelante: con cada dato nuevo dispara las reglas que pueda
 * y saca conclusiones; si una regla necesita un dato que falta, ese dato es la próxima pregunta.
 * Cada conclusión dice qué regla la produjo y su fuente. Sin red: se prueba en Node.
 * h: { fuentes: [...], honorarios_mes, planilla_mes, alquiler_mes, empresa_paga, importa_fob, importa_veces, frontera, negocio: { regimen, nombre } } */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YanapaIngresos = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TIPOS = {
    negocio: 'Tengo un negocio', importa: 'Importo mercadería', honorarios: 'Doy recibos por honorarios',
    planilla: 'Trabajo en planilla', alquiler: 'Alquilo casa, cuarto o local'
  };
  // Palabras con que la persona lo cuenta
  const PISTAS = {
    importa: /\bimport|\btraigo de|\baduana|\bchina\b|\bcontenedor/,
    honorarios: /honorario|\brecibos?\b|independiente|freelance|consultor|\bservicios? profesional|\bdoy servicios|\bpresto servicios|\bcobro por servicio/,
    planilla: /planilla|dependiente|\bsueldo|\bempleado|\btrabajo (para|en) (una|la|toda la|un) |\bme pagan cada mes|\bboleta de pago/,
    alquiler: /\balquil|\barriend|\binquilin|\brento (un|una|mi)/,
    negocio: /\bnegocio|\bvendo\b|\bvendemos|\btienda|\bbodega|\bcomercio|\bemprend|\bmercader/
  };
  const llano = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  const leerMonto = function (t) {
    const m = /(\d{1,3}(?:[ .,]\d{3})+|\d+)(?:[.,](\d{1,2}))?/.exec(t);
    return m ? Number(m[1].replace(/[ .,]/g, '') + (m[2] ? '.' + m[2] : '')) : null;
  };

  /* Lee una frase y devuelve lo que entendió: { fuentes, honorarios_mes?, … }.
   * Un monto se asigna al tipo de ingreso que se nombra más cerca, antes en la frase. */
  function entender(frase) {
    const t = llano(frase), r = { fuentes: [] };
    Object.keys(PISTAS).forEach(function (k) { if (PISTAS[k].test(t)) r.fuentes.push(k); });
    const montos = []; const re = /(?:s\/\.?\s?)?(\d{1,3}(?:[ .,]\d{3})+|\d{3,})(?:[.,]\d{1,2})?(?:\s?soles)?/g; let m;
    while ((m = re.exec(t))) montos.push({ en: m.index, v: leerMonto(m[0]) });
    const campo = { honorarios: 'honorarios_mes', planilla: 'planilla_mes', alquiler: 'alquiler_mes', importa: 'importa_fob' };
    montos.forEach(function (x) {
      let mejor = null, dist = 1e9;
      Object.keys(campo).forEach(function (k) { const mm = PISTAS[k].exec(t.slice(0, x.en + 1)); if (!mm) return; let i = -1, s; const g = new RegExp(PISTAS[k].source, 'g'); while ((s = g.exec(t.slice(0, x.en + 1)))) i = s.index; if (i >= 0 && x.en - i < dist) { dist = x.en - i; mejor = k; } });
      if (mejor && r[campo[mejor]] == null) r[campo[mejor]] = x.v;
    });
    if (/frontera|desaguadero|tacna|kasani|yunguyo/.test(t)) r.frontera = true;
    if (/(una|la|toda la) empresa|empresas|sac\b|eirl/.test(t) && r.fuentes.indexOf('honorarios') >= 0) r.empresa_paga = true;
    return r;
  }

  const soles = function (n) { return 'S/ ' + Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, ' '); };

  // Impuesto anual de las rentas del trabajo con la escala progresiva acumulativa (en UIT)
  function escala(neta, uit, tramos) {
    let antes = 0, imp = 0;
    tramos.forEach(function (t) { const hasta = t[0] == null ? Infinity : t[0] * uit; if (neta > antes) imp += (Math.min(neta, hasta) - antes) * t[1] / 100; antes = hasta; });
    return Math.round(imp);
  }

  /* El motor. Devuelve { conclusiones: [{ tipo, titulo, puntos: [texto], regla, fuente }], pregunta, cruces: [...] } */
  function evaluar(h, datos, uit) {
    const D = datos, F = D.fuentes, f = h.fuentes || [], tiene = function (k) { return f.indexOf(k) >= 0; };
    const c = [], cruces = [];
    let pregunta = null;
    const pedir = function (p) { if (!pregunta) pregunta = p; };
    const sale = function (tipo, titulo, puntos, regla, fuente) { c.push({ tipo: tipo, titulo: titulo, puntos: puntos.filter(Boolean), regla: regla, fuente: fuente }); };

    if (!f.length) pedir({ id: 'fuentes', texto: '¿Cómo ganas dinero? Marca todas las que sean.', tipo: 'varias', opciones: Object.keys(TIPOS).map(function (k) { return [k, TIPOS[k]]; }) });

    // Honorarios (cuarta categoría)
    if (tiene('honorarios')) {
      if (h.honorarios_mes == null) pedir({ id: 'honorarios_mes', texto: '¿Cuánto cobras al mes con tus recibos?', tipo: 'monto' });
      else if (h.empresa_paga == null) pedir({ id: 'empresa_paga', texto: '¿Te paga una empresa?', tipo: 'sino', opciones: [[true, 'Sí, una empresa'], [false, 'No, personas']] });
      const q = h.honorarios_mes, C = D.cuarta;
      sale('honorarios', 'Tus recibos', [
        'Por cada servicio, emites un recibo por honorarios electrónico.',
        q != null && h.empresa_paga && (q > C.retencion_desde ? 'Cada recibo pasa de ' + soles(C.retencion_desde) + ': la empresa te retiene el ' + C.retencion_tasa + ' %, unos ' + soles(q * C.retencion_tasa / 100) + ' al mes.' : 'Hasta ' + soles(C.retencion_desde) + ', no te retienen.'),
      ], 'Rentas de cuarta categoría: recibo por honorarios y retención', F.cuarta);
    }
    // Planilla (quinta categoría)
    if (tiene('planilla')) {
      if (h.planilla_mes == null) pedir({ id: 'planilla_mes', texto: '¿Cuánto ganas al mes en planilla, sin descuentos?', tipo: 'monto' });
      sale('planilla', 'Tu planilla', ['Tu empleador te descuenta el impuesto cada mes. Tú no declaras nada.', 'Si solo tienes planilla, no estás obligado a declarar al año.'], 'Rentas de quinta categoría: retención del empleador', F.quinta);
    }
    // Suspensión de retenciones y el impuesto de las rentas del trabajo juntas
    if (tiene('honorarios') && h.honorarios_mes != null && (!tiene('planilla') || h.planilla_mes != null)) {
      const C = D.cuarta, mes = h.honorarios_mes + (tiene('planilla') ? h.planilla_mes : 0), anio = mes * 12;
      const puede = mes <= C.suspension_mes && anio <= C.suspension_anio;
      sale('honorarios', puede ? 'Puedes dejar de pagar' : 'Sí te retienen', [
        (tiene('planilla') ? 'Recibos y planilla juntos: ' : 'Ganas ') + soles(mes) + ' al mes.',
        puede ? 'No pasas de ' + soles(C.suspension_mes) + ' al mes: pide la suspensión de retenciones (Formulario ' + C.form_suspension + ') y ya no te retienen.'
          : 'Pasas el límite de ' + soles(C.suspension_mes) + ' al mes. Si no te retienen, pagas tú el ' + C.retencion_tasa + ' % (Formulario ' + C.form_pago + ').'
      ], 'Suspensión de retenciones de cuarta categoría, 2026', F.suspension);
      if (tiene('planilla')) cruces.push('Recibos y planilla se suman: así se mide el límite.');
    }
    if ((tiene('honorarios') && h.honorarios_mes != null) || (tiene('planilla') && h.planilla_mes != null)) {
      const T = D.trabajo, C = D.cuarta;
      const cuarta = tiene('honorarios') && h.honorarios_mes != null ? h.honorarios_mes * 12 : 0, quinta = tiene('planilla') && h.planilla_mes != null ? h.planilla_mes * 12 : 0;
      const neta4 = cuarta - Math.min(cuarta * C.deduccion_pct / 100, C.deduccion_tope_uit * uit), base = Math.max(0, neta4 + quinta - T.deduccion_uit * uit), imp = escala(base, uit, T.escala);
      sale('trabajo', 'Tu impuesto del año', [
        base ? 'Unos ' + soles(imp) + ' al año. Lo que ya te retuvieron se descuenta.' : 'No pasas de 7 UIT (' + soles(T.deduccion_uit * uit) + ' al año): no pagas.',
        'Se resta el ' + (cuarta ? C.deduccion_pct + ' % de tus recibos y ' : '') + '7 UIT, ' + (cuarta && quinta ? 'una sola vez para recibos y planilla' : 'una sola vez') + '. Luego, de 8 % a 30 %.',
        quinta ? 'Cuento 12 sueldos, sin gratificaciones.' : null,
        cuarta ? 'En marzo o abril declaras el año y ves si debes o te devuelven.' : null,
        'Puedes restar hasta 3 UIT más: alquiler, restaurantes o médicos, con comprobante electrónico.'
      ], 'Rentas del trabajo: deducción de 7 UIT y escala progresiva', F.escala);
    }
    // Alquiler (primera categoría)
    if (tiene('alquiler')) {
      if (h.alquiler_mes == null) pedir({ id: 'alquiler_mes', texto: '¿Cuánto cobras de alquiler al mes?', tipo: 'monto' });
      const P = D.primera;
      sale('alquiler', 'Tu alquiler', [
        'Cada mes pagas el ' + P.tasa + ' % de lo que cobras' + (h.alquiler_mes != null ? ': ' + soles(h.alquiler_mes * P.tasa / 100) + ' de ' + soles(h.alquiler_mes) : '') + '.',
        'Con el Formulario ' + P.form + '. Su constancia es el recibo para tu inquilino.'
      ], 'Rentas de primera categoría: 5 % mensual', F.primera);
    }
    // Importaciones
    if (tiene('importa')) {
      const I = D.importa;
      if (h.importa_veces == null) pedir({ id: 'importa_veces', texto: '¿Importas seguido o de vez en cuando?', tipo: 'sino', opciones: [['seguido', 'Seguido, para vender'], ['pocas', 'Pocas veces al año, poco valor']] });
      const ocasional = h.importa_veces === 'pocas';
      sale('importa', 'Tus importaciones', [
        ocasional ? 'Hasta US$ ' + I.sin_ruc_fob.toLocaleString('es-PE') + ' por vez y ' + I.sin_ruc_veces + ' veces al año, no necesitas RUC.' : 'Necesitas RUC, con tu domicilio confirmado.',
        'En la aduana pagas ' + I.igv + ' % de IGV y ' + I.ipm + ' % de IPM, más el arancel de tu producto.',
        'A veces SUNAT cobra además una percepción del IGV, que luego descuentas.',
        'El IGV de la aduana lo descuentas en el RER, el RMT o el Régimen General.'
      ], 'Importación para el consumo', F.importa_tributos);
      if (!ocasional && h.frontera == null) pedir({ id: 'frontera', texto: '¿Tu negocio está en zona de frontera, como Desaguadero?', tipo: 'sino', opciones: [[true, 'Sí'], [false, 'No']] });
    }
    // Negocio (tercera categoría): su régimen lo decide el otro sistema experto
    if (tiene('negocio') || (tiene('importa') && h.importa_veces === 'seguido')) {
      const n = h.negocio;
      if (!n) pedir({ id: 'negocio', texto: 'Para tu negocio, unas preguntas más y te digo tu régimen.', tipo: 'regimen' });
      sale('negocio', 'Tu negocio', [
        n ? 'Tu régimen: ' + n.nombre + '.' : 'Tu negocio tiene su propio régimen.',
        'Se declara aparte de tu trabajo y tu alquiler.'
      ], 'Rentas de tercera categoría', null);
      if (tiene('importa') && h.importa_veces === 'seguido' && h.frontera != null) {
        const nrusNo = !h.frontera;
        cruces.push(nrusNo ? 'Como importas, no puedes estar en el Nuevo RUS: te toca el RER o el RMT.' : 'En frontera, el Nuevo RUS permite importar hasta US$ ' + D.importa.nrus_frontera_mes + ' al mes. Si es más, RER o RMT.');
        if (n && n.regimen === 'NRUS' && nrusNo) c[c.length - 1].puntos.unshift('Ojo: el Nuevo RUS no permite importar.');
      }
    }
    if (tiene('negocio') && (tiene('honorarios') || tiene('planilla'))) cruces.push('Negocio y trabajo pagan por separado.');
    if (tiene('honorarios') && tiene('negocio')) cruces.push('Si el servicio es de tu negocio, das boleta o factura, no recibo.');
    return { conclusiones: c, pregunta: pregunta, cruces: cruces };
  }

  return { TIPOS: TIPOS, entender: entender, evaluar: evaluar, escala: escala };
});
