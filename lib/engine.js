/* Yanapa RUC · motor de inteligencia
 *
 * 1. Sistema experto con encadenamiento hacia atrás (como el Lab 5):
 *    para demostrar la meta "regimen" se buscan las reglas que la concluyen y,
 *    para cada condición, se demuestra el hecho (si es intermedio) o se pregunta
 *    solo cuando falta. Es determinista: se vuelve a correr con los hechos conocidos.
 * 2. Lógica difusa (Mamdani) para el riesgo de pasarse del límite.
 * 3. Cronograma de vencimientos según el último dígito del RUC.
 * 4. Asistente de preguntas libres: solo responde con fragmentos de documentos
 *    de SUNAT; si ninguno calza, dice que no tiene esa información.
 *
 * Funciona igual en el navegador (window.Yanapa) y en Node (require).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Yanapa = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- utilidades ---------- */

  // 1234567 -> "1 234 567"; 1.5 -> "1,5"
  function miles(n) {
    if (Math.round(n) !== n) { const p = String(Math.round(n * 100) / 100).split('.'); return miles(Number(p[0])) + (p[1] ? ',' + p[1] : ''); }
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  function soles(n) { return 'S/\u00a0' + miles(Math.round(n)); }
  function porciento(n) { return miles(n) + '\u00a0%'; }
  // «S/» y «%» no se quedan solos en un renglón
  function unirMontos(t) { return t.replace(/S\/ (?=\d)/g, 'S/\u00a0').replace(/(\d) %/g, '$1\u00a0%'); }

  /* Lee un monto escrito a mano. En el Perú se usa tanto "11,800.50" (así lo muestra SUNAT) como "11 800,50".
   * Un separador seguido de tres cifras es de miles; si no, es el decimal. Devuelve null si no es un número. */
  function leerNumero(texto, negativo) {
    let t = String(texto == null ? '' : texto).replace(/\s/g, '').replace(/^s\/\.?/i, '');
    const signo = negativo && t.charAt(0) === '-' ? -1 : 1;
    if (signo < 0) t = t.slice(1);
    const m = /^([1-9]\d{0,2}(?:,\d{3})+)(?:\.(\d+))?$/.exec(t) || /^([1-9]\d{0,2}(?:\.\d{3})+)(?:,(\d+))?$/.exec(t) || /^(\d+)(?:[.,](\d+))?$/.exec(t);
    return m ? signo * parseFloat(m[1].replace(/[.,]/g, '') + '.' + (m[2] || '0')) : null;
  }

  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  // '2026-12-22' -> 'martes 22 de diciembre de 2026'
  function fechaLarga(iso) {
    const p = iso.split('-').map(Number);
    return DIAS[new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay()] + ' ' + p[2] + ' de ' + MESES[p[1] - 1] + ' de ' + p[0];
  }

  function quitarTildes(s) {
    return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  /* ---------- 1. Sistema experto ---------- */

  function crearMotor(datos) {
    const K = Object.assign({}, datos.constantes);
    Object.keys(datos.constantes_calculadas || {}).forEach(function (n) {
      K[n] = datos.constantes_calculadas[n].producto.reduce(function (a, c) { return a * K[c]; }, 1);
    });
    const derivados = datos.derivados || {};
    const intermedios = {};
    datos.reglas.forEach(function (r) { intermedios[r.entonces.hecho] = true; });

    function texto(t) {
      return unirMontos(t.replace(/\{(\w+)\}/g, function (_, k) { return k in K ? miles(K[k]) : '{' + k + '}'; }));
    }

    function base(h) { return derivados[h] ? derivados[h].de : h; }

    function inferir(hechos, meta) {
      meta = meta || 'regimen';
      const traza = [];
      const noVerificado = [];
      const memo = {};
      let arbol = null;      // razonamiento completo: metas, reglas probadas y condiciones
      const abiertas = [];   // condiciones en curso, para colgar de ellas las submetas

      function pedir(h, opcional) {
        const e = new Error('falta ' + h);
        e.falta = { hecho: h, opcional: !!opcional };
        throw e;
      }

      function valor(h, opcional) {
        if (derivados[h]) {
          const v = valor(derivados[h].de, opcional);
          return v === null ? null : v * derivados[h].por;
        }
        if (intermedios[h]) return demostrar(h);
        if (hechos[h] === undefined) pedir(h, opcional);
        return hechos[h]; // null = "no sé"
      }

      function cumple(c, nodoRegla) {
        const nodo = { hecho: c.hecho, op: c.op, valor: null, ref: null, ok: null, sub: null };
        nodoRegla.condiciones.push(nodo);
        abiertas.push(nodo);
        const v = valor(c.hecho, c.opcional);
        abiertas.pop();
        nodo.valor = v;
        nodo.ref = typeof c.valor === 'string' && c.valor.charAt(0) === '@' ? K[c.valor.slice(1)] : c.valor;
        nodo.ok = comparar(c, v);
        return nodo.ok === true;
      }

      // true o false; null cuando la persona no sabe el dato
      function comparar(c, v) {
        if (v === null) {
          if (noVerificado.indexOf(base(c.hecho)) < 0) noVerificado.push(base(c.hecho));
          return null;
        }
        const ref = typeof c.valor === 'string' && c.valor.charAt(0) === '@' ? K[c.valor.slice(1)] : c.valor;
        switch (c.op) {
          case '=': return v === ref;
          case '>': return v > ref;
          case '>=': return v >= ref;
          case '<': return v < ref;
          case '<=': return v <= ref;
          case 'en': return ref.indexOf(v) >= 0;
          default: throw new Error('operador desconocido ' + c.op);
        }
      }

      function demostrar(h) {
        if (h in memo) return memo[h];
        const meta = { hecho: h, valor: null, reglas: [] };
        if (abiertas.length) abiertas[abiertas.length - 1].sub = meta; else arbol = meta;
        for (let i = 0; i < datos.reglas.length; i++) {
          const r = datos.reglas[i];
          if (r.entonces.hecho !== h) continue;
          const nodo = { id: r.id, concluye: r.entonces.valor, porDefecto: !!r.por_defecto, texto: r.texto ? texto(r.texto) : null,
            norma: r.norma ? datos.fuentes[r.norma] : null, condiciones: [], ok: false };
          meta.reglas.push(nodo);
          if (r.por_defecto || r.si.every(function (c) { return cumple(c, nodo); })) {
            nodo.ok = true;
            meta.valor = r.entonces.valor;
            if (r.texto) {
              traza.push({
                id: r.id,
                hecho: h,
                valor: r.entonces.valor,
                etiqueta: (datos.etiquetas_hecho || {})[h] || h,
                texto: texto(r.texto),
                norma: r.norma ? datos.fuentes[r.norma] : null
              });
            }
            memo[h] = r.entonces.valor;
            return memo[h];
          }
        }
        throw new Error('no se pudo demostrar ' + h);
      }

      let clave;
      try {
        clave = demostrar(meta);
      } catch (e) {
        if (!e.falta) throw e;
        const p = datos.preguntas[e.falta.hecho];
        return Object.assign({ estado: 'pregunta', hecho: e.falta.hecho, opcional: e.falta.opcional }, p);
      }

      const info = datos.regimenes[clave];
      const ventasAnual = hechos.ventas_mes == null ? null : hechos.ventas_mes * 12;
      const estados = { NRUS: 'neutro', RER: 'neutro', RMT: 'neutro', RG: 'neutro' };
      if (memo.nrus_ok === 'no') estados.NRUS = 'no';
      if (memo.rer_ok === 'no') estados.RER = 'no';
      if (ventasAnual !== null && ventasAnual > K.rmt_limite_anio) estados.RMT = 'no';
      (clave === 'RER_RMT' ? ['RER', 'RMT'] : [clave]).forEach(function (k) { estados[k] = 'recomendado'; });

      const res = {
        estado: 'completo',
        regimen: clave,
        nombre: info.nombre,
        explicacion: traza,
        arbol: arbol,
        noVerificado: noVerificado,
        comprobantes: info.comprobantes,
        estados: estados,
        fichas: (info.fichas || []).map(function (f) { return ficha(f); }),
        notas: info.notas.map(texto)
      };
      if (clave === 'NRUS') {
        const mayor = Math.max(hechos.ventas_mes, hechos.compras_mes);
        const cat = datos.nrus_categorias.find(function (c) { return mayor <= c.hasta; });
        res.categoria = cat.categoria;
        res.cuota = cat.cuota;
        res.nombre = 'Nuevo RUS, categoría ' + cat.categoria + ' (cuota S/\u00a0' + cat.cuota + ')';
      }
      if (clave === 'RER_RMT' && ventasAnual !== null && ventasAnual <= K.rer_anio) {
        res.comparacion = compararRerRmt(hechos.ventas_mes);
      }
      return res;
    }

    /* Evalúa un negocio completo sin preguntar: lo opcional que falta se toma como "no sé".
     * Si falta un dato obligatorio, devuelve cuál (para el modo asesor). */
    function evaluar(hechos) {
      const h = Object.assign({}, hechos);
      for (let i = 0; i < 12; i++) {
        const r = inferir(h);
        if (r.estado === 'completo') return r;
        if (r.opcional) h[r.hecho] = null;
        else return { estado: 'faltan', hecho: r.hecho, texto: r.texto };
      }
      throw new Error('no terminó de evaluar');
    }

    /* El resultado en tres renglones: qué pagas cada mes, qué comprobantes das y si declaras al año.
     * Con ventas e IGV no alcanza para el total (faltan las compras con factura): por eso dice «IGV + renta». */
    function resumen(r, hechos) {
      const reg = r.regimen, k = r.comparacion;
      const tasa = reg === 'RMT' || reg === 'RG' ? liquidar(reg, { ventas: hechos.ventas_mes }).tasaRenta : null;
      const mes = reg === 'NRUS' ? { valor: soles(r.cuota), detalle: 'Cuota fija: reemplaza al IGV y a la renta.' }
        : reg === 'RER_RMT' ? { valor: 'IGV + renta', detalle: k ? 'La renta: ' + soles(k.rerMes) + ' en el RER o ' + soles(k.rmtAdelantoMes) + ' en el RMT.' : 'La renta cambia según cuál elijas.' }
          : { valor: 'IGV + ' + porciento(tasa), detalle: tasa === K.rmt_cuenta_tasa && reg === 'RMT' ? 'Ese ' + porciento(tasa) + ' es un adelanto de renta, sobre tus ventas sin IGV.' : 'Ese ' + porciento(tasa) + ' es un adelanto de renta. Si tienes coeficiente, puede ser más.' };
      const factura = r.comprobantes.nunca.length === 0;
      return [
        { id: 'mes', titulo: 'Cada mes pagas', valor: mes.valor, detalle: mes.detalle },
        { id: 'comprobante', titulo: 'Entregas', valor: factura ? 'Factura o boleta' : 'Boleta o ticket', detalle: factura ? 'Factura a empresas, boleta a personas.' : 'Nunca factura.' },
        { id: 'anio', titulo: 'Declaración anual', valor: reg === 'NRUS' ? 'No' : reg === 'RER_RMT' ? 'Solo en el RMT' : 'Sí', detalle: reg === 'NRUS' ? 'El Nuevo RUS no la pide.' : reg === 'RER_RMT' ? 'En el RER, el pago del mes es el final.' : 'Pagas según tu ganancia y descuentas tus adelantos.' }
      ];
    }

    /* ---------- pago estimado del mes (lo que haría un contador) ----------
     * reg: 'NRUS' | 'RER' | 'RMT' | 'RG'
     * e.ventas: lo cobrado en el mes (en RER/RMT/RG, precio final con IGV)
     * e.compras: compras del mes (solo Nuevo RUS, para la categoría)
     * e.comprasConFactura: compras con factura del mes, precio final con IGV (RER/RMT/RG)
     * e.saldoAnterior: IGV a favor que quedó del mes pasado (Ley del IGV, art. 25)
     * e.tasaIgv: tasa de IGV de tus ventas, si no es la general (ver tasaIgv) */
    function liquidar(reg, e) {
      const ventas = Math.max(0, e.ventas || 0);
      if (reg === 'NRUS') {
        const compras = Math.max(0, e.compras || 0);
        const mayor = Math.max(ventas, compras);
        if (mayor > K.nrus_mes) {
          return { regimen: reg, excedido: true, total: null, lineas: [],
            notas: [texto('Tus ventas o compras del mes pasan de S/ {nrus_mes}: ya no puedes estar en el Nuevo RUS. Debes cambiar de régimen.')] };
        }
        const cat = datos.nrus_categorias.find(function (c) { return mayor <= c.hasta; });
        return { regimen: reg, excedido: false, categoria: cat.categoria, total: cat.cuota,
          lineas: [{ concepto: 'Cuota del Nuevo RUS, categoría ' + cat.categoria, monto: cat.cuota }],
          notas: ['Es un pago único mensual: no presentas declaración anual ni llevas libros contables.'] };
      }
      // Las compras llevan la tasa del proveedor, que es la general, aunque tú vendas con la especial
      const tasaVentas = e.tasaIgv || K.igv;
      const baseVentas = ventas / (1 + tasaVentas / 100);
      const igvVentas = ventas - baseVentas;
      const cf = Math.max(0, e.comprasConFactura || 0);
      const igvCompras = cf - cf / (1 + K.igv / 100);
      const saldoAnterior = Math.max(0, e.saldoAnterior || 0);
      const neto = igvVentas - igvCompras - saldoAnterior;
      const igvPagar = Math.max(0, neto);
      const saldoFavor = Math.max(0, -neto);
      let tasa, nota = null;
      if (reg === 'RER') tasa = K.rer_tasa;
      else if (reg === 'RMT') {
        if (baseVentas * 12 <= K.rmt_cuenta_anio) tasa = K.rmt_cuenta_tasa;
        else { tasa = K.rer_tasa; nota = texto('Como al año pasarías de {rmt_cuenta_uit} UIT, el adelanto es el mayor entre un coeficiente o {rer_tasa} %: puede salir más.'); }
      } else { tasa = K.rer_tasa; nota = texto('El adelanto es el mayor entre un coeficiente o {rer_tasa} %: si tienes coeficiente, puede salir más.'); }
      const renta = baseVentas * tasa / 100;
      const notas = ['No incluye percepciones, retenciones ni detracciones.',
        'Si parte de tus ventas está exonerada del IGV, el IGV real será menor.'];
      if (nota) notas.unshift(nota);
      if (reg === 'RER') notas.unshift('En el RER este pago de renta es el impuesto final: no declaras renta al año.');
      if (reg === 'RMT') notas.unshift(texto('Es un adelanto: al año pagas {rmt_renta_t1} % de tu ganancia hasta S/ {rmt_tramo} y descuentas lo adelantado.'));
      if (tasaVentas !== K.igv) notas.unshift('Usas la tasa especial de ' + porciento(tasaVentas) + '. Vale solo si eres micro o pequeña empresa y el 70\u00a0% o más de tus ingresos viene del restaurante u hospedaje.');
      return {
        regimen: reg, excedido: false, baseVentas: baseVentas, igvVentas: igvVentas, igvCompras: igvCompras,
        igvPagar: igvPagar, saldoAnterior: saldoAnterior, saldoFavor: saldoFavor, tasaIgv: tasaVentas, tasaRenta: tasa, renta: renta, total: igvPagar + renta,
        lineas: [
          { concepto: 'IGV que cobraste en tus ventas (' + porciento(tasaVentas) + ')', monto: igvVentas },
          { concepto: 'Menos el IGV de tus compras con factura', monto: -igvCompras }
        ].concat(saldoAnterior > 0 ? [{ concepto: 'Menos tu saldo a favor del mes pasado', monto: -saldoAnterior }] : [], [
          { concepto: 'IGV a pagar', monto: igvPagar, fuerte: true },
          { concepto: 'Impuesto a la renta (' + porciento(tasa) + ' de tus ventas sin IGV)', monto: renta, fuerte: true }
        ]),
        notas: notas
      };
    }

    /* Restaurantes, hoteles y alojamientos turísticos que son micro o pequeña empresa tienen una tasa de IGV
     * especial que cambia cada año (Ley 31556, modificada por la Ley 32219; tabla de SUNAT en datos.igv_reducido).
     * Fuera de los años de esa tabla vuelve la tasa general. */
    function tasaIgv(reducido, periodo) {
      const tasas = (datos.igv_reducido || {}).tasas || {};
      return (reducido && tasas[String(periodo).slice(0, 4)]) || K.igv;
    }

    /* Interés por pagar después de la fecha: la TIM del mes entre 30, por cada día de atraso */
    function interes(monto, dias) {
      return Math.max(0, monto) * K.tim_mes / 100 / 30 * Math.max(0, dias);
    }

    /* ---------- registro del mes y borrador de la declaración ----------
     * entradas: [{ tipo: 'venta'|'compra', comprobante: 'boleta'|'ticket'|'factura'|'ninguno', monto }]
     * Devuelve los totales que necesita liquidar(). */
    function totalesCuentas(entradas) {
      const t = { ventas: 0, compras: 0, comprasConFactura: 0, nVentas: 0, nCompras: 0 };
      (entradas || []).forEach(function (e) {
        if (!(Number(e.monto) > 0)) return;
        const m = e.resta ? -Number(e.monto) : Number(e.monto); // una nota de crédito resta
        if (e.tipo === 'venta') { t.ventas += m; t.nVentas++; }
        else if (e.tipo === 'compra') {
          t.compras += m; t.nCompras++;
          // Pagada en efectivo desde S/ 2 000: sin medio de pago no da crédito fiscal (bancarización, fuente bancarizacion)
          if (e.comprobante === 'factura' && !(e.efectivo && Number(e.monto) >= K.bancarizacion)) t.comprasConFactura += m;
        }
      });
      // Si un mes tuvo más devoluciones que ventas, el saldo lo debe ver un contador: aquí no baja de cero
      ['ventas', 'compras', 'comprasConFactura'].forEach(function (k) { t[k] = Math.max(0, Math.round(t[k] * 100) / 100); });
      return t;
    }

    /* Totales de un mes: salen de lo anotado uno por uno y, si no hay, de los totales escritos a mano.
     * Sin ventas escritas no hay declaración: devuelve null en vez de inventar un cero. */
    function totalesDelMes(periodo, cuentas, totales) {
      const entradas = (cuentas || {})[periodo];
      if (entradas && entradas.length) return totalesCuentas(entradas);
      const x = (totales || {})[periodo];
      if (!x || x.ventas == null || !(Number(x.ventas) >= 0)) return null;
      const compras = Math.max(0, Number(x.compras) || 0);
      return { ventas: Number(x.ventas), compras: compras, comprasConFactura: compras };
    }

    /* IGV a favor con el que empieza un mes. Si la persona lo escribió (saldos), vale ese;
     * si no, es lo que sobró en el mes anterior. Un mes sin datos corta la cadena.
     * extra: { totales, reducido } */
    function saldoAnterior(reg, cuentas, saldos, periodo, extra) {
      if (reg === 'NRUS') return 0;
      if (saldos && saldos[periodo] != null) return Math.max(0, Number(saldos[periodo]) || 0);
      const a = Number(periodo.slice(0, 4)), m = Number(periodo.slice(5));
      const previo = m === 1 ? (a - 1) + '-12' : a + '-' + String(m - 1).padStart(2, '0');
      const x = extra || {};
      const tot = totalesDelMes(previo, cuentas, x.totales);
      if (!tot) return 0;
      tot.saldoAnterior = saldoAnterior(reg, cuentas, saldos, previo, x);
      tot.tasaIgv = tasaIgv(x.reducido, previo);
      return Math.round(liquidar(reg, tot).saldoFavor);
    }

    /* Un mes completo: totales, saldo del mes pasado, tasa de IGV y borrador, o null si no hay datos.
     * La pantalla, el historial y el agente salen de aquí, para que nunca muestren montos distintos.
     * n: { reg, cuentas, totales, saldos, reducido } */
    function mesCompleto(n, periodo) {
      const tot = totalesDelMes(periodo, n.cuentas, n.totales);
      if (!tot) return null;
      if (n.reg !== 'NRUS') {
        tot.saldoAnterior = saldoAnterior(n.reg, n.cuentas, n.saldos, periodo, n);
        tot.tasaIgv = tasaIgv(n.reducido, periodo);
      }
      return { totales: tot, borrador: borrador(n.reg, tot) };
    }

    /* Ventas anotadas en el año frente al límite anual del régimen (ingresos netos: sin IGV donde corresponde).
     * Solo suma lo anotado; los meses sin datos no se inventan. */
    function acumulado(n, anio) {
      const meses = Object.keys(Object.assign({}, n.cuentas, n.totales)).filter(function (k) { return k.slice(0, 4) === String(anio); })
        .map(function (k) { return { clave: k, tot: totalesDelMes(k, n.cuentas, n.totales) }; }).filter(function (x) { return x.tot; });
      const ventas = meses.reduce(function (a, x) {
        return a + (n.reg === 'NRUS' ? x.tot.ventas : x.tot.ventas / (1 + tasaIgv(n.reducido, x.clave) / 100));
      }, 0);
      const limite = datos.riesgo.limites_mensuales[n.reg] ? limiteMensual(n.reg).mensual * 12 : null;
      return { meses: meses.length, ventas: Math.round(ventas), limite: limite, pct: limite ? ventas / limite * 100 : null };
    }

    /* ---------- declaración anual (solo RMT y Régimen General) ----------
     * Lo que ya se sabe por los meses anotados: un punto de partida que la persona corrige.
     * adelantos: solo la renta de los meses marcados como pagados. */
    function baseAnual(n, anio, estados) {
      const meses = resumenMeses(n, estados).filter(function (m) { return m.clave.slice(0, 4) === String(anio) && m.ventas != null; });
      const suma = function (f) { return Math.round(meses.reduce(function (a, m) { return a + (f(m) || 0); }, 0)); };
      return {
        meses: meses.length,
        ingresos: acumulado(n, anio).ventas,
        compras: suma(function (m) { const t = totalesDelMes(m.clave, n.cuentas, n.totales); return t.compras - t.comprasConFactura + t.comprasConFactura / (1 + K.igv / 100); }),
        adelantos: suma(function (m) { return m.pagado ? m.renta : 0; })
      };
    }

    /* x: { ingresos, gastos, adelantos } del año, sin IGV. Devuelve null si falta un dato o no hay UIT de ese año.
     * RMT: rmt_renta_t1 % hasta 15 UIT y rmt_renta_t2 % por el resto. RG: rg_renta % de todo. */
    function anual(reg, anio, x) {
      if ((reg !== 'RMT' && reg !== 'RG') || Number(anio) !== datos.uit_anio) return null;
      if ([x.ingresos, x.gastos, x.adelantos].some(function (v) { return typeof v !== 'number' || !(v >= 0); })) return null;
      const general = reg === 'RG' || x.ingresos > K.rmt_limite_anio;
      const ganancia = Math.round(x.ingresos - x.gastos), base = Math.max(0, ganancia);
      const t1 = general ? 0 : Math.min(base, K.rmt_tramo), t2 = base - t1;
      const tasa2 = general ? K.rg_renta : K.rmt_renta_t2;
      const impuesto = Math.round(t1 * K.rmt_renta_t1 / 100 + t2 * tasa2 / 100), dif = impuesto - Math.round(x.adelantos);
      return {
        ganancia: ganancia, impuesto: impuesto, porPagar: Math.max(0, dif), aFavor: Math.max(0, -dif), general: general,
        filas: [
          { concepto: 'Ingresos del año, sin IGV', valor: Math.round(x.ingresos) },
          { concepto: 'Costos y gastos', valor: -Math.round(x.gastos) },
          { concepto: ganancia < 0 ? 'Pérdida del año' : 'Ganancia del año', valor: ganancia, fuerte: true }
        ].concat(
          t1 > 0 ? [{ concepto: porciento(K.rmt_renta_t1) + ' hasta ' + soles(K.rmt_tramo), valor: Math.round(t1 * K.rmt_renta_t1 / 100) }] : [],
          t2 > 0 ? [{ concepto: porciento(tasa2) + (general ? ' de tu ganancia' : ' por el resto'), valor: Math.round(t2 * tasa2 / 100) }] : [],
          [{ concepto: 'Impuesto del año', valor: impuesto, fuerte: true }, { concepto: 'Adelantos que ya pagaste', valor: -Math.round(x.adelantos) }])
      };
    }

    /* Un renglón por cada mes anotado o marcado como pagado, del más reciente al más antiguo.
     * estados: { '2026-11': { declarado, fecha, total } } */
    function resumenMeses(n, estados) {
      return Object.keys(Object.assign({}, n.cuentas, n.totales, estados)).sort().reverse().map(function (k) {
        const m = mesCompleto(n, k), e = (estados || {})[k] || null;
        if (!m && !e) return null;
        const b = m && !m.borrador.excedido ? m.borrador : null, L = b && b.liquidacion;
        return {
          clave: k, ventas: m ? m.totales.ventas : null, compras: m ? m.totales.compras : null,
          igv: L && L.igvPagar != null ? Math.round(L.igvPagar) : null, renta: L && L.renta != null ? Math.round(L.renta) : null,
          total: b ? b.total : e && e.total != null ? e.total : null, pagado: !!e, fecha: e ? e.fecha : null
        };
      }).filter(Boolean);
    }

    /* Borrador listo para copiar: qué formulario usar, montos con nombre claro, tributos y pasos.
     * Códigos de tributo verificados en gob.pe/1165: IGV 1011, pago a cuenta del RER 3111. */
    function borrador(reg, tot) {
      const L = liquidar(reg, reg === 'NRUS' ? { ventas: tot.ventas, compras: tot.compras } : { ventas: tot.ventas, comprasConFactura: tot.comprasConFactura, saldoAnterior: tot.saldoAnterior, tasaIgv: tot.tasaIgv });
      if (L.excedido) return { regimen: reg, excedido: true, aviso: L.notas[0], liquidacion: L };
      const r2 = function (x) { return Math.round(x); };
      if (reg === 'NRUS') {
        return {
          regimen: reg, excedido: false, liquidacion: L, total: L.total,
          formulario: 'Formulario Virtual 1611 (Nuevo RUS)',
          filas: [
            { concepto: 'Ingresos del mes (venta total)', valor: r2(tot.ventas) },
            { concepto: 'Compras del mes', valor: r2(tot.compras) },
            { concepto: 'Categoría', valor: L.categoria, texto: true },
            { concepto: 'Cuota a pagar', valor: L.total, fuerte: true }
          ],
          tributos: [],
          pasos: [
            'Entra a SUNAT Operaciones en Línea con tu Clave SOL.',
            'Ve a Mis Declaraciones y Pagos y elige Nuevo RUS - 1611.',
            'Escribe tus ingresos y compras del mes (los que anotaste) y paga la cuota con cargo en cuenta o tarjeta.',
            'También puedes pagar en el banco. Guarda la constancia que te da SUNAT.'
          ]
        };
      }
      const tributos = [
        { codigo: datos.tributos.IGV, nombre: 'IGV', monto: r2(L.igvPagar) },
        { codigo: datos.tributos[reg], nombre: reg === 'RER' ? 'Renta RER' : 'Pago a cuenta de renta', monto: r2(L.renta) }
      ];
      return {
        regimen: reg, excedido: false, liquidacion: L, total: r2(L.igvPagar) + r2(L.renta),
        formulario: 'Declara Fácil 621 (IGV - Renta mensual)',
        filas: [
          // casilla: su número en el Formulario 621 (fuente f621_casillas). Con la tasa de la Ley 31556 van en otras dos
          { concepto: 'Ventas del mes sin IGV', valor: r2(L.baseVentas), casilla: (L.tasaIgv < K.igv ? '154' : '100') + ' y 301' },
          { concepto: 'IGV de tus ventas (' + porciento(L.tasaIgv) + ')', valor: r2(L.igvVentas), casilla: L.tasaIgv < K.igv ? '155' : '101' },
          { concepto: 'Compras con factura sin IGV', valor: r2(tot.comprasConFactura - L.igvCompras), casilla: '107' },
          { concepto: 'IGV de tus compras (crédito fiscal)', valor: r2(L.igvCompras), casilla: '108' }
        ].concat(L.saldoAnterior > 0 ? [{ concepto: 'Saldo a favor del mes pasado', valor: r2(L.saldoAnterior), casilla: '145' }] : [], [
          { concepto: 'IGV a pagar', valor: r2(L.igvPagar), fuerte: true, codigo: tributos[0].codigo, casilla: '184' },
          { concepto: 'Renta (' + porciento(L.tasaRenta) + ' de tus ventas sin IGV)', valor: r2(L.renta), fuerte: true, codigo: tributos[1].codigo, casilla: '312' }
        ]),
        saldoFavor: r2(L.saldoFavor),
        tributos: tributos,
        pasos: [
          'Entra a SUNAT Operaciones en Línea con tu Clave SOL y abre Declara Fácil 621.',
          'Elige el período y revisa que las ventas, las compras, el IGV y la renta sean iguales a tus montos.',
          'Paga en línea al terminar, o en el banco con el Formulario 1662 (Boleta de Pago). Guarda la constancia.'
        ]
      };
    }

    /* Compara lo que la persona anotó con los totales que SUNAT muestra en el SIRE (montos con IGV).
     * Diferencias de hasta S/ 1 son redondeo. Devuelve qué revisar, no una acusación. */
    function compararSunat(tot, sunat) {
      const igvDe = function (x) { return Math.round(x * K.igv / (100 + K.igv)); };
      const fila = function (que, tuyo, suyo) {
        const dif = Math.round((suyo - tuyo) * 100) / 100, abs = Math.abs(dif);
        const r = { que: que, tuyo: tuyo, sunat: suyo, diferencia: dif, igv: igvDe(abs) };
        if (abs <= 1) return Object.assign(r, { estado: 'igual', texto: 'Coinciden.' });
        const s = 'S/\u00a0' + miles(Math.round(abs));
        if (que === 'ventas') {
          return Object.assign(r, dif > 0
            ? { estado: 'falta', texto: 'SUNAT tiene ' + s + ' más que tú. Busca la boleta o factura que no anotaste.' }
            : { estado: 'sobra', texto: 'Anotaste ' + s + ' que SUNAT no ve. Revisa si te faltó emitir el comprobante.' });
        }
        return Object.assign(r, dif > 0
          ? { estado: 'falta', texto: 'SUNAT tiene ' + s + ' más que tú. Si esa compra es de tu negocio, anótala: puede bajar tu IGV en S/\u00a0' + miles(r.igv) + '.' }
          : { estado: 'sobra', texto: 'SUNAT no ve ' + s + ' de tus compras con factura. Pregunta a tu proveedor antes de descontar esos S/\u00a0' + miles(r.igv) + ' de IGV.' });
      };
      const filas = [];
      if (sunat.ventas != null) filas.push(fila('ventas', tot.ventas, sunat.ventas));
      if (sunat.compras != null) filas.push(fila('compras', tot.comprasConFactura, sunat.compras));
      return { filas: filas, coincide: filas.length === 2 && filas.every(function (f) { return f.estado === 'igual'; }) };
    }

    /* El plazo del SIRE de un mes, en una frase. Cuando ya pasó todavía se puede confirmar, y por los períodos de
     * datos.sire_sin_multa SUNAT no multa si se hace hasta esa fecha. fuente: la norma que lo dice, si aplica. */
    function plazoSire(periodo, limite, hoy) {
      if (!limite) return { texto: 'un día hábil antes de declarar', tarde: false, fuente: null };
      const dia = fechaLarga(limite).replace(/ de \d{4}$/, ''), x = datos.sire_sin_multa;
      if (hoy <= limite) return { texto: 'hasta el ' + dia, tarde: false, fuente: null };
      const cubre = !!x && periodo >= x.desde && periodo <= x.hasta && hoy <= x.plazo;
      return { tarde: true, fuente: cubre ? datos.fuentes[x.fuente] : null,
        texto: 'el plazo fue el ' + dia + (cubre ? ', pero SUNAT no multa si lo haces hasta el ' + fechaLarga(x.plazo).replace(/^\S+ /, '') : '. Hazlo cuanto antes') };
    }

    // Tareas del mes según el régimen; {hasta} se reemplaza por la fecha de vencimiento y {registros}, por plazoSire.
    // ids: las tres primeras palabras de cada tarea, para recordar cuál marcaste aunque cambie la fecha.
    // cierre: las que quedan cumplidas cuando marcas el mes como declarado y pagado.
    function tareas(reg, hasta, registros, igv) {
      const lista = (datos.tareas || {})[reg] || [];
      const fuente = datos.fuentes[(datos.tareas_fuente || {})[reg]];
      return {
        ids: lista.map(function (x) { return quitarTildes(x.toLowerCase()).replace(/[^a-z0-9ñ]+/g, '-').split('-').slice(0, 3).join('-'); }),
        cierre: lista.map(function (x) { return /SIRE|Declara y paga|pago único/.test(x); }),
        items: lista.map(function (x) {
          return texto(igv ? x.replace('{igv}', miles(igv)) : x).replace('{hasta}', hasta ? 'hasta el ' + hasta : 'en la fecha que te toca según tu RUC (mira Fechas)')
            .replace('{registros}', registros || 'un día hábil antes de declarar');
        }),
        fuente: fuente || null
      };
    }

    function ficha(f) {
      const d = datos.fichas[f];
      return {
        clave: f,
        nombre: d.nombre,
        filas: d.filas.map(function (x) { return { titulo: x.titulo, texto: texto(x.texto) }; }),
        norma: datos.fuentes[d.norma]
      };
    }

    /* RER vs RMT (solo impuesto a la renta, con las tasas oficiales de gob.pe).
     * RER: 1,5 % de las ventas cada mes, impuesto final.
     * RMT: 1 % adelantos + al año 10 % de la ganancia hasta 15 UIT (S/ 82 500).
     * Con ventas hasta el límite del RER el RMT conviene si la ganancia del año
     * es menor que rer_tasa / rmt_renta_t1 de las ventas del año (15 %). */
    function compararRerRmt(ventasMes) {
      const ventasAnio = ventasMes * 12;
      const rerAnio = ventasAnio * K.rer_tasa / 100;
      const umbral = rerAnio / (K.rmt_renta_t1 / 100);
      return {
        ventasAnio: ventasAnio,
        rerMes: ventasMes * K.rer_tasa / 100,
        rerAnio: rerAnio,
        rmtAdelantoMes: ventasMes * K.rmt_cuenta_tasa / 100,
        umbralGananciaAnio: umbral,
        umbralPct: K.rer_tasa / K.rmt_renta_t1 * 100,
        valido: umbral <= K.rmt_tramo
      };
    }

    /* Renta anual total según la ganancia del año (ventas menos todos tus gastos).
     * RER: 1,5 % de las ventas, impuesto final. RMT: 10 % de la ganancia hasta 15 UIT y 29,5 % el resto
     * (los adelantos mensuales se descuentan, por eso no suman aparte). */
    function costoRentaAnual(ventasMes, ganancia) {
      const rer = ventasMes * 12 * K.rer_tasa / 100;
      const t1 = Math.min(ganancia, K.rmt_tramo);
      const t2 = Math.max(0, ganancia - K.rmt_tramo);
      const rmt = t1 * K.rmt_renta_t1 / 100 + t2 * K.rmt_renta_t2 / 100;
      const dif = rer - rmt;
      return { rer: rer, rmt: rmt, masBarato: Math.abs(dif) < 0.5 ? 'igual' : dif > 0 ? 'RMT' : 'RER', ahorro: Math.abs(dif) };
    }

    // Escalón de la escalera según las ventas del año (límites oficiales)
    function escalonPorVentas(ventasMes) {
      const a = ventasMes * 12;
      if (a <= K.nrus_anio) return 'NRUS';
      if (a <= K.rer_anio) return 'RER';
      if (a <= K.rmt_limite_anio) return 'RMT';
      return 'RG';
    }

    function limiteMensual(regimen) {
      const r = datos.riesgo.limites_mensuales[regimen];
      if (!r) throw new Error('régimen desconocido ' + regimen);
      const v = r.mensual || r.anual;
      const x = typeof v === 'string' ? K[v.slice(1)] : v;
      return { nombre: r.nombre, mensual: r.mensual ? x : x / 12, nota: texto(r.nota) };
    }

    return {
      inferir: inferir,
      evaluar: evaluar,
      resumen: resumen,
      liquidar: liquidar,
      totalesCuentas: totalesCuentas,
      mesCompleto: mesCompleto,
      acumulado: acumulado,
      baseAnual: baseAnual,
      anual: anual,
      resumenMeses: resumenMeses,
      tasaIgv: tasaIgv,
      interes: interes,
      borrador: borrador,
      compararSunat: compararSunat,
      saldoAnterior: saldoAnterior,
      plazoSire: plazoSire,
      tareas: tareas,
      limiteMensual: limiteMensual,
      compararRerRmt: compararRerRmt,
      costoRentaAnual: costoRentaAnual,
      escalonPorVentas: escalonPorVentas,
      ficha: ficha,
      escalera: datos.escalera,
      constantes: K,
      texto: texto,
      datos: datos
    };
  }

  /* Convierte el árbol de razonamiento en una lista de pasos, en el orden en que el motor los dio.
   * Cada paso: { nivel, tipo: 'meta' | 'regla' | 'logro', ... } */
  function pasosDelArbol(arbol) {
    const pasos = [];
    (function meta(m, nivel) {
      pasos.push({ tipo: 'meta', nivel: nivel, hecho: m.hecho });
      m.reglas.forEach(function (r) {
        const sub = r.condiciones.filter(function (c) { return c.sub; });
        // Si la regla depende de otra meta, primero se demuestra esa meta
        if (sub.length) pasos.push({ tipo: 'abre', nivel: nivel + 1, regla: r, hecho: sub[0].hecho });
        sub.forEach(function (c) { meta(c.sub, nivel + 2); });
        pasos.push({ tipo: 'regla', nivel: nivel + 1, regla: r, ok: r.ok });
      });
      pasos.push({ tipo: 'logro', nivel: nivel, hecho: m.hecho, valor: m.valor });
    })(arbol, 0);
    return pasos;
  }

  /* ---------- 2. Lógica difusa ---------- */

  function izq(x, c, d) { return x <= c ? 1 : x >= d ? 0 : (d - x) / (d - c); }
  function der(x, a, b) { return x >= b ? 1 : x <= a ? 0 : (x - a) / (b - a); }
  function tri(x, a, b, c) { return x <= a || x >= c ? 0 : x <= b ? (x - a) / (b - a) : (c - x) / (c - b); }

  const USO = {
    bajo: function (x) { return izq(x, 50, 75); },
    medio: function (x) { return tri(x, 50, 75, 95); },
    alto: function (x) { return der(x, 75, 95); }
  };
  const CREC = {
    bajo: function (x) { return izq(x, 2, 5); },
    medio: function (x) { return tri(x, 2, 6, 10); },
    alto: function (x) { return der(x, 6, 10); }
  };
  const RIESGO = {
    bajo: function (x) { return izq(x, 20, 45); },
    medio: function (x) { return tri(x, 25, 50, 75); },
    alto: function (x) { return der(x, 55, 80); }
  };
  // [uso, crecimiento] -> riesgo
  const REGLAS_DIFUSAS = [
    ['bajo', 'bajo', 'bajo'], ['bajo', 'medio', 'bajo'], ['bajo', 'alto', 'medio'],
    ['medio', 'bajo', 'bajo'], ['medio', 'medio', 'medio'], ['medio', 'alto', 'alto'],
    ['alto', 'bajo', 'medio'], ['alto', 'medio', 'alto'], ['alto', 'alto', 'alto']
  ];
  const ORDEN = ['bajo', 'medio', 'alto'];

  function riesgoDifuso(ventasMes, limiteMes, crecimientoPct) {
    const uso = (ventasMes / limiteMes) * 100;
    const crec = Math.max(0, crecimientoPct);
    const proyeccion = ventasMes * (1 + crecimientoPct / 100);

    const fuerza = { bajo: 0, medio: 0, alto: 0 };
    const reglas = REGLAS_DIFUSAS.map(function (r) {
      const f = Math.min(USO[r[0]](uso), CREC[r[1]](crec));
      if (f > fuerza[r[2]]) fuerza[r[2]] = f;
      return { uso: r[0], crec: r[1], riesgo: r[2], fuerza: f };
    });

    let num = 0, den = 0;
    const salida = [];
    for (let x = 0; x <= 100; x++) {
      let m = 0;
      ORDEN.forEach(function (n) { m = Math.max(m, Math.min(fuerza[n], RIESGO[n](x))); });
      salida.push(m);
      num += x * m;
      den += m;
    }
    const puntaje = den ? num / den : 0;

    let nivel = 'bajo';
    ORDEN.forEach(function (n) { if (fuerza[n] > 0 && fuerza[n] >= fuerza[nivel]) nivel = n; });

    const superado = ventasMes > limiteMes;
    if (superado) nivel = 'alto';

    // Meses hasta pasarse del límite si el crecimiento mensual se mantiene
    let meses = null;
    if (!superado && crecimientoPct > 0) {
      meses = Math.floor(Math.log(limiteMes / ventasMes) / Math.log(1 + crecimientoPct / 100)) + 1;
    }

    return {
      nivel: nivel,
      puntaje: Math.round(puntaje),
      usoPct: uso,
      usoProyectadoPct: (proyeccion / limiteMes) * 100,
      proyeccion: proyeccion,
      limite: limiteMes,
      superado: superado,
      superaraProximoMes: !superado && proyeccion > limiteMes,
      meses: meses,
      grados: fuerza,
      reglas: reglas,
      salida: salida,
      centroide: puntaje,
      gradosUso: { bajo: USO.bajo(uso), medio: USO.medio(uso), alto: USO.alto(uso) },
      gradosCrec: { bajo: CREC.bajo(crec), medio: CREC.medio(crec), alto: CREC.alto(crec) }
    };
  }

  // Ventas de hoy a n meses si el crecimiento mensual se mantiene
  function proyeccion(ventasMes, crecimientoPct, meses) {
    const salida = [];
    for (let m = 0; m <= meses; m++) {
      salida.push({ mes: m, ventas: ventasMes * Math.pow(1 + crecimientoPct / 100, m) });
    }
    return salida;
  }

  // Tabla en CSV (comillas dobles escapadas; las celdas que empiezan con = + - @ se neutralizan para que
  // una hoja de cálculo no las ejecute como fórmula).
  function crearCSV(columnas, filas) {
    function celda(v) {
      let t = v === null || v === undefined ? '' : String(v);
      if (/^[=+\-@\t\r]/.test(t) && isNaN(Number(t))) t = "'" + t;
      return /[",\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
    }
    const lineas = [columnas.map(function (c) { return celda(c.titulo); }).join(',')];
    filas.forEach(function (f) {
      lineas.push(columnas.map(function (c) { return celda(f[c.clave]); }).join(','));
    });
    return lineas.join('\r\n') + '\r\n';
  }

  /* ---------- 3. Cronograma ---------- */

  // Archivo de calendario (.ics) con las fechas elegidas; aviso un día antes. ahoraUTC: "20261201T120000Z"
  function crearICS(eventos, ahoraUTC) {
    function esc(t) { return String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
    function ymd(iso) { return iso.replace(/-/g, ''); }
    function siguiente(iso) {
      const p = iso.split('-').map(Number);
      const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + 1));
      return d.getUTCFullYear() + ('0' + (d.getUTCMonth() + 1)).slice(-2) + ('0' + d.getUTCDate()).slice(-2);
    }
    const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Yanapa RUC//ES', 'CALSCALE:GREGORIAN'];
    eventos.forEach(function (e) {
      l.push('BEGIN:VEVENT', 'UID:' + e.uid + '@yanapa-ruc', 'DTSTAMP:' + ahoraUTC,
        'DTSTART;VALUE=DATE:' + ymd(e.fecha), 'DTEND;VALUE=DATE:' + siguiente(e.fecha),
        'SUMMARY:' + esc(e.titulo), 'DESCRIPTION:' + esc(e.descripcion),
        'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(e.titulo), 'END:VALARM', 'END:VEVENT');
    });
    l.push('END:VCALENDAR');
    return l.join('\r\n') + '\r\n';
  }


  function crearCronograma(datos) {
    function dias(a, b) {
      const pa = a.split('-').map(Number), pb = b.split('-').map(Number);
      return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86400000);
    }
    function todas(digito) {
      const g = datos.grupos[String(digito)];
      if (!g) throw new Error('dígito inválido: ' + digito);
      return datos.periodos.map(function (p) { return { periodo: p.etiqueta, clave: p.periodo, fecha: p.venc[g] }; });
    }
    function proximos(digito, hoy, n) {
      const lista = todas(digito);
      const futuros = lista.filter(function (f) { return f.fecha >= hoy; }).slice(0, n || 3);
      futuros.forEach(function (f) { f.dias = dias(hoy, f.fecha); });
      return {
        grupo: datos.grupos[String(digito)],
        proximos: futuros,
        todas: lista.map(function (f) { return { periodo: f.periodo, clave: f.clave, fecha: f.fecha, pasada: f.fecha < hoy }; }),
        ultimaFecha: lista[lista.length - 1].fecha,
        sinDatos: futuros.length === 0
      };
    }
    function fecha(digito, etiqueta) {
      const g = datos.grupos[String(digito)];
      const p = datos.periodos.find(function (x) { return x.etiqueta === etiqueta; });
      return p ? p.venc[g] : null;
    }
    /* Plazo de los registros de ventas y compras (SIRE): un día hábil antes de declarar.
     * R.S. 281-2022, Anexo II: del 10.º al 16.º día hábil; la declaración (Anexo I), del 11.º al 17.º.
     * Los grupos del cronograma van en días hábiles seguidos, así que es la fecha del grupo anterior.
     * El primer grupo no tiene anterior: se retrocede un día saltando fines de semana. */
    const ORDEN = ['0', '1', '2y3', '4y5', '6y7', '8y9'];
    function fechaRegistros(digito, clave) {
      const p = datos.periodos.find(function (x) { return x.periodo === clave; });
      if (!p) return null;
      const i = ORDEN.indexOf(datos.grupos[String(digito)]);
      if (i > 0) return p.venc[ORDEN[i - 1]];
      const d = new Date(p.venc['0'] + 'T00:00:00Z');
      do { d.setUTCDate(d.getUTCDate() - 1); } while (d.getUTCDay() === 0 || d.getUTCDay() === 6);
      return d.toISOString().slice(0, 10);
    }
    /* Meses que ya vencieron y siguen sin marcarse como pagados. Solo cuenta desde el mes en que
     * Yanapa empezó a acompañar (desde): de los anteriores no sabe nada y no reclama. */
    function atrasados(digito, hoy, desde, estados) {
      if (!desde || digito == null) return [];
      return todas(digito).filter(function (f) { return f.clave >= desde && f.fecha < hoy && !(estados || {})[f.clave]; })
        .map(function (f) { return { clave: f.clave, periodo: f.periodo, fecha: f.fecha, dias: dias(f.fecha, hoy) }; });
    }
    return { proximos: proximos, fecha: fecha, fechaRegistros: fechaRegistros, atrasados: atrasados, datos: datos };
  }

  /* ---------- 4. Preguntas libres (solo con fuente) ---------- */

  const MUY_COMUNES = { que: 1, los: 1, las: 1, una: 1, uno: 1, del: 1, con: 1, por: 1, para: 1, como: 1, cual: 1, cuales: 1, mis: 1, sus: 1, hay: 0, puedo: 1, tengo: 1 };

  function tokens(s) {
    return quitarTildes(s).replace(/[^a-z0-9ñ\s]/g, ' ').split(/\s+/).filter(function (t) {
      return t.length > 2 && !MUY_COMUNES[t];
    });
  }
  function igual(a, b) {
    if (a === b) return true;
    return a.length >= 5 && b.length >= 5 && a.slice(0, 5) === b.slice(0, 5);
  }

  const DOMINIO = ['nrus', 'rus', 'rer', 'rmt', 'ruc', 'igv', 'uit', 'sunat', 'regimen', 'regimenes', 'boleta', 'factura', 'impuesto', 'renta', 'declaracion', 'declarar', 'cuota', 'tributario', 'tributaria', 'mype', 'comprobante', 'contribuyente', 'formalizar', 'detraccion', 'categoria'];

  // Palabras distintas que significan lo mismo. Cada grupo se reduce a su primera palabra (el concepto).
  const SINONIMOS = [
    ['limite', 'limites', 'tope', 'topes', 'maximo', 'maxima'],
    ['trabajador', 'trabajadores', 'empleado', 'empleados', 'personal', 'contratar', 'contrato', 'ayudantes'],
    ['activo', 'activos', 'maquina', 'maquinas', 'maquinaria', 'equipo', 'equipos', 'herramienta', 'herramientas'],
    ['conviene', 'mejor', 'barato', 'barata', 'elegir', 'elijo', 'escoger', 'escojo', 'recomiendas', 'recomienda', 'recomiendan'],
    ['diferencia', 'diferencias', 'comparar', 'comparacion', 'versus', 'distinto', 'mismo'],
    ['tasa', 'porcentaje', 'tasas'],
    ['impuesto', 'impuestos', 'tributo', 'tributos'],
    ['pago', 'pagar', 'paga', 'pagas', 'pagan', 'pague', 'pagado', 'pagos', 'cobran', 'cobra'],
    ['venta', 'ventas', 'vender', 'vendo', 'vende', 'vendes', 'facturar', 'ingresos', 'ingreso'],
    ['compra', 'compras', 'comprar', 'compro'],
    ['comprobante', 'comprobantes', 'factura', 'facturas', 'boleta', 'boletas', 'ticket', 'tickets'],
    ['categoria', 'categorias'],
    ['cuota', 'cuotas'],
    ['tarde', 'atraso', 'atrasado', 'atrase', 'retraso', 'olvide', 'olvido', 'vencida', 'vencido', 'despues', 'omiti'],
    ['multa', 'multas', 'multan', 'multar', 'sancion', 'sanciones', 'infraccion', 'castigo'],
    ['interes', 'intereses', 'mora', 'moratorio', 'moratorios'],
    ['declarar', 'declaro', 'declare', 'declaracion', 'declaraciones', 'declarara', 'presentar', 'presento', 'presente'],
    ['cronograma', 'cronogramas', 'calendario', 'fecha', 'fechas', 'vence', 'vencen', 'vencimiento', 'vencimientos', 'plazo', 'cuando', 'termina', 'digito'],
    ['anual', 'anuales', 'ano'],
    ['empresa', 'empresas', 'sac', 'eirl', 'srl', 'juridica', 'juridicas', 'sociedad'],
    ['actividad', 'actividades', 'abogado', 'abogada', 'medico', 'medica', 'ingeniero', 'ingeniera', 'arquitecto', 'contador', 'notario', 'profesion', 'prohibidos', 'prohibidas', 'prohibida', 'excluida', 'excluidas', 'acogerme'],
    ['mercado', 'mercados', 'abastos', 'verdura', 'verduras', 'fruta', 'frutas', 'hortalizas', 'tuberculos', 'agricultor', 'agricola', 'papa', 'papas'],
    ['inscribir', 'inscripcion', 'inscribirme', 'inscribirse', 'sacar', 'saco', 'tramite', 'tramitar', 'obtener'],
    ['requisito', 'requisitos', 'documento', 'documentos', 'necesito', 'llevo', 'llevar'],
    ['pasos', 'paso'],
    ['internet', 'virtual', 'online', 'celular', 'aplicacion', 'app'],
    ['regimen', 'regimenes'],
    ['cuanto', 'cuanta', 'cuantos', 'cuantas']
  ];
  const CONCEPTO = {}, ES_CONCEPTO = {};
  SINONIMOS.forEach(function (g) { ES_CONCEPTO[g[0]] = 1; g.forEach(function (w) { CONCEPTO[w] = g[0]; }); });

  // Formas de nombrar cada régimen; se cambian por su sigla antes de separar las palabras
  const NOMBRES_REGIMEN = [
    [/\b(nuevo rus|nuevo regimen unico( simplificado)?|rus)\b/g, 'nrus'],
    [/\b(regimen especial( de (impuesto a la )?renta)?|el especial|especial o|o especial)\b/g, 'rer'],
    [/\b(regimen mype( tributario)?|(el |o )?mype tributario|o mype|el mype)\b/g, 'rmt'],
    [/\bregimen general( de renta)?\b/g, 'rg'],
    [/\bunidad impositiva( tributaria)?\b/g, 'uit']
  ];
  const REGIMEN = { nrus: 1, rer: 1, rmt: 1, rg: 1 };
  // Palabras que no distinguen un tema de otro
  const RELLENO = { puedo: 1, puede: 1, pueden: 1, tener: 1, tengo: 1, estar: 1, estoy: 1, hacer: 1, hago: 1, soy: 1, mes: 1, sunat: 1, nuevo: 1, este: 1, esta: 1, soles: 1, mil: 1, entro: 1, entra: 1, cuanto: 1, debo: 1 };

  // Palabras de cualquier trámite (DNI, pasaporte): solas no bastan para saber que preguntan por el RUC
  const TRAMITE = { inscribir: 1, requisito: 1, pasos: 1, internet: 1, dni: 1 };

  function conceptos(s) {
    let t = ' ' + quitarTildes(s).replace(/[^a-z0-9ñ\s]/g, ' ').replace(/\s+/g, ' ') + ' ';
    // "se me pasó (la fecha)" es atraso; "me puedo pasar (del límite)" no
    t = t.replace(/ (se me paso|fuera de plazo|a tiempo) /g, ' tarde ')
      .replace(/ como (saco|me inscribo|obtengo|tramito|sacar|inscribirme) /g, ' pasos inscribir ')
      .replace(/ (que es|que son|que significa|explicame|explica|para quien es|de que trata) /g, ' definicion ')
      .replace(/ (bajar|descontar|rebajar|restar|recuperar) el igv /g, ' credito fiscal ');
    NOMBRES_REGIMEN.forEach(function (n) { t = t.replace(n[0], n[1]); });
    const lista = [];
    t.split(' ').forEach(function (w) {
      if (w.length < 2 || (w.length === 2 && w !== 'rg') || MUY_COMUNES[w]) return;
      const c = CONCEPTO[w] || w;
      if (lista.indexOf(c) < 0) lista.push(c);
    });
    return lista;
  }

  /* Búsqueda por pesos (TF-IDF): una palabra que aparece en pocos documentos pesa más que una que está en todos.
   * Si la pregunta nombra un régimen, los documentos de otro régimen pierden peso. */
  function crearAsistente(datos) {
    const N = datos.fragmentos.length;
    const indice = datos.fragmentos.map(function (f) {
      const claves = conceptos(f.claves.join(' ') + ' ' + (f.titulo || ''));
      return { f: f, claves: claves, regimenes: claves.filter(function (c) { return REGIMEN[c]; }) };
    });
    function aparece(w, claves) { return claves.some(function (c) { return w === c || (!ES_CONCEPTO[w] && !ES_CONCEPTO[c] && !REGIMEN[w] && !REGIMEN[c] && igual(w, c)); }); }
    function peso(w) {
      const n = indice.filter(function (it) { return aparece(w, it.claves); }).length;
      return n ? Math.log(1 + N / n) * (RELLENO[w] ? 0.25 : 1) : 0;
    }
    function buscar(pregunta) {
      const t = conceptos(pregunta);
      const nombrados = t.filter(function (w) { return REGIMEN[w]; });
      // "¿Nuevo RUS o RER?" sin nada más es una comparación
      if (nombrados.length >= 2 && nombrados.length === t.length) t.push('conviene');
      const pesos = {};
      t.forEach(function (w) { pesos[w] = peso(w); });
      // "¿Qué pasa si declaro tarde?" pregunta por la consecuencia, no por la fecha
      if (pesos.cronograma && (pesos.tarde || pesos.multa || pesos.interes)) pesos.cronograma *= 0.3;
      const lista = indice.map(function (it) {
        const usadas = t.filter(function (w) { return pesos[w] > 0 && aparece(w, it.claves); });
        let p = usadas.reduce(function (a, w) { return a + pesos[w]; }, 0);
        const comunes = nombrados.filter(function (r) { return it.regimenes.indexOf(r) >= 0; }).length;
        if (nombrados.length && it.regimenes.length && !comunes) p *= 0.4;
        // Dos regímenes nombrados piden una comparación; uno solo, la ficha de ese régimen
        if (nombrados.length >= 2 && comunes === nombrados.length && it.regimenes.length === comunes) p *= 1.25;
        if (nombrados.length === 1 && comunes === 1 && it.regimenes.length === 1) p *= 1.1;
        // Un documento de un solo régimen no responde una pregunta que no nombra ninguno
        if (!nombrados.length && it.regimenes.length === 1) p *= 0.85;
        const propias = usadas.filter(function (w) { return !RELLENO[w] && !REGIMEN[w]; }).length;
        return { f: it.f, puntaje: p, palabras: usadas, propias: propias };
      }).sort(function (a, b) { return b.puntaje - a.puntaje; });
      return { conceptos: t, nombrados: nombrados, lista: lista };
    }
    function tituloDe(f) { return { id: f.id, titulo: f.titulo }; }

    function responder(pregunta) {
      const t = tokens(pregunta).filter(function (w, i, a) { return a.indexOf(w) === i; }); // sin repetidas
      const b = buscar(pregunta);
      // Una pregunta sugerida (título exacto) abre siempre su documento
      const exacto = datos.fragmentos.find(function (f) { return f.titulo && quitarTildes(f.titulo) === quitarTildes(pregunta).trim(); });
      if (exacto) return { encontrado: true, texto: unirMontos(exacto.texto), fuente: exacto.fuente, url: exacto.url, id: exacto.id, accion: exacto.accion || null, parecidas: [] };
      const m = b.lista[0];
      const tributario = b.nombrados.length > 0 || b.conceptos.some(function (w) { return DOMINIO.some(function (c) { return igual(w, c); }); });
      // Responde si calzan dos conceptos (o un régimen y un tema) y la pregunta es tributaria
      const segundo = b.lista[1] ? b.lista[1].puntaje : 0;
      // Con una sola palabra clave, solo responde si ese documento gana con claridad
      const clara = tributario && m && m.propias >= 1 && m.puntaje >= 1.9 && m.puntaje >= segundo * 1.3;
      const alcanza = m && (m.puntaje >= 2.4 || clara) && (m.propias >= 1 || b.nombrados.length >= 1);
      const temas = m ? m.palabras.filter(function (w) { return !RELLENO[w] && !TRAMITE[w]; }).length : 0;
      if (alcanza && (tributario ? true : temas >= 2)) {
        const parecidas = b.lista.slice(1).filter(function (x) { return x.puntaje >= m.puntaje * 0.8 && x.propias >= 1; }).slice(0, 2);
        return { encontrado: true, texto: unirMontos(m.f.texto), fuente: m.f.fuente, url: m.f.url, id: m.f.id, accion: m.f.accion || null,
          parecidas: parecidas.map(function (x) { return tituloDe(x.f); }) };
      }
      // Es un tema tributario pero no lo encontré exacto: lo digo y doy ejemplos de lo que sí sé
      if (t.some(function (w) { return DOMINIO.some(function (c) { return igual(w, c); }); })) {
        return {
          encontrado: false,
          texto: 'No encontré esa respuesta exacta en los documentos de SUNAT que tengo. Prueba con otras palabras, por ejemplo: «¿Cuál régimen me conviene?», «¿Cuánto es el límite del Nuevo RUS?» o «¿Qué comprobantes doy en el RER?». Y en la pestaña «Mi régimen» te digo cuál te toca con unas pocas preguntas.',
          fuente: 'Orientación tributaria de SUNAT',
          url: datos.enlace_sunat,
          id: null,
          accion: 'regimen'
        };
      }
      return {
        encontrado: false,
        texto: 'No tengo esa información. Solo puedo responder sobre regímenes tributarios, comprobantes y fechas de declaración. Consulta en SUNAT o con un contador.',
        fuente: 'Orientación tributaria de SUNAT',
        url: datos.enlace_sunat,
        id: null
      };
    }
    return { responder: responder, buscar: buscar };
  }


  /* ---------- 5. El agente contador ----------
   * Entiende la pregunta (por palabras clave), decide qué herramienta usar y responde con
   * los datos de la persona: régimen (sistema experto), pago del mes, fechas (cronograma),
   * límite (lógica difusa), comprobantes, guía del RUC. Lo general lo responde con
   * fragmentos de SUNAT (siempre con fuente). Si no sabe, lo dice. No inventa. */

  const INTENCIONES = [
    { id: 'saludo', claves: ['hola', 'buenas', 'buenos', 'gracias', 'saludos'] },
    { id: 'atraso', claves: ['tarde', 'atraso', 'atrasado', 'multa', 'multas', 'a tiempo', 'fuera de plazo', 'me olvide', 'se me paso', 'no pague', 'no declare', 'interes', 'intereses', 'mora'] },
    { id: 'ruc', claves: ['sacar', 'saco', 'inscribir', 'inscribirme', 'inscripcion', 'tramitar', 'obtener', 'tengo ruc', 'sin ruc'] },
    { id: 'vencimiento', claves: ['vence', 'vencimiento', 'vencimientos', 'cuando', 'fecha', 'fechas', 'plazo', 'hasta cuando', 'declarar', 'declaro'] },
    { id: 'pago', claves: ['cuanto pago', 'cuanto debo', 'cuanto tengo', 'pagar', 'pago', 'impuesto', 'impuestos', 'cuota', 'igv', 'renta'] },
    { id: 'limite', claves: ['limite', 'paso', 'pasando', 'pasar', 'riesgo', 'crecer', 'crecen', 'cambiar', 'cambio'] },
    { id: 'comprobante', claves: ['comprobante', 'comprobantes', 'factura', 'facturas', 'boleta', 'boletas', 'ticket', 'emitir', 'doy', 'entregar'] },
    { id: 'regimen', claves: ['regimen', 'conviene', 'corresponde', 'toca', 'nrus', 'rer', 'rmt'] }
  ];
  // Preguntas que nombran un régimen o un rubro con tasa propia: son generales aunque digan "pago"
  const NOMBRA_REGIMEN = /\b(nuevo rus|nrus|rer|rmt|regimen especial|regimen general|mype tributario|rg|restaurantes?|restaurant|pollerias?|cevicherias?|hotel(es)?|hostal(es)?|hospedajes?|alojamientos?)\b/;

  function crearAgente(motor, cronograma, asistente) {
    function norm(s) { return quitarTildes(s).replace(/[^a-z0-9ñ\s]/g, ' ').replace(/\s+/g, ' ').trim(); }
    function puntaje(txt, claves) {
      let n = 0;
      claves.forEach(function (c) { if ((' ' + txt + ' ').indexOf(' ' + c + ' ') >= 0) n += c.indexOf(' ') > 0 ? 2 : 1; });
      return n;
    }
    function intencion(txt) {
      let mejor = null, max = 0;
      INTENCIONES.forEach(function (it) {
        const p = puntaje(txt, it.claves);
        if (p > max) { max = p; mejor = it.id; }
      });
      return mejor;
    }
    function fechaTexto(iso) { return fechaLarga(iso).split(' ').slice(1, 4).join(' '); }
    function mesTexto(clave) { return MESES[Number(clave.slice(5)) - 1]; }
    function general(texto) {
      const r = asistente.responder(texto);
      return { intencion: r.encontrado ? 'conocimiento' : 'fuera', texto: r.texto, fuente: { texto: r.fuente, url: r.url }, acciones: [] };
    }
    const INICIAR = { tipo: 'ir', vista: 'regimen', texto: 'Contarte de mi negocio' };

    function mayuscula(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
    // La próxima fecha que todavía no está pagada: { p, dias... } o null si el cronograma cargado se acabó
    function porPagar(perfil, hoy) {
      const f = cronograma.proximos(perfil.digito, hoy, 12);
      return (f.proximos || []).filter(function (x) { return !(perfil.estados || {})[x.clave]; })[0] || null;
    }

    // ctx: { perfil: { hechos, resultado, digito, estados }, hoy: 'YYYY-MM-DD', totales, periodo, clave, regimenPago, atrasos }
    function responder(texto, ctx) {
      const txt = norm(texto);
      const perfil = (ctx && ctx.perfil) || {};
      const r = perfil.resultado || null;
      const h = perfil.hechos || {};
      const hoy = (ctx && ctx.hoy) || '2026-01-01';
      const atraso = ((ctx && ctx.atrasos) || [])[0] || null;
      const hace = function (d) { return 'hace ' + d + (d === 1 ? ' día' : ' días'); };
      if (!txt) return { intencion: 'vacio', texto: 'Escríbeme tu pregunta.', acciones: [] };

      let it = intencion(txt);
      // Si nombra un régimen concreto ("¿cuánto pago en el RER?"), es una pregunta general: responde con SUNAT
      if (NOMBRA_REGIMEN.test(txt) && it !== 'saludo') {
        const g = general(texto);
        if (g.intencion === 'conocimiento') return g;
      }
      if (!it) return general(texto);

      if (it === 'saludo') {
        return { intencion: 'saludo', texto: r
          ? 'Hola. Estás en ' + r.nombre + '. Puedo decirte cuánto pagar este mes, cuándo vence tu declaración o si te acercas al límite.'
          : 'Hola, soy tu contador Yanapa. Cuéntame de tu negocio y te digo qué régimen te toca, cuánto pagar y cuándo.',
          acciones: r ? [] : [INICIAR] };
      }

      // Pagar o declarar tarde: responde con lo que dice SUNAT sobre intereses y multas
      if (it === 'atraso') return general(texto);

      if (it === 'ruc') {
        const g = asistente.responder('pasos para sacar el ruc por internet');
        return { intencion: 'ruc', texto: g.texto, fuente: { texto: g.fuente, url: g.url }, acciones: [{ tipo: 'guia', texto: 'Ver la lista de pasos' }] };
      }

      if (it === 'vencimiento') {
        if (perfil.digito == null) {
          return { intencion: 'vencimiento', pide: 'digito', texto: 'Dime el último dígito de tu RUC y te digo tu fecha.', acciones: [{ tipo: 'digito' }] };
        }
        const p = porPagar(perfil, hoy);
        if (!p) return { intencion: 'vencimiento', texto: 'Ya pasó la última fecha del cronograma cargado. Revisa el cronograma nuevo en SUNAT.', fuente: { texto: cronograma.datos.fuente, url: cronograma.datos.url }, acciones: [] };
        const primera = cronograma.proximos(perfil.digito, hoy, 1).proximos[0];
        const aviso = atraso ? 'Primero lo urgente: tu declaración de ' + mesTexto(atraso.clave) + ' venció ' + hace(atraso.dias) + '. Hazla cuanto antes. '
          : primera.clave !== p.clave ? mayuscula(mesTexto(primera.clave)) + ' ya está declarado y pagado. ' : '';
        return { intencion: 'vencimiento',
          texto: aviso + 'Con RUC terminado en ' + perfil.digito + ', tu próxima declaración y pago vence el ' + fechaTexto(p.fecha) + ' (período ' + p.periodo + '), ' +
            (p.dias === 0 ? 'hoy.' : p.dias === 1 ? 'mañana.' : 'en ' + p.dias + ' días.') +
            (r && r.regimen !== 'NRUS' ? ' Antes, confirma tus registros en el SIRE: ' + motor.plazoSire(p.clave, cronograma.fechaRegistros(perfil.digito, p.clave), hoy).texto + '.' : ''),
          fuente: { texto: cronograma.datos.fuente, url: cronograma.datos.url },
          acciones: [{ tipo: 'ir', vista: 'fechas', texto: 'Ver todas mis fechas' }] };
      }

      if (!r) {
        // Lo personal necesita conocer el negocio; si no, responde lo general si puede
        const g = general(texto);
        if (g.intencion === 'conocimiento') { g.acciones = [INICIAR]; return g; }
        return { intencion: it, texto: 'Para responderte con tus números necesito conocer tu negocio. Son unas preguntas cortas.', acciones: [INICIAR] };
      }

      if (it === 'regimen') {
        const motivos = r.explicacion.filter(function (e) { return e.hecho !== 'regimen'; }).map(function (e) { return e.texto; });
        return { intencion: 'regimen', texto: 'Te corresponde ' + r.nombre + '. ' + motivos.slice(0, 2).join(' '),
          fuente: r.explicacion[0] && r.explicacion[0].norma ? r.explicacion[0].norma : null,
          acciones: [{ tipo: 'ir', vista: 'regimen', texto: 'Ver por qué' }] };
      }

      if (it === 'comprobante') {
        return { intencion: 'comprobante', texto: 'En ' + r.nombre + ': ' + r.comprobantes.texto,
          fuente: motor.datos.fuentes.gob280, acciones: [] };
      }

      if (it === 'limite') {
        const lim = r.regimen === 'NRUS' ? 'NRUS' : r.regimen === 'RMT' ? 'RMT' : r.regimen === 'RER_RMT' ? 'RER' : null;
        if (!lim || h.ventas_mes == null) return { intencion: 'limite', texto: 'En el Régimen General no hay límite de ingresos.', acciones: [] };
        const l = motor.limiteMensual(lim);
        // El límite del RER y del RMT es de ingresos netos: lo cobrado se mide sin su IGV
        const sinIgv = !!ctx.totales && lim !== 'NRUS';
        const ventas = !ctx.totales ? h.ventas_mes : sinIgv ? ctx.totales.ventas / (1 + (ctx.totales.tasaIgv || motor.constantes.igv) / 100) : ctx.totales.ventas;
        const rz = riesgoDifuso(ventas, l.mensual, 0);
        const nivel = { bajo: 'bajo', medio: 'medio', alto: 'alto' }[rz.nivel];
        return { intencion: 'limite',
          texto: (ctx.totales ? 'En ' + String(ctx.periodo || 'este mes').replace(/ de \d{4}$/, '') + ' vendiste S/\u00a0' + miles(Math.round(ventas)) + (sinIgv ? ' sin IGV' : '') + ': usas el ' : 'Con ventas de S/\u00a0' + miles(Math.round(ventas)) + ' al mes usas el ') + porciento(Math.round(rz.usoPct)) + ' del límite del ' + l.nombre +
            '. Tu riesgo es ' + nivel + (rz.superado ? ': ya lo pasaste, debes cambiar de régimen.' : '. Si tus ventas crecen, calcula en cuántos meses llegarías.'),
          fuente: motor.datos.fuentes.gob280,
          acciones: [{ tipo: 'ir', vista: 'riesgo', texto: 'Calcular con mi crecimiento' }] };
      }

      const pagado = (perfil.estados || {})[ctx.clave];
      if (it === 'pago' && pagado) {
        const sigue = perfil.digito != null ? porPagar(perfil, hoy) : null;
        return { intencion: 'pago',
          texto: mayuscula(mesTexto(ctx.clave)) + ' ya está declarado y pagado' + (pagado.total != null ? ': fueron S/\u00a0' + miles(pagado.total) : '') + '.' +
            (atraso ? ' Te falta ' + mesTexto(atraso.clave) + ', que venció ' + hace(atraso.dias) + '.' : sigue ? ' Lo que sigue es ' + mesTexto(sigue.clave) + ', hasta el ' + fechaTexto(sigue.fecha) + '.' : ''),
          acciones: [{ tipo: 'ir', vista: 'pago', texto: 'Ver mi declaración' }] };
      }
      if (it === 'pago' && ctx.totales) {
        const regP = r.regimen === 'RER_RMT' ? (ctx.regimenPago || 'RER') : r.regimen;
        const b = motor.borrador(regP, ctx.totales);
        const vencido = !!atraso && atraso.clave === ctx.clave, enCurso = !!ctx.clave && ctx.clave >= hoy.slice(0, 7);
        const tarde = vencido ? Math.round(motor.interes(b.total, atraso.dias)) : 0;
        if (b.excedido) return { intencion: 'pago', texto: b.aviso, acciones: [{ tipo: 'ir', vista: 'regimen', texto: 'Revisar mi régimen' }] };
        return { intencion: 'pago',
          texto: 'Con lo que registraste del período ' + (ctx.periodo || '') + ', pagas S/\u00a0' + miles(b.total) + (regP === 'NRUS' ? ' (cuota del Nuevo RUS).' : ' entre IGV y renta.') +
            (vencido ? ' Venció ' + hace(atraso.dias) + (tarde > 0 ? ': suma unos S/\u00a0' + miles(tarde) + ' de interés.' : '.')
              : enCurso ? ' Es lo que llevas del mes: se declara cuando termine.' : ' Ya tienes el borrador listo para declarar.'),
          fuente: motor.datos.fuentes[regP === 'NRUS' ? 'nrus_pagina' : regP === 'RER' ? 'rer_pago' : regP === 'RMT' ? 'rmt_pago' : 'rg'],
          acciones: [{ tipo: 'ir', vista: 'pago', texto: enCurso ? 'Ver mi cuenta' : 'Ver mi declaración lista' }] };
      }
      if (it === 'pago') {
        if (r.regimen === 'NRUS') {
          return { intencion: 'pago', texto: 'En el Nuevo RUS pagas una cuota fija: S/\u00a0' + r.cuota + ' al mes (categoría ' + r.categoria + '). Si este mes vendes o compras más de S/\u00a05 000, pasa a S/\u00a050.',
            fuente: motor.datos.fuentes.nrus, acciones: [{ tipo: 'ir', vista: 'pago', texto: 'Calcular con este mes' }] };
        }
        if (r.regimen === 'RER_RMT' || r.regimen === 'RMT' || r.regimen === 'RG') {
          const reg = r.regimen === 'RER_RMT' ? (ctx.regimenPago || 'RER') : r.regimen;
          const est = h.ventas_mes != null ? motor.liquidar(reg, { ventas: h.ventas_mes, comprasConFactura: 0, tasaIgv: motor.tasaIgv(perfil.reducido, hoy) }) : null;
          return { intencion: 'pago',
            texto: (est ? 'Con ventas de S/\u00a0' + miles(Math.round(h.ventas_mes)) + ' al mes, la renta en el ' + (reg === 'RG' ? 'Régimen General' : reg) + ' sería unos S/\u00a0' + miles(Math.round(est.renta)) + '. ' : '') +
              'El IGV depende de tus compras con factura del mes: escríbelas y te calculo el total.',
            fuente: motor.datos.fuentes[reg === 'RER' ? 'rer_pago' : reg === 'RMT' ? 'rmt_pago' : 'rg'],
            acciones: [{ tipo: 'ir', vista: 'pago', texto: 'Calcular mi pago del mes' }] };
        }
      }
      return general(texto);
    }
    return { responder: responder, intencion: function (t) { return intencion(norm(t)); } };
  }

  return {
    leerNumero: leerNumero,
    miles: miles,
    soles: soles,
    MESES: MESES,
    fechaLarga: fechaLarga,
    crearAgente: crearAgente,
    crearMotor: crearMotor,
    pasosDelArbol: pasosDelArbol,
    riesgoDifuso: riesgoDifuso,
    difusa: { uso: USO, crecimiento: CREC, riesgo: RIESGO, reglas: REGLAS_DIFUSAS },
    proyeccion: proyeccion,
    crearCSV: crearCSV,
    crearICS: crearICS,
    crearCronograma: crearCronograma,
    crearAsistente: crearAsistente
  };
});
