/* Yanapa RUC · la hoja que te llevas: en papel, en PDF o copiada
 *
 * Imprimir y copiar salen de aquí, así dicen siempre lo mismo. Una hoja es:
 *   { titulo, intro, bloques, tabla, fuentes, aviso, pie }
 * y un bloque: { titulo, filas: [[nombre, valor]], total: [nombre, valor], puntos: [texto], pasos: [texto], corto }
 * Al copiar solo van los bloques con corto: true, para que el mensaje entre en un chat.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YanapaPapel = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const REGIMEN = { NRUS: 'Nuevo RUS', RER: 'Régimen Especial (RER)', RMT: 'Régimen MYPE Tributario (RMT)', RG: 'Régimen General' };
  const FALTA = { compras_mes: 'tus compras', trabajadores: 'cuántas personas trabajan', activos_fijos: 'el valor de tus equipos', pide_factura: 'si te piden factura', ventas_mes: 'tus ventas' };
  const enumerar = function (l) { return l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] : l[0]; };
  const minuscula = function (t) { return t.charAt(0).toLowerCase() + t.slice(1); };

  return function crearPapel(Y, reglas) {
    const soles = Y.soles;
    const mes = function (clave) { return Y.MESES[Number(clave.slice(5)) - 1] + ' ' + clave.slice(0, 4); };
    const RESPUESTA = {
      tipo_persona: ['Negocio', function (v) { return v === 'juridica' ? 'Empresa' : 'Persona natural'; }],
      ventas_mes: ['Ventas al mes', soles],
      pide_factura: ['Te piden factura', function (v) { return v === 'si' ? 'Sí' : 'No'; }],
      compras_mes: ['Compras al mes', soles],
      activos_fijos: ['Equipos y herramientas', soles],
      trabajadores: ['Personas por turno', String]
    };

    function hoja(titulo, intro, bloques, fuentes, tabla) {
      const urls = {};
      return {
        titulo: titulo, intro: intro, bloques: bloques, tabla: tabla || null,
        logo: null, // el del asesor, si puso uno
        fuentes: fuentes.filter(function (f) { if (!f || urls[f.url]) return false; urls[f.url] = true; return true; }),
        aviso: 'Es una orientación, la decisión es tuya o de tu contador.',
        pie: 'Reglas al ' + Y.fechaLarga(reglas.actualizado).replace(/^\S+ /, '') + ' · yanapa-ruc.vercel.app'
      };
    }

    // Lo que se saltó en el cuestionario, en una frase (o null)
    function falta(r) {
      return r.noVerificado.length ? 'Falta confirmar ' + enumerar(r.noVerificado.map(function (k) { return FALTA[k] || k; })) + ': puede cambiar el resultado.' : null;
    }

    // Lo que la persona contestó, siempre en el mismo orden: [{ hecho, nombre, valor }]
    function respuestas(hechos) {
      return Object.keys(RESPUESTA).filter(function (h) { return hechos[h] !== undefined; }).map(function (h) {
        return { hecho: h, nombre: RESPUESTA[h][0], valor: hechos[h] === null ? 'No lo sé todavía' : RESPUESTA[h][1](hechos[h]) };
      });
    }

    return {
      falta: falta,
      respuestas: respuestas,

      resultado: function (r, hechos) {
        const motivos = r.explicacion.filter(function (e) { return e.hecho !== 'regimen'; });
        const emites = r.comprobantes.emites, nunca = r.comprobantes.nunca, k = r.comparacion;
        const notas = (falta(r) ? [falta(r)] : []).concat(r.notas);
        return hoja('Tu régimen: ' + r.nombre, r.explicacion[r.explicacion.length - 1].texto, [
          { titulo: 'Lo que respondiste', filas: respuestas(hechos).map(function (x) { return [x.nombre, x.valor]; }) },
          { titulo: 'Por qué', corto: true, puntos: motivos.map(function (e) { return e.etiqueta + (e.valor === 'no' ? ': no. ' : ': sí puedes. ') + e.texto; }) },
          { titulo: 'Qué comprobantes emitir', corto: true, puntos: [emites[0] + (emites.length > 1 ? ', ' + enumerar(emites.slice(1).map(minuscula)) : '') + '.'].concat(nunca.length ? ['Nunca: ' + nunca.map(minuscula).join(', ') + '.'] : []) }
        ].concat(
          k ? [{ titulo: 'Renta de cada mes', filas: [['En el RER', soles(k.rerMes)], ['En el RMT', soles(k.rmtAdelantoMes)]], puntos: k.valido ? ['El RMT sale más barato si en el año ganas menos de ' + soles(k.umbralGananciaAnio) + '.'] : [] }] : [],
          r.fichas.map(function (f) { return { titulo: f.nombre, filas: f.filas.map(function (x) { return [x.titulo, x.texto]; }) }; }),
          notas.length ? [{ titulo: 'Ten en cuenta', puntos: notas }] : []
        ), motivos.map(function (e) { return e.norma; }).concat(r.fichas.map(function (f) { return f.norma; })));
      },

      // d: { reg, periodo: '2026-11', borrador, vence, registros, digito, fuentes }
      mes: function (d) {
        const b = d.borrador, sire = d.reg !== 'NRUS';
        const hasta = function (iso) { return 'Hasta el ' + Y.fechaLarga(iso); };
        return hoja('Declaración de ' + mes(d.periodo), b.formulario, [
          { titulo: 'Qué y cuándo', filas: [['Régimen', REGIMEN[d.reg]]].concat(
            d.digito != null ? [['Tu RUC termina en', String(d.digito)]] : [],
            sire && d.registros ? [['Confirma tus registros en el SIRE', hasta(d.registros)]] : [],
            d.vence ? [['Declara y paga', hasta(d.vence)]] : []) },
          { titulo: 'Tus montos', corto: true,
            filas: b.filas.map(function (x) { return [x.concepto + (x.codigo ? ' · código ' + x.codigo : ''), x.texto ? String(x.valor) : soles(x.valor)]; }),
            total: ['Pagas a SUNAT', soles(b.total)] },
          { titulo: 'Pasos', pasos: (sire ? ['Confirma tus ventas y compras en el SIRE.'] : []).concat(b.pasos) },
          { titulo: 'Ten en cuenta', puntos: b.liquidacion.notas }
        ], d.fuentes || []);
      },

      // d: { anio, reg, cuenta: motor.anual(), fuentes }
      anual: function (d) {
        const c = d.cuenta;
        return hoja('Borrador de tu renta anual ' + d.anio, REGIMEN[c.general ? 'RG' : d.reg], [
          { titulo: 'Tus montos', corto: true, filas: c.filas.map(function (x) { return [x.concepto, (x.valor < 0 ? '-' : '') + soles(Math.abs(x.valor))]; }),
            total: c.aFavor > 0 ? ['Te queda a favor', soles(c.aFavor)] : ['Pagas en la declaración anual', soles(c.porPagar)] }
        ], d.fuentes);
      },

      // d: { digito, lista: [{ clave, fecha, registros }], fuentes }. Sin registros (Nuevo RUS) no va la columna del SIRE
      fechas: function (d) {
        const sire = d.lista.some(function (f) { return f.registros; });
        return hoja('Tus fechas: RUC terminado en ' + d.digito, '', [], d.fuentes, {
          columnas: ['Declaras lo de'].concat(sire ? ['Confirma en el SIRE hasta'] : [], ['Declara y paga hasta']),
          filas: d.lista.map(function (f) { return [mes(f.clave)].concat(sire ? [f.registros ? Y.fechaLarga(f.registros) : ''] : [], [Y.fechaLarga(f.fecha)]); })
        });
      },

      // filas: las mismas del archivo de Excel
      cartera: function (filas, logo) {
        return Object.assign(hoja(filas.length === 1 ? '1 negocio evaluado' : filas.length + ' negocios evaluados', '', [], [reglas.fuentes.gob280], {
          columnas: ['Negocio', 'RUC termina en', 'Régimen', 'Riesgo', 'Próximo vencimiento', 'Observaciones'],
          filas: filas.map(function (f) { return [f.negocio, f.digito, f.regimen, f.riesgo, f.proxima ? Y.fechaLarga(f.proxima) : '', f.faltan]; })
        }), { logo: logo || null });
      },

      texto: function (h) {
        const l = [h.titulo].concat(h.intro ? [h.intro] : []);
        h.bloques.filter(function (b) { return b.corto; }).forEach(function (b) {
          l.push('');
          if (b.puntos) l.push(b.titulo + ':');
          (b.filas || []).concat(b.total ? [b.total] : []).forEach(function (f) { l.push(f[0] + ': ' + f[1]); });
          (b.puntos || []).forEach(function (p) { l.push('- ' + p); });
        });
        return l.concat('', h.fuentes.length ? ['Fuente: ' + h.fuentes[0].url] : [], h.aviso, h.pie).join('\n');
      }
    };
  };
});
