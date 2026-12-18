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
    negocio: 'Vendo o tengo un negocio', importa: 'Importo mercadería', honorarios: 'Doy servicios con recibo por honorarios',
    planilla: 'Trabajo en planilla para una empresa', alquiler: 'Alquilo una casa, cuarto o local'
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

    if (!f.length) pedir({ id: 'fuentes', texto: '¿Cómo ganas dinero? Puedes elegir varias.', tipo: 'varias', opciones: Object.keys(TIPOS).map(function (k) { return [k, TIPOS[k]]; }) });

    // Honorarios (cuarta categoría)
    if (tiene('honorarios')) {
      if (h.honorarios_mes == null) pedir({ id: 'honorarios_mes', texto: '¿Cuánto cobras al mes con tus recibos por honorarios, más o menos?', tipo: 'monto' });
      else if (h.empresa_paga == null) pedir({ id: 'empresa_paga', texto: '¿Te paga una empresa?', tipo: 'sino', opciones: [[true, 'Sí, una empresa'], [false, 'No, personas']] });
      const q = h.honorarios_mes, C = D.cuarta;
      sale('honorarios', 'Tus recibos por honorarios', [
        'Por cada servicio emites un recibo por honorarios electrónico, aunque no te retengan nada.',
        q != null && h.empresa_paga && (q > C.retencion_desde ? 'Como cada recibo pasa de ' + soles(C.retencion_desde) + ', la empresa te retiene el ' + C.retencion_tasa + ' %: unos ' + soles(q * C.retencion_tasa / 100) + ' al mes, a cuenta de tu impuesto.' : 'Con recibos de hasta ' + soles(C.retencion_desde) + ', no te retienen.'),
      ], 'Rentas de cuarta categoría: recibo por honorarios y retención', F.cuarta);
    }
    // Planilla (quinta categoría)
    if (tiene('planilla')) {
      if (h.planilla_mes == null) pedir({ id: 'planilla_mes', texto: '¿Cuánto ganas al mes en planilla, antes de descuentos?', tipo: 'monto' });
      sale('planilla', 'Tu trabajo en planilla', ['Tu empleador calcula tu impuesto del año y te retiene una parte cada mes. Tú no declaras nada mes a mes.', 'Si solo tienes planilla, no estás obligado a presentar la declaración anual.'], 'Rentas de quinta categoría: retención del empleador', F.quinta);
    }
    // Suspensión de retenciones y el impuesto de las rentas del trabajo juntas
    if (tiene('honorarios') && h.honorarios_mes != null && (!tiene('planilla') || h.planilla_mes != null)) {
      const C = D.cuarta, mes = h.honorarios_mes + (tiene('planilla') ? h.planilla_mes : 0), anio = mes * 12;
      const puede = mes <= C.suspension_mes && anio <= C.suspension_anio;
      sale('honorarios', puede ? 'Puedes dejar de pagar a cuenta' : 'No te alcanza la suspensión', [
        (tiene('planilla') ? 'Se cuentan tus recibos y tu planilla juntos: ' : 'Tus ingresos: ') + soles(mes) + ' al mes, unos ' + soles(anio) + ' al año.',
        puede ? 'No pasas de ' + soles(C.suspension_mes) + ' al mes ni de ' + soles(C.suspension_anio) + ' al año: pide la suspensión de retenciones con el Formulario Virtual ' + C.form_suspension + ' y ya no te retienen.'
          : 'Pasas el límite de ' + soles(C.suspension_mes) + ' al mes o ' + soles(C.suspension_anio) + ' al año. Si un mes no te retienen, pagas tú el ' + C.retencion_tasa + ' % con el Formulario Virtual ' + C.form_pago + '.'
      ], 'Suspensión de retenciones de cuarta categoría, 2026', F.suspension);
      if (tiene('planilla')) cruces.push('Recibos y planilla se suman para la suspensión: por separado podrías estar bajo el límite, juntos quizá no.');
    }
    if ((tiene('honorarios') && h.honorarios_mes != null) || (tiene('planilla') && h.planilla_mes != null)) {
      const T = D.trabajo, C = D.cuarta;
      const cuarta = tiene('honorarios') && h.honorarios_mes != null ? h.honorarios_mes * 12 : 0, quinta = tiene('planilla') && h.planilla_mes != null ? h.planilla_mes * 12 : 0;
      const neta4 = cuarta - Math.min(cuarta * C.deduccion_pct / 100, C.deduccion_tope_uit * uit), base = Math.max(0, neta4 + quinta - T.deduccion_uit * uit), imp = escala(base, uit, T.escala);
      sale('trabajo', 'Tu impuesto del año, por tu trabajo', [
        cuarta ? 'De tus recibos se resta el ' + C.deduccion_pct + ' % por gastos: quedan ' + soles(neta4) + '.' : null,
        'A todo lo de tu trabajo se le restan 7 UIT (' + soles(T.deduccion_uit * uit) + ') una sola vez' + (cuarta && quinta ? ', aunque tengas recibos y planilla' : '') + '.',
        base ? 'Sobre ' + soles(base) + ' te tocarían unos ' + soles(imp) + ' al año, con la escala de 8 % a 30 %. Lo que te retuvieron se descuenta.' : 'No pasas de las 7 UIT: no pagas impuesto por tu trabajo.',
        quinta ? 'Cuento tu planilla por 12 meses, sin gratificaciones: si las recibes, el impuesto sube.' : null,
        cuarta ? 'En la declaración anual, en marzo o abril, se junta todo y se ve si te falta pagar o si te devuelven.' : null,
        'Puedes restar hasta 3 UIT más con gastos como alquiler, restaurantes o médicos, pagados con comprobante electrónico.'
      ], 'Rentas del trabajo: deducción de 7 UIT y escala progresiva', F.escala);
    }
    // Alquiler (primera categoría)
    if (tiene('alquiler')) {
      if (h.alquiler_mes == null) pedir({ id: 'alquiler_mes', texto: '¿Cuánto cobras de alquiler al mes?', tipo: 'monto' });
      const P = D.primera;
      sale('alquiler', 'Tu alquiler', [
        'Cada mes pagas el ' + P.tasa + ' % de lo que cobras' + (h.alquiler_mes != null ? ': ' + soles(h.alquiler_mes * P.tasa / 100) + ' de ' + soles(h.alquiler_mes) : '') + '.',
        'Lo pagas con el Formulario Virtual ' + P.form + '. Su constancia es el comprobante que le das a tu inquilino.',
        'Este impuesto va aparte: no se suma con tu trabajo ni con tu negocio.'
      ], 'Rentas de primera categoría: 5 % mensual', F.primera);
    }
    // Importaciones
    if (tiene('importa')) {
      const I = D.importa;
      if (h.importa_veces == null) pedir({ id: 'importa_veces', texto: '¿Importas seguido o solo de vez en cuando?', tipo: 'sino', opciones: [['seguido', 'Seguido, para vender'], ['pocas', 'Pocas veces al año, poco valor']] });
      const ocasional = h.importa_veces === 'pocas';
      sale('importa', 'Tus importaciones', [
        ocasional ? 'Si es de vez en cuando, hasta US$ ' + I.sin_ruc_fob.toLocaleString('es-PE') + ' por vez y hasta ' + I.sin_ruc_veces + ' veces al año, puedes importar sin RUC. Si importas para vender, necesitas RUC.' : 'Para importar y vender necesitas RUC, con tu domicilio confirmado (habido).',
        'En la aduana pagas IGV de ' + I.igv + ' % e Impuesto de Promoción Municipal de ' + I.ipm + ' %, además del arancel que toque a tu producto.',
        'A algunas importaciones SUNAT les cobra además una percepción del IGV, que luego descuentas.',
        'Ese IGV de la aduana lo descuentas como crédito fiscal en el RER, el RMT o el Régimen General.'
      ], 'Importación para el consumo', F.importa_tributos);
      if (!ocasional && h.frontera == null) pedir({ id: 'frontera', texto: '¿Tu negocio está en zona de frontera, por ejemplo en Desaguadero?', tipo: 'sino', opciones: [[true, 'Sí'], [false, 'No']] });
    }
    // Negocio (tercera categoría): su régimen lo decide el otro sistema experto
    if (tiene('negocio') || (tiene('importa') && h.importa_veces === 'seguido')) {
      const n = h.negocio;
      if (!n) pedir({ id: 'negocio', texto: 'Para tu negocio, respondamos unas preguntas y te digo tu régimen.', tipo: 'regimen' });
      sale('negocio', 'Tu negocio', [
        n ? 'Según tus respuestas, tu régimen es ' + n.nombre + '.' : 'Tu negocio tiene su propio régimen: Nuevo RUS, RER, RMT o Régimen General.',
        'Lo de tu negocio se declara aparte de tu trabajo y de tu alquiler.'
      ], 'Rentas de tercera categoría', null);
      if (tiene('importa') && h.importa_veces === 'seguido' && h.frontera != null) {
        const nrusNo = !h.frontera;
        cruces.push(nrusNo ? 'Como importas, no puedes estar en el Nuevo RUS: el más simple que te sirve es el RER o el RMT.' : 'En zona de frontera podrías estar en el Nuevo RUS si importas hasta US$ ' + D.importa.nrus_frontera_mes + ' al mes. Si importas más, te toca el RER o el RMT.');
        if (n && n.regimen === 'NRUS' && nrusNo) c[c.length - 1].puntos.unshift('Ojo: el Nuevo RUS no permite importar. Te toca el RER o el RMT.');
      }
    }
    if (tiene('negocio') && (tiene('honorarios') || tiene('planilla'))) cruces.push('Tu negocio y tu trabajo son rentas distintas: cada una paga por su lado y no se mezclan.');
    if (tiene('honorarios') && tiene('negocio')) cruces.push('Si tu servicio es parte de tu negocio, emites boleta o factura del negocio, no recibo por honorarios.');
    return { conclusiones: c, pregunta: pregunta, cruces: cruces };
  }

  return { TIPOS: TIPOS, entender: entender, evaluar: evaluar, escala: escala };
});
